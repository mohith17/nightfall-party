import { useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Users } from 'lucide-react';
import { socket } from '../socket/socketClient';

export function HomePage() {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const createRoom = () => {
    if (!name.trim()) return setMsg('Enter your nickname first');
    setBusy(true);
    socket.emit('room:create', { playerName: name, gameId: 'mafia' }, (res) => {
      setBusy(false);
      if (!res.ok) setMsg(res.error ?? 'Could not create room');
    });
  };

  const joinRoom = () => {
    if (!name.trim() || !code.trim()) return setMsg('Enter nickname and 4-letter room code');
    setBusy(true);
    socket.emit('room:join', { code: code.toUpperCase(), playerName: name }, (res) => {
      setBusy(false);
      if (!res.ok) setMsg(res.error ?? 'Could not join room');
    });
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <motion.div
        initial={{ y: 18, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="bloomm-card"
        style={{ width: '100%', maxWidth: 420, padding: 28 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent)', fontWeight: 700 }}>
          <Sparkles size={18} /> NIGHTFALL STUDIO
        </div>
        <h1 style={{ fontSize: '1.65rem', marginTop: 6 }}>Voice Party & Mafia Hub</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 6 }}>
          Up to 15 players · Phase-isolated voice · System or Human Narrator
        </p>

        <div style={{ display: 'grid', gap: 12, marginTop: 22 }}>
          <input
            placeholder="Your nickname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="bloomm-pill"
            style={{ width: '100%', padding: '12px 16px', borderRadius: 14, cursor: 'text' }}
          />

          <button disabled={busy} onClick={createRoom} className="bloomm-btn-primary">
            <Users size={16} /> Create New Room
          </button>

          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            <input
              placeholder="CODE"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="bloomm-pill"
              style={{ width: 110, justifyContent: 'center', textAlign: 'center', letterSpacing: 2, cursor: 'text' }}
            />
            <button disabled={busy} onClick={joinRoom} className="bloomm-pill" style={{ flex: 1, justifyContent: 'center' }}>
              Join Room
            </button>
          </div>

          {msg && <p style={{ color: 'var(--accent)', fontSize: '0.84rem', fontWeight: 600 }}>{msg}</p>}
        </div>
      </motion.div>
    </div>
  );
}