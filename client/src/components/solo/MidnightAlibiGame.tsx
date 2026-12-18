import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  FileSearch,
  Flame,
  ShieldAlert,
  Shuffle,
} from 'lucide-react';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';
import { ALIBI_CASES, AlibiCase } from './alibiCases';
import { getDailyStreak, getIstDateInfo, updateDailyStreak } from './istDaily';

interface MidnightAlibiGameProps {
  onBack: () => void;
}

const CASE_TIME_LIMIT_SEC = 90;

export function MidnightAlibiGame({ onBack }: MidnightAlibiGameProps) {
  const { dateKey, dayIndex, puzzleNumber } = useMemo(() => getIstDateInfo(), []);
  const dailyCaseIndex = dayIndex % ALIBI_CASES.length;

  const [mode, setMode] = useState<'DAILY' | 'PRACTICE'>('DAILY');
  const [practiceIdx, setPracticeIdx] = useState((dailyCaseIndex + 1) % ALIBI_CASES.length);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(CASE_TIME_LIMIT_SEC);
  const [solved, setSolved] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [streak, setStreak] = useState(() => getDailyStreak('afterhours_alibi'));
  const [copied, setCopied] = useState(false);

  const activeCase: AlibiCase =
    mode === 'DAILY' ? ALIBI_CASES[dailyCaseIndex] : ALIBI_CASES[practiceIdx];

  // Restore saved Daily progress if already played today
  useEffect(() => {
    if (mode !== 'DAILY') return;
    const savedRaw = localStorage.getItem(`afterhours_alibi_save_${dateKey}`);
    if (savedRaw) {
      try {
        const parsed = JSON.parse(savedRaw) as {
          guesses: string[];
          solved: boolean;
          timedOut: boolean;
          secondsLeft: number;
        };
        setGuesses(parsed.guesses);
        setSolved(parsed.solved);
        setTimedOut(parsed.timedOut);
        setSecondsLeft(parsed.secondsLeft);
        return;
      } catch {
        // Ignore corrupted cache
      }
    }
    setGuesses([]);
    setSolved(false);
    setTimedOut(false);
    setSecondsLeft(CASE_TIME_LIMIT_SEC);
  }, [mode, dateKey]);

  const isFinished = solved || timedOut || guesses.length >= 3;

  // 90-second countdown timer
  useEffect(() => {
    if (isFinished) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimedOut(true);
          if (mode === 'DAILY') {
            localStorage.setItem(
              `afterhours_alibi_save_${dateKey}`,
              JSON.stringify({ guesses, solved: false, timedOut: true, secondsLeft: 0 })
            );
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isFinished, mode, dateKey, guesses]);

  const accuseSuspect = (suspectId: string) => {
    if (isFinished || guesses.includes(suspectId)) return;
    const nextGuesses = [...guesses, suspectId];
    const hit = suspectId === activeCase.culpritId;

    setGuesses(nextGuesses);
    if (hit) {
      setSolved(true);
      if (mode === 'DAILY') {
        setStreak(updateDailyStreak('afterhours_alibi', dateKey));
      }
    }

    if (mode === 'DAILY') {
      localStorage.setItem(
        `afterhours_alibi_save_${dateKey}`,
        JSON.stringify({
          guesses: nextGuesses,
          solved: hit,
          timedOut: false,
          secondsLeft,
        })
      );
    }
  };

  const launchPracticeCase = () => {
    const nextIdx = (practiceIdx + 1) % ALIBI_CASES.length;
    setMode('PRACTICE');
    setPracticeIdx(nextIdx === dailyCaseIndex ? (nextIdx + 1) % ALIBI_CASES.length : nextIdx);
    setGuesses([]);
    setSolved(false);
    setTimedOut(false);
    setSecondsLeft(CASE_TIME_LIMIT_SEC);
    setCopied(false);
  };

  const timeUsed = CASE_TIME_LIMIT_SEC - secondsLeft;

  const copyShareGrid = async () => {
    const grid = guesses
      .map((g) => (g === activeCase.culpritId ? '🟩' : '🟥'))
      .join('');
    const header =
      mode === 'DAILY'
        ? `🔍 AfterHours Midnight Alibi #${puzzleNumber}`
        : `🔍 AfterHours Alibi Practice`;
    const resultLine = solved
      ? `🕵️‍♂️ ${grid} Solved in ${timeUsed}s · Streak: ${streak}🔥`
      : `💀 ${grid || '⏱️'} Case Cold`;
    const text = `${header}\n${resultLine}\nCrack today’s contradiction: ${window.location.origin}/solo`;

    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div style={{ maxWidth: 680, margin: '20px auto', padding: '0 16px', display: 'grid', gap: 14 }}>
      {/* Top Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <PillButton onClick={onBack} style={{ fontSize: '0.78rem' }}>
          <ArrowLeft size={14} /> Back to Solo Hub
        </PillButton>
        <div style={{ display: 'flex', gap: 6 }}>
          <span className="bloomm-pill" style={{ fontSize: '0.74rem', color: 'var(--accent)' }}>
            <Flame size={13} /> Streak: {streak}
          </span>
          <span
            className="bloomm-pill"
            style={{
              fontSize: '0.74rem',
              color: secondsLeft <= 15 && !isFinished ? '#fb7185' : 'var(--text-primary)',
            }}
          >
            <Clock size={13} /> {secondsLeft}s
          </span>
        </div>
      </div>

      {/* Case File Header & Verified Evidence */}
      <GlassCard style={{ padding: 20, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.73rem', fontWeight: 900, color: 'var(--accent)' }}>
            <FileSearch size={15} />
            {mode === 'DAILY' ? `DAILY CASE #${puzzleNumber} · RESETS MIDNIGHT IST` : 'PRACTICE CASE FILE'}
          </span>
          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)' }}>
            Attempts: {guesses.length}/3
          </span>
        </div>

        <h2 style={{ fontSize: '1.3rem', margin: 0 }}>{activeCase.title}</h2>
        <p style={{ fontSize: '0.84rem', margin: 0, lineHeight: 1.5 }}>{activeCase.crimeSummary}</p>

        {/* Two Verified Clues */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 16,
            background: 'var(--accent-soft)',
            border: '1px solid var(--accent)',
            display: 'grid',
            gap: 6,
          }}
        >
          <div style={{ fontSize: '0.7rem', fontWeight: 900, color: 'var(--accent)', letterSpacing: 0.7 }}>
            VERIFIED EVIDENCE TIMELINE
          </div>
          {activeCase.evidence.map((clue) => (
            <div key={clue} style={{ fontSize: '0.8rem', fontWeight: 700, lineHeight: 1.45 }}>
              {clue}
            </div>
          ))}
        </div>
      </GlassCard>

      {/* 4 Suspect Alibi Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
        {activeCase.suspects.map((s) => {
          const picked = guesses.includes(s.id);
          const isCulprit = s.id === activeCase.culpritId;
          const showCorrect = isFinished && isCulprit;
          const showWrong = picked && !isCulprit;

          return (
            <GlassCard
              key={s.id}
              interactive={!isFinished && !picked}
              onClick={() => accuseSuspect(s.id)}
              style={{
                padding: 15,
                display: 'grid',
                gap: 6,
                borderColor: showCorrect ? '#22c55e' : showWrong ? '#fb7185' : 'var(--border-subtle)',
                background: showCorrect
                  ? 'rgba(34, 197, 94, 0.16)'
                  : showWrong
                    ? 'rgba(251, 113, 133, 0.14)'
                    : 'var(--bg-card)',
                opacity: showWrong ? 0.72 : 1,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 900, fontSize: '0.92rem' }}>
                  {s.name}{' '}
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    ({s.role})
                  </span>
                </span>
                {showCorrect && <CheckCircle2 size={16} color="#22c55e" />}
                {showWrong && <ShieldAlert size={16} color="#fb7185" />}
              </div>
              <div style={{ fontSize: '0.8rem', lineHeight: 1.45, fontStyle: 'italic' }}>
                “{s.alibi}”
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* Verdict & Wordle-Style Share Bar */}
      {isFinished && (
        <GlassCard
          style={{
            padding: 18,
            borderColor: solved ? '#22c55e' : '#fb7185',
            display: 'grid',
            gap: 10,
          }}
        >
          <div style={{ fontWeight: 900, fontSize: '1rem', color: solved ? '#22c55e' : '#fb7185' }}>
            {solved
              ? `🎯 CASE CLOSED IN ${timeUsed}s!`
              : timedOut
                ? '⏱️ TIME UP — THE CULPRIT ESCAPED!'
                : '💀 OUT OF ATTEMPTS — CASE COLD!'}
          </div>
          <div style={{ fontSize: '0.82rem', lineHeight: 1.5 }}>{activeCase.explanation}</div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <PillButton variant="primary" onClick={() => void copyShareGrid()}>
              <Copy size={14} /> {copied ? 'Copied Grid!' : 'Share Result Grid'}
            </PillButton>
            <PillButton onClick={launchPracticeCase}>
              <Shuffle size={14} /> Play Practice Case
            </PillButton>
          </div>
        </GlassCard>
      )}
    </div>
  );
}