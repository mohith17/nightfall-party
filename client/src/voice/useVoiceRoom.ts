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
          const shouldTransmit = !isMutedRef.current && !isDeafenedRef.current;
          await room.localParticipant.setMicrophoneEnabled(shouldTransmit, dspRef.current);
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
    };
  }, [inRoom, roomCode, myId, reconnectNonce, syncParticipantRoster, devices.applyAudioElementSettings, devices.refreshAudioDevices]);

  useEffect(() => {
    const room = roomRef.current;
    if (!room || !sfuConnected) return;
    const shouldTransmit = !isMuted && !isDeafenedByPhase;
    void room.localParticipant
      .setMicrophoneEnabled(shouldTransmit, devices.dspOptions)
      .then(() => {
        setVoiceHealth((prev: VoiceHealthStatus) =>
          prev === 'MIC_BLOCKED' || prev === 'MIC_BUSY' || prev === 'NO_MIC' ? 'HEALTHY' : prev
        );
      })
      .catch((err) => {
        if (shouldTransmit) setVoiceHealth(classifyMicError(err));
      });
  }, [isMuted, isDeafenedByPhase, sfuConnected, devices.dspOptions]);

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

  const reconnectVoice = () => {
    setIsReconnectingVoice(true);
    setVoiceNote('Resyncing...');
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