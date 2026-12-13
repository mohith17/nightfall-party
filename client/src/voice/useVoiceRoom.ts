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

export interface AudioDeviceOption {
  deviceId: string;
  label: string;
}

export interface VoiceDspOptions {
  noiseSuppression: boolean;
  echoCancellation: boolean;
  autoGainControl: boolean;
}

function loadStoredPeerVolumes(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem('nightfall_peer_volumes');
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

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
  const [sfuConnected, setSfuConnected] = useState(false);
  const [isReconnectingVoice, setIsReconnectingVoice] = useState(false);
  const [isTestingAudio, setIsTestingAudio] = useState(false);
  const [reconnectNonce, setReconnectNonce] = useState(0);

  // Audio Kit & Device Controls
  const [voiceHealth, setVoiceHealth] = useState<VoiceHealthStatus>('CONNECTING');
  const [inputDevices, setInputDevices] = useState<AudioDeviceOption[]>([]);
  const [outputDevices, setOutputDevices] = useState<AudioDeviceOption[]>([]);
  const [selectedInputId, setSelectedInputId] = useState<string>('');
  const [selectedOutputId, setSelectedOutputId] = useState<string>('');
  const [peerVolumes, setPeerVolumes] = useState<Record<string, number>>(loadStoredPeerVolumes);
  const [dspOptions, setDspOptions] = useState<VoiceDspOptions>({
    noiseSuppression: true,
    echoCancellation: true,
    autoGainControl: true,
  });

  const roomRef = useRef<Room | null>(null);
  const allowedSetRef = useRef<Set<string>>(new Set());
  const peerVolumesRef = useRef<Record<string, number>>(peerVolumes);
  const selectedOutputRef = useRef<string>(selectedOutputId);
  const dspRef = useRef<VoiceDspOptions>(dspOptions);
  const isMutedRef = useRef(isMuted);
  const isDeafenedRef = useRef(isDeafenedByPhase);
  const isCamOnRef = useRef(isCamOn);
  const isNightRef = useRef(isNightPhase);
  const isSpeakingRef = useRef(false);
  const loopbackCtxRef = useRef<AudioContext | null>(null);
  const loopbackStreamRef = useRef<MediaStream | null>(null);

  peerVolumesRef.current = peerVolumes;
  selectedOutputRef.current = selectedOutputId;
  dspRef.current = dspOptions;
  isMutedRef.current = isMuted;
  isDeafenedRef.current = isDeafenedByPhase;
  isCamOnRef.current = isCamOn;
  isNightRef.current = isNightPhase;

  const allowedKey = Array.from(new Set(allowedSpeakerIds.filter((id) => id && id !== myId)))
    .sort()
    .join(',');

  const applyAudioElementSettings = useCallback((el: HTMLAudioElement, peerId: string) => {
    el.muted = !allowedSetRef.current.has(peerId);
    const volPercent = peerVolumesRef.current[peerId] ?? 100;
    el.volume = Math.min(1, Math.max(0, volPercent / 100));

    const sinkId = selectedOutputRef.current;
    const sinkEl = el as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
    if (sinkId && typeof sinkEl.setSinkId === 'function') {
      void sinkEl.setSinkId(sinkId).catch(() => {});
    }
  }, []);

  const refreshAudioDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const mics = all
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${idx + 1}`,
        }));
      const speakers = all
        .filter((d) => d.kind === 'audiooutput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Speaker ${idx + 1}`,
        }));
      setInputDevices(mics);
      setOutputDevices(speakers);
    } catch {
      // Ignore enumerate error before mic permission
    }
  }, []);

  useEffect(() => {
    void refreshAudioDevices();
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
    if (!md?.addEventListener) return;
    const handler = () => void refreshAudioDevices();
    md.addEventListener('devicechange', handler);
    return () => md.removeEventListener('devicechange', handler);
  }, [refreshAudioDevices]);

  // Sync voiceHealth status to server so everyone sees accurate dot diagnostics
  useEffect(() => {
    if (!inRoom) return;
    socket.emit('voice:reportHealth', voiceHealth);
  }, [inRoom, voiceHealth]);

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

  useEffect(() => {
    const nextSet = new Set(allowedKey ? allowedKey.split(',') : []);
    allowedSetRef.current = nextSet;

    document.querySelectorAll<HTMLAudioElement>('audio[data-lk-peer]').forEach((el) => {
      const peerId = el.dataset.lkPeer ?? '';
      applyAudioElementSettings(el, peerId);
      if (el.paused) void el.play().catch(() => {});
    });
  }, [allowedKey, peerVolumes, selectedOutputId, applyAudioElementSettings]);

  const unlockAudioPlayback = useCallback(() => {
    const room = roomRef.current;
    if (room && !room.canPlaybackAudio) {
      void room.startAudio().catch(() => {});
    }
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
      if (isSpeakingRef.current) {
        socket.emit('voice:reportSpeaking', 4000);
      }
    }, 4000);
    return () => window.clearInterval(id);
  }, [inRoom]);

  useEffect(() => {
    if (!inRoom || !roomCode) return;
    let disposed = false;
    setVoiceHealth('CONNECTING');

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
          applyAudioElementSettings(el, participant.identity);
          document.body.appendChild(el);
          void el.play().catch(() => {
            setVoiceNote('Tap screen for audio');
            setVoiceHealth('AUTOPLAY_BLOCKED');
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
      if (room.canPlaybackAudio) {
        setVoiceNote('Voice Live');
        setVoiceHealth((prev) => (prev === 'AUTOPLAY_BLOCKED' ? 'HEALTHY' : prev));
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
          await room.localParticipant.setMicrophoneEnabled(shouldTransmit, dspRef.current);
          setVoiceNote('Voice Live');
          setVoiceHealth('HEALTHY');
          void refreshAudioDevices();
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
  }, [inRoom, roomCode, myId, reconnectNonce, syncParticipantRoster, applyAudioElementSettings, refreshAudioDevices]);

  useEffect(() => {
    const room = roomRef.current;
    if (!room || !sfuConnected) return;
    const shouldTransmit = !isMuted && !isDeafenedByPhase;
    void room.localParticipant
      .setMicrophoneEnabled(shouldTransmit, dspOptions)
      .then(() => {
        setVoiceHealth((prev) =>
          prev === 'MIC_BLOCKED' || prev === 'MIC_BUSY' || prev === 'NO_MIC' ? 'HEALTHY' : prev
        );
      })
      .catch((err) => {
        if (shouldTransmit) setVoiceHealth(classifyMicError(err));
      });
  }, [isMuted, isDeafenedByPhase, sfuConnected, dspOptions]);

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
    if (isNightPhase) return;
    setIsCamOn((prev) => !prev);
  };

  const reconnectVoice = () => {
    setIsReconnectingVoice(true);
    setVoiceNote('Resyncing...');
    setVoiceHealth('CONNECTING');
    socket.emit('voice:resync');
    setReconnectNonce((n) => n + 1);
  };

  const selectInputDevice = async (deviceId: string) => {
    setSelectedInputId(deviceId);
    const room = roomRef.current;
    if (room && sfuConnected) {
      await room.switchActiveDevice('audioinput', deviceId).catch(() => {});
    }
  };

  const selectOutputDevice = async (deviceId: string) => {
    setSelectedOutputId(deviceId);
    const room = roomRef.current;
    if (room && sfuConnected) {
      await room.switchActiveDevice('audiooutput', deviceId).catch(() => {});
    }
  };

  const setPeerVolume = (peerId: string, volumePercent: number) => {
    const clamped = Math.min(100, Math.max(0, Math.round(volumePercent)));
    setPeerVolumes((prev) => {
      const next = { ...prev, [peerId]: clamped };
      if (typeof window !== 'undefined') {
        localStorage.setItem('nightfall_peer_volumes', JSON.stringify(next));
      }
      return next;
    });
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
        audio: selectedInputId ? { deviceId: { exact: selectedInputId } } : true,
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
    inputDevices,
    outputDevices,
    selectedInputId,
    selectedOutputId,
    peerVolumes,
    dspOptions,
    setDspOptions,
    selectInputDevice,
    selectOutputDevice,
    setPeerVolume,
    unlockAudioPlayback,
    toggleMute,
    toggleCam,
    reconnectVoice,
    toggleTestAudio,
  };
}