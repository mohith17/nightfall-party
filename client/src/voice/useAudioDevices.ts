import { useCallback, useEffect, useRef, useState } from 'react';
import { Room } from 'livekit-client';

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

export function useAudioDevices(
  roomRef: React.MutableRefObject<Room | null>,
  sfuConnected: boolean,
  allowedSpeakerIds: string[],
  myId: string
) {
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

  const allowedSetRef = useRef<Set<string>>(new Set());
  const peerVolumesRef = useRef<Record<string, number>>(peerVolumes);
  const selectedOutputRef = useRef<string>(selectedOutputId);

  peerVolumesRef.current = peerVolumes;
  selectedOutputRef.current = selectedOutputId;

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
      setInputDevices(
        all
          .filter((d) => d.kind === 'audioinput')
          .map((d, idx) => ({ deviceId: d.deviceId, label: d.label || `Microphone ${idx + 1}` }))
      );
      setOutputDevices(
        all
          .filter((d) => d.kind === 'audiooutput')
          .map((d, idx) => ({ deviceId: d.deviceId, label: d.label || `Speaker ${idx + 1}` }))
      );
    } catch {
      // Ignore before mic grant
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

  useEffect(() => {
    allowedSetRef.current = new Set(allowedKey ? allowedKey.split(',') : []);
    document.querySelectorAll<HTMLAudioElement>('audio[data-lk-peer]').forEach((el) => {
      applyAudioElementSettings(el, el.dataset.lkPeer ?? '');
      if (el.paused) void el.play().catch(() => {});
    });
  }, [allowedKey, peerVolumes, selectedOutputId, applyAudioElementSettings]);

  const selectInputDevice = async (deviceId: string) => {
    setSelectedInputId(deviceId);
    if (roomRef.current && sfuConnected) {
      await roomRef.current.switchActiveDevice('audioinput', deviceId).catch(() => {});
    }
  };

  const selectOutputDevice = async (deviceId: string) => {
    setSelectedOutputId(deviceId);
    if (roomRef.current && sfuConnected) {
      await roomRef.current.switchActiveDevice('audiooutput', deviceId).catch(() => {});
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

  return {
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
    applyAudioElementSettings,
    refreshAudioDevices,
  };
}