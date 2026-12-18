import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  MessageSquare,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Share2,
  Sliders,
  Sparkles,
  Type,
  Video,
  VideoOff,
  VolumeX,
} from 'lucide-react';
import { Player } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { UiScaleMode } from '../../ui/theme/useUiScale';
import { getAuraMeta } from '../../config/flexCatalog';

interface VoiceDockProps {
  roomCode: string;
  isLobby: boolean;
  players: Player[];
  myId: string;
  connectedVoiceIds: string[];
  speakingIds: string[];
  phaseLabel: string;
  isDeafenedByPhase: boolean;
  isNightPhase: boolean;
  isMuted: boolean;
  isCamOn: boolean;
  isSpeaking: boolean;
  voiceNote: string;
  sfuConnected: boolean;
  isReconnectingVoice: boolean;
  unreadChatCount: number;
  chatOpen: boolean;
  vibesOpen: boolean;
  uiScale: UiScaleMode;
  onCycleUiScale: () => void;
  onInspectPlayerVoice: (player: Player) => void;
  onOpenAudioKit: () => void;
  onToggleMute: () => void;
  onToggleCam: () => void;
  onReconnectVoice: () => void;
  onToggleChat: () => void;
  onToggleVibes: () => void;
}

export function VoiceDock({
  roomCode,
  isLobby,
  players,
  myId,
  connectedVoiceIds,
  speakingIds,
  phaseLabel,
  isDeafenedByPhase,
  isNightPhase,
  isMuted,
  isCamOn,
  isSpeaking,
  voiceNote,
  sfuConnected,
  isReconnectingVoice,
  unreadChatCount,
  chatOpen,
  vibesOpen,
  uiScale,
  onCycleUiScale,
  onInspectPlayerVoice,
  onOpenAudioKit,
  onToggleMute,
  onToggleCam,
  onReconnectVoice,
  onToggleChat,
  onToggleVibes,
}: VoiceDockProps) {
  const [copiedInvite, setCopiedInvite] = useState(false);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const connectedSet = new Set(connectedVoiceIds);
  const speakingSet = new Set(speakingIds);

  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const updateHeight = () => {
      document.documentElement.style.setProperty('--nightfall-dock-h', `${el.offsetHeight}px`);
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [uiScale]);

  const shareInviteLink = async () => {
    const url = `${window.location.origin}/?room=${roomCode}`;
    const text = `Pull up to my AfterHours room (${roomCode})! Tap to join voice: ${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'AfterHours', text, url });
        return;
      } catch {
        // Fall back to clipboard
      }
    }
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2200);
  };

  return (
    <motion.div
      ref={dockRef}
      initial={{ y: 50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="bloomm-card"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        maxWidth: 780,
        margin: '0 auto',
        padding: '12px 16px calc(12px + env(safe-area-inset-bottom))',
        borderRadius: '24px 24px 0 0',
        borderBottom: 'none',
        display: 'grid',
        gap: 9,
        zIndex: 55,
        boxShadow: '0 -10px 30px rgba(0, 0, 0, 0.14)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 7,
          overflowX: 'auto',
          paddingBottom: 2,
          scrollbarWidth: 'none',
        }}
      >
        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: 800,
            color: sfuConnected ? '#16a34a' : 'var(--text-muted)',
            whiteSpace: 'nowrap',
            marginRight: 2,
          }}
        >
          VOICE ({connectedVoiceIds.length}/{players.length})
        </span>

        {players.map((p) => {
          const inVoice = connectedSet.has(p.id);
          const health = p.voiceHealth ?? (inVoice ? 'HEALTHY' : 'CONNECTING');
          const hasError =
            health === 'MIC_BLOCKED' ||
            health === 'MIC_BUSY' ||
            health === 'NO_MIC' ||
            health === 'SFU_FAILED' ||
            (!inVoice && health !== 'CONNECTING');
          const hasWarn = health === 'AUTOPLAY_BLOCKED' || health === 'CONNECTING';
          const talking = speakingSet.has(p.id) && !p.isMuted && !hasError && !isNightPhase;
          const aura = getAuraMeta(p.flexAura);

          const dotColor = talking
            ? aura.color
            : hasError
              ? '#fb7185'
              : hasWarn
                ? '#f59e0b'
                : '#22c55e';

          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onInspectPlayerVoice(p)}
              title="Tap to inspect voice status or adjust volume"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 11px',
                borderRadius: 999,
                fontSize: '0.76rem',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                fontFamily: 'inherit',
                background: talking
                  ? 'rgba(22, 163, 74, 0.16)'
                  : hasError
                    ? 'rgba(251, 113, 133, 0.14)'
                    : 'var(--bg-pill)',
                border: `1px solid ${
                  talking
                    ? aura.color
                    : hasError
                      ? 'rgba(251, 113, 133, 0.5)'
                      : 'var(--border-subtle)'
                }`,
                color: 'var(--text-primary)',
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: dotColor,
                  boxShadow: talking ? aura.glow : 'none',
                }}
              />
              {p.id === myId ? `${p.name} (You)` : p.name}
              {p.inWaitingLounge ? ' ⏳' : ''}
            </button>
          );
        })}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            className="bloomm-pill"
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              padding: '6px 10px',
              fontSize: '0.74rem',
            }}
          >
            {isDeafenedByPhase ? <VolumeX size={14} /> : <Radio size={14} />}
            {phaseLabel}
          </span>

          <button
            type="button"
            onClick={onReconnectVoice}
            disabled={isReconnectingVoice}
            title={`Voice status: ${voiceNote}. Tap to resync audio.`}
            className="bloomm-pill"
            style={{ padding: '6px 10px', fontSize: '0.74rem' }}
          >
            <RefreshCw
              size={13}
              style={{ animation: isReconnectingVoice ? 'spin 0.9s linear infinite' : 'none' }}
            />
            <span>{isReconnectingVoice ? 'Syncing' : 'Resync'}</span>
          </button>

          <button
            type="button"
            onClick={onCycleUiScale}
            title="Switch UI Display Size (S / M / L)"
            className="bloomm-pill"
            style={{ padding: '6px 10px', fontSize: '0.74rem', fontWeight: 800 }}
          >
            <Type size={13} color="var(--accent)" />
            <span>{uiScale}</span>
          </button>

          {isLobby && (
            <button
              type="button"
              onClick={() => void shareInviteLink()}
              title="Share direct room link"
              className="bloomm-pill"
              style={{ padding: '6px 10px', fontSize: '0.74rem' }}
            >
              {copiedInvite ? <Check size={13} color="#16a34a" /> : <Share2 size={13} />}
              {copiedInvite ? 'Copied' : 'Link'}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
          <button
            type="button"
            onClick={onOpenAudioKit}
            title="Studio Audio Kit"
            className="bloomm-pill"
            style={{ padding: '6px 10px', fontSize: '0.74rem', fontWeight: 700 }}
          >
            <Sliders size={14} />
            Audio
          </button>

          <button
            type="button"
            onClick={onToggleCam}
            disabled={isNightPhase}
            title={isNightPhase ? 'Cameras auto-lock at night' : 'Toggle opt-in Face-Off Cam'}
            className="bloomm-pill"
            style={{
              padding: '6px 10px',
              fontSize: '0.75rem',
              fontWeight: 800,
              opacity: isNightPhase ? 0.45 : 1,
              borderColor: isCamOn && !isNightPhase ? '#16a34a' : 'var(--border-subtle)',
              background: isCamOn && !isNightPhase ? 'rgba(22, 163, 74, 0.14)' : 'var(--bg-pill)',
              color: isCamOn && !isNightPhase ? '#16a34a' : 'var(--text-primary)',
            }}
          >
            {isCamOn && !isNightPhase ? <Video size={14} /> : <VideoOff size={14} />}
            Cam
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            disabled={isDeafenedByPhase}
            className="bloomm-btn-primary"
            style={{
              padding: '8px 14px',
              borderRadius: 999,
              fontSize: '0.78rem',
              opacity: isDeafenedByPhase ? 0.45 : 1,
              boxShadow: isSpeaking && !isMuted ? 'var(--glow-speaking)' : 'none',
            }}
          >
            {isMuted || isDeafenedByPhase ? <MicOff size={15} /> : <Mic size={15} />}
            {isDeafenedByPhase ? 'Listen Only' : isMuted ? 'Muted' : 'Mic Live'}
          </button>

          <button
            type="button"
            onClick={onToggleVibes}
            title="Emoji reactions & meme soundboard"
            className="bloomm-pill"
            style={{
              padding: '6px 11px',
              fontSize: '0.75rem',
              fontWeight: 800,
              background: vibesOpen ? 'var(--accent)' : 'var(--bg-pill)',
              color: vibesOpen ? '#ffffff' : 'var(--text-primary)',
            }}
          >
            <Sparkles size={14} />
            Vibes
          </button>

          <button
            type="button"
            onClick={onToggleChat}
            className="bloomm-pill"
            style={{
              padding: '6px 11px',
              fontSize: '0.75rem',
              fontWeight: 800,
              background: chatOpen ? 'var(--accent)' : 'var(--bg-pill)',
              color: chatOpen ? '#ffffff' : 'var(--text-primary)',
            }}
          >
            <MessageSquare size={14} />
            Chat
            {unreadChatCount > 0 && !chatOpen && (
              <span
                style={{
                  background: 'var(--accent)',
                  color: '#fff',
                  fontSize: '0.66rem',
                  fontWeight: 800,
                  padding: '1px 6px',
                  borderRadius: 999,
                }}
              >
                {unreadChatCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </motion.div>
  );
}