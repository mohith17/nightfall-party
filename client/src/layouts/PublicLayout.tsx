import { ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, Compass, Gamepad2, Layers, Palette, Sparkles, UserCheck, Users, Zap } from 'lucide-react';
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
import { FuelDevModal } from '../components/store/FuelDevModal';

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
  const [devInitialTab, setDevInitialTab] = useState<'SUMMON' | 'FEEDBACK'>('SUMMON');
  const [fuelOpen, setFuelOpen] = useState(false);
  const [backdropPlugin, setBackdropPlugin] = useState<BackdropPluginId>(
    () => (localStorage.getItem('afterhours_public_bg') as BackdropPluginId) || ACTIVE_COMBO.publicBackdrop
  );

  const cycleBackdrop = () => {
    const idx = BACKDROP_OPTIONS.findIndex((b) => b.id === backdropPlugin);
    const next = BACKDROP_OPTIONS[(idx + 1) % BACKDROP_OPTIONS.length].id;
    setBackdropPlugin(next);
    localStorage.setItem('afterhours_public_bg', next);
  };

  const openTalkToDev = (tab: 'SUMMON' | 'FEEDBACK') => {
    setFuelOpen(false);
    setDevInitialTab(tab);
    setDevModalOpen(true);
  };

  const activeThemeMeta = THEME_LIST.find((t) => t.id === theme) ?? THEME_LIST[0];
  const activeBgMeta = BACKDROP_OPTIONS.find((b) => b.id === backdropPlugin) ?? BACKDROP_OPTIONS[0];

  const navItems = [
    { to: '/group', label: 'Group', short: 'Group', icon: <Users size={15} />, matchPaths: ['/group'], enabled: true },
    { to: '/solo', label: 'Solo', short: 'Solo', icon: <Gamepad2 size={15} />, matchPaths: ['/solo'], enabled: FEATURES.soloPage },
    { to: '/hub', label: 'Live Hub', short: 'Hub', icon: <Compass size={15} />, matchPaths: ['/hub'], enabled: FEATURES.liveHub },
    { to: '/profile', label: 'Flex Closet', short: 'Flex', icon: <UserCheck size={15} />, matchPaths: ['/profile'], enabled: FEATURES.flexCloset },
  ].filter((item) => item.enabled);

  return (
    <div style={{ minHeight: '100dvh', position: 'relative' }}>
      <BackdropHost plugin={backdropPlugin} theme={theme} phaseName="LOBBY" inGame={false} />

      <header className="ah-header-shell">
        <div className="bloomm-card ah-navbar">
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              textDecoration: 'none',
              color: 'var(--accent)',
              fontWeight: 900,
              fontSize: '0.9rem',
              letterSpacing: 0.8,
              whiteSpace: 'nowrap',
            }}
          >
            <Sparkles size={16} /> AFTERHOURS
          </Link>

          <nav className="ah-desktop-nav">
            {navItems.map((item) => {
              const active = item.matchPaths.includes(location.pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="bloomm-pill"
                  style={{
                    textDecoration: 'none',
                    padding: '6px 12px',
                    fontSize: '0.78rem',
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
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <button
              type="button"
              onClick={() => setFuelOpen(true)}
              title="AfterHours Plus & Fuel the Dev (Coming Soon)"
              className="bloomm-pill"
              style={{
                padding: '6px 10px',
                fontSize: '0.74rem',
                borderColor: '#f59e0b',
                color: '#f59e0b',
              }}
            >
              <Zap size={13} />
              <span className="ah-theme-label">Plus</span>
            </button>

            <button
              type="button"
              onClick={onCycleTheme}
              title={`Theme: ${activeThemeMeta.label} (tap to switch)`}
              className="bloomm-pill"
              style={{ padding: '6px 10px', fontSize: '0.75rem' }}
            >
              <Palette size={14} color={activeThemeMeta.dot} />
              <span className="ah-theme-label">{activeThemeMeta.label}</span>
            </button>

            <button
              type="button"
              onClick={cycleBackdrop}
              title={`Backdrop plugin: ${activeBgMeta.label} (tap to combo)`}
              className="bloomm-pill"
              style={{ padding: '6px 9px' }}
            >
              <Layers size={14} color="var(--accent)" />
            </button>

            <button
              type="button"
              onClick={onOpenBell}
              title="Notifications & Room Invites"
              className="bloomm-pill"
              style={{
                padding: '6px 9px',
                borderColor: unreadNotifications > 0 ? '#f59e0b' : 'var(--border-subtle)',
              }}
            >
              <Bell size={14} color={unreadNotifications > 0 ? '#f59e0b' : 'var(--accent)'} />
              {unreadNotifications > 0 && (
                <span
                  style={{
                    background: '#f59e0b',
                    color: '#111827',
                    fontSize: '0.64rem',
                    fontWeight: 900,
                    padding: '0 5px',
                    borderRadius: 999,
                  }}
                >
                  {unreadNotifications}
                </span>
              )}
            </button>

            {FEATURES.talkToDev && (
              <button
                type="button"
                onClick={() => openTalkToDev('SUMMON')}
                title="Talk to the Dev"
                className="bloomm-pill ah-mobile-only"
                style={{ padding: '6px 9px', borderColor: 'var(--accent)', fontSize: '0.8rem' }}
              >
                🫠
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="ah-public-main">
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

      <nav
        className="ah-mobile-tabbar"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, 1fr)` }}
        aria-label="Primary Mobile Navigation"
      >
        {navItems.map((item) => {
          const active = item.matchPaths.includes(location.pathname);
          return (
            <Link key={item.to} to={item.to} className="ah-mobile-tab" data-active={active}>
              {item.icon}
              <span>{item.short}</span>
            </Link>
          );
        })}
      </nav>

      {FEATURES.talkToDev && (
        <>
          <button
            type="button"
            onClick={() => openTalkToDev('SUMMON')}
            className="bloomm-pill ah-dev-fab"
            title="Short a player or spotted a bug? Ping the lonely dev!"
          >
            🫠 Talk to Dev
          </button>
          <TalkToDevModal
            open={devModalOpen}
            initialTab={devInitialTab}
            onClose={() => setDevModalOpen(false)}
          />
        </>
      )}

      <FuelDevModal
        open={fuelOpen}
        onClose={() => setFuelOpen(false)}
        onOpenTalkToDev={() => openTalkToDev('FEEDBACK')}
      />
    </div>
  );
}