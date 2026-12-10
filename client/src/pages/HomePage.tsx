import { useState } from 'react';
import { motion } from 'framer-motion';
import { EyeOff, Lock, Moon, Radio, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { socket } from '../socket/socketClient';
import { getPlayerToken, getSavedRoom, saveActiveRoom } from '../socket/playerSession';

const GAMES = [
  {
    id: 'mafia',
    title: 'Nightfall: Mafia',
    tag: 'PLAYABLE NOW',
    desc: 'Day debates, secret night roles & isolated voice factions.',
    icon: <Moon size={20} />,
    available: true,
  },
  {
    id: 'undercover',
    title: 'Undercover: Word Bluff',
    tag: 'COMING SOON',
    desc: 'Spot who got the odd secret word in 1-sentence clues.',
    icon: <EyeOff size={20} />,
    available: false,
  },
  {
    id: 'avalon',
    title: 'Secret Council',
    tag: 'COMING SOON',
    desc: 'Assemble mission teams and uncover hidden saboteurs.',
    icon: <ShieldCheck size={20} />,
    available: false,
  },
  {
    id: 'wavelength',
    title: 'Vibe Dial',
    tag: 'COMING SOON',
    desc: 'Argue where a clue sits on a dramatic spectrum.',
    icon: <Radio size={20} />,
    available: false,
  },
];

export function HomePage() {
  const saved = getSavedRoom();
  const [name, setName] = useState(saved.name);
  const [code, setCode] = useState('');
  const [selectedGame, setSelectedGame] = useState('mafia');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const createRoom = () => {
    if (!name.trim()) return setMsg('Enter your nickname first');
    setBusy(true);
    const playerToken = getPlayerToken();
    socket.emit('room:create', { playerName: name, gameId: selectedGame, playerToken }, (res) => {
      setBusy(false);
      if (res.ok && res.code) {
        saveActiveRoom(res.code, name);
      } else {
        setMsg(res.error ?? 'Could not create room');
      }
    });
  };

  const joinRoom = () => {
    if (!name.trim() || !code.trim()) return setMsg('Enter nickname and 4-letter room code');
    setBusy(true);
    const playerToken = getPlayerToken();
    socket.emit('room:join', { code: code.toUpperCase(), playerName: name, playerToken }, (res) => {
      setBusy(false);
      if (res.ok) {
        saveActiveRoom(code, name);
      } else {
        setMsg(res.error ?? 'Could not join room');
      }
    });
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <motion.div
        initial={{ y: 18, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="bloomm-card"
        style={{ width: '100%', maxWidth: 560, padding: 28 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent)', fontWeight: 700 }}>
          <Sparkles size={18} /> NIGHTFALL STUDIO
        </div>
        <h1 style={{ fontSize: '1.65rem', marginTop: 6 }}>Voice Party & Deduction Hub</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 4 }}>
          Up to 15 players · Phase-isolated voice · Auto refresh reconnect
        </p>

        {/* Game Mode Selector */}
        <div style={{ marginTop: 20 }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
            CHOOSE GAME MODE
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {GAMES.map((g) => {
              const active = selectedGame === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    if (g.available) {
                      setSelectedGame(g.id);
                      setMsg('');
                    } else {
                      setMsg(`${g.title} is coming soon! Nightfall: Mafia is ready to play now.`);
                    }
                  }}
                  className="bloomm-card"
                  style={{
                    padding: 14,
                    textAlign: 'left',
                    cursor: g.available ? 'pointer' : 'not-allowed',
                    opacity: g.available ? 1 : 0.62,
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    background: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--accent)' }}>
                    {g.icon}
                    <span
                      style={{
                        fontSize: '0.66rem',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: g.available ? 'var(--accent)' : 'var(--bg-pill)',
                        color: g.available ? '#ffffff' : 'var(--text-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      {!g.available && <Lock size={10} />}
                      {g.tag}
                    </span>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '0.95rem', marginTop: 8 }}>{g.title}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>{g.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Nickname & Room Actions */}
        <div style={{ display: 'grid', gap: 12, marginTop: 20 }}>
          <input
            placeholder="Your nickname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="bloomm-pill"
            style={{ width: '100%', padding: '12px 16px', borderRadius: 14, cursor: 'text' }}
          />

          <button disabled={busy} onClick={createRoom} className="bloomm-btn-primary">
            <Users size={16} /> Create Nightfall Room
          </button>

          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <input
              placeholder="CODE"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="bloomm-pill"
              style={{ width: 110, justifyContent: 'center', textAlign: 'center', letterSpacing: 2, cursor: 'text' }}
            />
            <button disabled={busy} onClick={joinRoom} className="bloomm-pill" style={{ flex: 1, justifyContent: 'center' }}>
              Join Existing Room
            </button>
          </div>

          {msg && <p style={{ color: 'var(--accent)', fontSize: '0.84rem', fontWeight: 600 }}>{msg}</p>}
        </div>
      </motion.div>
    </div>
  );
}