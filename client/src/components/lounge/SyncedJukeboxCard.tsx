import { useEffect, useRef, useState } from 'react';
import { Disc3, Pause, Play, Radio, Trash2, Volume2, VolumeX } from 'lucide-react';
import { JukeboxState } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';

// Minimal TypeScript shape for YouTube's global IFrame API
interface YtPlayerInstance {
  loadVideoById: (opts: { videoId: string; startSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (vol: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement,
        opts: {
          height: string;
          width: string;
          videoId: string;
          playerVars?: Record<string, number | string>;
          events?: { onReady?: () => void };
        }
      ) => YtPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const LOFI_PRESETS = [
  { id: 'CFGLoQIhmow', label: '🎧 Lofi Girl 24/7' },
  { id: '4xDzrJKXOOY', label: '🌃 Synthwave Night' },
  { id: '5yx6BWlEVcY', label: '☕ Chillhop Beats' },
];

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  });
  return ytApiPromise;
}

interface SyncedJukeboxCardProps {
  jukebox: JukeboxState;
  compact?: boolean;
}

export function SyncedJukeboxCard({ jukebox, compact = false }: SyncedJukeboxCardProps) {
  const [urlInput, setUrlInput] = useState('');
  const [localVol, setLocalVol] = useState<number>(() => {
    const saved = localStorage.getItem('afterhours_jukebox_vol');
    return saved !== null ? Math.min(100, Math.max(0, Number(saved))) : 25;
  });
  const [localMuted, setLocalMuted] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);

  const hostDivRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YtPlayerInstance | null>(null);
  const loadedVideoRef = useRef<string | null>(null);

  const computeTargetSec = (jb: JukeboxState) =>
    jb.isPlaying ? jb.pausedAtSec + Math.max(0, (Date.now() - jb.startedAt) / 1000) : jb.pausedAtSec;

  // Create or update YouTube IFrame player whenever a synced videoId is active
  useEffect(() => {
    if (!jukebox.videoId) {
      playerRef.current?.destroy();
      playerRef.current = null;
      loadedVideoRef.current = null;
      setPlayerReady(false);
      return;
    }

    let cancelled = false;
    void loadYouTubeApi().then(() => {
      if (cancelled || !hostDivRef.current || !window.YT?.Player) return;

      const targetSec = Math.floor(computeTargetSec(jukebox));

      if (!playerRef.current) {
        loadedVideoRef.current = jukebox.videoId;
        playerRef.current = new window.YT.Player(hostDivRef.current, {
          width: '100%',
          height: '100%',
          videoId: jukebox.videoId!,
          playerVars: {
            autoplay: jukebox.isPlaying ? 1 : 0,
            controls: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            start: targetSec,
          },
          events: {
            onReady: () => {
              if (cancelled || !playerRef.current) return;
              setPlayerReady(true);
              playerRef.current.setVolume(localMuted ? 0 : localVol);
              if (jukebox.isPlaying) playerRef.current.playVideo();
              else playerRef.current.pauseVideo();
            },
          },
        });
      } else if (loadedVideoRef.current !== jukebox.videoId) {
        loadedVideoRef.current = jukebox.videoId;
        playerRef.current.loadVideoById({ videoId: jukebox.videoId!, startSeconds: targetSec });
        if (!jukebox.isPlaying) playerRef.current.pauseVideo();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [jukebox.videoId]);

  // Sync play/pause and drift (>3s) with server timestamp
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !playerReady || !jukebox.videoId) return;
    try {
      const expected = computeTargetSec(jukebox);
      const current = p.getCurrentTime?.() ?? 0;
      if (Math.abs(current - expected) > 3.5) {
        p.seekTo(expected, true);
      }
      if (jukebox.isPlaying) p.playVideo();
      else p.pauseVideo();
    } catch {
      // Ignore YT API calls while iframe is transitioning
    }
  }, [jukebox.isPlaying, jukebox.startedAt, jukebox.pausedAtSec, jukebox.videoId, playerReady]);

  // Apply personal local volume cleanly without affecting anyone else
  useEffect(() => {
    localStorage.setItem('afterhours_jukebox_vol', String(localVol));
    const p = playerRef.current;
    if (!p || !playerReady) return;
    try {
      if (localMuted || localVol === 0) p.mute();
      else {
        p.unMute();
        p.setVolume(localVol);
      }
    } catch {
      // Ignore while loading
    }
  }, [localVol, localMuted, playerReady]);

  // Clean up iframe on unmount (e.g., when match starts or leaving room)
  useEffect(() => {
    return () => {
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, []);

  const submitTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    socket.emit('lounge:setTrack', { urlOrId: urlInput, title: 'Squad YouTube Track' });
    setUrlInput('');
  };

  return (
    <GlassCard style={{ padding: compact ? '10px 14px' : 16, display: 'grid', gap: compact ? 6 : 12 }}>
      {/* Header Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.75rem', fontWeight: 900, color: 'var(--accent)' }}>
          <Disc3
            size={15}
            style={{ animation: jukebox.isPlaying ? 'spin 4s linear infinite' : 'none' }}
          />
          {jukebox.videoId ? `JUKEBOX · ${jukebox.title.toUpperCase()}` : 'SYNCED LOUNGE JUKEBOX'}
        </div>

        {/* Local Personal Volume Control (kept soft so Voice Dock always stays crisp) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={() => setLocalMuted((m) => !m)}
            title={localMuted ? 'Unmute Jukebox locally' : 'Mute Jukebox locally'}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent)', display: 'flex' }}
          >
            {localMuted || localVol === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={localMuted ? 0 : localVol}
            onChange={(e) => {
              setLocalMuted(false);
              setLocalVol(Number(e.target.value));
            }}
            style={{ width: 78, accentColor: 'var(--accent)', cursor: 'pointer' }}
          />
          {jukebox.videoId && (
            <>
              <PillButton
                onClick={() => socket.emit('lounge:togglePlayback', !jukebox.isPlaying)}
                style={{ padding: '4px 10px', fontSize: '0.72rem' }}
              >
                {jukebox.isPlaying ? <Pause size={12} /> : <Play size={12} />}
                {jukebox.isPlaying ? 'Pause' : 'Play'}
              </PillButton>
              <PillButton
                onClick={() => socket.emit('lounge:clearTrack')}
                title="Stop & clear track"
                style={{ padding: '4px 8px', color: '#fb7185' }}
              >
                <Trash2 size={12} />
              </PillButton>
            </>
          )}
        </div>
      </div>

      {/* Keep YouTube container mounted even in compact mode so audio never drops between tabs */}
      <div
        style={{
          display: jukebox.videoId && !compact ? 'block' : 'none',
          width: '100%',
          aspectRatio: '16 / 7',
          borderRadius: 16,
          overflow: 'hidden',
          background: '#050814',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div ref={hostDivRef} style={{ width: '100%', height: '100%' }} />
      </div>

      {!compact && (
        <>
          {/* 1-Click Lo-Fi Radio Presets */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {LOFI_PRESETS.map((preset) => (
              <PillButton
                key={preset.id}
                active={jukebox.videoId === preset.id}
                onClick={() =>
                  socket.emit('lounge:setTrack', { urlOrId: preset.id, title: preset.label })
                }
                style={{ padding: '5px 11px', fontSize: '0.73rem' }}
              >
                <Radio size={12} /> {preset.label}
              </PillButton>
            ))}
          </div>

          {/* Paste Any YouTube URL */}
          <form onSubmit={submitTrack} style={{ display: 'flex', gap: 6 }}>
            <input
              placeholder="Paste any YouTube or YouTube Music link..."
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="bloomm-pill"
              style={{ flex: 1, minWidth: 0, padding: '8px 13px', fontSize: '0.78rem', cursor: 'text' }}
            />
            <PillButton variant="primary" type="submit" style={{ padding: '8px 14px', fontSize: '0.78rem' }}>
              Load
            </PillButton>
          </form>

          {jukebox.videoId && (
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              Queued by <strong>{jukebox.addedBy}</strong> · Tip: if browser muted autoplay, tap the video once to hear audio.
            </div>
          )}
        </>
      )}
    </GlassCard>
  );
}