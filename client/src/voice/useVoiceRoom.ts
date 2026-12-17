import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LocalAudioTrack,
  LocalVideoTrack,
  Participant,
  RemoteParticipant,
  RemoteTrack,
  Room,
  RoomEvent,
  Track,
} from 'livekit-client';
import { VoiceHealthStatus } from '@nightfall/shared';
import { socket } from '../socket/socketClient';
import { useAudioDevices } from './useAudioDevices';

export type { AudioDeviceOption, VoiceDspOptions } from './useAudioDevices';

function classifyMicError(err: unknown): VoiceHealthStatus {
  const name = (err as { name?: string } | null)?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') return 'MIC_BLOCKED';
  if (name === 'NotReadableError' || name === 'TrackStartError') return 'MIC_BUSY';
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'NO_MIC';
  return 'MIC_BLOCKED';
}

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
  const [voiceHealth, setVoiceHealth] = useState<VoiceHealthStatus>('CONNECTING');
  const [sfuConnected, setSfuConnected] = useState(false);
  // Share LiveKit's active mic track with AudioKitModal so we don't open a 2nd mic stream
  const [localMicMediaTrack, setLocalMicMediaTrack] = useState<MediaStreamTrack | null>(null);
  const [isReconnectingVoice, setIsReconnectingVoice] = useState(false);
  const [isTestingAudio, setIsTestingAudio] = useState(false);
  const [reconnectNonce, setReconnectNonce] = useState(0);

  const roomRef = useRef<Room | null>(null);
  const isMutedRef = useRef(isMuted);
  const isDeafenedRef = useRef(isDeafenedByPhase);
  const isSpeakingRef = useRef(false);
  const loopbackCtxRef = useRef<AudioContext | null>(null);
  const loopbackStreamRef = useRef<MediaStream | null>(null);

  isMutedRef.current = isMuted;
  isDeafenedRef.current = isDeafenedByPhase;

  const devices = useAudioDevices(roomRef, sfuConnected, allowedSpeakerIds, myId);
  const dspRef = useRef(devices.dspOptions);
  dspRef.current = devices.dspOptions;

  useEffect(() => {
    if (inRoom) socket.emit('voice:reportHealth', voiceHealth);
  }, [inRoom, voiceHealth]);

  const syncParticipantRoster = useCallback(
    (room: Room | null) => {
      if (!room) return setConnectedVoiceIds([]);
      const ids = new Set<string>();
      if (room.state === 'connected') ids.add(myId);
      room.remoteParticipants.forEach((p) => ids.add(p.identity));
      setConnectedVoiceIds(Array.from(ids));
    },
    [myId]
  );

  const getLocalMicTrack = (room: Room): LocalAudioTrack | null => {
    const pub = Array.from(room.localParticipant.audioTrackPublications.values())[0];
    return (pub?.audioTrack as LocalAudioTrack | undefined) ?? null;
  };

  // Instant <5ms mic mute/unmute without tearing down hardware stream
  const applyInstantMicState = useCallback(
    async (room: Room, shouldTransmit: boolean) => {
      const existingTrack = getLocalMicTrack(room);
      if (existingTrack) {
        if (shouldTransmit) {
          if (existingTrack.isMuted) await existingTrack.unmute();
          socket.emit('voice:resync');
        } else if (!existingTrack.isMuted) {
          await existingTrack.mute();
        }
        setVoiceHealth((prev: VoiceHealthStatus) =>
          prev === 'MIC_BLOCKED' || prev === 'MIC_BUSY' || prev === 'NO_MIC' ? 'HEALTHY' : prev
        );
        return;
      }

      if (shouldTransmit) {
        await room.localParticipant.setMicrophoneEnabled(true, dspRef.current);
        socket.emit('voice:trackPublished');
        setVoiceNote('Voice Live');
        setVoiceHealth('HEALTHY');
      }
    },
    []
  );

  const unlockAudioPlayback = useCallback(() => {
    const room = roomRef.current;
    if (room && !room.canPlaybackAudio) void room.startAudio().catch(() => {});
    document.querySelectorAll<HTMLAudioElement>('audio[data-lk-peer]').forEach((el) => {
      if (el.paused) void el.play().catch(() => {});
    });
    if (voiceHealth === 'AUTOPLAY_BLOCKED') {
      setVoiceHealth('HEALTHY');
      setVoiceNote('Voice Live');
    }
  }, [voiceHealth]);

  useEffect(() => {
    window.addEventListener('pointerdown', unlockAudioPlayback);
    return () => window.removeEventListener('pointerdown', unlockAudioPlayback);
  }, [unlockAudioPlayback]);

  useEffect(() => {
    if (!inRoom) return;
    const id = window.setInterval(() => {
      if (isSpeakingRef.current) socket.emit('voice:reportSpeaking', 4000);
    }, 4000);
    return () => window.clearInterval(id);
  }, [inRoom]);

  useEffect(() => {
    if (!inRoom || !roomCode) return;
    let disposed = false;
    setVoiceHealth('CONNECTING');

    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;

    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, _pub, participant: RemoteParticipant) => {
      if (track.kind === Track.Kind.Audio) {
        document.querySelectorAll(`audio[data-lk-peer="${participant.identity}"]`).forEach((n) => n.remove());
        const el = track.attach() as HTMLAudioElement;
        el.autoplay = true;
        el.setAttribute('playsinline', 'true');
        el.dataset.lkPeer = participant.identity;
        devices.applyAudioElementSettings(el, participant.identity);
        document.body.appendChild(el);
        void el.play().catch(() => {
          setVoiceNote('Tap screen for audio');
          setVoiceHealth('AUTOPLAY_BLOCKED');
        });
        syncParticipantRoster(room);
      } else if (track.kind === Track.Kind.Video) {
        setVideoTrackMap((prev) => ({ ...prev, [participant.identity]: track }));
      }
    });

    room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack, _pub, participant: RemoteParticipant) => {
      track.detach().forEach((el) => el.remove());
      if (track.kind === Track.Kind.Video) {
        setVideoTrackMap((prev) => {
          const next = { ...prev };
          delete next[participant.identity];
          return next;
        });
      }
    });

    room.on(RoomEvent.LocalTrackPublished, (pub) => {
      if (pub.kind === Track.Kind.Video && pub.videoTrack) {
        setVideoTrackMap((prev) => ({ ...prev, [myId]: pub.videoTrack as LocalVideoTrack }));
      }
      if (pub.kind === Track.Kind.Audio && pub.audioTrack) {
        setLocalMicMediaTrack(pub.audioTrack.mediaStreamTrack);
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
      const meTalking = activeIds.includes(myId) && !isMutedRef.current && !isDeafenedRef.current;
      isSpeakingRef.current = meTalking;
      setIsSpeaking(meTalking);
    });

    room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
      if (room.canPlaybackAudio) {
        setVoiceNote('Voice Live');
        setVoiceHealth((prev: VoiceHealthStatus) => (prev === 'AUTOPLAY_BLOCKED' ? 'HEALTHY' : prev));
      } else {
        setVoiceNote('Tap screen for audio');
        setVoiceHealth('AUTOPLAY_BLOCKED');
      }
    });

    room.on(RoomEvent.Reconnecting, () => {
      setVoiceNote('Reconnecting...');
      setVoiceHealth('CONNECTING');
    });
    room.on(RoomEvent.Reconnected, () => {
      setVoiceNote('Voice Live');
      setVoiceHealth('HEALTHY');
      syncParticipantRoster(room);
    });
    room.on(RoomEvent.Disconnected, () => {
      setSfuConnected(false);
      setConnectedVoiceIds([]);
      setVideoTrackMap({});
      setVoiceNote('Voice offline');
      setVoiceHealth('SFU_FAILED');
      setLocalMicMediaTrack(null);
    });

    socket.emit('voice:getToken', async (res) => {
      if (disposed) return;
      if (!res.ok || !res.url || !res.token) {
        setVoiceNote(res.error ?? 'Voice token missing');
        setVoiceHealth('SFU_FAILED');
        setIsReconnectingVoice(false);
        return;
      }

      try {
        await room.connect(res.url, res.token, { autoSubscribe: true });
        if (disposed) return void room.disconnect();

        setSfuConnected(true);
        setIsReconnectingVoice(false);
        syncParticipantRoster(room);
        await room.startAudio().catch(() => {});

        try {
          // Publish mic track ONCE so phase transitions toggle instant mute/unmute with zero lag
          await room.localParticipant.setMicrophoneEnabled(true, dspRef.current);
          const shouldTransmit = !isMutedRef.current && !isDeafenedRef.current;
          await applyInstantMicState(room, shouldTransmit);
          setVoiceNote('Voice Live');
          setVoiceHealth('HEALTHY');
          void devices.refreshAudioDevices();
        } catch (micErr) {
          setVoiceNote('Listen Only');
          setVoiceHealth(classifyMicError(micErr));
        }

        socket.emit('voice:trackPublished');
      } catch {
        if (!disposed) {
          setVoiceNote('Voice failed');
          setVoiceHealth('SFU_FAILED');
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
      setLocalMicMediaTrack(null);
    };
  }, [inRoom, roomCode, myId, reconnectNonce, syncParticipantRoster, applyInstantMicState, devices.applyAudioElementSettings, devices.refreshAudioDevices]);

  useEffect(() => {
    const room = roomRef.current;
    if (!room || !sfuConnected) return;
    const shouldTransmit = !isMuted && !isDeafenedByPhase;
    if (!shouldTransmit) {
      isSpeakingRef.current = false;
      setIsSpeaking(false);
    }
    void applyInstantMicState(room, shouldTransmit).catch((err) => {
      if (shouldTransmit) setVoiceHealth(classifyMicError(err));
    });
  }, [isMuted, isDeafenedByPhase, sfuConnected, applyInstantMicState]);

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
        if (shouldShowCam) setIsCamOn(false);
      });
  }, [isCamOn, isNightPhase, sfuConnected, myId]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    socket.emit('voice:toggleMute', next);
  };

  const toggleCam = () => {
    if (!isNightPhase) setIsCamOn((prev) => !prev);
  };

  // Fast in-place Resync: rebinds all peer audio + SFU permissions + mic track without disconnecting LiveKit
  const reconnectVoice = () => {
    const room = roomRef.current;
    if (room && room.state === 'connected') {
      setIsReconnectingVoice(true);
      setVoiceNote('Syncing audio...');
      void room.startAudio().catch(() => {});
      document.querySelectorAll<HTMLAudioElement>('audio[data-lk-peer]').forEach((el) => {
        devices.applyAudioElementSettings(el, el.dataset.lkPeer ?? '');
        if (el.paused) void el.play().catch(() => {});
      });
      const shouldTransmit = !isMutedRef.current && !isDeafenedRef.current;
      void applyInstantMicState(room, shouldTransmit)
        .then(() => {
          socket.emit('voice:resync');
          syncParticipantRoster(room);
          setVoiceNote('Voice Live');
          setVoiceHealth('HEALTHY');
        })
        .catch((err) => setVoiceHealth(classifyMicError(err)))
        .finally(() => {
          window.setTimeout(() => setIsReconnectingVoice(false), 350);
        });
      return;
    }

    setIsReconnectingVoice(true);
    setVoiceNote('Reconnecting...');
    setVoiceHealth('CONNECTING');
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
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: devices.selectedInputId ? { deviceId: { exact: devices.selectedInputId } } : true,
      });
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(stream);
      const delay = ctx.createDelay();
      delay.delayTime.value = 0.35;
      src.connect(delay);
      delay.connect(ctx.destination);
      loopbackCtxRef.current = ctx;
      loopbackStreamRef.current = stream;
      setIsTestingAudio(true);
    } catch (err) {
      setVoiceNote('Allow mic first');
      setVoiceHealth(classifyMicError(err));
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
    voiceHealth,
    sfuConnected,
    localMicMediaTrack,
    isReconnectingVoice,
    isTestingAudio,
    ...devices,
    unlockAudioPlayback,
    toggleMute,
    toggleCam,
    reconnectVoice,
    toggleTestAudio,
  };
}