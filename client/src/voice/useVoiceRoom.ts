import { useCallback, useEffect, useRef, useState } from 'react';
import { IncomingVoiceSignal } from '@nightfall/shared';
import { socket } from '../socket/socketClient';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

interface PeerEntry {
  pc: RTCPeerConnection;
  audio: HTMLAudioElement;
  pendingCandidates: RTCIceCandidateInit[];
  isConnected: boolean;
}

type PeerMap = Map<string, PeerEntry>;
type MicStatus = 'pending' | 'ready' | 'blocked';

export function useVoiceRoom(
  inRoom: boolean,
  myId: string,
  allowedSpeakerIds: string[],
  isDeafenedByPhase: boolean
) {
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micStatus, setMicStatus] = useState<MicStatus>('pending');
  const [voiceNote, setVoiceNote] = useState('Requesting mic...');
  const [connectedPeers, setConnectedPeers] = useState(0);
  const [isTestingAudio, setIsTestingAudio] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<PeerMap>(new Map());
  const queuedSignalsRef = useRef<IncomingVoiceSignal[]>([]);
  const loopbackCtxRef = useRef<AudioContext | null>(null);

  const allowedIds = Array.from(new Set(allowedSpeakerIds.filter((id) => id && id !== myId))).sort();
  const allowedKey = allowedIds.join(',');

  const refreshPeerCount = useCallback(() => {
    let count = 0;
    peersRef.current.forEach((entry) => {
      if (entry.isConnected) count += 1;
    });
    setConnectedPeers(count);
  }, []);

  const closePeer = useCallback(
    (peerId: string) => {
      const entry = peersRef.current.get(peerId);
      if (!entry) return;
      entry.pc.close();
      entry.audio.srcObject = null;
      entry.audio.remove();
      peersRef.current.delete(peerId);
      refreshPeerCount();
    },
    [refreshPeerCount]
  );

  const createPeer = useCallback(
    (peerId: string): PeerEntry => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', 'true');
      audio.style.display = 'none';
      document.body.appendChild(audio);

      const entry: PeerEntry = { pc, audio, pendingCandidates: [], isConnected: false };
      peersRef.current.set(peerId, entry);

      const localStream = streamRef.current;
      if (localStream && localStream.getAudioTracks().length > 0) {
        localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
      } else {
        // Listen-only fallback when mic permission is denied
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      pc.ontrack = (ev) => {
        const remoteStream = ev.streams[0] ?? new MediaStream([ev.track]);
        audio.srcObject = remoteStream;
        void audio.play().catch(() => {
          setVoiceNote('Tap anywhere to unmute audio');
        });
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          socket.emit('voice:signal', {
            targetId: peerId,
            candidate: ev.candidate.toJSON() as Record<string, unknown>,
          });
        }
      };

      const updateState = () => {
        const live =
          pc.connectionState === 'connected' ||
          pc.iceConnectionState === 'connected' ||
          pc.iceConnectionState === 'completed';
        entry.isConnected = live;
        refreshPeerCount();
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeer(peerId);
        }
      };

      pc.onconnectionstatechange = updateState;
      pc.oniceconnectionstatechange = updateState;

      return entry;
    },
    [closePeer, refreshPeerCount]
  );

  // Unlock browser autoplay on any user click/tap
  useEffect(() => {
    const unlockAudio = () => {
      peersRef.current.forEach((entry) => {
        if (entry.audio.srcObject && entry.audio.paused) {
          void entry.audio.play().catch(() => {});
        }
      });
    };
    window.addEventListener('pointerdown', unlockAudio);
    return () => window.removeEventListener('pointerdown', unlockAudio);
  }, []);

  // 1. Capture microphone before starting WebRTC signaling
  useEffect(() => {
    if (!inRoom) {
      setMicStatus('pending');
      return;
    }
    let cancelled = false;
    let meterId: ReturnType<typeof setInterval> | null = null;
    let meterCtx: AudioContext | null = null;

    async function initMic() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setMicStatus('ready');
        setVoiceNote('Voice Ready');

        meterCtx = new AudioContext();
        const analyser = meterCtx.createAnalyser();
        meterCtx.createMediaStreamSource(stream).connect(analyser);
        const bins = new Uint8Array(analyser.frequencyBinCount);
        meterId = setInterval(() => {
          analyser.getByteFrequencyData(bins);
          const avg = bins.reduce((a, b) => a + b, 0) / bins.length;
          const trackEnabled = Boolean(stream.getAudioTracks()[0]?.enabled);
          setIsSpeaking(avg > 18 && trackEnabled);
        }, 120);
      } catch {
        if (!cancelled) {
          setMicStatus('blocked');
          setVoiceNote('Listen Only (No Mic)');
        }
      }
    }

    void initMic();
    return () => {
      cancelled = true;
      if (meterId) clearInterval(meterId);
      void meterCtx?.close().catch(() => {});
      void loopbackCtxRef.current?.close().catch(() => {});
      loopbackCtxRef.current = null;
      setIsTestingAudio(false);
      peersRef.current.forEach((_, id) => closePeer(id));
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      queuedSignalsRef.current = [];
    };
  }, [inRoom, closePeer]);

  // 2. Enforce mute + phase sleep lock on local mic track
  useEffect(() => {
    const shouldTransmit = !isMuted && !isDeafenedByPhase;
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = shouldTransmit;
    });
  }, [isMuted, isDeafenedByPhase, micStatus]);

  // 3. Process incoming WebRTC signals (buffered until micStatus is settled)
  const processSignal = useCallback(
    async ({ fromId, description, candidate }: IncomingVoiceSignal) => {
      const allowedSet = new Set(allowedKey ? allowedKey.split(',') : []);
      if (!allowedSet.has(fromId)) return;
      const entry = createPeer(fromId);

      if (description) {
        await entry.pc.setRemoteDescription(description);
        for (const c of entry.pendingCandidates) {
          await entry.pc.addIceCandidate(c).catch(() => {});
        }
        entry.pendingCandidates = [];

        if (description.type === 'offer') {
          const answer = await entry.pc.createAnswer();
          await entry.pc.setLocalDescription(answer);
          socket.emit('voice:signal', {
            targetId: fromId,
            description: { type: 'answer', sdp: answer.sdp ?? '' },
          });
        }
      } else if (candidate) {
        if (entry.pc.remoteDescription) {
          await entry.pc.addIceCandidate(candidate as RTCIceCandidateInit).catch(() => {});
        } else {
          entry.pendingCandidates.push(candidate as RTCIceCandidateInit);
        }
      }
    },
    [allowedKey, createPeer]
  );

  useEffect(() => {
    if (!inRoom) return;
    const onSignal = (sig: IncomingVoiceSignal) => {
      if (micStatus === 'pending') {
        queuedSignalsRef.current.push(sig);
        return;
      }
      void processSignal(sig);
    };

    socket.on('voice:signal', onSignal);
    return () => {
      socket.off('voice:signal', onSignal);
    };
  }, [inRoom, micStatus, processSignal]);

  // 4. Sync peer connections once micStatus is 'ready' or 'blocked'
  useEffect(() => {
    if (!inRoom || micStatus === 'pending') return;

    // Flush any offers/ICE candidates that arrived while getUserMedia was prompting
    if (queuedSignalsRef.current.length > 0) {
      const backlog = [...queuedSignalsRef.current];
      queuedSignalsRef.current = [];
      backlog.forEach((sig) => void processSignal(sig));
    }

    const targets = allowedKey ? allowedKey.split(',') : [];
    const allowedSet = new Set(targets);

    for (const existingId of Array.from(peersRef.current.keys())) {
      if (!allowedSet.has(existingId)) closePeer(existingId);
    }

    for (const peerId of targets) {
      if (peersRef.current.has(peerId)) continue;
      if (myId < peerId) {
        const entry = createPeer(peerId);
        void (async () => {
          const offer = await entry.pc.createOffer();
          await entry.pc.setLocalDescription(offer);
          socket.emit('voice:signal', {
            targetId: peerId,
            description: { type: 'offer', sdp: offer.sdp ?? '' },
          });
        })();
      }
    }
  }, [inRoom, micStatus, myId, allowedKey, createPeer, closePeer, processSignal]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    socket.emit('voice:toggleMute', next);
  };

  // Solo loopback echo test (plays your own voice back after 0.35s)
  const toggleTestAudio = async () => {
    if (isTestingAudio) {
      await loopbackCtxRef.current?.close().catch(() => {});
      loopbackCtxRef.current = null;
      setIsTestingAudio(false);
      return;
    }
    const stream = streamRef.current;
    if (!stream) {
      setVoiceNote('Allow mic access first');
      return;
    }
    const ctx = new AudioContext();
    const src = ctx.createMediaStreamSource(stream);
    const delay = ctx.createDelay();
    delay.delayTime.value = 0.35;
    src.connect(delay);
    delay.connect(ctx.destination);
    loopbackCtxRef.current = ctx;
    setIsTestingAudio(true);
  };

  return {
    isMuted,
    isSpeaking,
    voiceNote,
    connectedPeers,
    totalPeers: allowedIds.length,
    isTestingAudio,
    toggleMute,
    toggleTestAudio,
  };
}