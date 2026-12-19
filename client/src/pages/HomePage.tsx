import { useCallback, useEffect, useState } from 'react';
import { Globe, Lock, Sofa, Sparkles, Users, Wifi, WifiOff } from 'lucide-react';
import { DuoGameId, ServerStatsPayload } from '@nightfall/shared';
import { SERVER_URL, socket } from '../socket/socketClient';
import { getPlayerToken, getSavedRoom, saveActiveRoom } from '../socket/playerSession';
import { getStoredFlex } from '../config/flexCatalog';
import { getDuoMeta } from '../config/duoCatalog';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';
import { GAME_MODES, GameModeSelector } from '../components/home/GameModeSelector';
import { GameRulesModal } from '../components/home/GameRulesModal';
import { ServerStatsModal } from '../components/home/ServerStatsModal';
import { AdminVerifyModal } from '../components/auth/AdminVerifyModal';


function getInviteCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const param = new URLSearchParams(window.location.search).get('room') ?? '';
  return param.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
}

type PendingAction = { kind: 'CREATE'; startInLounge: boolean } | { kind: 'JOIN' };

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
  const [selectedDuo, setSelectedDuo] = useState<DuoGameId | null>(null);
  const [isPublicRoom, setIsPublicRoom] = useState(false);
  const [rulesGameId, setRulesGameId] = useState<string | null>(null);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [serverStats, setServerStats] = useState<ServerStatsPayload | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [connected, setConnected] = useState(socket.connected);
  const [connError, setConnError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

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
    if (window.location.search) window.history.replaceState({}, '', window.location.pathname);
  };

  const selectedGameObj = GAME_MODES.find((g) => g.id === selectedGame) ?? GAME_MODES[0];

  const executeLaunchRoom = (startInLounge: boolean) => {
    setBusy(true);
    setMsg('');
    const timer = window.setTimeout(() => {
      setBusy(false);
      setMsg('Server timed out — refresh and try again once Server Online turns green.');
    }, 10_000);

    if (selectedDuo) sessionStorage.setItem('afterhours_pref_duo', selectedDuo);
    const launchInLounge = startInLounge || Boolean(selectedDuo);

    socket.emit(
      'room:create',
      {
        playerName: name,
        gameId: selectedGame,
        playerToken: getPlayerToken(),
        isPublic: isPublicRoom,
        startInLounge: launchInLounge,
        ...getStoredFlex(),
      },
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

  const executeJoinRoom = () => {
    setBusy(true);
    setMsg('');
    const timer = window.setTimeout(() => {
      setBusy(false);
      setMsg('Server timed out — check the room code and try again.');
    }, 10_000);

    socket.emit(
      'room:join',
      {
        code: code.toUpperCase(),
        playerName: name,
        playerToken: getPlayerToken(),
        ...getStoredFlex(),
      },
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

  const runWithAdminCheck = (action: PendingAction) => {
    if (!name.trim()) return setMsg('Enter your nickname first');
    if (action.kind === 'JOIN' && !code.trim()) return setMsg('Enter nickname and 4-letter room code');
    if (action.kind === 'CREATE' && !action.startInLounge && !selectedGameObj.available) return;
    if (!socket.connected) {
      return setMsg(`Still connecting to ${SERVER_URL} — wait a few seconds if Render is waking up.`);
    }

    const isMohh = name.trim().toLowerCase() === 'mohh';
    const alreadyVerified = sessionStorage.getItem('afterhours_admin_verified') === '1';
    if (isMohh && !alreadyVerified) {
      setPendingAction(action);
      return;
    }

    if (action.kind === 'CREATE') executeLaunchRoom(action.startInLounge);
    else executeJoinRoom();
  };

  return (
    <div style={{ minHeight: 'calc(100dvh - 120px)', display: 'grid', placeItems: 'center', padding: '16px 14px' }}>
      <GlassCard style={{ width: '100%', maxWidth: 620, padding: 'clamp(18px, 3.5vw, 28px)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--accent)', fontWeight: 800, fontSize: '0.8rem', letterSpacing: 0.8 }}>
            <Sparkles size={16} /> SQUAD LAUNCHER
          </div>

          <PillButton
            onClick={() => setStatsModalOpen(true)}
            title="View live active rooms & online players"
            style={{
              fontSize: '0.74rem',
              fontWeight: 800,
              color: connected ? '#22c55e' : '#fb7185',
              background: connected ? 'rgba(34, 197, 94, 0.12)' : 'rgba(251, 113, 133, 0.14)',
              borderColor: connected ? 'rgba(34, 197, 94, 0.35)' : 'rgba(251, 113, 133, 0.35)',
            }}
          >
            {connected ? <Wifi size={13} /> : <WifiOff size={13} />}
            {connected ? 'Server Online' : 'Waking Server...'}
          </PillButton>
        </div>

        <h1 style={{ fontSize: 'clamp(1.35rem, 3.6vw, 1.75rem)', marginTop: 8 }}>Late-Night Voice & Party Hub</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: 4 }}>
          Hang out in the Lounge or launch instant voice deduction games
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
            Invited to Room <strong>{inviteCode}</strong> — type your nickname and tap Join Room!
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
            setMsg(g.available ? '' : `${g.title} is coming soon!`);
          }}
          onOpenRules={() => setRulesGameId(selectedGame)}
          selectedDuo={selectedDuo}
          onSelectDuo={(id) => setSelectedDuo(id)}
        />

        <div style={{ display: 'grid', gap: 10, marginTop: 18 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              placeholder="Your nickname"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                sessionStorage.setItem('nightfall_draft_name', e.target.value);
              }}
              className="bloomm-pill"
              style={{ flex: 1, minWidth: 0, padding: '11px 14px', borderRadius: 14, cursor: 'text' }}
            />
            <PillButton
              active={isPublicRoom}
              onClick={() => setIsPublicRoom((v) => !v)}
              title="Public rooms appear on the Live Hub; Private rooms stay invite-only"
              style={{ fontSize: '0.78rem', padding: '0 13px', borderRadius: 14 }}
            >
              {isPublicRoom ? <Globe size={14} color="var(--accent)" /> : <Lock size={14} />}
              {isPublicRoom ? 'Public' : 'Private'}
            </PillButton>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <PillButton
              variant="primary"
              disabled={busy}
              onClick={() => runWithAdminCheck({ kind: 'CREATE', startInLounge: false })}
              style={{ justifyContent: 'center', padding: '10px 12px', fontSize: '0.84rem' }}
            >
              <Users size={15} />{' '}
              {busy
                ? 'Creating...'
                : selectedDuo
                  ? `Host ${getDuoMeta(selectedDuo).title}`
                  : `Play ${selectedGameObj.title.split(':')[0]}`}
            </PillButton>

            <PillButton
              disabled={busy}
              onClick={() => runWithAdminCheck({ kind: 'CREATE', startInLounge: true })}
              style={{
                justifyContent: 'center',
                padding: '10px 12px',
                fontSize: '0.84rem',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              <Sofa size={15} /> Go to Lounge
            </PillButton>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
            <input
              placeholder="CODE"
              maxLength={4}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="bloomm-pill"
              style={{ width: 96, justifyContent: 'center', textAlign: 'center', letterSpacing: 2, cursor: 'text' }}
            />
            <PillButton
              disabled={busy}
              onClick={() => runWithAdminCheck({ kind: 'JOIN' })}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              Join Existing Room
            </PillButton>
          </div>

          {msg && <p style={{ color: 'var(--accent)', fontSize: '0.84rem', fontWeight: 600 }}>{msg}</p>}
        </div>
      </GlassCard>

      <AdminVerifyModal
        open={Boolean(pendingAction)}
        onCancel={() => setPendingAction(null)}
        onResolved={() => {
          const act = pendingAction;
          setPendingAction(null);
          if (!act) return;
          if (act.kind === 'CREATE') executeLaunchRoom(act.startInLounge);
          else executeJoinRoom();
        }}
      />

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