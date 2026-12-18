import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Coffee,
  Disc3,
  Headphones,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { playPartySound } from '../../audio/soundEffects';
import {
  SOUNDSCAPE_CHANNELS,
  soundscapeEngine,
  SoundscapeId,
} from '../../audio/soundscapeEngine';
import { GlassCard } from '../../ui/primitives/GlassCard';
import { PillButton } from '../../ui/primitives/PillButton';

interface FocusTask {
  id: string;
  text: string;
  done: boolean;
}

const TIMER_PRESETS = [
  { id: 'focus25', label: '25m Focus', seconds: 25 * 60 },
  { id: 'deep50', label: '50m Deep Work', seconds: 50 * 60 },
  { id: 'break5', label: '5m Break', seconds: 5 * 60 },
];

const SOLO_LOFI_STREAMS = [
  { id: 'CFGLoQIhmow', label: '🎧 Lofi Girl Mix' },
  { id: '4xDzrJKXOOY', label: '🌃 Synthwave Night' },
  { id: '5yx6BWlEVcY', label: '☕ Chillhop Beats' },
];

function loadSavedTasks(): FocusTask[] {
  try {
    const raw = localStorage.getItem('afterhours_solo_tasks');
    return raw ? (JSON.parse(raw) as FocusTask[]) : [];
  } catch {
    return [];
  }
}

interface FocusLoftViewProps {
  onBack: () => void;
}

export function FocusLoftView({ onBack }: FocusLoftViewProps) {
  const [presetId, setPresetId] = useState('focus25');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessionsDone, setSessionsDone] = useState(
    () => Number(localStorage.getItem('afterhours_pomodoros') ?? 0)
  );

  const [tasks, setTasks] = useState<FocusTask[]>(loadSavedTasks);
  const [taskDraft, setTaskDraft] = useState('');
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [mix, setMix] = useState<Record<SoundscapeId, number>>({
    rain: 0,
    brown: 0,
    fire: 0,
    wind: 0,
  });

  // Pomodoro countdown tick
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playPartySound('PHASE_CHIME');
          setSessionsDone((count) => {
            const next = count + 1;
            localStorage.setItem('afterhours_pomodoros', String(next));
            return next;
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // Persist Tonight's Tasks cleanly
  useEffect(() => {
    localStorage.setItem('afterhours_solo_tasks', JSON.stringify(tasks));
  }, [tasks]);

  // Fade out Web Audio soundscapes when leaving the Focus Loft
  useEffect(() => {
    return () => soundscapeEngine.stopAll();
  }, []);

  const selectPreset = (id: string, secs: number) => {
    setPresetId(id);
    setRunning(false);
    setSecondsLeft(secs);
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = taskDraft.trim().slice(0, 80);
    if (!clean) return;
    setTasks((prev) => [...prev.slice(0, 5), { id: `t-${Date.now()}`, text: clean, done: false }]);
    setTaskDraft('');
  };

  const updateChannel = (id: SoundscapeId, val: number) => {
    setMix((prev) => ({ ...prev, [id]: val }));
    soundscapeEngine.setVolume(id, val);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div style={{ maxWidth: 740, margin: '20px auto', padding: '0 16px', display: 'grid', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <PillButton onClick={onBack} style={{ fontSize: '0.78rem' }}>
          <ArrowLeft size={14} /> Back to Solo Hub
        </PillButton>
        <span className="bloomm-pill" style={{ fontSize: '0.74rem', color: 'var(--accent)' }}>
          <Coffee size={13} /> {sessionsDone} Focus Sessions Completed
        </span>
      </div>

      {/* Pomodoro Focus Clock */}
      <GlassCard style={{ padding: 24, textAlign: 'center', display: 'grid', gap: 14, justifyItems: 'center' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
          {TIMER_PRESETS.map((p) => (
            <PillButton
              key={p.id}
              active={presetId === p.id}
              onClick={() => selectPreset(p.id, p.seconds)}
              style={{ padding: '5px 12px', fontSize: '0.75rem' }}
            >
              {p.label}
            </PillButton>
          ))}
        </div>

        <div
          style={{
            fontSize: 'clamp(3rem, 9vw, 4.4rem)',
            fontWeight: 900,
            letterSpacing: 3,
            fontVariantNumeric: 'tabular-nums',
            color: running ? 'var(--accent)' : 'var(--text-primary)',
          }}
        >
          {mins}:{secs}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <PillButton variant="primary" onClick={() => setRunning((r) => !r)} style={{ padding: '10px 22px' }}>
            {running ? <Pause size={15} /> : <Play size={15} />}
            {running ? 'Pause Focus' : 'Start Focus'}
          </PillButton>
          <PillButton
            onClick={() => {
              const curr = TIMER_PRESETS.find((p) => p.id === presetId) ?? TIMER_PRESETS[0];
              selectPreset(curr.id, curr.seconds);
            }}
          >
            <RotateCcw size={14} /> Reset
          </PillButton>
        </div>

        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          Tip: Tap the <strong>Layers</strong> icon in the top bar to switch to the animated Daisy Meadow, Snowy Cat, or Aurora scene!
        </div>
      </GlassCard>

      {/* Two-Column Deck: Tonight's Tasks + Personal Soundscapes Mixer */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14 }}>
        {/* Tonight's 3 Tasks Scratchpad */}
        <GlassCard style={{ padding: 18, display: 'grid', gap: 10, alignContent: 'start' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 900, color: 'var(--accent)' }}>
            📝 TONIGHT’S FOCUS TASKS
          </div>

          <form onSubmit={addTask} style={{ display: 'flex', gap: 6 }}>
            <input
              placeholder="Add a goal for this session..."
              value={taskDraft}
              onChange={(e) => setTaskDraft(e.target.value)}
              className="bloomm-pill"
              style={{ flex: 1, minWidth: 0, padding: '7px 12px', fontSize: '0.78rem', cursor: 'text' }}
            />
            <PillButton variant="primary" type="submit" style={{ padding: '7px 12px' }}>
              <Plus size={14} />
            </PillButton>
          </form>

          {tasks.length === 0 ? (
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', padding: '6px 2px' }}>
              Keep it light — add 1 to 3 concrete things to finish tonight.
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 6 }}>
              {tasks.map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 12,
                    background: 'var(--bg-pill)',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))
                    }
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: t.done ? '#22c55e' : 'var(--text-muted)', display: 'flex' }}
                  >
                    {t.done ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                  </button>
                  <span style={{ flex: 1, textDecoration: t.done ? 'line-through' : 'none', opacity: t.done ? 0.55 : 1 }}>
                    {t.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#fb7185', display: 'flex' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Personal Soundscapes Mixer */}
        <GlassCard style={{ padding: 18, display: 'grid', gap: 10, alignContent: 'start' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', fontWeight: 900, color: 'var(--accent)' }}>
              <Headphones size={14} /> PERSONAL SOUNDSCAPES
            </span>
            <button
              type="button"
              onClick={() => {
                setMix({ rain: 0, brown: 0, fire: 0, wind: 0 });
                soundscapeEngine.stopAll();
              }}
              className="bloomm-pill"
              style={{ padding: '3px 9px', fontSize: '0.68rem' }}
            >
              Mute All
            </button>
          </div>

          <div style={{ display: 'grid', gap: 9 }}>
            {SOUNDSCAPE_CHANNELS.map((ch) => (
              <div key={ch.id} style={{ display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 700 }}>
                  <span>{ch.emoji} {ch.label}</span>
                  <span style={{ color: 'var(--text-muted)' }}>{mix[ch.id]}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={mix[ch.id]}
                  onChange={(e) => updateChannel(ch.id, Number(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--accent)', cursor: 'pointer' }}
                />
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Solo Lo-Fi YouTube Radio Layer */}
      <GlassCard style={{ padding: 16, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', fontWeight: 900, color: 'var(--accent)' }}>
            <Disc3 size={14} /> LAYER LO-FI MUSIC
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SOLO_LOFI_STREAMS.map((s) => (
              <PillButton
                key={s.id}
                active={activeVideoId === s.id}
                onClick={() => setActiveVideoId((curr) => (curr === s.id ? null : s.id))}
                style={{ padding: '4px 10px', fontSize: '0.72rem' }}
              >
                {s.label}
              </PillButton>
            ))}
          </div>
        </div>

        {activeVideoId && (
          <div style={{ width: '100%', aspectRatio: '16 / 6', borderRadius: 14, overflow: 'hidden', background: '#050814' }}>
            <iframe
              width="100%"
              height="100%"
              src={`https://www.youtube.com/embed/${activeVideoId}?autoplay=1&rel=0`}
              title="Solo Lo-Fi Stream"
              allow="autoplay; encrypted-media"
              style={{ border: 'none' }}
            />
          </div>
        )}
      </GlassCard>
    </div>
  );
}