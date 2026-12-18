import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Flame,
  Lightbulb,
  Send,
  Shuffle,
  Thermometer,
  Trophy,
} from 'lucide-react';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';
import { getDailyStreak, getIstDateInfo, updateDailyStreak } from './istDaily';
import { scoreWordPulseGuess, WORD_PULSE_BANK, WordPulseTarget } from './wordPulseBank';

interface GuessRow {
  word: string;
  score: number;
  label: string;
  turn: number;
}

interface DesiWordPulseGameProps {
  onBack: () => void;
}

function getHeatColor(score: number): string {
  if (score >= 100) return '#22c55e';
  if (score >= 80) return '#fb7185';
  if (score >= 52) return '#f59e0b';
  if (score >= 30) return '#38bdf8';
  return '#64748b';
}

export function DesiWordPulseGame({ onBack }: DesiWordPulseGameProps) {
  const { dateKey, dayIndex, puzzleNumber } = useMemo(() => getIstDateInfo(), []);
  const dailyIndex = dayIndex % WORD_PULSE_BANK.length;

  const [mode, setMode] = useState<'DAILY' | 'PRACTICE'>('DAILY');
  const [practiceIdx, setPracticeIdx] = useState((dailyIndex + 1) % WORD_PULSE_BANK.length);
  const [input, setInput] = useState('');
  const [guesses, setGuesses] = useState<GuessRow[]>([]);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [solved, setSolved] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  const [streak, setStreak] = useState(() => getDailyStreak('afterhours_wordpulse'));
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);

  const target: WordPulseTarget =
    mode === 'DAILY' ? WORD_PULSE_BANK[dailyIndex] : WORD_PULSE_BANK[practiceIdx];

  // Restore today's daily progress if already started
  useEffect(() => {
    if (mode !== 'DAILY') return;
    const raw = localStorage.getItem(`afterhours_wp_save_${dateKey}`);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as {
          guesses: GuessRow[];
          hintsUsed: number;
          solved: boolean;
          gaveUp: boolean;
        };
        setGuesses(parsed.guesses);
        setHintsUsed(parsed.hintsUsed);
        setSolved(parsed.solved);
        setGaveUp(parsed.gaveUp);
        return;
      } catch {
        // Ignore broken storage
      }
    }
    setGuesses([]);
    setHintsUsed(0);
    setSolved(false);
    setGaveUp(false);
  }, [mode, dateKey]);

  const persistDaily = (next: {
    guesses: GuessRow[];
    hintsUsed: number;
    solved: boolean;
    gaveUp: boolean;
  }) => {
    if (mode === 'DAILY') {
      localStorage.setItem(`afterhours_wp_save_${dateKey}`, JSON.stringify(next));
    }
  };

  const submitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    if (solved || gaveUp) return;
    const clean = input.trim().slice(0, 30);
    if (!clean) return;

    const lower = clean.toLowerCase();
    if (guesses.some((g) => g.word.toLowerCase() === lower)) {
      setNote(`You already guessed "${clean}"!`);
      setInput('');
      return;
    }

    const res = scoreWordPulseGuess(clean, target);
    const row: GuessRow = {
      word: clean,
      score: res.score,
      label: res.label,
      turn: guesses.length + 1,
    };
    const nextGuesses = [...guesses, row];
    setGuesses(nextGuesses);
    setInput('');
    setNote(res.isWin ? '' : `${row.label} (${row.score}% closeness)`);

    if (res.isWin) {
      setSolved(true);
      if (mode === 'DAILY') {
        setStreak(updateDailyStreak('afterhours_wordpulse', dateKey));
      }
    }
    persistDaily({ guesses: nextGuesses, hintsUsed, solved: res.isWin, gaveUp: false });
  };

  const revealHint = () => {
    if (solved || gaveUp || hintsUsed >= target.hints.length) return;
    const nextHints = hintsUsed + 1;
    setHintsUsed(nextHints);
    persistDaily({ guesses, hintsUsed: nextHints, solved, gaveUp });
  };

  const handleGiveUp = () => {
    setGaveUp(true);
    persistDaily({ guesses, hintsUsed, solved: false, gaveUp: true });
  };

  const startPractice = () => {
    const nextIdx = (practiceIdx + 1) % WORD_PULSE_BANK.length;
    setMode('PRACTICE');
    setPracticeIdx(nextIdx === dailyIndex ? (nextIdx + 1) % WORD_PULSE_BANK.length : nextIdx);
    setGuesses([]);
    setHintsUsed(0);
    setSolved(false);
    setGaveUp(false);
    setNote('');
    setCopied(false);
  };

  const copyShareResult = async () => {
    const heatStrip = guesses
      .slice(-8)
      .map((g) => (g.score >= 100 ? '🟩' : g.score >= 80 ? '🔥' : g.score >= 52 ? '🟠' : g.score >= 30 ? '🟡' : '❄️'))
      .join('');
    const title =
      mode === 'DAILY'
        ? `🌡️ AfterHours Desi Word Pulse #${puzzleNumber}`
        : `🌡️ AfterHours Word Pulse Practice`;
    const line = solved
      ? `${heatStrip} Solved in ${guesses.length} guess${guesses.length > 1 ? 'es' : ''} (${hintsUsed} hints) · Streak: ${streak}🔥`
      : `${heatStrip} Gave up after ${guesses.length} guesses`;
    const text = `${title}\n${line}\nPlay today’s word: ${window.location.origin}/solo`;

    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  // Sort guesses hottest-first so closest clues always float to the top
  const sortedGuesses = useMemo(
    () => [...guesses].sort((a, b) => b.score - a.score),
    [guesses]
  );

  return (
    <div style={{ maxWidth: 640, margin: '20px auto', padding: '0 16px', display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <PillButton onClick={onBack} style={{ fontSize: '0.78rem' }}>
          <ArrowLeft size={14} /> Back to Solo Hub
        </PillButton>
        <div style={{ display: 'flex', gap: 6 }}>
          <span className="bloomm-pill" style={{ fontSize: '0.74rem', color: 'var(--accent)' }}>
            <Flame size={13} /> Streak: {streak}
          </span>
          <span className="bloomm-pill" style={{ fontSize: '0.74rem' }}>
            Category: {target.category}
          </span>
        </div>
      </div>

      <GlassCard style={{ padding: 20, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.74rem', fontWeight: 900, color: 'var(--accent)' }}>
            <Thermometer size={15} />
            {mode === 'DAILY' ? `DESI WORD PULSE #${puzzleNumber} · MIDNIGHT IST` : 'PRACTICE WORD PULSE'}
          </span>
          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            Guesses: {guesses.length}
          </span>
        </div>

        <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
          Guess today’s secret Indian or pop-culture word. Related words glow <strong>Warm</strong> or{' '}
          <strong>Scorching</strong>!
        </p>

        {/* Active Hints */}
        {hintsUsed > 0 && (
          <div style={{ display: 'grid', gap: 6 }}>
            {target.hints.slice(0, hintsUsed).map((h, i) => (
              <div
                key={h}
                style={{
                  padding: '8px 12px',
                  borderRadius: 12,
                  background: 'var(--accent-soft)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                }}
              >
                💡 Hint {i + 1}: {h}
              </div>
            ))}
          </div>
        )}

        {/* Guess Input Bar */}
        {!solved && !gaveUp && (
          <form onSubmit={submitGuess} style={{ display: 'flex', gap: 8 }}>
            <input
              autoFocus
              placeholder="Type a word (e.g. cricket, tea, rain, hostel)..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="bloomm-pill"
              style={{ flex: 1, minWidth: 0, padding: '10px 14px', cursor: 'text' }}
            />
            <PillButton variant="primary" type="submit">
              <Send size={14} /> Pulse
            </PillButton>
          </form>
        )}

        {!solved && !gaveUp && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--accent)' }}>{note}</div>
            <div style={{ display: 'flex', gap: 6 }}>
              <PillButton
                disabled={hintsUsed >= target.hints.length}
                onClick={revealHint}
                style={{ padding: '5px 11px', fontSize: '0.73rem' }}
              >
                <Lightbulb size={13} /> Hint ({hintsUsed}/{target.hints.length})
              </PillButton>
              {guesses.length >= 3 && (
                <PillButton
                  onClick={handleGiveUp}
                  style={{ padding: '5px 11px', fontSize: '0.73rem', color: '#fb7185' }}
                >
                  Reveal Word
                </PillButton>
              )}
            </div>
          </div>
        )}

        {/* Win / Reveal Banner */}
        {(solved || gaveUp) && (
          <div
            style={{
              padding: 14,
              borderRadius: 16,
              background: solved ? 'rgba(34, 197, 94, 0.16)' : 'rgba(251, 113, 133, 0.14)',
              border: `1px solid ${solved ? '#22c55e' : '#fb7185'}`,
              display: 'grid',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 900, fontSize: '1rem' }}>
              <Trophy size={18} color={solved ? '#22c55e' : '#fb7185'} />
              {solved
                ? `Cracked "${target.word}" in ${guesses.length} guess${guesses.length > 1 ? 'es' : ''}!`
                : `Today’s word was "${target.word}"!`}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <PillButton variant="primary" onClick={() => void copyShareResult()}>
                <Copy size={14} /> {copied ? 'Copied Heat Strip!' : 'Share Heat Strip'}
              </PillButton>
              <PillButton onClick={startPractice}>
                <Shuffle size={14} /> Play Practice Word
              </PillButton>
            </div>
          </div>
        )}
      </GlassCard>

      {/* Sorted Hot-to-Cold Closeness Ladder */}
      {sortedGuesses.length > 0 && (
        <GlassCard style={{ padding: 16, display: 'grid', gap: 8 }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)' }}>
            CLOSENESS LADDER (HOTTEST AT TOP)
          </div>
          {sortedGuesses.map((g) => {
            const color = getHeatColor(g.score);
            return (
              <div
                key={`${g.turn}-${g.word}`}
                style={{
                  position: 'relative',
                  overflow: 'hidden',
                  padding: '8px 12px',
                  borderRadius: 12,
                  background: 'var(--bg-pill)',
                  border: `1px solid ${g.score >= 80 ? color : 'var(--border-subtle)'}`,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${g.score}%`,
                    background: color,
                    opacity: 0.18,
                    pointerEvents: 'none',
                  }}
                />
                <span style={{ position: 'relative' }}>
                  #{g.turn} · {g.word}
                </span>
                <span style={{ position: 'relative', color, fontSize: '0.76rem' }}>
                  {g.label} ({g.score}%)
                </span>
              </div>
            );
          })}
        </GlassCard>
      )}
    </div>
  );
}