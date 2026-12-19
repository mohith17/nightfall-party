import { Eye, LogOut, RotateCcw, Swords } from 'lucide-react';
import { DuoMatchView } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { getDuoMeta } from '../../config/duoCatalog';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';
import { SafeBoundary } from '../../ui/primitives/SafeBoundary';
import { MindMeldBoard } from './MindMeldBoard';
import { PoisonCupBoard } from './PoisonCupBoard';
import { FuseRushBoard } from './FuseRushBoard';
import { InfinityXOBoard } from './InfinityXOBoard';
import { RadarStrikeBoard } from './RadarStrikeBoard';

interface DuoArenaCardProps {
  match: DuoMatchView;
  myId: string;
}

export function DuoArenaCard({ match, myId }: DuoArenaCardProps) {
  const meta = getDuoMeta(match.gameId);
  const amPlayer = match.players.some((p) => p.id === myId);

  const renderBoard = () => {
    switch (match.gameId) {
      case 'mind-meld':
        return <MindMeldBoard match={match} myId={myId} />;
      case 'poison-cup':
        return <PoisonCupBoard match={match} myId={myId} />;
      case 'fuse-rush':
        return <FuseRushBoard match={match} myId={myId} />;
      case 'infinity-xo':
        return <InfinityXOBoard match={match} myId={myId} />;
      case 'radar-strike':
        return <RadarStrikeBoard match={match} myId={myId} />;
      default:
        return <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Loading Duo board...</div>;
    }
  };

  return (
    <GlassCard
      style={{
        padding: 16,
        display: 'grid',
        gap: 12,
        borderColor: 'var(--accent)',
        boxShadow: '0 12px 32px var(--accent-soft)',
      }}
    >
      {/* Header Strip */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 900, fontSize: '0.84rem', color: 'var(--accent)' }}>
          <span>{meta.emoji}</span>
          <span>DUO ARENA · {meta.title.toUpperCase()}</span>
          {!amPlayer && (
            <span
              className="bloomm-pill"
              style={{ padding: '2px 8px', fontSize: '0.66rem', borderColor: '#38bdf8', color: '#38bdf8' }}
            >
              <Eye size={11} /> SPECTATING LIVE
            </span>
          )}
        </div>

        {amPlayer && (
          <PillButton
            onClick={() => socket.emit('duo:leaveMatch')}
            style={{ padding: '4px 10px', fontSize: '0.72rem', color: '#fb7185' }}
          >
            <LogOut size={12} /> Close Table
          </PillButton>
        )}
      </div>

      {/* Pluggable Game Board */}
      <SafeBoundary name={`DuoBoard:${match.gameId}`} fallback={<div>Duo board hit a snag.</div>}>
        {renderBoard()}
      </SafeBoundary>

      {/* Post-Match Controls: Rematch (Players) or Winner Stays (Spectators) */}
      {match.status === 'FINISHED' && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', paddingTop: 4 }}>
          {amPlayer ? (
            <>
              <PillButton variant="primary" onClick={() => socket.emit('duo:rematch')}>
                <RotateCcw size={14} /> Run It Back (Rematch)
              </PillButton>
              <PillButton onClick={() => socket.emit('duo:leaveMatch')}>
                Leave Table
              </PillButton>
            </>
          ) : (
            <PillButton variant="primary" onClick={() => socket.emit('duo:challengeWinner')}>
              <Swords size={14} /> Winner Stays — Challenge Champ!
            </PillButton>
          )}
        </div>
      )}
    </GlassCard>
  );
}