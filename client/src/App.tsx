import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { AdminSummonAlert, ThemeId } from '@nightfall/shared';
import { socket } from './socket/socketClient';
import { useRoomSync } from './socket/useRoomSync';
import { FEATURES } from './config/featureRegistry';
import { applyDocumentTheme, THEME_LIST } from './ui/theme/themeRegistry';
import { CursorSpotlight } from './ui/effects/CursorSpotlight';
import { RiftTransition } from './ui/effects/RiftTransition';
import { PublicLayout } from './layouts/PublicLayout';
import { RoomArenaView } from './layouts/RoomArenaView';
import { HomePage } from './pages/HomePage';
import { SoloPage } from './pages/SoloPage';
import { HubPage } from './pages/HubPage';
import { ProfilePage } from './pages/ProfilePage';

function RoomInviteRedirect() {
  const { code } = useParams();
  const clean = (code ?? '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
  return <Navigate to={clean ? `/group?room=${clean}` : '/group'} replace />;
}

export function App() {
  const { payload, myId, error } = useRoomSync();
  const navigate = useNavigate();
  const [exitedRoomCode, setExitedRoomCode] = useState<string | null>(null);
  const [adminSummonToast, setAdminSummonToast] = useState<AdminSummonAlert | null>(null);
  const [toastReplyText, setToastReplyText] = useState('');
  const [devReplyBanner, setDevReplyBanner] = useState<string | null>(null);
  const [publicTheme, setPublicTheme] = useState<ThemeId>(
    () => (localStorage.getItem('afterhours_public_theme') as ThemeId) || 'midnight-slate'
  );

  useEffect(() => {
    const onAdminSummon = (alert: AdminSummonAlert) => {
      setAdminSummonToast(alert);
      setToastReplyText('');
    };
    const onAdminReply = ({ fromName, text }: { fromName: string; text: string }) => {
      setDevReplyBanner(`👑 ${fromName}: “${text}”`);
      window.setTimeout(() => setDevReplyBanner(null), 9_000);
    };
    socket.on('dev:adminSummon', onAdminSummon);
    socket.on('dev:adminReply', onAdminReply);
    return () => {
      socket.off('dev:adminSummon', onAdminSummon);
      socket.off('dev:adminReply', onAdminReply);
    };
  }, []);

  useEffect(() => {
    if (!payload) setExitedRoomCode(null);
    else if (exitedRoomCode && payload.room.code !== exitedRoomCode) setExitedRoomCode(null);
  }, [payload, exitedRoomCode]);

  const livePayload = payload && payload.room.code !== exitedRoomCode ? payload : null;

  useEffect(() => {
    if (livePayload && window.location.pathname !== `/room/${livePayload.room.code}`) {
      navigate(`/room/${livePayload.room.code}`, { replace: true });
    }
  }, [livePayload, navigate]);

  const liveMe = livePayload?.room.players.find((p) => p.id === myId);
  const livePhaseName = livePayload?.phase?.phaseName ?? 'LOBBY';
  const liveInWaitingLounge = Boolean(livePayload?.room.status === 'IN_GAME' && liveMe?.inWaitingLounge);
  const liveShowLobbyView = Boolean(
    livePayload &&
      (livePayload.room.status === 'LOBBY' ||
        (livePayload.room.status === 'IN_GAME' && livePhaseName === 'GAME_OVER' && liveMe?.readyInLobby === true))
  );
  const liveViewMode = !livePayload
    ? 'home'
    : liveInWaitingLounge
      ? 'lounge'
      : liveShowLobbyView
        ? 'lobby'
        : 'game';

  const riftTrigger = `${livePayload?.room.code ?? 'home'}:${liveViewMode}:${
    liveShowLobbyView ? `${livePayload?.room.theme}:${livePayload?.room.gameId}` : 'locked'
  }`;

  const [committedTrigger, setCommittedTrigger] = useState<string>(riftTrigger);
  const frozenPayloadRef = useRef<typeof livePayload>(livePayload);
  const latestTriggerRef = useRef<string>(riftTrigger);
  latestTriggerRef.current = riftTrigger;

  if (riftTrigger === committedTrigger) {
    frozenPayloadRef.current = livePayload;
  }

  const handleRiftBlackout = useCallback(() => {
    setCommittedTrigger(latestTriggerRef.current);
  }, []);

  const activePayload = riftTrigger === committedTrigger ? livePayload : frozenPayloadRef.current;

  const isNightInGame = Boolean(
    activePayload &&
      activePayload.room.status === 'IN_GAME' &&
      activePayload.phase?.phaseName.startsWith('NIGHT_')
  );
  const effectiveTheme: ThemeId = !activePayload
    ? publicTheme
    : isNightInGame
      ? activePayload.room.theme === 'burgundy-noir'
        ? 'burgundy-noir'
        : 'midnight-slate'
      : activePayload.room.theme;

  useEffect(() => {
    applyDocumentTheme(effectiveTheme);
  }, [effectiveTheme]);

  const cyclePublicTheme = () => {
    const idx = THEME_LIST.findIndex((t) => t.id === publicTheme);
    const next = THEME_LIST[(idx + 1) % THEME_LIST.length].id;
    setPublicTheme(next);
    localStorage.setItem('afterhours_public_theme', next);
  };

  const handleExitRoom = () => {
    if (livePayload) setExitedRoomCode(livePayload.room.code);
    navigate('/group', { replace: true });
  };

  const sendToastReply = (customText?: string) => {
    if (!adminSummonToast?.roomCode) return;
    const text = (customText ?? toastReplyText).trim();
    if (!text) return;
    socket.emit('admin:replySummon', { roomCode: adminSummonToast.roomCode, text }, (res) => {
      if (res.ok) setAdminSummonToast(null);
    });
  };

  return (
    <>
      {FEATURES.cursorSpotlight && <CursorSpotlight />}
      {FEATURES.riftTransition && (
        <RiftTransition triggerKey={riftTrigger} onBlackout={handleRiftBlackout} />
      )}

      {error && (
        <div
          className="bloomm-pill"
          style={{ position: 'fixed', top: 16, right: 16, background: 'var(--accent)', color: '#fff', zIndex: 92 }}
        >
          {error}
        </div>
      )}

      {/* Shown to players when the Dev replies back to their Summon */}
      {devReplyBanner && (
        <div
          className="bloomm-card"
          style={{
            position: 'fixed',
            top: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 96,
            padding: '10px 16px',
            borderColor: 'var(--accent)',
            fontSize: '0.82rem',
            fontWeight: 800,
          }}
        >
          {devReplyBanner}
        </div>
      )}

      {/* Live Admin Summon Toast with 1-Tap Quick Reply */}
      {adminSummonToast && (
        <div
          className="bloomm-card"
          style={{
            position: 'fixed',
            top: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 97,
            padding: '12px 15px',
            borderColor: '#f59e0b',
            display: 'grid',
            gap: 8,
            width: 'min(440px, 92vw)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 800 }}>
              🚨 {adminSummonToast.fromName} ({adminSummonToast.roomCode || 'Home'}): “{adminSummonToast.note}”
            </div>
            <button
              type="button"
              onClick={() => setAdminSummonToast(null)}
              className="bloomm-pill"
              style={{ padding: '3px 8px', fontSize: '0.72rem' }}
            >
              ✕
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <a
              href={adminSummonToast.joinUrl}
              target="_blank"
              rel="noreferrer"
              className="bloomm-btn-primary"
              style={{ padding: '5px 11px', fontSize: '0.73rem', textDecoration: 'none' }}
            >
              🚀 Join {adminSummonToast.roomCode || 'Room'}
            </a>
            {adminSummonToast.roomCode && (
              <button
                type="button"
                onClick={() => sendToastReply('Heyy thanks for the invite, I’ll join real soon! 🔥')}
                className="bloomm-pill"
                style={{ padding: '5px 10px', fontSize: '0.72rem', borderColor: '#f59e0b' }}
              >
                ⚡ “Joining soon!”
              </button>
            )}
          </div>

          {adminSummonToast.roomCode && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendToastReply();
              }}
              style={{ display: 'flex', gap: 6 }}
            >
              <input
                placeholder="Type a custom reply back to their room..."
                value={toastReplyText}
                onChange={(e) => setToastReplyText(e.target.value)}
                className="bloomm-pill"
                style={{ flex: 1, minWidth: 0, padding: '6px 10px', fontSize: '0.74rem', cursor: 'text' }}
              />
              <button type="submit" className="bloomm-btn-primary" style={{ padding: '6px 12px', fontSize: '0.74rem' }}>
                Send
              </button>
            </form>
          )}
        </div>
      )}

      {activePayload ? (
        <RoomArenaView
          activePayload={activePayload}
          effectiveTheme={effectiveTheme}
          myId={myId}
          onExitRoom={handleExitRoom}
        />
      ) : (
        <PublicLayout theme={effectiveTheme} onCycleTheme={cyclePublicTheme}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/group" element={<HomePage />} />
            {FEATURES.soloPage && <Route path="/solo" element={<SoloPage />} />}
            {FEATURES.liveHub && <Route path="/hub" element={<HubPage />} />}
            {FEATURES.flexCloset && <Route path="/profile" element={<ProfilePage />} />}
            <Route path="/room/:code" element={<RoomInviteRedirect />} />
            <Route path="*" element={<Navigate to="/group" replace />} />
          </Routes>
        </PublicLayout>
      )}
    </>
  );
}