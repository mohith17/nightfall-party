import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  MessageSquare,
  Search,
  ShieldAlert,
  Shuffle,
  Siren,
  Theater,
} from 'lucide-react';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';
import { getDailyStreak, getIstDateInfo, updateDailyStreak } from './istDaily';
import { READ_THE_ROOM_CASES, ReadRoomCase } from './readTheRoomCases';

interface ReadTheRoomGameProps {
  onBack: () => void;
}

const DRILL_TIME_SEC = 90;

export function ReadTheRoomGame({ onBack }: ReadTheRoomGameProps) {
  const { dateKey, dayIndex, puzzleNumber } = useMemo(() => getIstDateInfo(), []);
  const dailyIndex = dayIndex % READ_THE_ROOM_CASES.length;

  const [mode, setMode] = useState<'DAILY' | 'PRACTICE'>('DAILY');
  const [practiceIdx, setPracticeIdx] = useState((dailyIndex + 1) % READ_THE_ROOM_CASES.length);
  const [roundUnlocked, setRoundUnlocked] = useState<1 | 2>(1);
  const [scanMode, setScanMode] = useState(false);
  const [scannedResult, setScannedResult] = useState<{ playerId: string; isMafia: boolean } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(DRILL_TIME_SEC);
  const [streak, setStreak] = useState(() => getDailyStreak('afterhours_readroom'));
  const [copied, setCopied] = useState(false);

  const activeCase: ReadRoomCase =
    mode === 'DAILY' ? READ_THE_ROOM_CASES[dailyIndex] : READ_THE_ROOM_CASES[practiceIdx];

  const nameOf = (id: string) => activeCase.players.find((p) => p.id === id)?.name ?? 'Player';
  const mafiaIds = activeCase.players.filter((p) => p.role === 'MAFIA').map((p) => p.id);

  // Restore saved Daily Drill result if already completed today
  useEffect(() => {
    if (mode !== 'DAILY') return;
    const raw = localStorage.getItem(`afterhours_rr_save_${dateKey}`);
    if (raw) {
      try {
        const saved = JSON.parse(raw) as {
          selectedIds: string[];
          submitted: boolean;
          secondsLeft: number;
          scannedResult: { playerId: string; isMafia: boolean } | null;
        };
        setSelectedIds(saved.selectedIds);
        setSubmitted(saved.submitted);
        setSecondsLeft(saved.secondsLeft);
        setScannedResult(saved.scannedResult);
        setRoundUnlocked(2);
        return;
      } catch {
        // Ignore invalid storage
      }
    }
    setRoundUnlocked(1);
    setScanMode(false);
    setScannedResult(null);
    setSelectedIds([]);
    setSubmitted(false);
    setSecondsLeft(DRILL_TIME_SEC);
  }, [mode, dateKey]);

  // 90-second drill countdown
  useEffect(() => {
    if (submitted) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setSubmitted(true);
          setRoundUnlocked(2);
          if (mode === 'DAILY') {
            localStorage.setItem(
              `afterhours_rr_save_${dateKey}`,
              JSON.stringify({ selectedIds, submitted: true, secondsLeft: 0, scannedResult })
            );
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [submitted, mode, dateKey, selectedIds, scannedResult]);

  const handleSuspectTap = (playerId: string) => {
    if (submitted) return;

    // 1-Shot Detective Scan mode
    if (scanMode && !scannedResult) {
      const target = activeCase.players.find((p) => p.id === playerId);
      if (target) {
        setScannedResult({ playerId, isMafia: target.role === 'MAFIA' });
        setScanMode(false);
      }
      return;
    }

    // Toggle accusation (pick exactly 2 Mafia)
    setSelectedIds((prev) => {
      if (prev.includes(playerId)) return prev.filter((id) => id !== playerId);
      if (prev.length >= 2) return [prev[1], playerId];
      return [...prev, playerId];
    });
  };

  const lockVerdict = () => {
    if (submitted || selectedIds.length !== 2) return;
    setSubmitted(true);
    setRoundUnlocked(2);

    const hits = selectedIds.filter((id) => mafiaIds.includes(id)).length;
    if (hits === 2 && mode === 'DAILY') {
      setStreak(updateDailyStreak('afterhours_readroom', dateKey));
    }
    if (mode === 'DAILY') {
      localStorage.setItem(
        `afterhours_rr_save_${dateKey}`,
        JSON.stringify({ selectedIds, submitted: true, secondsLeft, scannedResult })
      );
    }
  };

  const startPractice = () => {
    const nextIdx = (practiceIdx + 1) % READ_THE_ROOM_CASES.length;
    setMode('PRACTICE');
    setPracticeIdx(nextIdx === dailyIndex ? (nextIdx + 1) % READ_THE_ROOM_CASES.length : nextIdx);
    setRoundUnlocked(1);
    setScanMode(false);
    setScannedResult(null);
    setSelectedIds([]);
    setSubmitted(false);
    setSecondsLeft(DRILL_TIME_SEC);
    setCopied(false);
  };

  const caughtCount = selectedIds.filter((id) => mafiaIds.includes(id)).length;
  const timeUsed = DRILL_TIME_SEC - secondsLeft;
  const perfectCatch = submitted && caughtCount === 2;

  const copyShareResult = async () => {
    const icons = selectedIds.map((id) => (mafiaIds.includes(id) ? '🎯' : '❌')).join('');
    const scanNote = scannedResult ? '1 Scan' : 'No-Scan Pro';
    const header =
      mode === 'DAILY'
        ? `🎭 AfterHours Read the Room #${puzzleNumber}`
        : `🎭 AfterHours Mafia Drill Practice`;
    const body = `${icons || '⏱️'} ${caughtCount}/2 Mafia Caught in ${timeUsed}s (${scanNote}) · Streak: ${streak}🔥`;
    const text = `${header}\n${body}\nTest your Mafia radar: ${window.location.origin}/solo`;

    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div style={{ maxWidth: 700, margin: '20px auto', padding: '0 16px', display: 'grid', gap: 14 }}>
      {/* Top Controls */}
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
            style={{ fontSize: '0.74rem', color: secondsLeft <= 15 && !submitted ? '#fb7185' : 'var(--text-primary)' }}
          >
            <Clock size={13} /> {secondsLeft}s
          </span>
        </div>
      </div>

      {/* Case Header & Dawn Report */}
      <GlassCard style={{ padding: 18, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.73rem', fontWeight: 900, color: 'var(--accent)' }}>
            <Theater size={15} />
            {mode === 'DAILY' ? `READ THE ROOM #${puzzleNumber} · DAILY DRILL` : 'PRACTICE MAFIA DRILL'}
          </span>
          <span className="bloomm-pill" style={{ padding: '3px 9px', fontSize: '0.68rem' }}>
            Catch 2 Lying Mafia
          </span>
        </div>

        <h2 style={{ fontSize: '1.25rem', margin: 0 }}>{activeCase.title}</h2>
        <div
          style={{
            padding: '10px 13px',
            borderRadius: 14,
            background: 'var(--accent-soft)',
            border: '1px solid var(--accent)',
            fontSize: '0.8rem',
            fontWeight: 700,
            lineHeight: 1.45,
          }}
        >
          🌅 {activeCase.dawnReport}
        </div>
      </GlassCard>

      {/* Live Banter Chat Transcript (Round 1 -> Unlock Round 2) */}
      <GlassCard style={{ padding: 16, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.73rem', fontWeight: 900, color: 'var(--accent)' }}>
            <MessageSquare size={14} /> LOBBY CHAT LOG · ROUND {roundUnlocked}/2
          </span>
          {roundUnlocked === 1 && !submitted && (
            <PillButton
              variant="primary"
              onClick={() => setRoundUnlocked(2)}
              style={{ padding: '5px 12px', fontSize: '0.73rem' }}
            >
              Reveal Round 2 Cross-Fire →
            </PillButton>
          )}
        </div>

        <div style={{ display: 'grid', gap: 7 }}>
          {activeCase.round1.map((line, i) => (
            <div
              key={`r1-${i}`}
              style={{ padding: '8px 11px', borderRadius: 12, background: 'var(--bg-pill)', fontSize: '0.8rem', lineHeight: 1.45 }}
            >
              <strong style={{ color: 'var(--accent)' }}>{nameOf(line.playerId)}:</strong> {line.text}
            </div>
          ))}

          {roundUnlocked === 2 && (
            <>
              <div style={{ fontSize: '0.68rem', fontWeight: 900, color: 'var(--text-muted)', textAlign: 'center', margin: '4px 0' }}>
                — ROUND 2: HEAT TURNS UP —
              </div>
              {activeCase.round2.map((line, i) => (
                <div
                  key={`r2-${i}`}
                  style={{
                    padding: '8px 11px',
                    borderRadius: 12,
                    background: 'var(--bg-pill)',
                    borderLeft: '3px solid var(--accent)',
                    fontSize: '0.8rem',
                    lineHeight: 1.45,
                  }}
                >
                  <strong style={{ color: 'var(--accent)' }}>{nameOf(line.playerId)}:</strong> {line.text}
                </div>
              ))}
            </>
          )}
        </div>
      </GlassCard>

      {/* Detective 1-Shot Scan Tool & Suspect Selector Grid */}
      <GlassCard style={{ padding: 16, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 800 }}>
            {scanMode
              ? '🔍 Tap 1 suspect below to run your Classified Detective Scan!'
              : `Tap the 2 Mafia suspects (${selectedIds.length}/2 selected):`}
          </span>

          {!submitted && !scannedResult && (
            <PillButton
              active={scanMode}
              onClick={() => setScanMode((v) => !v)}
              style={{ padding: '5px 11px', fontSize: '0.73rem', borderColor: '#38bdf8', color: '#38bdf8' }}
            >
              <Search size={13} /> {scanMode ? 'Cancel Scan' : 'Use 1-Shot Detective Scan'}
            </PillButton>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 }}>
          {activeCase.players.map((p) => {
            const isPicked = selectedIds.includes(p.id);
            const isMafia = p.role === 'MAFIA';
            const isScanned = scannedResult?.playerId === p.id;

            const border = submitted
              ? isMafia
                ? '#fb7185'
                : '#22c55e'
              : scanMode
                ? '#38bdf8'
                : isPicked
                  ? 'var(--accent)'
                  : 'var(--border-subtle)';

            return (
              <button
                key={p.id}
                type="button"
                disabled={submitted}
                onClick={() => handleSuspectTap(p.id)}
                className="bloomm-card"
                style={{
                  padding: '12px 10px',
                  textAlign: 'center',
                  cursor: submitted ? 'default' : 'pointer',
                  borderColor: border,
                  background: isPicked && !submitted ? 'var(--accent-soft)' : 'var(--bg-pill)',
                  display: 'grid',
                  gap: 5,
                  justifyItems: 'center',
                }}
              >
                <span style={{ fontWeight: 900, fontSize: '0.88rem' }}>{p.name}</span>

                {isScanned && !submitted && (
                  <span
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 900,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: scannedResult.isMafia ? 'rgba(225, 29, 72, 0.2)' : 'rgba(34, 197, 94, 0.2)',
                      color: scannedResult.isMafia ? '#fb7185' : '#22c55e',
                    }}
                  >
                    {scannedResult.isMafia ? '🚨 MAFIA' : '✓ INNOCENT'}
                  </span>
                )}

                {submitted && (
                  <span
                    style={{
                      fontSize: '0.66rem',
                      fontWeight: 900,
                      color: isMafia ? '#fb7185' : '#22c55e',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    {isMafia ? <Siren size={11} /> : <CheckCircle2 size={11} />}
                    {p.role}
                  </span>
                )}

                {!submitted && isPicked && (
                  <span style={{ fontSize: '0.66rem', fontWeight: 800, color: 'var(--accent)' }}>
                    🎯 Accused
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {!submitted && (
          <PillButton
            variant="primary"
            disabled={selectedIds.length !== 2}
            onClick={lockVerdict}
            style={{ justifyContent: 'center' }}
          >
            <ShieldAlert size={15} /> Lock Final Accusation ({selectedIds.length}/2)
          </PillButton>
        )}
      </GlassCard>

      {/* Post-Drill Breakdown & Share Bar */}
      {submitted && (
        <GlassCard
          style={{
            padding: 18,
            borderColor: perfectCatch ? '#22c55e' : '#fb7185',
            display: 'grid',
            gap: 10,
          }}
        >
          <div style={{ fontWeight: 900, fontSize: '1.02rem', color: perfectCatch ? '#22c55e' : '#fb7185' }}>
            {perfectCatch
              ? `🎯 PERFECT READ! Caught both Mafia in ${timeUsed}s!`
              : caughtCount === 1
                ? '😬 HALF-READ! You caught 1 of 2 Mafia — one slipped away!'
                : '💀 FOOLED BY THE SYNDICATE! Both Mafia walked free!'}
          </div>
          <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--accent)' }}>
            PRO MAFIA SKILL: {activeCase.tacticTag.toUpperCase()}
          </div>
          <div style={{ fontSize: '0.82rem', lineHeight: 1.5 }}>{activeCase.breakdown}</div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <PillButton variant="primary" onClick={() => void copyShareResult()}>
              <Copy size={14} /> {copied ? 'Copied Verdict!' : 'Share Result for WhatsApp'}
            </PillButton>
            <PillButton onClick={startPractice}>
              <Shuffle size={14} /> Next Practice Lobby
            </PillButton>
          </div>
        </GlassCard>
      )}
    </div>
  );
}