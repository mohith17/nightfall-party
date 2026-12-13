import { AlertTriangle, BellRing, CheckCircle2, RefreshCw, Sliders, Volume2, X } from 'lucide-react';
import { Player, VoiceHealthStatus } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';

interface VoiceHealthModalProps {
  targetPlayer: Player | null;
  myId: string;
  inLiveKit: boolean;
  peerVolume: number;
  onChangePeerVolume: (volume: number) => void;
  onClose: () => void;
  onResyncVoice: () => void;
  onUnlockAudio: () => void;
  onOpenAudioKit: () => void;
}

function getDiagnosis(status: VoiceHealthStatus, inLiveKit: boolean) {
  if (status === 'MIC_BLOCKED') {
    return {
      severity: 'error' as const,
      title: 'Microphone Permission Blocked',
      problem: 'The browser denied microphone access for this website.',
      fix: 'Click the lock / tune icon next to the website URL bar → set Microphone to "Allow" → tap Resync Voice.',
    };
  }
  if (status === 'MIC_BUSY') {
    return {
      severity: 'error' as const,
      title: 'Microphone Locked by Another App',
      problem: 'Another browser tab, Discord, Zoom, or call app is currently holding the microphone.',
      fix: 'Close the other tab/call or open Studio Audio Kit to switch to a different mic input.',
    };
  }
  if (status === 'NO_MIC') {
    return {
      severity: 'error' as const,
      title: 'No Microphone Detected',
      problem: 'The device reported no active microphone input (headset may have disconnected).',
      fix: 'Reconnect your earphones/mic and tap Resync Voice.',
    };
  }
  if (status === 'AUTOPLAY_BLOCKED') {
    return {
      severity: 'warn' as const,
      title: 'Speaker Audio Locked by Browser',
      problem: 'Mobile/desktop browser paused incoming voice audio until user interaction.',
      fix: 'Tap "Unlock Speaker Audio" below or tap anywhere on the screen.',
    };
  }
  if (status === 'SFU_FAILED' || (!inLiveKit && status !== 'CONNECTING')) {
    return {
      severity: 'error' as const,
      title: 'Voice Server Connection Failed',
      problem: 'Connected to room chat, but WebRTC media could not reach LiveKit (often strict Wi-Fi, VPN, or Render cold start).',
      fix: 'Turn off VPN if active, switch Wi-Fi/mobile data, and tap Resync Voice.',
    };
  }
  if (status === 'CONNECTING' || !inLiveKit) {
    return {
      severity: 'warn' as const,
      title: 'Linking Voice Channel...',
      problem: 'Still negotiating WebRTC audio connection with LiveKit.',
      fix: 'Wait 3 seconds. If it stays stuck, tap Resync Voice.',
    };
  }
  return {
    severity: 'ok' as const,
    title: 'Voice Connected & Healthy',
    problem: 'Connected to LiveKit SFU with active audio routing.',
    fix: 'Everything looks good! Use the slider below to adjust volume.',
  };
}

export function VoiceHealthModal({
  targetPlayer,
  myId,
  inLiveKit,
  peerVolume,
  onChangePeerVolume,
  onClose,
  onResyncVoice,
  onUnlockAudio,
  onOpenAudioKit,
}: VoiceHealthModalProps) {
  if (!targetPlayer) return null;

  const isMe = targetPlayer.id === myId;
  const status: VoiceHealthStatus =
    targetPlayer.voiceHealth ?? (inLiveKit ? 'HEALTHY' : 'CONNECTING');
  const diag = getDiagnosis(status, inLiveKit);

  const accentColor =
    diag.severity === 'error'
      ? '#fb7185'
      : diag.severity === 'warn'
        ? '#f59e0b'
        : '#22c55e';

  return (
    <ModalShell open={Boolean(targetPlayer)} onClose={onClose} maxWidth={420} zIndex={88}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: accentColor }}>
          {diag.severity === 'ok' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          {targetPlayer.name} {isMe ? '(You)' : ''}
        </div>
        <PillButton onClick={onClose} style={{ padding: '4px 8px' }}>
          <X size={15} />
        </PillButton>
      </div>

      <div
        style={{
          padding: 13,
          borderRadius: 15,
          background:
            diag.severity === 'error'
              ? 'rgba(225, 29, 72, 0.12)'
              : diag.severity === 'warn'
                ? 'rgba(245, 158, 11, 0.14)'
                : 'rgba(22, 163, 74, 0.12)',
          border: `1px solid ${accentColor}`,
          display: 'grid',
          gap: 6,
        }}
      >
        <div style={{ fontWeight: 800, fontSize: '0.9rem', color: accentColor }}>{diag.title}</div>
        <div style={{ fontSize: '0.8rem', lineHeight: 1.45 }}>
          <strong>What happened:</strong> {diag.problem}
        </div>
        <div style={{ fontSize: '0.8rem', lineHeight: 1.45 }}>
          <strong>How to fix:</strong> {diag.fix}
        </div>
      </div>

      {!isMe && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '9px 12px',
            borderRadius: 12,
            background: 'var(--bg-pill)',
            fontSize: '0.8rem',
            fontWeight: 700,
          }}
        >
          <Volume2 size={15} color="var(--accent)" />
          <span>Player Volume:</span>
          <input
            type="range"
            min={0}
            max={100}
            value={peerVolume}
            onChange={(e) => onChangePeerVolume(Number(e.target.value))}
            style={{ flex: 1, accentColor: 'var(--accent)', cursor: 'pointer' }}
          />
          <span>{peerVolume}%</span>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {isMe ? (
          <>
            {status === 'AUTOPLAY_BLOCKED' && (
              <PillButton
                variant="primary"
                onClick={() => {
                  onUnlockAudio();
                  onClose();
                }}
                style={{ flex: 1, justifyContent: 'center' }}
              >
                Unlock Speaker Audio
              </PillButton>
            )}
            <PillButton
              variant="primary"
              onClick={() => {
                onResyncVoice();
                onClose();
              }}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              <RefreshCw size={14} /> Resync Voice
            </PillButton>
            <PillButton
              onClick={() => {
                onClose();
                onOpenAudioKit();
              }}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              <Sliders size={14} /> Audio Kit
            </PillButton>
          </>
        ) : (
          diag.severity !== 'ok' && (
            <PillButton
              variant="primary"
              onClick={() => {
                socket.emit('voice:nudgePlayer', targetPlayer.id);
                onClose();
              }}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              <BellRing size={14} /> Send Audio Fix Alert to {targetPlayer.name}
            </PillButton>
          )
        )}
      </div>
    </ModalShell>
  );
}