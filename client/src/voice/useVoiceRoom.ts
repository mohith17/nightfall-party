import { useEffect, useRef, useState } from 'react';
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
  const [voiceNote, setVoiceNote] = useState('Connecting SFU...');
  const [sfuConnected, setSfuConnected] = useState(false);
  const [isTestingAudio, setIsTestingAudio] = useState(false);

  const roomRef = useRef<Room | null>(null);
  const allowedSetRef = useRef<Set<string>>(new Set());
  const loopbackCtxRef = useRef<AudioContext | null>(null);
  const loopbackStreamRef = useRef<MediaStream | null>(null);

  const allowedKey = Array.from(new Set(allowedSpeakerIds.filter((id) => id && id !== myId)))
    .sort()
    .join(',');

  // Keep local audio element mute states synced immediately on phase changes
  useEffect(() => {
    const nextSet = new Set(allowedKey ? allowedKey.split(',') : []);
    allowedSetRef.current = nextSet;

    document.querySelectorAll<HTMLAudioElement>('audio[data-lk-peer]').forEach((el) => {
      const peerId = el.dataset.lkPeer ?? '';
      el.muted = !nextSet.has(peerId);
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

  // Connect to LiveKit Cloud once when entering a room (stays connected across all phases)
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
        const el = track.attach() as HTMLAudioElement;
        el.autoplay = true;
        el.setAttribute('playsinline', 'true');
        el.dataset.lkPeer = participant.identity;
        el.muted = !allowedSetRef.current.has(participant.identity);
        document.body.appendChild(el);
        void el.play().catch(() => {
          setVoiceNote('Tap screen to enable audio');
        });
      }
    );

    room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
      track.detach().forEach((el) => el.remove());
    });

    room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
      setIsSpeaking(speakers.some((s) => s.identity === myId));
    });

    room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
      if (!room.canPlaybackAudio) {
        setVoiceNote('Tap screen to enable audio');
      } else {
        setVoiceNote('SFU Voice Live');
      }
    });

    room.on(RoomEvent.Reconnecting, () => setVoiceNote('Reconnecting voice...'));
    room.on(RoomEvent.Reconnected, () => setVoiceNote('SFU Voice Live'));
    room.on(RoomEvent.Disconnected, () => {
      setSfuConnected(false);
      setVoiceNote('Voice disconnected');
    });

    socket.emit('voice:getToken', async (res) => {
      if (disposed) return;
      if (!res.ok || !res.url || !res.token) {
        setVoiceNote(res.error ?? 'Voice token unavailable');
        return;
      }

      try {
        await room.connect(res.url, res.token, { autoSubscribe: false });
        if (disposed) {
          await room.disconnect();
          return;
        }

        setSfuConnected(true);
        await room.startAudio().catch(() => {});

        try {
          await room.localParticipant.setMicrophoneEnabled(true);
          setVoiceNote('SFU Voice Live');
        } catch {
          setVoiceNote('Listen Only (No Mic)');
        }

        socket.emit('voice:trackPublished');
      } catch {
        if (!disposed) setVoiceNote('SFU connection failed');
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
    };
  }, [inRoom, roomCode, myId]);

  // Enforce manual mute & phase sleep lock via LiveKit local track toggle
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
      setVoiceNote('Allow mic access first');
    }
  };

  return {
    isMuted,
    isSpeaking,
    voiceNote,
    sfuConnected,
    isTestingAudio,
    toggleMute,
    toggleTestAudio,
  };
}