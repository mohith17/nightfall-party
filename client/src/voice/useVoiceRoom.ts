import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LocalVideoTrack,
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
  isDeafenedByPhase: boolean,
  isNightPhase: boolean
) {
  const [isMuted, setIsMuted] = useState(false);
  const [isCamOn, setIsCamOn] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingIds, setSpeakingIds] = useState<string[]>([]);
  const [connectedVoiceIds, setConnectedVoiceIds] = useState<string[]>([]);
  const [videoTrackMap, setVideoTrackMap] = useState<Record<string, Track>>({});
  const [voiceNote, setVoiceNote] = useState('Connecting...');
  const [sfuConnected, setSfuConnected] = useState(false);
  const [isReconnectingVoice, setIsReconnectingVoice] = useState(false);
  const [isTestingAudio, setIsTestingAudio] = useState(false);
  const [reconnectNonce, setReconnectNonce] = useState(0);

  const roomRef = useRef<Room | null>(null);
  const allowedSetRef = useRef<Set<string>>(new Set());
  const isMutedRef = useRef(isMuted);
  const isDeafenedRef = useRef(isDeafenedByPhase);
  const isCamOnRef = useRef(isCamOn);
  const isNightRef = useRef(isNightPhase);
  const isSpeakingRef = useRef(false);
  const loopbackCtxRef = useRef<AudioContext | null>(null);
  const loopbackStreamRef = useRef<MediaStream | null>(null);

  isMutedRef.current = isMuted;
  isDeafenedRef.current = isDeafenedByPhase;
  isCamOnRef.current = isCamOn;
  isNightRef.current = isNightPhase;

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

  // Instant 0ms local mute/unmute when Day/Night phase permissions update
  useEffect(() => {
    const nextSet = new Set(allowedKey ? allowedKey.split(',') : []);
    allowedSetRef.current = nextSet;

    document.querySelectorAll<HTMLAudioElement>('audio[data-lk-peer]').forEach((el) => {
      const peerId = el.dataset.lkPeer ?? '';
      el.muted = !nextSet.has(peerId);
      if (el.paused) void el.play().catch(() => {});
    });
  }, [allowedKey]);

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

  // Report speaking time every 4 seconds
  useEffect(() => {
    if (!inRoom) return;
    const id = window.setInterval(() => {
      if (isSpeakingRef.current) {
        socket.emit('voice:reportSpeaking', 4000);
      }
    }, 4000);
    return () => window.clearInterval(id);
  }, [inRoom]);

  // Connect to LiveKit Cloud SFU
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
        if (track.kind === Track.Kind.Audio) {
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
        } else if (track.kind === Track.Kind.Video) {
          setVideoTrackMap((prev) => ({ ...prev, [participant.identity]: track }));
        }
      }
    );

    room.on(
      RoomEvent.TrackUnsubscribed,
      (track: RemoteTrack, _pub, participant: RemoteParticipant) => {
        track.detach().forEach((el) => el.remove());
        if (track.kind === Track.Kind.Video) {
          setVideoTrackMap((prev) => {
            const next = { ...prev };
            delete next[participant.identity];
            return next;
          });
        }
      }
    );

    room.on(RoomEvent.LocalTrackPublished, (pub) => {
      if (pub.kind === Track.Kind.Video && pub.videoTrack) {
        setVideoTrackMap((prev) => ({ ...prev, [myId]: pub.videoTrack as LocalVideoTrack }));
      }
    });

    room.on(RoomEvent.LocalTrackUnpublished, (pub) => {
      if (pub.kind === Track.Kind.Video) {
        setVideoTrackMap((prev) => {
          const next = { ...prev };
          delete next[myId];
          return next;
        });
      }
    });

    room.on(RoomEvent.ParticipantConnected, () => syncParticipantRoster(room));
    room.on(RoomEvent.ParticipantDisconnected, (p: RemoteParticipant) => {
      document.querySelectorAll(`audio[data-lk-peer="${p.identity}"]`).forEach((n) => n.remove());
      setVideoTrackMap((prev) => {
        const next = { ...prev };
        delete next[p.identity];
        return next;
      });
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
      syncParticipantRoster(room);
    });
    room.on(RoomEvent.Disconnected, () => {
      setSfuConnected(false);
      setConnectedVoiceIds([]);
      setVideoTrackMap({});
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
        await room.connect(res.url, res.token, { autoSubscribe: true });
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

        if (isCamOnRef.current && !isNightRef.current) {
          await room.localParticipant.setCameraEnabled(true).catch(() => {});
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
      setVideoTrackMap({});
    };
  }, [inRoom, roomCode, myId, reconnectNonce, syncParticipantRoster]);

  // Enforce manual mute & phase sleep lock on Mic
  useEffect(() => {
    const room = roomRef.current;
    if (!room || !sfuConnected) return;
    const shouldTransmit = !isMuted && !isDeafenedByPhase;
    void room.localParticipant.setMicrophoneEnabled(shouldTransmit).catch(() => {});
  }, [isMuted, isDeafenedByPhase, sfuConnected]);

  // Enforce opt-in Cam & auto-cutoff when Night falls
  useEffect(() => {
    const room = roomRef.current;
    if (!room || !sfuConnected) return;
    const shouldShowCam = isCamOn && !isNightPhase;
    void room.localParticipant
      .setCameraEnabled(shouldShowCam)
      .then(() => {
        if (shouldShowCam && room.localParticipant.videoTrackPublications.size > 0) {
          const firstPub = Array.from(room.localParticipant.videoTrackPublications.values())[0];
          if (firstPub?.videoTrack) {
            setVideoTrackMap((prev) => ({ ...prev, [myId]: firstPub.videoTrack as LocalVideoTrack }));
          }
        } else {
          setVideoTrackMap((prev) => {
            const next = { ...prev };
            delete next[myId];
            return next;
          });
        }
      })
      .catch(() => {
        if (shouldShowCam) {
          setIsCamOn(false);
          setVoiceNote('Allow camera access');
        }
      });
  }, [isCamOn, isNightPhase, sfuConnected, myId]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    socket.emit('voice:toggleMute', next);
  };

  const toggleCam = () => {
    if (isNightPhase) return;
    setIsCamOn((prev) => !prev);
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
    isCamOn,
    isSpeaking,
    speakingIds,
    connectedVoiceIds,
    videoTrackMap,
    voiceNote,
    sfuConnected,
    isReconnectingVoice,
    isTestingAudio,
    toggleMute,
    toggleCam,
    reconnectVoice,
    toggleTestAudio,
  };
}