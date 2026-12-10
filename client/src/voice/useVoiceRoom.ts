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
}

type PeerMap = Map<string, PeerEntry>;

export function useVoiceRoom(
  inRoom: boolean,
  myId: string,
  allowedSpeakerIds: string[],
  isDeafenedByPhase: boolean
) {
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState('Connecting mic...');
  const [micReady, setMicReady] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<PeerMap>(new Map());
  const allowedKey = Array.from(new Set(allowedSpeakerIds.filter((id) => id && id !== myId)))
    .sort()
    .join(',');

  const closePeer = useCallback((peerId: string) => {
    const entry = peersRef.current.get(peerId);
    if (!entry) return;
    entry.pc.close();
    entry.audio.srcObject = null;
    peersRef.current.delete(peerId);
  }, []);

  const createPeer = useCallback(
    (peerId: string): PeerEntry => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const audio = new Audio();
      audio.autoplay = true;
      const entry: PeerEntry = { pc, audio, pendingCandidates: [] };
      peersRef.current.set(peerId, entry);

      streamRef.current?.getTracks().forEach((track) => {
        if (streamRef.current) pc.addTrack(track, streamRef.current);
      });

      pc.ontrack = (ev) => {
        audio.srcObject = ev.streams[0];
        void audio.play().catch(() => {});
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          socket.emit('voice:signal', {
            targetId: peerId,
            candidate: ev.candidate.toJSON() as Record<string, unknown>,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          closePeer(peerId);
        }
      };

      return entry;
    },
    [closePeer]
  );

  // 1. Capture microphone once upon joining a room
  useEffect(() => {
    if (!inRoom) return;
    let cancelled = false;
    let meterId: ReturnType<typeof setInterval> | null = null;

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
        setMicReady(true);
        setVoiceNote('P2P Voice Live');

        const audioCtx = new AudioContext();
        const analyser = audioCtx.createAnalyser();
        audioCtx.createMediaStreamSource(stream).connect(analyser);
        const bins = new Uint8Array(analyser.frequencyBinCount);
        meterId = setInterval(() => {
          analyser.getByteFrequencyData(bins);
          const avg = bins.reduce((a, b) => a + b, 0) / bins.length;
          const trackEnabled = Boolean(stream.getAudioTracks()[0]?.enabled);
          setIsSpeaking(avg > 18 && trackEnabled);
        }, 120);
      } catch {
        setVoiceNote('Mic blocked — listen only');
      }
    }

    void initMic();
    return () => {
      cancelled = true;
      if (meterId) clearInterval(meterId);
      peersRef.current.forEach((_, id) => closePeer(id));
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setMicReady(false);
    };
  }, [inRoom, closePeer]);

  // 2. Enforce mute + phase sleep lock on local mic track
  useEffect(() => {
    const shouldTransmit = !isMuted && !isDeafenedByPhase;
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = shouldTransmit;
    });
  }, [isMuted, isDeafenedByPhase]);

  // 3. Sync active peer connections whenever phase voice matrix changes
  useEffect(() => {
    if (!inRoom) return;
    const allowedIds = allowedKey ? allowedKey.split(',') : [];
    const allowedSet = new Set(allowedIds);

    for (const existingId of Array.from(peersRef.current.keys())) {
      if (!allowedSet.has(existingId)) closePeer(existingId);
    }

    for (const peerId of allowedIds) {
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
  }, [inRoom, myId, allowedKey, micReady, createPeer, closePeer]);

  // 4. Handle incoming WebRTC offers, answers & ICE candidates
  useEffect(() => {
    if (!inRoom) return;
    const allowedSet = new Set(allowedKey ? allowedKey.split(',') : []);

    const onSignal = async ({ fromId, description, candidate }: IncomingVoiceSignal) => {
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
    };

    socket.on('voice:signal', onSignal);
    return () => {
      socket.off('voice:signal', onSignal);
    };
  }, [inRoom, allowedKey, createPeer]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    socket.emit('voice:toggleMute', next);
  };

  return { isMuted, isSpeaking, voiceNote, toggleMute };
}