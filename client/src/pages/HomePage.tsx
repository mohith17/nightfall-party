import { useCallback, useEffect, useState } from 'react';
import { Sparkles, Users, Wifi, WifiOff } from 'lucide-react';
import { ServerStatsPayload } from '@nightfall/shared';
import { SERVER_URL, socket } from '../socket/socketClient';
import { getPlayerToken, getSavedRoom, saveActiveRoom } from '../socket/playerSession';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';
import { GAME_MODES, GameModeSelector } from '../components/home/GameModeSelector';
import { GameRulesModal } from '../components/home/GameRulesModal';
import { ServerStatsModal } from '../components/home/ServerStatsModal';

function getInviteCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const param = new URLSearchParams(window.location.search).get('room') ?? '';
  return param.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
}

export function HomePage() {
  const saved = getSavedRoom();
  const inviteCode = getInviteCodeFromUrl();

  const [name, setName] = useState(() => {
    if (typeof window !== 'undefined') {
      const cached = sessionStorage.getItem('nightfall_draft_name');
      if (cached !== null) return cached;
    }
    return saved.name;
  });
  const [code, setCode] = useState(inviteCode);
  const [selectedGame, setSelectedGame] = useState('mafia');
  const [rulesGameId, setRulesGameId] = useState<string | null>(null);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [serverStats, setServerStats] = useState<ServerStatsPayload | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [connected, setConnected] = useState(socket.connected);
  const [connError, setConnError] = useState<string | null>(null);

  const fetchServerStats = useCallback(() => {
    if (!socket.connected) return;
    setLoadingStats(true);
    socket.emit('server:getStats', (stats) => {
      setServerStats(stats);
      setLoadingStats(false);
    });
  }, []);

  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      setConnError(null);
      fetchServerStats();
    };
    const onDisconnect = () => setConnected(false);
    const onConnectError = (err: Error) => {
      setConnected(false);
      setConnError(err.message);
    };

    if (socket.connected) fetchServerStats();
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
    };
  }, [fetchServerStats]);

  useEffect(() => {
    if (!statsModalOpen) return;
    fetchServerStats();
    const id = window.setInterval(fetchServerStats, 4000);
    return () => window.clearInterval(id);
  }, [statsModalOpen, fetchServerStats]);

  const clearUrlInvite = () => {
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const selectedGameObj = GAME_MODES.find((g) => g.id === selectedGame) ?? GAME_MODES[0];

  const createRoom = () => {
    if (!name.trim()) return setMsg('Enter your nickname first');
    if (!selectedGameObj.available) return;
    if (!socket.connected) {
      return setMsg(`Still connecting to ${SERVER_URL} — wait a few seconds if Render is waking up.`);
    }

    setBusy(true);
    setMsg('');
    const timer = window.setTimeout(() => {
      setBusy(false);
      setMsg('Server timed out — refresh and try again once Server Online turns green.');
    }, 10_000);

    socket.emit(
      'room:create',
      { playerName: name, gameId: selectedGame, playerToken: getPlayerToken() },
      (res) => {
        window.clearTimeout(timer);
        setBusy(false);
        if (res.ok && res.code) {
          clearUrlInvite();
          saveActiveRoom(res.code, name);
        } else {
          setMsg(res.error ?? 'Could not create room');
        }
      }
    );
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

    socket.emit(
      'room:join',
      { code: code.toUpperCase(), playerName: name, playerToken: getPlayerToken() },
      (res) => {
        window.clearTimeout(timer);
        setBusy(false);
        if (res.ok) {
          clearUrlInvite();
          saveActiveRoom(code, name);
        } else {
          setMsg(res.error ?? 'Could not join room');
        }
      }
    );
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <GlassCard style={{ width: '100%', maxWidth: 560, padding: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent)', fontWeight: 700 }}>
            <Sparkles size={18} /> NIGHTFALL STUDIO
          </div>

          <PillButton
            onClick={() => setStatsModalOpen(true)}
            title="View live active rooms & online players"
            style={{
              fontSize: '0.74rem',
              fontWeight: 800,
              color: connected ? '#16a34a' : '#fb7185',
              background: connected ? 'rgba(22, 163, 74, 0.12)' : 'rgba(251, 113, 133, 0.14)',
              borderColor: connected ? 'rgba(22, 163, 74, 0.35)' : 'rgba(251, 113, 133, 0.35)',
            }}
          >
            {connected ? <Wifi size={13} /> : <WifiOff size={13} />}
            {connected ? 'Server Online' : 'Waking Server...'}
          </PillButton>
        </div>

        <h1 style={{ fontSize: '1.65rem', marginTop: 8 }}>Voice Party & Deduction Hub</h1>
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

        <GameModeSelector
          selectedGame={selectedGame}
          onSelectGame={(g) => {
            setSelectedGame(g.id);
            setMsg(
              g.available
                ? ''
                : `${g.title} is coming soon! Tap "How to Play & Rules" to preview it.`
            );
          }}
          onOpenRules={() => setRulesGameId(selectedGame)}
        />

        <div style={{ display: 'grid', gap: 12, marginTop: 20 }}>
          <input
            placeholder="Your nickname"
            value={name}
            onChange={(e) => {
              const nextName = e.target.value;
              setName(nextName);
              sessionStorage.setItem('nightfall_draft_name', nextName);
            }}
            className="bloomm-pill"
            style={{ width: '100%', padding: '12px 16px', borderRadius: 14, cursor: 'text' }}
          />

          <PillButton
            variant="primary"
            disabled={busy || !selectedGameObj.available}
            onClick={createRoom}
            style={{ opacity: !selectedGameObj.available ? 0.55 : 1 }}
          >
            <Users size={16} />{' '}
            {!selectedGameObj.available
              ? 'Select Mafia or Undercover to Host'
              : busy
                ? 'Creating Room...'
                : `Create ${selectedGameObj.title.split(':')[0]} Room`}
          </PillButton>

          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <input
              placeholder="CODE"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="bloomm-pill"
              style={{ width: 110, justifyContent: 'center', textAlign: 'center', letterSpacing: 2, cursor: 'text' }}
            />
            <PillButton disabled={busy} onClick={joinRoom} style={{ flex: 1, justifyContent: 'center' }}>
              Join Existing Room
            </PillButton>
          </div>

          {msg && <p style={{ color: 'var(--accent)', fontSize: '0.84rem', fontWeight: 600 }}>{msg}</p>}
        </div>
      </GlassCard>

      <ServerStatsModal
        open={statsModalOpen}
        connected={connected}
        loading={loadingStats}
        stats={serverStats}
        onRefresh={fetchServerStats}
        onClose={() => setStatsModalOpen(false)}
      />

      <GameRulesModal gameId={rulesGameId} onClose={() => setRulesGameId(null)} />
    </div>
  );
}