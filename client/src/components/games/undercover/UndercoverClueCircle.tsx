import { useState } from 'react';
import { ArrowRight, HelpCircle, Mic, Send } from 'lucide-react';
import { UndercoverClientView } from '@nightfall/shared';
import { socket } from '../../../socket/socketClient';
import { GlassCard } from '../../../ui/primitives/GlassCard';
import { PillButton } from '../../../ui/primitives/PillButton';

interface UndercoverClueCircleProps {
  view: UndercoverClientView;
  myId: string;
  amIHostOrConductor: boolean;
  nameOf: (id: string | null) => string;
}

export function UndercoverClueCircle({
  view,
  myId,
  amIHostOrConductor,
  nameOf,
}: UndercoverClueCircleProps) {
  const [guessText, setGuessText] = useState('');
  const isMyClueTurn = view.phase === 'CLUE_ROUND' && view.currentSpeakerId === myId;
  const isMyMrWhiteGuess = view.phase === 'MR_WHITE_GUESS' && view.mrWhitePlayerId === myId;

  const submitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guessText.trim()) return;
    socket.emit('game:action', { type: 'MR_WHITE_GUESS', guess: guessText });
    setGuessText('');
  };

  return (
    <>
      {view.phase === 'CLUE_ROUND' && view.currentSpeakerId && (
        <GlassCard
          style={{
            padding: 16,
            borderColor: isMyClueTurn ? '#16a34a' : 'var(--border-subtle)',
            background: isMyClueTurn ? 'rgba(22, 163, 74, 0.12)' : 'var(--bg-card)',
            display: 'grid',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '0.92rem' }}>
              <Mic size={17} color="#16a34a" />
              {isMyClueTurn
                ? 'YOUR TURN! Say a 1-sentence clue on voice!'
                : `${nameOf(view.currentSpeakerId)} is giving a voice clue...`}
            </div>

            {(isMyClueTurn || amIHostOrConductor) && (
              <PillButton
                variant="primary"
                onClick={() => socket.emit('game:action', { type: 'NEXT_SPEAKER' })}
                style={{ padding: '7px 13px', fontSize: '0.78rem' }}
              >
                Done Clue <ArrowRight size={14} />
              </PillButton>
            )}
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {view.speakerOrder.map((pid, idx) => {
              const active = pid === view.currentSpeakerId;
              return (
                <span
                  key={pid}
                  className="bloomm-pill"
                  style={{
                    padding: '4px 10px',
                    fontSize: '0.72rem',
                    fontWeight: active ? 800 : 600,
                    borderColor: active ? '#16a34a' : 'var(--border-subtle)',
                    background: active ? 'rgba(22, 163, 74, 0.18)' : 'var(--bg-pill)',
                  }}
                >
                  {idx + 1}. {nameOf(pid)}
                </span>
              );
            })}
          </div>
        </GlassCard>
      )}

      {view.phase === 'MR_WHITE_GUESS' && (
        <GlassCard
          style={{
            padding: 16,
            borderColor: '#f59e0b',
            background: 'rgba(245, 158, 11, 0.14)',
            display: 'grid',
            gap: 10,
          }}
        >
          <div style={{ fontWeight: 800, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <HelpCircle size={17} color="#d97706" />
            {isMyMrWhiteGuess
              ? 'YOU WERE CAUGHT! Guess the Civilians’ secret word to steal the win:'
              : `${nameOf(view.mrWhitePlayerId)} is Mr. White — waiting for their final word guess...`}
          </div>

          {isMyMrWhiteGuess && (
            <form onSubmit={submitGuess} style={{ display: 'flex', gap: 8 }}>
              <input
                placeholder="Type the Civilians' secret word..."
                value={guessText}
                onChange={(e) => setGuessText(e.target.value)}
                className="bloomm-pill"
                style={{ flex: 1, minWidth: 0, padding: '10px 14px', cursor: 'text' }}
              />
              <PillButton variant="primary" type="submit">
                <Send size={14} /> Guess!
              </PillButton>
            </form>
          )}
        </GlassCard>
      )}
    </>
  );
}