import { useEffect, useState } from 'react';
import { Headphones, Mic, RefreshCw, Sliders, Volume2, VolumeX, X } from 'lucide-react';
import { Player } from '@nightfall/shared';
import { AudioDeviceOption, VoiceDspOptions } from '../../voice/useVoiceRoom';
import { getSfxVolume, setSfxVolume } from '../../audio/soundEffects';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';

interface AudioKitModalProps {
  open: boolean;
  onClose: () => void;
  players: Player[];
  myId: string;
  inputDevices: AudioDeviceOption[];
  outputDevices: AudioDeviceOption[];
  selectedInputId: string;
  selectedOutputId: string;
  peerVolumes: Record<string, number>;
  dspOptions: VoiceDspOptions;
  isTestingAudio: boolean;
  isReconnectingVoice: boolean;
  onSelectInput: (id: string) => void;
  onSelectOutput: (id: string) => void;
  onChangePeerVolume: (peerId: string, volume: number) => void;
  onChangeDsp: (next: VoiceDspOptions) => void;
  onToggleTestAudio: () => void;
  onReconnectVoice: () => void;
  localMicMediaTrack?: MediaStreamTrack | null;
}

export function AudioKitModal({
  open,
  onClose,
  players,
  myId,
  inputDevices,
  outputDevices,
  selectedInputId,
  selectedOutputId,
  peerVolumes,
  dspOptions,
  isTestingAudio,
  isReconnectingVoice,
  onSelectInput,
  onSelectOutput,
  onChangePeerVolume,
  onChangeDsp,
  onToggleTestAudio,
  onReconnectVoice,
  localMicMediaTrack, // Destructure the prop so useEffect can read LiveKit's active mic track
}: AudioKitModalProps) {
  const [micLevel, setMicLevel] = useState(0);
  const [sfxVol, setSfxVol] = useState(getSfxVolume);

  // Live Microphone VU Meter while Audio Kit modal is open
  useEffect(() => {
    if (!open) {
      setMicLevel(0);
      return;
    }
    let cancelled = false;
    let rafId = 0;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;

    // Track whether we created a brand-new stream (so we never stop LiveKit's live mic track!)
    let ownsStream = false;

    const attachAnalyser = (s: MediaStream) => {
      if (cancelled) {
        if (ownsStream) s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = s;
      ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(s);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const loop = () => {
        if (cancelled) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        setMicLevel(Math.min(100, Math.round((avg / 90) * 100)));
        rafId = requestAnimationFrame(loop);
      };
      loop();
    };

    // Reuse LiveKit's active mic track when available (prevents Bluetooth/iOS audio drops)
    if (localMicMediaTrack && localMicMediaTrack.readyState === 'live') {
      attachAnalyser(new MediaStream([localMicMediaTrack]));
    } else {
      ownsStream = true;
      void navigator.mediaDevices
        ?.getUserMedia({
          audio: selectedInputId ? { deviceId: { exact: selectedInputId } } : true,
        })
        .then(attachAnalyser)
        .catch(() => setMicLevel(0));
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (ownsStream) stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close().catch(() => {});
    };
  }, [open, selectedInputId, localMicMediaTrack]);

  const otherPlayers = players.filter((p) => p.id !== myId);

  return (
    <ModalShell open={open} onClose={onClose} maxWidth={480} zIndex={86}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: 'var(--accent)' }}>
          <Sliders size={18} /> STUDIO AUDIO KIT
        </div>
        <PillButton onClick={onClose} style={{ padding: '4px 8px' }}>
          <X size={15} />
        </PillButton>
      </div>

      {/* Input Microphone & Live VU Meter */}
      <div style={{ display: 'grid', gap: 6 }}>
        <label style={{ fontSize: '0.73rem', fontWeight: 800, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
          <Mic size={13} /> MICROPHONE INPUT
        </label>
        <select
          value={selectedInputId}
          onChange={(e) => onSelectInput(e.target.value)}
          className="bloomm-pill"
          style={{ width: '100%', padding: '9px 12px', borderRadius: 12 }}
        >
          <option value="">System Default Microphone</option>
          {inputDevices.map((d) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label}
            </option>
          ))}
        </select>

        {/* Live Input Meter */}
        <div style={{ height: 7, borderRadius: 999, background: 'var(--bg-pill)', overflow: 'hidden' }}>
          <div
            style={{
              width: `${micLevel}%`,
              height: '100%',
              background: micLevel > 75 ? '#fb7185' : '#22c55e',
              transition: 'width 80ms linear',
            }}
          />
        </div>
      </div>

      {/* Output Speaker / Headset */}
      <div style={{ display: 'grid', gap: 6 }}>
        <label style={{ fontSize: '0.73rem', fontWeight: 800, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
          <Headphones size={13} /> SPEAKER / HEADPHONES OUTPUT
        </label>
        <select
          value={selectedOutputId}
          onChange={(e) => onSelectOutput(e.target.value)}
          className="bloomm-pill"
          style={{ width: '100%', padding: '9px 12px', borderRadius: 12 }}
        >
          <option value="">System Default Output</option>
          {outputDevices.map((d) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      {/* Voice DSP Toggles & SFX Volume */}
      <div style={{ display: 'grid', gap: 8, padding: 12, borderRadius: 16, background: 'var(--bg-pill)' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              { key: 'noiseSuppression', label: 'Noise Filter' },
              { key: 'echoCancellation', label: 'Echo Guard' },
              { key: 'autoGainControl', label: 'Auto Gain' },
            ] as const
          ).map((item) => {
            const enabled = dspOptions[item.key];
            return (
              <PillButton
                key={item.key}
                active={enabled}
                onClick={() => onChangeDsp({ ...dspOptions, [item.key]: !enabled })}
                style={{ padding: '5px 10px', fontSize: '0.73rem' }}
              >
                {enabled ? '✓ ' : ''}
                {item.label}
              </PillButton>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.76rem', fontWeight: 700 }}>
          <Volume2 size={14} color="var(--accent)" />
          <span style={{ whiteSpace: 'nowrap' }}>SFX Volume: {sfxVol}%</span>
          <input
            type="range"
            min={0}
            max={100}
            value={sfxVol}
            onChange={(e) => {
              const v = Number(e.target.value);
              setSfxVol(v);
              setSfxVolume(v);
            }}
            style={{ flex: 1, accentColor: 'var(--accent)', cursor: 'pointer' }}
          />
        </div>
      </div>

      {/* Individual Per-Player Volume Sliders */}
      <div style={{ display: 'grid', gap: 8 }}>
        <div style={{ fontSize: '0.73rem', fontWeight: 800, color: 'var(--text-muted)' }}>
          🎚️ INDIVIDUAL PLAYER VOLUMES
        </div>

        {otherPlayers.length === 0 ? (
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', padding: '6px 2px' }}>
            No other players in the room yet—sliders appear here as friends join!
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8, maxHeight: 170, overflowY: 'auto' }}>
            {otherPlayers.map((p) => {
              const vol = peerVolumes[p.id] ?? 100;
              return (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '7px 11px',
                    borderRadius: 12,
                    background: 'var(--bg-pill)',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onChangePeerVolume(p.id, vol === 0 ? 100 : 0)}
                    title={vol === 0 ? 'Unmute player locally' : 'Mute player locally'}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', display: 'flex' }}
                  >
                    {vol === 0 ? <VolumeX size={15} color="#fb7185" /> : <Volume2 size={15} color="var(--accent)" />}
                  </button>
                  <span style={{ width: 88, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.name}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={vol}
                    onChange={(e) => onChangePeerVolume(p.id, Number(e.target.value))}
                    style={{ flex: 1, accentColor: 'var(--accent)', cursor: 'pointer' }}
                  />
                  <span style={{ width: 36, textAlign: 'right', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {vol}%
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div style={{ display: 'flex', gap: 8 }}>
        <PillButton onClick={onToggleTestAudio} style={{ flex: 1, justifyContent: 'center', fontSize: '0.78rem' }}>
          <Headphones size={14} /> {isTestingAudio ? 'Stop Echo Test' : 'Test My Mic'}
        </PillButton>
        <PillButton
          onClick={onReconnectVoice}
          disabled={isReconnectingVoice}
          style={{ flex: 1, justifyContent: 'center', fontSize: '0.78rem' }}
        >
          <RefreshCw size={14} /> {isReconnectingVoice ? 'Syncing...' : 'Resync Voice'}
        </PillButton>
      </div>
    </ModalShell>
  );
}