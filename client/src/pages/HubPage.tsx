import { useCallback, useEffect, useState } from 'react';
import { Compass, RefreshCw, Sofa, Users } from 'lucide-react';
import { PublicRoomSummary } from '@nightfall/shared';
import { socket } from '../socket/socketClient';
import { getPlayerToken, getSavedRoom, saveActiveRoom } from '../socket/playerSession';
import { getStoredFlex } from '../config/flexCatalog';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';
import { AdminVerifyModal } from '../components/auth/AdminVerifyModal';

type HubPendingAction = { kind: 'OPEN_LOUNGE' } | { kind: 'JOIN'; code: string };

export function HubPage() {
  const saved = getSavedRoom();
  const [name, setName] = useState(
    () => sessionStorage.getItem('nightfall_draft_name') ?? saved.name
  );
  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [pendingAction, setPendingAction] = useState<HubPendingAction | null>(null);

  const refreshHub = useCallback(() => {
    if (!socket.connected) {
      setLoading(false);
      return;
    }
    setLoading(true);
    socket.emit('server:listPublicRooms', (list) => {
      setRooms(list);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    refreshHub();
    const id = window.setInterval(refreshHub, 6000);
    return () => window.clearInterval(id);
  }, [refreshHub]);

  const executeOpenLounge = () => {
    setMsg('');
    socket.emit(
      'room:create',
      {
        playerName: name,
        gameId: 'mafia',
        playerToken: getPlayerToken(),
        isPublic: true,
        startInLounge: true,
        ...getStoredFlex(),
      },
      (res) => {
        if (res.ok && res.code) saveActiveRoom(res.code, name);
        else setMsg(res.error ?? 'Could not open lounge');
      }
    );
  };

  const executeJoinPublic = (code: string) => {
    setMsg('');
    socket.emit(
      'room:join',
      { code, playerName: name, playerToken: getPlayerToken(), ...getStoredFlex() },
      (res) => {
        if (res.ok) saveActiveRoom(code, name);
        else setMsg(res.error ?? 'Could not join room');
      }
    );
  };

  const runWithAdminCheck = (action: HubPendingAction) => {
    if (!name.trim()) return setMsg('Enter your nickname first!');
    const isMohh = name.trim().toLowerCase() === 'mohh';
    const alreadyVerified = sessionStorage.getItem('afterhours_admin_verified') === '1';
    if (isMohh && !alreadyVerified) {
      setPendingAction(action);
      return;
    }
    if (action.kind === 'OPEN_LOUNGE') executeOpenLounge();
    else executeJoinPublic(action.code);
  };

  return (
    <div style={{ maxWidth: 680, margin: '24px auto', padding: '0 16px', display: 'grid', gap: 14 }}>
      <GlassCard style={{ padding: 22, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--accent)', fontWeight: 800, fontSize: '0.78rem' }}>
              <Compass size={16} /> LIVE PUBLIC LOUNGES
            </div>
            <h1 style={{ fontSize: '1.45rem', marginTop: 4 }}>Drop Into an Open Table</h1>
          </div>
          <PillButton onClick={refreshHub} disabled={loading} style={{ fontSize: '0.76rem' }}>
            <RefreshCw size={13} style={{ animation: loading ? 'spin 0.8s linear infinite' : 'none' }} />
            Refresh
          </PillButton>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            placeholder="Your nickname"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              sessionStorage.setItem('nightfall_draft_name', e.target.value);
            }}
            className="bloomm-pill"
            style={{ flex: 1, minWidth: 160, padding: '10px 14px', cursor: 'text' }}
          />
          <PillButton variant="primary" onClick={() => runWithAdminCheck({ kind: 'OPEN_LOUNGE' })}>
            <Sofa size={15} /> Open Public Lounge
          </PillButton>
        </div>

        {msg && <div style={{ color: 'var(--accent)', fontSize: '0.8rem', fontWeight: 700 }}>{msg}</div>}
      </GlassCard>

      {rooms.length === 0 ? (
        <GlassCard style={{ padding: 28, textAlign: 'center', display: 'grid', gap: 8 }}>
          <div style={{ fontSize: '1.6rem' }}>🛋️</div>
          <div style={{ fontWeight: 800 }}>No public lounges open right now</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Private friend rooms stay hidden. Tap <strong>Open Public Lounge</strong> above to start the night!
          </div>
        </GlassCard>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 12 }}>
          {rooms.map((r) => (
            <GlassCard key={r.code} style={{ padding: 16, display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 900, fontSize: '1rem' }}>
                  {r.startedInLounge ? '🛋️ ' : '🎮 '}
                  {r.hostName}’s Room
                </span>
                <span className="bloomm-pill" style={{ padding: '3px 9px', fontSize: '0.7rem' }}>
                  <Users size={11} /> {r.playerCount}/{r.maxPlayers}
                </span>
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                Mode: {r.gameId.toUpperCase()} · {r.status === 'IN_GAME' ? 'Live Round (Waiting Lounge)' : 'Open Voice'}
              </div>
              <PillButton
                variant="primary"
                onClick={() => runWithAdminCheck({ kind: 'JOIN', code: r.code })}
                style={{ justifyContent: 'center' }}
              >
                Pull Up ({r.code})
              </PillButton>
            </GlassCard>
          ))}
        </div>
      )}

      <AdminVerifyModal
        open={Boolean(pendingAction)}
        onCancel={() => setPendingAction(null)}
        onResolved={() => {
          const act = pendingAction;
          setPendingAction(null);
          if (!act) return;
          if (act.kind === 'OPEN_LOUNGE') executeOpenLounge();
          else executeJoinPublic(act.code);
        }}
      />
    </div>
  );
}