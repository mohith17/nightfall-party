import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { ThemeId } from '@nightfall/shared';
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
  const [publicTheme, setPublicTheme] = useState<ThemeId>(
    () => (localStorage.getItem('afterhours_public_theme') as ThemeId) || 'midnight-slate'
  );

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

  // Single source of truth for active theme (handles Mafia night darkening cleanly with no theme fight)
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