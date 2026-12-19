import { Check, Lock, Swords, X } from 'lucide-react';
import { DuoChallenge } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { getDuoMeta } from '../../config/duoCatalog';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';

interface IncomingChallengeBannerProps {
  incoming: DuoChallenge[];
  outgoing: DuoChallenge | null;
}

export function IncomingChallengeBanner({ incoming, outgoing }: IncomingChallengeBannerProps) {
  if (incoming.length === 0 && !outgoing) return null;

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {incoming.map((c) => {
        const meta = getDuoMeta(c.gameId);
        return (
          <GlassCard
            key={c.id}
            style={{
              padding: '12px 16px',
              borderColor: 'var(--accent)',
              background: 'var(--accent-soft)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div style={{ display: 'grid', gap: 2 }}>
              <div style={{ fontWeight: 900, fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Swords size={15} color="var(--accent)" />
                <span>
                  {c.fromName} challenged you to {meta.emoji} {meta.title}!
                </span>
              </div>
              {c.privateBooth && (
                <div style={{ fontSize: '0.72rem', color: '#22c55e', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Lock size={11} /> Auto-creates an isolated Private Side Booth for you two
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <PillButton
                variant="primary"
                onClick={() => socket.emit('duo:respondChallenge', { challengeId: c.id, accept: true })}
                style={{ padding: '6px 13px', fontSize: '0.76rem' }}
              >
                <Check size={14} /> Accept Duel
              </PillButton>
              <PillButton
                onClick={() => socket.emit('duo:respondChallenge', { challengeId: c.id, accept: false })}
                style={{ padding: '6px 10px', fontSize: '0.76rem', color: '#fb7185' }}
              >
                <X size={14} /> Decline
              </PillButton>
            </div>
          </GlassCard>
        );
      })}

      {outgoing && (
        <GlassCard
          style={{
            padding: '9px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            fontSize: '0.78rem',
            fontWeight: 700,
          }}
        >
          <span>
            ⏳ Waiting for <strong>{outgoing.toName}</strong> to accept{' '}
            <strong>{getDuoMeta(outgoing.gameId).title}</strong>...
          </span>
          <PillButton
            onClick={() => socket.emit('duo:cancelChallenge', outgoing.id)}
            style={{ padding: '4px 10px', fontSize: '0.72rem' }}
          >
            Cancel
          </PillButton>
        </GlassCard>
      )}
    </div>
  );
}