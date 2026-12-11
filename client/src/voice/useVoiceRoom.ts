import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Participant,
  RemoteParticipant,
  RemoteTrack,
  Room,
  RoomEvent,
  Track,
} from 'livekit-client';
import { socket } from '../socket/socketClient';

export function useVoiceRoom(
  inRoom: boolean,
  roomCode: string,
  myId: string,
  allowedSpeakerIds: string[],
  isDeafenedByPhase: boolean
) {
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingIds, setSpeakingIds] = useState<string[]>([]);
  const [connectedVoiceIds, setConnectedVoiceIds] = useState<string[]>([]);
  const [voiceNote, setVoiceNote] = useState('Connecting...');
  const [sfuConnected, setSfuConnected] = useState(false);
  const [isReconnectingVoice, setIsReconnectingVoice] = useState(false);
  const [isTestingAudio, setIsTestingAudio] = useState(false);
  const [reconnectNonce, setReconnectNonce] = useState(0);

  const roomRef = useRef<Room | null>(null);
  const allowedSetRef = useRef<Set<string>>(new Set());
  const isMutedRef = useRef(isMuted);
  const isDeafenedRef = useRef(isDeafenedByPhase);
  const isSpeakingRef = useRef(false);
  const loopbackCtxRef = useRef<AudioContext | null>(null);
  const loopbackStreamRef = useRef<MediaStream | null>(null);

  isMutedRef.current = isMuted;
  isDeafenedRef.current = isDeafenedByPhase;

  const allowedKey = Array.from(new Set(allowedSpeakerIds.filter((id) => id && id !== myId)))
    .sort()
    .join(',');

  const syncParticipantRoster = useCallback(
    (room: Room | null) => {
      if (!room) {
        setConnectedVoiceIds([]);
        return;
      }
      const ids = new Set<string>();
      if (room.state === 'connected') ids.add(myId);
      room.remoteParticipants.forEach((p) => ids.add(p.identity));
      setConnectedVoiceIds(Array.from(ids));
    },
    [myId]
  );

  // Silent soft resync: re-attaches missing/paused tracks, refreshes permissions & local mic lock
  const performSoftResync = useCallback(() => {
    const room = roomRef.current;
    socket.emit('voice:resync');
    if (!room || room.state !== 'connected') return;

    void room.startAudio().catch(() => {});

    room.remoteParticipants.forEach((participant) => {
      participant.audioTrackPublications.forEach((pub) => {
        const track = pub.track;
        if (!track || track.kind !== Track.Kind.Audio) return;
        const existingEl = document.querySelector<HTMLAudioElement>(
          `audio[data-lk-peer="${participant.identity}"]`
        );
        if (!existingEl) {
          const el = track.attach() as HTMLAudioElement;
          el.autoplay = true;
          el.setAttribute('playsinline', 'true');
          el.dataset.lkPeer = participant.identity;
          el.muted = !allowedSetRef.current.has(participant.identity);
          document.body.appendChild(el);
          void el.play().catch(() => {});
        } else {
          existingEl.muted = !allowedSetRef.current.has(participant.identity);
          if (existingEl.paused) void existingEl.play().catch(() => {});
        }
      });
    });

    const shouldTransmit = !isMutedRef.current && !isDeafenedRef.current;
    void room.localParticipant.setMicrophoneEnabled(shouldTransmit).catch(() => {});
    syncParticipantRoster(room);
  }, [syncParticipantRoster]);

  // Sync audio element mute states immediately when phase permissions change
  useEffect(() => {
    const nextSet = new Set(allowedKey ? allowedKey.split(',') : []);
    allowedSetRef.current = nextSet;

    document.querySelectorAll<HTMLAudioElement>('audio[data-lk-peer]').forEach((el) => {
      const peerId = el.dataset.lkPeer ?? '';
      el.muted = !nextSet.has(peerId);
      if (el.paused) void el.play().catch(() => {});
    });
  }, [allowedKey]);

  // Listen for server auto-resync triggers (Morning/Night, join, leave, game start/end)
  useEffect(() => {
    if (!inRoom) return;
    let t1: number | undefined;
    let t2: number | undefined;

    const onAutoResync = () => {
      performSoftResync();
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      t1 = window.setTimeout(performSoftResync, 1200);
      t2 = window.setTimeout(performSoftResync, 3000);
    };

    socket.on('voice:autoResync', onAutoResync);
    return () => {
      socket.off('voice:autoResync', onAutoResync);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [inRoom, performSoftResync]);

  // Unlock browser audio playback on any tap/click
  useEffect(() => {
    const unlock = () => {
      const room = roomRef.current;
      if (room && !room.canPlaybackAudio) {
        void room.startAudio().catch(() => {});
      }
      document.querySelectorAll<HTMLAudioElement>('audio[data-lk-peer]').forEach((el) => {
        if (el.paused) void el.play().catch(() => {});
      });
    };
    window.addEventListener('pointerdown', unlock);
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  // Report speaking time every 4 seconds for Certified Yapper post-game award
  useEffect(() => {
    if (!inRoom) return;
    const id = window.setInterval(() => {
      if (isSpeakingRef.current) {
        socket.emit('voice:reportSpeaking', 4000);
      }
    }, 4000);
    return () => window.clearInterval(id);
  }, [inRoom]);

  // Connect to LiveKit Cloud SFU (and re-run when manual reconnectNonce increments)
  useEffect(() => {
    if (!inRoom || !roomCode) return;
    let disposed = false;

    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
    });
    roomRef.current = room;

    room.on(
      RoomEvent.TrackSubscribed,
      (track: RemoteTrack, _pub, participant: RemoteParticipant) => {
        if (track.kind !== Track.Kind.Audio) return;
        document.querySelectorAll(`audio[data-lk-peer="${participant.identity}"]`).forEach((n) => n.remove());
        const el = track.attach() as HTMLAudioElement;
        el.autoplay = true;
        el.setAttribute('playsinline', 'true');
        el.dataset.lkPeer = participant.identity;
        el.muted = !allowedSetRef.current.has(participant.identity);
        document.body.appendChild(el);
        void el.play().catch(() => {
          setVoiceNote('Tap screen for audio');
        });
        syncParticipantRoster(room);
      }
    );

    room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
      track.detach().forEach((el) => el.remove());
    });

    room.on(RoomEvent.ParticipantConnected, () => {
      syncParticipantRoster(room);
      performSoftResync();
    });
    room.on(RoomEvent.ParticipantDisconnected, (p: RemoteParticipant) => {
      document.querySelectorAll(`audio[data-lk-peer="${p.identity}"]`).forEach((n) => n.remove());
      syncParticipantRoster(room);
    });

    room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
      const activeIds = speakers.map((s) => s.identity);
      setSpeakingIds(activeIds);
      const meTalking = activeIds.includes(myId);
      isSpeakingRef.current = meTalking;
      setIsSpeaking(meTalking);
    });

    room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
      setVoiceNote(room.canPlaybackAudio ? 'Voice Live' : 'Tap screen for audio');
    });

    room.on(RoomEvent.Reconnecting, () => setVoiceNote('Reconnecting...'));
    room.on(RoomEvent.Reconnected, () => {
      setVoiceNote('Voice Live');
      performSoftResync();
    });
    room.on(RoomEvent.Disconnected, () => {
      setSfuConnected(false);
      setConnectedVoiceIds([]);
      setVoiceNote('Voice offline');
    });

    socket.emit('voice:getToken', async (res) => {
      if (disposed) return;
      if (!res.ok || !res.url || !res.token) {
        setVoiceNote(res.error ?? 'Voice token missing');
        setIsReconnectingVoice(false);
        return;
      }

      try {
        await room.connect(res.url, res.token, { autoSubscribe: false });
        if (disposed) {
          await room.disconnect();
          return;
        }

        setSfuConnected(true);
        setIsReconnectingVoice(false);
        syncParticipantRoster(room);
        await room.startAudio().catch(() => {});

        try {
          const shouldTransmit = !isMutedRef.current && !isDeafenedRef.current;
          await room.localParticipant.setMicrophoneEnabled(shouldTransmit);
          setVoiceNote('Voice Live');
        } catch {
          setVoiceNote('Listen Only');
        }

        socket.emit('voice:trackPublished');
      } catch {
        if (!disposed) {
          setVoiceNote('Voice failed');
          setIsReconnectingVoice(false);
        }
      }
    });

    return () => {
      disposed = true;
      void loopbackCtxRef.current?.close().catch(() => {});
      loopbackCtxRef.current = null;
      loopbackStreamRef.current?.getTracks().forEach((t) => t.stop());
      loopbackStreamRef.current = null;
      setIsTestingAudio(false);
      document.querySelectorAll('audio[data-lk-peer]').forEach((el) => el.remove());
      void room.disconnect();
      roomRef.current = null;
      setSfuConnected(false);
      setConnectedVoiceIds([]);
    };
  }, [inRoom, roomCode, myId, reconnectNonce, syncParticipantRoster, performSoftResync]);

  // Enforce manual mute & phase sleep lock
  useEffect(() => {
    const room = roomRef.current;
    if (!room || !sfuConnected) return;
    const shouldTransmit = !isMuted && !isDeafenedByPhase;
    void room.localParticipant.setMicrophoneEnabled(shouldTransmit).catch(() => {});
  }, [isMuted, isDeafenedByPhase, sfuConnected]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    socket.emit('voice:toggleMute', next);
  };

  const reconnectVoice = () => {
    setIsReconnectingVoice(true);
    setVoiceNote('Resyncing...');
    socket.emit('voice:resync');
    setReconnectNonce((n) => n + 1);
  };

  const toggleTestAudio = async () => {
    if (isTestingAudio) {
      await loopbackCtxRef.current?.close().catch(() => {});
      loopbackCtxRef.current = null;
      loopbackStreamRef.current?.getTracks().forEach((t) => t.stop());
      loopbackStreamRef.current = null;
      setIsTestingAudio(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const delay = ctx.createDelay();
      delay.delayTime.value = 0.35;
      src.connect(delay);
      delay.connect(ctx.destination);
      loopbackCtxRef.current = ctx;
      loopbackStreamRef.current = stream;
      setIsTestingAudio(true);
    } catch {
      setVoiceNote('Allow mic first');
    }
  };

  return {
    isMuted,
    isSpeaking,
    speakingIds,
    connectedVoiceIds,
    voiceNote,
    sfuConnected,
    isReconnectingVoice,
    isTestingAudio,
    toggleMute,
    reconnectVoice,
    toggleTestAudio,
  };
}