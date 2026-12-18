import { ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, Compass, Gamepad2, Layers, Palette, Sparkles, UserCheck, Users } from 'lucide-react';
import { ThemeId } from '@nightfall/shared';
import {
  ACTIVE_COMBO,
  BACKDROP_OPTIONS,
  BackdropPluginId,
  FEATURES,
} from '../config/featureRegistry';
import { THEME_LIST } from '../ui/theme/themeRegistry';
import { BackdropHost } from '../ui/effects/BackdropHost';
import { SafeBoundary } from '../ui/primitives/SafeBoundary';
import { TalkToDevModal } from '../components/dev/TalkToDevModal';

interface PublicLayoutProps {
  theme: ThemeId;
  onCycleTheme: () => void;
  unreadNotifications: number;
  onOpenBell: () => void;
  children: ReactNode;
}

export function PublicLayout({
  theme,
  onCycleTheme,
  unreadNotifications,
  onOpenBell,
  children,
}: PublicLayoutProps) {
  const location = useLocation();
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [backdropPlugin, setBackdropPlugin] = useState<BackdropPluginId>(
    () => (localStorage.getItem('afterhours_public_bg') as BackdropPluginId) || ACTIVE_COMBO.publicBackdrop
  );

  const cycleBackdrop = () => {
    const idx = BACKDROP_OPTIONS.findIndex((b) => b.id === backdropPlugin);
    const next = BACKDROP_OPTIONS[(idx + 1) % BACKDROP_OPTIONS.length].id;
    setBackdropPlugin(next);
    localStorage.setItem('afterhours_public_bg', next);
  };

  const activeThemeMeta = THEME_LIST.find((t) => t.id === theme) ?? THEME_LIST[0];
  const activeBgMeta = BACKDROP_OPTIONS.find((b) => b.id === backdropPlugin) ?? BACKDROP_OPTIONS[0];

  const navItems = [
    { to: '/group', label: 'Group', icon: <Users size={14} />, matchPaths: ['/group'], enabled: true },
    { to: '/solo', label: 'Solo', icon: <Gamepad2 size={14} />, matchPaths: ['/solo'], enabled: FEATURES.soloPage },
    { to: '/hub', label: 'Live Hub', icon: <Compass size={14} />, matchPaths: ['/hub'], enabled: FEATURES.liveHub },
    { to: '/profile', label: 'Flex Closet', icon: <UserCheck size={14} />, matchPaths: ['/profile'], enabled: FEATURES.flexCloset },
  ].filter((item) => item.enabled);

  return (
    <div style={{ minHeight: '100dvh', position: 'relative' }}>
      <BackdropHost plugin={backdropPlugin} theme={theme} phaseName="LOBBY" inGame={false} />

      <header
        style={{
          position: 'sticky',
          top: 10,
          zIndex: 40,
          maxWidth: 860,
          margin: '0 auto',
          padding: '0 14px',
        }}
      >
        <div
          className="bloomm-card"
          style={{
            padding: '8px 14px',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              textDecoration: 'none',
              color: 'var(--accent)',
              fontWeight: 900,
              fontSize: '0.88rem',
              letterSpacing: 0.8,
            }}
          >
            <Sparkles size={16} /> AFTERHOURS
          </Link>

          <nav style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
            {navItems.map((item) => {
              const active = item.matchPaths.includes(location.pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="bloomm-pill"
                  style={{
                    textDecoration: 'none',
                    padding: '6px 11px',
                    fontSize: '0.74rem',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    background: active ? 'var(--accent-soft)' : 'var(--bg-pill)',
                    color: active ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={onCycleTheme}
              title={`Theme: ${activeThemeMeta.label} (tap to switch)`}
              className="bloomm-pill"
              style={{ padding: '6px 10px', fontSize: '0.72rem' }}
            >
              <Palette size={13} color={activeThemeMeta.dot} />
              <span>{activeThemeMeta.label}</span>
            </button>

            <button
              type="button"
              onClick={cycleBackdrop}
              title={`Backdrop plugin: ${activeBgMeta.label} (tap to combo)`}
              className="bloomm-pill"
              style={{ padding: '6px 10px', fontSize: '0.72rem' }}
            >
              <Layers size={13} color="var(--accent)" />
            </button>

            {/* Notification Bell Inbox */}
            <button
              type="button"
              onClick={onOpenBell}
              title="Notifications & Room Invites"
              className="bloomm-pill"
              style={{
                padding: '6px 10px',
                fontSize: '0.72rem',
                borderColor: unreadNotifications > 0 ? '#f59e0b' : 'var(--border-subtle)',
              }}
            >
              <Bell size={13} color={unreadNotifications > 0 ? '#f59e0b' : 'var(--accent)'} />
              {unreadNotifications > 0 && (
                <span
                  style={{
                    background: '#f59e0b',
                    color: '#111827',
                    fontSize: '0.65rem',
                    fontWeight: 900,
                    padding: '0px 5px',
                    borderRadius: 999,
                  }}
                >
                  {unreadNotifications}
                </span>
              )}
            </button>
          </nav>
        </div>
      </header>

      <main style={{ position: 'relative', zIndex: 2, paddingBottom: 76 }}>
        <SafeBoundary
          name="PublicPage"
          fallback={
            <div style={{ maxWidth: 460, margin: '60px auto', padding: 20, textAlign: 'center' }} className="bloomm-card">
              <h3>Page hit a snag</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 6 }}>
                Tap reload to revert to the stable hub.
              </p>
              <button
                type="button"
                onClick={() => window.location.assign('/group')}
                className="bloomm-btn-primary"
                style={{ marginTop: 12 }}
              >
                Reload Hub
              </button>
            </div>
          }
        >
          {children}
        </SafeBoundary>
      </main>

      {FEATURES.talkToDev && (
        <>
          <button
            type="button"
            onClick={() => setDevModalOpen(true)}
            className="bloomm-pill"
            title="Short a player or spotted a bug? Ping the lonely dev!"
            style={{
              position: 'fixed',
              right: 14,
              bottom: 14,
              zIndex: 50,
              padding: '8px 14px',
              fontSize: '0.76rem',
              fontWeight: 800,
              borderColor: 'var(--accent)',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.22)',
            }}
          >
            🫠 Talk to Dev
          </button>

          <TalkToDevModal open={devModalOpen} onClose={() => setDevModalOpen(false)} />
        </>
      )}
    </div>
  );
}