import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  EyeOff,
  Lock,
  Moon,
  Radio,
  ShieldCheck,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { SERVER_URL, socket } from '../socket/socketClient';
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

function getInviteCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const param = new URLSearchParams(window.location.search).get('room') ?? '';
  return param.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
}

export function HomePage() {
  const saved = getSavedRoom();
  const inviteCode = getInviteCodeFromUrl();
  const [name, setName] = useState(saved.name);
  const [code, setCode] = useState(inviteCode);
  const [selectedGame, setSelectedGame] = useState('mafia');
  const [rulesGameId, setRulesGameId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [connected, setConnected] = useState(socket.connected);
  const [connError, setConnError] = useState<string | null>(null);

  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      setConnError(null);
    };
    const onDisconnect = () => setConnected(false);
    const onConnectError = (err: Error) => {
      setConnected(false);
      setConnError(err.message);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
    };
  }, []);

  const clearUrlInvite = () => {
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const createRoom = () => {
    if (!name.trim()) return setMsg('Enter your nickname first');
    if (!socket.connected) {
      return setMsg(`Still connecting to ${SERVER_URL} — wait a few seconds if Render is waking up.`);
    }

    setBusy(true);
    setMsg('');
    const timer = window.setTimeout(() => {
      setBusy(false);
      setMsg('Server timed out — refresh and try again once Server Online turns green.');
    }, 10_000);

    const playerToken = getPlayerToken();
    socket.emit('room:create', { playerName: name, gameId: selectedGame, playerToken }, (res) => {
      window.clearTimeout(timer);
      setBusy(false);
      if (res.ok && res.code) {
        clearUrlInvite();
        saveActiveRoom(res.code, name);
      } else {
        setMsg(res.error ?? 'Could not create room');
      }
    });
  };

  const joinRoom = () => {
    if (!name.trim() || !code.trim()) return setMsg('Enter nickname and 4-letter room code');
    if (!socket.connected) {
      return setMsg(`Still connecting to ${SERVER_URL} — wait a few seconds if Render is waking up.`);
    }

    setBusy(true);
    setMsg('');
    const timer = window.setTimeout(() => {
      setBusy(false);
      setMsg('Server timed out — check the room code and try again.');
    }, 10_000);

    const playerToken = getPlayerToken();
    socket.emit('room:join', { code: code.toUpperCase(), playerName: name, playerToken }, (res) => {
      window.clearTimeout(timer);
      setBusy(false);
      if (res.ok) {
        clearUrlInvite();
        saveActiveRoom(code, name);
      } else {
        setMsg(res.error ?? 'Could not join room');
      }
    });
  };

  const activeRuleGame = GAMES.find((g) => g.id === rulesGameId) ?? GAMES[0];

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <motion.div
        initial={{ y: 18, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="bloomm-card"
        style={{ width: '100%', maxWidth: 560, padding: 28 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent)', fontWeight: 700 }}>
            <Sparkles size={18} /> NIGHTFALL STUDIO
          </div>

          <span
            className="bloomm-pill"
            style={{
              fontSize: '0.74rem',
              color: connected ? '#16a34a' : '#fb7185',
              background: connected ? 'rgba(22, 163, 74, 0.12)' : 'rgba(251, 113, 133, 0.14)',
            }}
          >
            {connected ? <Wifi size={13} /> : <WifiOff size={13} />}
            {connected ? 'Server Online' : 'Waking Server...'}
          </span>
        </div>

        <h1 style={{ fontSize: '1.65rem', marginTop: 8 }}>Voice Party &amp; Deduction Hub</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: 4 }}>
          Up to 15 players · Phase-isolated voice · Auto refresh reconnect
        </p>

        {inviteCode && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 14,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              fontSize: '0.82rem',
              fontWeight: 700,
            }}
          >
            Invited to Room <strong>{inviteCode}</strong> — type your nickname and tap Join Existing Room!
          </div>
        )}

        {!connected && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 14,
              background: 'var(--bg-pill)',
              fontSize: '0.78rem',
              color: 'var(--text-muted)',
            }}
          >
            Target server: <strong>{SERVER_URL}</strong>
            {connError ? ` (${connError})` : ' — Render free tier may take ~50s on cold start.'}
          </div>
        )}

        <div style={{ marginTop: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)' }}>
              CHOOSE GAME MODE
            </span>
            <button
              type="button"
              onClick={() => setRulesGameId(selectedGame)}
              className="bloomm-pill"
              style={{
                padding: '4px 11px',
                fontSize: '0.73rem',
                fontWeight: 800,
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              <BookOpen size={13} /> How to Play &amp; Rules
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {GAMES.map((g) => {
              const active = selectedGame === g.id;
              return (
                <div
                  key={g.id}
                  onClick={() => {
                    if (g.available) {
                      setSelectedGame(g.id);
                      setMsg('');
                    } else {
                      setSelectedGame(g.id);
                      setMsg(`${g.title} is coming soon! Tap "How to Play & Rules" to preview it.`);
                    }
                  }}
                  className="bloomm-card"
                  style={{
                    padding: 14,
                    textAlign: 'left',
                    cursor: 'pointer',
                    opacity: g.available ? 1 : 0.72,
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
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'grid', gap: 12, marginTop: 20 }}>
          <input
            placeholder="Your nickname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="bloomm-pill"
            style={{ width: '100%', padding: '12px 16px', borderRadius: 14, cursor: 'text' }}
          />

          <button
            disabled={busy || selectedGame !== 'mafia'}
            onClick={createRoom}
            className="bloomm-btn-primary"
            style={{ opacity: selectedGame !== 'mafia' ? 0.55 : 1 }}
          >
            <Users size={16} />{' '}
            {selectedGame !== 'mafia'
              ? 'Select Nightfall: Mafia to Host'
              : busy
                ? 'Creating Room...'
                : 'Create Nightfall Room'}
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

      {/* Game Rules & Visual Guide Modal */}
      <AnimatePresence>
        {rulesGameId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setRulesGameId(null)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(15, 23, 42, 0.65)',
              backdropFilter: 'blur(4px)',
              display: 'grid',
              placeItems: 'center',
              padding: 16,
              zIndex: 85,
            }}
          >
            <motion.div
              initial={{ y: 24, scale: 0.95 }}
              animate={{ y: 0, scale: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="bloomm-card"
              style={{
                width: '100%',
                maxWidth: 540,
                padding: 22,
                display: 'grid',
                gap: 14,
                maxHeight: '84vh',
                overflowY: 'auto',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: 'var(--accent)' }}>
                  <BookOpen size={18} /> {activeRuleGame.title.toUpperCase()} — FIELD GUIDE
                </div>
                <button type="button" onClick={() => setRulesGameId(null)} className="bloomm-pill" style={{ padding: '4px 8px' }}>
                  <X size={15} />
                </button>
              </div>

              {activeRuleGame.id === 'mafia' ? (
                <>
                  {/* 1. Visual Loop Diagram */}
                  <div style={{ padding: 12, borderRadius: 16, background: 'var(--bg-pill)' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: 8 }}>
                      🔄 HOW EVERY ROUND FLOWS (4–15 PLAYERS)
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: '0.76rem', fontWeight: 800 }}>
                      <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🎭 1. Secret Roles</span>
                      <span>→</span>
                      <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🔪 2. Mafia Strikes</span>
                      <span>→</span>
                      <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🩺 3. Doctor Saves</span>
                      <span>→</span>
                      <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🔍 4. Detective Checks</span>
                      <span>→</span>
                      <span className="bloomm-pill" style={{ padding: '4px 9px' }}>🗣️ 5. Day Debate &amp; Vote</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 8 }}>
                      🎙️ <strong>Auto-Voice Magic:</strong> Your mic &amp; Face-Off Cam automatically lock during Night so nobody hears who taps their screen—except 2+ Mafia or 2+ Detectives on their own turn!
                    </div>
                  </div>

                  {/* 2. Secret Roles */}
                  <div style={{ display: 'grid', gap: 7 }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                      🎭 SECRET ROLES &amp; WIN GOALS
                    </div>
                    <div style={{ padding: '8px 12px', borderRadius: 12, background: 'rgba(225, 29, 72, 0.1)', fontSize: '0.78rem' }}>
                      <strong>🔪 Mafia:</strong> Secretly eliminate 1 player every night and lie smoothly by day. <em>Wins when Mafia equals Town numbers.</em>
                    </div>
                    <div style={{ padding: '8px 12px', borderRadius: 12, background: 'var(--bg-pill)', fontSize: '0.78rem' }}>
                      <strong>🩺 Doctor:</strong> Pick 1 player each night to protect. If Mafia attacks that exact person, they survive!
                    </div>
                    <div style={{ padding: '8px 12px', borderRadius: 12, background: 'var(--bg-pill)', fontSize: '0.78rem' }}>
                      <strong>🔍 Detective:</strong> Investigate 1 suspect each night to learn whether they are <strong>MAFIA</strong> or <strong>CLEAN</strong>.
                    </div>
                    <div style={{ padding: '8px 12px', borderRadius: 12, background: 'var(--bg-pill)', fontSize: '0.78rem' }}>
                      <strong>🏘️ Civilian:</strong> Read voice tone, facial expressions, and Sus tags during Day Debate to vote out all Mafia.
                    </div>
                  </div>

                  {/* 3. Example Round */}
                  <div style={{ padding: 12, borderRadius: 16, border: '1px dashed var(--accent)', fontSize: '0.77rem', lineHeight: 1.45 }}>
                    <div style={{ fontWeight: 800, color: 'var(--accent)', marginBottom: 4 }}>
                      💡 QUICK EXAMPLE ROUND
                    </div>
                    <div>
                      <strong>Night 1:</strong> Mafia targets <em>Rahul</em>, Doctor protects <em>Rahul</em>, and Detective checks <em>Priya</em> (result: <strong>MAFIA</strong>).
                    </div>
                    <div style={{ marginTop: 4 }}>
                      <strong>Morning &amp; Day:</strong> Everyone wakes up alive! Detective subtly hints Priya is sus without getting killed next night, stacks <strong>👀 Sus</strong> tags to put Priya on the <strong>Hot Seat</strong>, and Town votes her out!
                    </div>
                  </div>

                  {/* 4. Chaos Mods Summary */}
                  <div style={{ padding: 12, borderRadius: 16, background: 'var(--accent-soft)', fontSize: '0.76rem' }}>
                    <div style={{ fontWeight: 800, color: 'var(--accent)', marginBottom: 4 }}>
                      ⚡ OPTIONAL CHAOS MODS (IN LOBBY)
                    </div>
                    <div>
                      • <strong>🃏 Secret Jester:</strong> Solo wild-card who wins instantly if Town votes them out!<br />
                      • <strong>🎙️ Pass the Mic:</strong> 15s solo speaker turns during Day Debate.<br />
                      • <strong>🕵️ Anonymous Whisper:</strong> 1 secret untraceable chat clue/bluff per player.<br />
                      • <strong>💣 Karma Trap:</strong> Voting out an innocent Civilian eliminates their #1 accuser too!
                    </div>
                  </div>
                </>
              ) : (
                <div style={{ padding: 14, borderRadius: 16, background: 'var(--bg-pill)', fontSize: '0.82rem', lineHeight: 1.5 }}>
                  <div style={{ fontWeight: 800, marginBottom: 6 }}>🚧 Coming Soon Preview</div>
                  <p style={{ margin: 0 }}>{activeRuleGame.desc}</p>
                  <p style={{ marginTop: 8, color: 'var(--text-muted)' }}>
                    Select <strong>Nightfall: Mafia</strong> on the home screen to host a live voice &amp; Face-Off Cam room right now!
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setRulesGameId(null)}
                className="bloomm-btn-primary"
                style={{ justifyContent: 'center' }}
              >
                Got It — Let’s Play!
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}