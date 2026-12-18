import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Copy, Flame, RotateCcw, Trophy, Zap } from 'lucide-react';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';

type Stage = 'IDLE' | 'WAITING' | 'GO' | 'FAKEOUT' | 'RESULT' | 'DONE';

interface FakeoutReflexGameProps {
  onBack: () => void;
}

const TOTAL_ROUNDS = 5;

export function FakeoutReflexGame({ onBack }: FakeoutReflexGameProps) {
  const [stage, setStage] = useState<Stage>('IDLE');
  const [round, setRound] = useState(1);
  const [scores, setScores] = useState<number[]>([]);
  const [statusMsg, setStatusMsg] = useState('Tap Start — hit EMERALD fast, ignore CRIMSON fakeouts!');
  const [copied, setCopied] = useState(false);
  const [bestPb, setBestPb] = useState<number | null>(() => {
    const raw = localStorage.getItem('afterhours_reflex_pb');
    return raw ? Number(raw) : null;
  });

  const timerRef = useRef<number | null>(null);
  const goAtRef = useRef<number>(0);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  const scheduleSignal = (nextRound: number) => {
    clearTimer();
    setStage('WAITING');
    setStatusMsg(`Round ${nextRound}/${TOTAL_ROUNDS} — Wait for EMERALD...`);

    const delayMs = 1300 + Math.floor(Math.random() * 2100);
    timerRef.current = window.setTimeout(() => {
      // 32% chance of a Crimson Fakeout trap!
      const isFakeout = Math.random() < 0.32;
      if (isFakeout) {
        setStage('FAKEOUT');
        setStatusMsg('🚨 FAKEOUT! DO NOT TAP!');
        timerRef.current = window.setTimeout(() => {
          // Player survived the fakeout — schedule the real Emerald flash cleanly
          setStage('WAITING');
          setStatusMsg('Nice discipline! Stay ready for EMERALD...');
          timerRef.current = window.setTimeout(() => {
            goAtRef.current = performance.now();
            setStage('GO');
            setStatusMsg('⚡ TAP NOW!');
          }, 900 + Math.floor(Math.random() * 1400));
        }, 1050);
      } else {
        goAtRef.current = performance.now();
        setStage('GO');
        setStatusMsg('⚡ TAP NOW!');
      }
    }, delayMs);
  };

  const startRun = () => {
    setScores([]);
    setRound(1);
    setCopied(false);
    scheduleSignal(1);
  };

  const finishRound = (ms: number, note: string) => {
    clearTimer();
    const updated = [...scores, ms];
    setScores(updated);
    setStatusMsg(note);

    if (round >= TOTAL_ROUNDS) {
      const avg = Math.round(updated.reduce((a, b) => a + b, 0) / updated.length);
      if (bestPb === null || avg < bestPb) {
        setBestPb(avg);
        localStorage.setItem('afterhours_reflex_pb', String(avg));
      }
      setStage('DONE');
    } else {
      setStage('RESULT');
      const nextR = round + 1;
      setRound(nextR);
      timerRef.current = window.setTimeout(() => scheduleSignal(nextR), 1150);
    }
  };

  const handlePadPress = () => {
    if (stage === 'IDLE' || stage === 'DONE') return startRun();
    if (stage === 'RESULT') return;

    if (stage === 'WAITING') {
      finishRound(500, '😬 Too early! +500ms penalty');
    } else if (stage === 'FAKEOUT') {
      finishRound(600, '💀 Caught by the Crimson Fakeout! +600ms penalty');
    } else if (stage === 'GO') {
      const reaction = Math.max(85, Math.round(performance.now() - goAtRef.current));
      const label = reaction < 190 ? '🔥 GODLIKE!' : reaction < 260 ? '⚡ Crisp!' : '👍 Solid!';
      finishRound(reaction, `${reaction}ms — ${label}`);
    }
  };

  const avgMs =
    scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

  const copyFlex = async () => {
    if (!avgMs) return;
    const text = `⚡ AfterHours Fakeout Reflex: ${avgMs}ms avg (${scores.join('ms, ')}ms) — beat my 2 AM reflexes at ${window.location.origin}/solo`;
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const padBg =
    stage === 'GO'
      ? 'rgba(34, 197, 94, 0.28)'
      : stage === 'FAKEOUT'
        ? 'rgba(225, 29, 72, 0.34)'
        : 'var(--bg-pill)';

  const padBorder =
    stage === 'GO'
      ? '#22c55e'
      : stage === 'FAKEOUT'
        ? '#e11d48'
        : 'var(--border-subtle)';

  return (
    <div style={{ maxWidth: 620, margin: '20px auto', padding: '0 16px', display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <PillButton onClick={onBack} style={{ fontSize: '0.78rem' }}>
          <ArrowLeft size={14} /> Back to Solo Hub
        </PillButton>
        <span className="bloomm-pill" style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>
          <Trophy size={13} /> Best PB: {bestPb !== null ? `${bestPb}ms` : '—'}
        </span>
      </div>

      <GlassCard style={{ padding: 20, display: 'grid', gap: 14, textAlign: 'center' }}>
        <div style={{ fontSize: '0.76rem', fontWeight: 900, color: 'var(--accent)' }}>
          ⚡ FAKEOUT REFLEX · 5-ROUND SPEED RUN
        </div>

        {/* Full-Area Tap / Click Reflex Pad */}
        <button
          type="button"
          onPointerDown={handlePadPress}
          style={{
            minHeight: 220,
            borderRadius: 22,
            border: `2.5px solid ${padBorder}`,
            background: padBg,
            color: 'var(--text-primary)',
            cursor: 'pointer',
            fontFamily: 'inherit',
            display: 'grid',
            placeItems: 'center',
            padding: 20,
            transition: 'background 90ms ease, border-color 90ms ease',
            userSelect: 'none',
          }}
        >
          <div style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
            {stage === 'GO' ? (
              <Zap size={44} color="#22c55e" />
            ) : stage === 'FAKEOUT' ? (
              <Flame size={44} color="#fb7185" />
            ) : (
              <Zap size={32} color="var(--accent)" />
            )}
            <div style={{ fontSize: '1.25rem', fontWeight: 900 }}>{statusMsg}</div>
            {stage === 'IDLE' && (
              <span className="bloomm-btn-primary" style={{ marginTop: 6 }}>
                Tap Anywhere Here to Start
              </span>
            )}
          </div>
        </button>

        {/* Live Round Chips */}
        {scores.length > 0 && (
          <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            {scores.map((ms, idx) => (
              <span key={idx} className="bloomm-pill" style={{ padding: '4px 10px', fontSize: '0.75rem' }}>
                R{idx + 1}: {ms}ms
              </span>
            ))}
          </div>
        )}

        {stage === 'DONE' && avgMs !== null && (
          <div style={{ display: 'grid', gap: 10 }}>
            <div style={{ fontSize: '1.35rem', fontWeight: 900, color: 'var(--accent)' }}>
              Final Average: {avgMs}ms
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <PillButton variant="primary" onClick={startRun}>
                <RotateCcw size={14} /> Run Again
              </PillButton>
              <PillButton onClick={() => void copyFlex()}>
                <Copy size={14} /> {copied ? 'Copied Flex Score!' : 'Copy Score for WhatsApp'}
              </PillButton>
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}