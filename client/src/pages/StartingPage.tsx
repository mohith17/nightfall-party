import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Disc3,
  DoorOpen,
  EyeOff,
  Mic,
  Moon,
  Radio,
  ShieldCheck,
  Sofa,
  Sparkles,
  Users,
} from 'lucide-react';
import { ServerStatsPayload } from '@nightfall/shared';
import { socket } from '../socket/socketClient';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';

const MODE_SHOWCASE = [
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

const HOUSE_PERKS = [
  {
    icon: <Mic size={18} />,
    title: 'Phase-Isolated Voice',
    desc: 'Mics auto-lock during secret night turns & split into Ghost channels automatically.',
  },
  {
    icon: <DoorOpen size={18} />,
    title: '0ms Side Booths',
    desc: 'Hop out of the Main Lounge into private Side Booths without dropping LiveKit audio.',
  },
  {
    icon: <Disc3 size={18} />,
    title: 'Synced Lo-Fi Jukebox',
    desc: 'Drop any YouTube track + Icebreaker cards to chill between rounds.',
  },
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
    <div style={{ maxWidth: 920, margin: '26px auto 0', padding: '0 16px', display: 'grid', gap: 18 }}>
      <GlassCard
        style={{
          padding: '34px 26px',
          textAlign: 'center',
          display: 'grid',
          gap: 16,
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
            fontSize: 'clamp(1.85rem, 4.6vw, 2.9rem)',
            fontWeight: 900,
            lineHeight: 1.12,
            letterSpacing: -0.6,
            maxWidth: 680,
          }}
        >
          Your squad’s <span style={{ color: 'var(--accent)' }}>late-night house</span> for voice
          hangouts & chaos games.
        </h1>

        <p style={{ fontSize: '0.95rem', color: 'var(--text-muted)', maxWidth: 560, lineHeight: 1.55 }}>
          Zero downloads. Zero login walls. Chill in a synced Lo-Fi Lounge, hop into 0ms private Side
          Booths, or launch 15-player voice deduction rounds in 3 seconds.
        </p>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 }}>
          <PillButton
            variant="primary"
            onClick={() => navigate('/group')}
            style={{ padding: '12px 22px', fontSize: '0.9rem' }}
          >
            <Users size={16} /> Host a Squad Room <ArrowRight size={15} />
          </PillButton>

          <PillButton
            onClick={() => navigate('/hub')}
            style={{
              padding: '12px 20px',
              fontSize: '0.88rem',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            <Sofa size={16} /> Browse Live Lounges
          </PillButton>
        </div>

        <form
          onSubmit={handleQuickJoin}
          style={{ display: 'flex', gap: 8, marginTop: 4, width: '100%', maxWidth: 340 }}
        >
          <input
            placeholder="Got a 4-letter code?"
            maxLength={4}
            value={quickCode}
            onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
            className="bloomm-pill"
            style={{ flex: 1, minWidth: 0, textAlign: 'center', letterSpacing: 2, padding: '9px 12px', cursor: 'text' }}
          />
          <PillButton type="submit" style={{ padding: '9px 16px', fontSize: '0.8rem' }}>
            Join
          </PillButton>
        </form>
      </GlassCard>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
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
            <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>{perk.title}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>{perk.desc}</div>
          </GlassCard>
        ))}
      </div>

      <div style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 900, letterSpacing: 0.8, color: 'var(--accent)' }}>
            4 BUILT-IN VOICE GAMES · ZERO INSTALL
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
              fontSize: '0.76rem',
              fontWeight: 700,
            }}
          >
            Open Launcher →
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
          {MODE_SHOWCASE.map((mode) => (
            <GlassCard
              key={mode.id}
              interactive
              onClick={() => navigate('/group')}
              style={{ padding: 16, display: 'grid', gap: 8 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--accent)' }}>
                {mode.icon}
                <span className="bloomm-pill" style={{ padding: '2px 8px', fontSize: '0.66rem' }}>
                  {mode.tag}
                </span>
              </div>
              <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>{mode.title}</div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>{mode.desc}</div>
            </GlassCard>
          ))}
        </div>
      </div>
    </div>
  );
}