import { useEffect, useRef } from 'react';
import { Track } from 'livekit-client';
import { Flame, Video } from 'lucide-react';
import { Player } from '@nightfall/shared';

interface FaceOffCamStripProps {
  players: Player[];
  myId: string;
  videoTrackMap: Record<string, Track>;
  speakingIds: string[];
  hotSeatPlayerId: string | null;
  isNightPhase: boolean;
}

function CircularVideoBubble({
  player,
  track,
  isMe,
  isSpeaking,
  isHotSeat,
}: {
  player: Player;
  track: Track;
  isMe: boolean;
  isSpeaking: boolean;
  isHotSeat: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    track.attach(el);
    return () => {
      track.detach(el);
    };
  }, [track]);

  const borderColor = isHotSeat
    ? '#e11d48'
    : isSpeaking
      ? '#16a34a'
      : 'var(--border-subtle)';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        flexShrink: 0,
      }}
    >
      <div
        style={{
          width: 72,
          height: 72,
          borderRadius: '50%',
          overflow: 'hidden',
          border: `3px solid ${borderColor}`,
          boxShadow: isHotSeat
            ? '0 0 14px rgba(225, 29, 72, 0.5)'
            : isSpeaking
              ? '0 0 12px rgba(22, 163, 74, 0.45)'
              : 'none',
          background: '#0f172a',
          position: 'relative',
        }}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: isMe ? 'scaleX(-1)' : 'none',
          }}
        />
      </div>
      <span
        style={{
          fontSize: '0.7rem',
          fontWeight: 800,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          color: isHotSeat ? '#e11d48' : 'var(--text-primary)',
        }}
      >
        {isHotSeat && <Flame size={11} />}
        {isMe ? `${player.name} (You)` : player.name}
      </span>
    </div>
  );
}

export function FaceOffCamStrip({
  players,
  myId,
  videoTrackMap,
  speakingIds,
  hotSeatPlayerId,
  isNightPhase,
}: FaceOffCamStripProps) {
  if (isNightPhase) return null;

  const activeCamPlayers = players.filter((p) => Boolean(videoTrackMap[p.id]));
  if (activeCamPlayers.length === 0) return null;

  const speakingSet = new Set(speakingIds);

  return (
    <div
      className="bloomm-card"
      style={{
        maxWidth: 640,
        margin: '12px auto 0',
        padding: '10px 14px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          fontSize: '0.7rem',
          fontWeight: 800,
          color: 'var(--accent)',
          marginBottom: 8,
        }}
      >
        <Video size={13} /> FACE-OFF CAMS ({activeCamPlayers.length} LIVE — AUTO-OFF AT NIGHT)
      </div>

      <div
        style={{
          display: 'flex',
          gap: 14,
          overflowX: 'auto',
          paddingBottom: 2,
          scrollbarWidth: 'none',
        }}
      >
        {activeCamPlayers.map((p) => (
          <CircularVideoBubble
            key={p.id}
            player={p}
            track={videoTrackMap[p.id]}
            isMe={p.id === myId}
            isSpeaking={speakingSet.has(p.id) && !p.isMuted}
            isHotSeat={hotSeatPlayerId === p.id}
          />
        ))}
      </div>
    </div>
  );
}