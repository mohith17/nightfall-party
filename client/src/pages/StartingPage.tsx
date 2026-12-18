import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Brain,
  Coffee,
  Disc3,
  DoorOpen,
  EyeOff,
  Gamepad2,
  Mic,
  Moon,
  Radio,
  Share2,
  ShieldCheck,
  Sofa,
  Sparkles,
  Theater,
  Users,
  Zap,
} from 'lucide-react';
import { ServerStatsPayload } from '@nightfall/shared';
import { socket } from '../socket/socketClient';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';

const HOUSE_PERKS = [
  {
    icon: <Mic size={18} />,
    title: 'Phase-Isolated Voice',
    desc: 'Mics auto-lock during secret night turns & route eliminated players to Ghost channels automatically.',
  },
  {
    icon: <DoorOpen size={18} />,
    title: '0ms Side Booths',
    desc: 'Hop from the Main Lounge into private Side Booths and back without ever dropping LiveKit audio.',
  },
  {
    icon: <Disc3 size={18} />,
    title: 'Synced Lo-Fi Jukebox',
    desc: 'Paste any YouTube link + flip Chill, Spicy, or Chaos Icebreaker cards to keep vibes alive.',
  },
  {
    icon: <Coffee size={18} />,
    title: 'Solo Focus Loft & Daily Games',
    desc: 'Layer procedural rain, brown noise & Pomodoro focus—or crack 3 daily IST deduction puzzles solo.',
  },
  {
    icon: <Award size={18} />,
    title: 'Cloud Streaks & Flex Auras',
    desc: 'Optional 1-tap Google sync saves your match history, win streaks & glowing voice-ring cosmetics.',
  },
  {
    icon: <Share2 size={18} />,
    title: '9:16 Story Recap Cards',
    desc: 'Export a crisp 1080×1920 MVP award PNG after every match for instant WhatsApp Status & IG Stories.',
  },
];

const VOICE_MODES = [
  {
    id: 'mafia',
    title: 'Nightfall: Mafia',
    tag: '4–15 Players',
    desc: 'Silent night roles, 10s Last Wills, Detective dossiers & Chaos mods.',
    icon: <Moon size={19} />,
  },
  {
    id: 'undercover',
    title: 'Undercover: Word Bluff',
    tag: '4–15 Players',
    desc: 'Spot who got the odd secret word in 1-sentence voice clues.',
    icon: <EyeOff size={19} />,
  },
  {
    id: 'avalon',
    title: 'Secret Council',
    tag: '4–10 Players',
    desc: 'Form mission teams, bluff the vote & snipe the hidden Oracle.',
    icon: <ShieldCheck size={19} />,
  },
  {
    id: 'wavelength',
    title: 'Vibe Dial',
    tag: '4–15 Players',
    desc: 'Argue over wild spectrum clues and lock the needle together.',
    icon: <Radio size={19} />,
  },
];

const SOLO_PREVIEW = [
  { label: '☕ Focus Loft + Rain Mixer', icon: <Coffee size={14} /> },
  { label: '🔍 Midnight Alibi (Daily)', icon: <Sparkles size={14} /> },
  { label: '🌡️ Desi Word Pulse (Daily)', icon: <Brain size={14} /> },
  { label: '🎭 Read the Room Mafia Drill', icon: <Theater size={14} /> },
  { label: '⚡ Fakeout Reflex Run', icon: <Zap size={14} /> },
];

export function StartingPage() {
  const navigate = useNavigate();
  const [quickCode, setQuickCode] = useState('');
  const [stats, setStats] = useState<ServerStatsPayload | null>(null);
  const [online, setOnline] = useState(socket.connected);

  useEffect(() => {
    const fetchStats = () => {
      if (!socket.connected) return;
      socket.emit('server:getStats', (res) => setStats(res));
    };
    const onConnect = () => {
      setOnline(true);
      fetchStats();
    };
    const onDisconnect = () => setOnline(false);

    if (socket.connected) fetchStats();
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  const handleQuickJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
    if (clean.length === 4) navigate(`/group?room=${clean}`);
    else navigate('/group');
  };

  return (
    <div style={{ maxWidth: 1040, margin: '18px auto 0', padding: '0 14px', display: 'grid', gap: 16 }}>
      {/* Hero Banner */}
      <GlassCard
        style={{
          padding: 'clamp(22px, 4vw, 38px) clamp(18px, 3.5vw, 32px)',
          textAlign: 'center',
          display: 'grid',
          gap: 14,
          justifyItems: 'center',
        }}
      >
        <span
          className="bloomm-pill"
          style={{
            padding: '5px 13px',
            fontSize: '0.73rem',
            borderColor: online ? 'rgba(34, 197, 94, 0.45)' : 'var(--border-subtle)',
            color: online ? '#22c55e' : 'var(--text-muted)',
          }}
        >
          <Sparkles size={13} />
          {online
            ? `LIVE NOW · ${stats?.activeRooms ?? 0} Active Rooms · ${stats?.connectedDevices ?? 1} Online`
            : 'Waking AfterHours Arena...'}
        </span>

        <h1
          style={{
            fontSize: 'clamp(1.65rem, 4.4vw, 2.95rem)',
            fontWeight: 900,
            lineHeight: 1.12,
            letterSpacing: -0.6,
            maxWidth: 740,
          }}
        >
          Your squad’s <span style={{ color: 'var(--accent)' }}>late-night house</span> for voice
          hangouts, solo focus & chaos games.
        </h1>

        <p style={{ fontSize: '0.94rem', color: 'var(--text-muted)', maxWidth: 620, lineHeight: 1.55 }}>
          Zero downloads. Zero login walls. Hang out in synced Lo-Fi Lounges with 0ms Side Booths,
          launch 15-player voice deduction games, or play daily IST solo mysteries anytime.
        </p>

        {/* Primary Action CTAs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 2 }}>
          <PillButton
            variant="primary"
            onClick={() => navigate('/group')}
            style={{ padding: '11px 22px', fontSize: '0.88rem' }}
          >
            <Users size={16} /> Host a Squad Room <ArrowRight size={15} />
          </PillButton>

          <PillButton
            onClick={() => navigate('/solo')}
            style={{
              padding: '11px 18px',
              fontSize: '0.86rem',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            <Gamepad2 size={16} /> Solo Arcade
          </PillButton>

          <PillButton onClick={() => navigate('/hub')} style={{ padding: '11px 18px', fontSize: '0.86rem' }}>
            <Sofa size={16} /> Live Lounges
          </PillButton>
        </div>

        {/* Instant 4-Letter Code Jump Bar */}
        <form
          onSubmit={handleQuickJoin}
          style={{ display: 'flex', gap: 8, marginTop: 2, width: '100%', maxWidth: 330 }}
        >
          <input
            placeholder="Got a 4-letter code?"
            maxLength={4}
            value={quickCode}
            onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
            className="bloomm-pill"
            style={{ flex: 1, minWidth: 0, textAlign: 'center', letterSpacing: 2, padding: '9px 12px', cursor: 'text' }}
          />
          <PillButton type="submit" style={{ padding: '9px 16px', fontSize: '0.82rem' }}>
            Join
          </PillButton>
        </form>
      </GlassCard>

      {/* 6 Signature AfterHours Platform Features */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        {HOUSE_PERKS.map((perk) => (
          <GlassCard key={perk.title} style={{ padding: 18, display: 'grid', gap: 8 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 13,
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {perk.icon}
            </div>
            <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{perk.title}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{perk.desc}</div>
          </GlassCard>
        ))}
      </div>

      {/* 4 Built-In Voice Game Modes */}
      <div style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 900, letterSpacing: 0.8, color: 'var(--accent)' }}>
            4 SQUAD VOICE GAMES · UP TO 15 PLAYERS
          </span>
          <button
            type="button"
            onClick={() => navigate('/group')}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--text-muted)',
              fontFamily: 'inherit',
              fontSize: '0.78rem',
              fontWeight: 700,
            }}
          >
            Open Launcher →
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          {VOICE_MODES.map((mode) => (
            <GlassCard
              key={mode.id}
              interactive
              onClick={() => navigate('/group')}
              style={{ padding: 16, display: 'grid', gap: 8 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--accent)' }}>
                {mode.icon}
                <span className="bloomm-pill" style={{ padding: '2px 8px', fontSize: '0.68rem' }}>
                  {mode.tag}
                </span>
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>{mode.title}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>{mode.desc}</div>
            </GlassCard>
          ))}
        </div>
      </div>

      {/* 5 Solo Arcade & Focus Loft Strip */}
      <GlassCard style={{ padding: 18, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 900, letterSpacing: 0.8, color: 'var(--accent)' }}>
            5 SOLO EXPERIENCES · ZERO SQUAD NEEDED
          </span>
          <PillButton onClick={() => navigate('/solo')} style={{ padding: '5px 12px', fontSize: '0.76rem' }}>
            Enter Solo Arcade →
          </PillButton>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {SOLO_PREVIEW.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate('/solo')}
              className="bloomm-pill"
              style={{ padding: '6px 12px', fontSize: '0.76rem' }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}