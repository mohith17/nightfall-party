import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { AdminSummonAlert, ThemeId } from '@nightfall/shared';
import { socket } from './socket/socketClient';
import { useRoomSync } from './socket/useRoomSync';
import { FEATURES } from './config/featureRegistry';
import { applyDocumentTheme, THEME_LIST } from './ui/theme/themeRegistry';
import { CursorSpotlight } from './ui/effects/CursorSpotlight';
import { RiftTransition } from './ui/effects/RiftTransition';
import { PublicLayout } from './layouts/PublicLayout';
import { RoomArenaView } from './layouts/RoomArenaView';
import { LandingHost } from './pages/LandingHost';
import { HomePage } from './pages/HomePage';
import { SoloPage } from './pages/SoloPage';
import { HubPage } from './pages/HubPage';
import { ProfilePage } from './pages/ProfilePage';
import { BellNotification, NotificationCenter } from './components/dev/NotificationCenter';
import { AuthSocketBridge } from './auth/AuthSocketBridge';

function RoomInviteRedirect() {
  const { code } = useParams();
  const clean = (code ?? '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
  return <Navigate to={clean ? `/group?room=${clean}` : '/group'} replace />;
}

function loadBellItems(): BellNotification[] {
  try {
    const raw = sessionStorage.getItem('afterhours_bell_items');
    return raw ? (JSON.parse(raw) as BellNotification[]) : [];
  } catch {
    return [];
  }
}

export function App() {
  const { payload, myId, error } = useRoomSync();
  const navigate = useNavigate();
  const location = useLocation();

  // Disable browser scroll-restoration jump on refresh and reset scroll cleanly on route switches
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname]);

  const [exitedRoomCode, setExitedRoomCode] = useState<string | null>(null);
  const [bellOpen, setBellOpen] = useState(false);
  const [bellItems, setBellItems] = useState<BellNotification[]>(loadBellItems);
  const [adminSummonToast, setAdminSummonToast] = useState<AdminSummonAlert | null>(null);
  const [devReplyBanner, setDevReplyBanner] = useState<string | null>(null);
  const [publicTheme, setPublicTheme] = useState<ThemeId>(
    () => (localStorage.getItem('afterhours_public_theme') as ThemeId) || 'midnight-slate'
  );

  // Persist incoming summon alerts & Dev replies into the Notification Bell inbox
  useEffect(() => {
    const pushItem = (item: BellNotification) => {
      setBellItems((prev) => {
        const next = [item, ...prev].slice(0, 20);
        sessionStorage.setItem('afterhours_bell_items', JSON.stringify(next));
        return next;
      });
    };

    const onAdminSummon = (alert: AdminSummonAlert) => {
      setAdminSummonToast(alert);
      pushItem({
        id: alert.id,
        kind: 'SUMMON',
        title: `🚨 Summon from ${alert.fromName}${alert.roomCode ? ` (${alert.roomCode})` : ''}`,
        body: alert.note,
        roomCode: alert.roomCode || undefined,
        joinUrl: alert.joinUrl,
        timestamp: alert.timestamp,
        read: false,
      });
    };

    const onAdminReply = ({ fromName, text }: { fromName: string; text: string }) => {
      setDevReplyBanner(`👑 ${fromName}: “${text}”`);
      window.setTimeout(() => setDevReplyBanner(null), 9_000);
      pushItem({
        id: `reply-${Date.now()}`,
        kind: 'DEV_REPLY',
        title: `👑 ${fromName} replied`,
        body: text,
        timestamp: Date.now(),
        read: false,
      });
    };

    socket.on('dev:adminSummon', onAdminSummon);
    socket.on('dev:adminReply', onAdminReply);
    return () => {
      socket.off('dev:adminSummon', onAdminSummon);
      socket.off('dev:adminReply', onAdminReply);
    };
  }, []);

  const openBell = () => {
    setBellOpen(true);
    setBellItems((prev) => {
      const marked = prev.map((item) => ({ ...item, read: true }));
      sessionStorage.setItem('afterhours_bell_items', JSON.stringify(marked));
      return marked;
    });
  };

  const clearBell = () => {
    setBellItems([]);
    sessionStorage.removeItem('afterhours_bell_items');
  };

  const unreadCount = bellItems.filter((i) => !i.read).length;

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
  // Keep chosen dark themes during Mafia Night; only dim light Pastel into Midnight
  const effectiveTheme: ThemeId = !activePayload
    ? publicTheme
    : isNightInGame && activePayload.room.theme === 'pastel-cream'
      ? 'midnight-slate'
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
      <AuthSocketBridge />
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

      <NotificationCenter
        items={bellItems}
        open={bellOpen}
        onClose={() => setBellOpen(false)}
        onClearAll={clearBell}
        activeSummonToast={adminSummonToast}
        onDismissSummonToast={() => setAdminSummonToast(null)}
        devReplyBanner={devReplyBanner}
      />

      {activePayload ? (
        <>
          <RoomArenaView
            activePayload={activePayload}
            effectiveTheme={effectiveTheme}
            myId={myId}
            onExitRoom={handleExitRoom}
          />
          {/* Compact in-room Bell button (appears when you have alerts or are verified Admin) */}
          {(bellItems.length > 0 || liveMe?.isAdmin) && (
            <button
              type="button"
              onClick={openBell}
              title="Open Notification Bell Inbox"
              className="bloomm-pill"
              style={{
                position: 'fixed',
                right: 14,
                bottom: 'calc(var(--nightfall-dock-h, 128px) + 12px)',
                zIndex: 58,
                padding: '7px 11px',
                borderColor: unreadCount > 0 ? '#f59e0b' : 'var(--accent)',
                boxShadow: '0 8px 20px rgba(0, 0, 0, 0.25)',
              }}
            >
              <Bell size={14} color={unreadCount > 0 ? '#f59e0b' : 'var(--accent)'} />
              {unreadCount > 0 && (
                <span style={{ fontSize: '0.72rem', fontWeight: 900, color: '#f59e0b' }}>
                  {unreadCount}
                </span>
              )}
            </button>
          )}
        </>
      ) : (
        <PublicLayout
          theme={effectiveTheme}
          onCycleTheme={cyclePublicTheme}
          unreadNotifications={unreadCount}
          onOpenBell={openBell}
        >
          <Routes>
            <Route path="/" element={<LandingHost />} />
            <Route path="/group" element={<HomePage />} />
            {FEATURES.soloPage && <Route path="/solo" element={<SoloPage />} />}
            {FEATURES.liveHub && <Route path="/hub" element={<HubPage />} />}
            {FEATURES.flexCloset && <Route path="/profile" element={<ProfilePage />} />}
            <Route path="/room/:code" element={<RoomInviteRedirect />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </PublicLayout>
      )}
    </>
  );
}