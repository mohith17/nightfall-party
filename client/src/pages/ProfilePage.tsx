import { useEffect, useState } from 'react';
import { Award, Flame, Lock, LogIn, LogOut, Sparkles, Trophy } from 'lucide-react';
import {
  AURA_STYLES,
  FLEX_TITLES,
  getAuraMeta,
  getStoredFlex,
  getTitleMeta,
  isAdminVerifiedSession,
} from '../config/flexCatalog';
import { useAuthProfile } from '../auth/useAuthProfile';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';
import { MatchHistoryList } from '../components/profile/MatchHistoryList';

const UNLOCK_HINTS: Record<string, string> = {
  cyber: '3 Win Streak',
  gold: '5 MVP Awards',
  founder: '5 Matches Played',
  architect: '10 Total Wins',
};

export function ProfilePage() {
  const {
    isSupabaseConfigured,
    user,
    profile,
    history,
    loading,
    authError,
    signInWithGoogle,
    signOut,
    saveCloudFlex,
  } = useAuthProfile();

  const initial = getStoredFlex();
  const [selectedAura, setSelectedAura] = useState(initial.flexAura);
  const [selectedTitle, setSelectedTitle] = useState(initial.flexTitle);
  const hasAdminVip = isAdminVerifiedSession();

  useEffect(() => {
    if (profile) {
      setSelectedAura(profile.flex_aura);
      setSelectedTitle(profile.flex_title);
    }
  }, [profile]);

  const activeAuraObj = getAuraMeta(selectedAura);
  const activeTitleObj = getTitleMeta(selectedTitle);

  const isAuraUnlocked = (id: string, isFree: boolean) =>
    isFree || hasAdminVip || Boolean(profile?.unlocked_auras?.includes(id));

  const isTitleUnlocked = (id: string, isFree: boolean) =>
    isFree || hasAdminVip || Boolean(profile?.unlocked_titles?.includes(id));

  const equipFlex = (nextAura: string, nextTitle: string) => {
    setSelectedAura(nextAura);
    setSelectedTitle(nextTitle);
    void saveCloudFlex(nextAura, nextTitle);
  };

  const gamesPlayed = profile?.games_played ?? 0;
  const winRate = gamesPlayed > 0 ? Math.round(((profile?.wins ?? 0) / gamesPlayed) * 100) : 0;

  return (
    <div style={{ maxWidth: 680, margin: '24px auto', padding: '0 16px', display: 'grid', gap: 14 }}>
      {/* Live Avatar, Google Sync & Flex Preview */}
      <GlassCard style={{ padding: 22, display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <div
            style={{
              width: 66,
              height: 66,
              borderRadius: '50%',
              overflow: 'hidden',
              background: 'var(--accent-soft)',
              border: `3px solid ${activeAuraObj.color}`,
              boxShadow: activeAuraObj.glow,
              display: 'grid',
              placeItems: 'center',
              fontWeight: 900,
              fontSize: '1.3rem',
              flexShrink: 0,
            }}
          >
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.nickname}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              (profile?.nickname ?? 'AH').slice(0, 2).toUpperCase()
            )}
          </div>

          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--accent)' }}>
              {user ? 'CLOUD SYNCED PROFILE' : 'GUEST PROFILE · LOCAL FLEX'}
            </div>
            <h1 style={{ fontSize: '1.35rem', marginTop: 2 }}>
              {profile?.nickname || user?.email?.split('@')[0] || 'Your AfterHours Identity'}
            </h1>
            <span
              className="bloomm-pill"
              style={{ marginTop: 6, padding: '4px 11px', fontSize: '0.74rem', borderColor: activeAuraObj.color }}
            >
              {activeTitleObj.label}
            </span>
          </div>

          {!isSupabaseConfigured ? (
            <span className="bloomm-pill" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Add Supabase keys to enable Cloud Sync
            </span>
          ) : user ? (
            <PillButton onClick={() => void signOut()} style={{ fontSize: '0.76rem' }}>
              <LogOut size={14} /> Sign Out
            </PillButton>
          ) : (
            <PillButton
              variant="primary"
              disabled={loading}
              onClick={() => void signInWithGoogle()}
              style={{ fontSize: '0.78rem' }}
            >
              <LogIn size={14} /> Sign in with Google
            </PillButton>
          )}
        </div>

        {authError && (
          <div style={{ fontSize: '0.76rem', color: '#fb7185', fontWeight: 700 }}>{authError}</div>
        )}

        {/* Persistent Stats Bar */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {[
            { label: 'MATCHES', val: String(gamesPlayed), icon: <Trophy size={13} /> },
            { label: 'WIN RATE', val: `${winRate}%`, icon: <Sparkles size={13} /> },
            { label: 'STREAK', val: `${profile?.win_streak ?? 0} 🔥`, icon: <Flame size={13} /> },
            { label: 'MVPS', val: String(profile?.mvp_awards ?? 0), icon: <Award size={13} /> },
          ].map((stat) => (
            <div
              key={stat.label}
              style={{
                padding: '10px 8px',
                borderRadius: 14,
                background: 'var(--bg-pill)',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '1.05rem', fontWeight: 900 }}>{stat.val}</div>
              <div style={{ fontSize: '0.64rem', fontWeight: 800, color: 'var(--text-muted)', marginTop: 2 }}>
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Speaking-Ring Aura Selector */}
      <GlassCard style={{ padding: 18, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 800, color: 'var(--accent)' }}>
          <Sparkles size={15} /> VOICE SPEAKING-RING AURAS
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
          {AURA_STYLES.map((a) => {
            const unlocked = isAuraUnlocked(a.id, a.free);
            const active = selectedAura === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  if (unlocked) equipFlex(a.id, selectedTitle);
                }}
                className="bloomm-card"
                style={{
                  padding: 12,
                  textAlign: 'left',
                  cursor: unlocked ? 'pointer' : 'not-allowed',
                  opacity: unlocked ? 1 : 0.62,
                  borderColor: active ? a.color : 'var(--border-subtle)',
                  background: active ? 'var(--accent-soft)' : 'var(--bg-pill)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ width: 14, height: 14, borderRadius: '50%', background: a.color, boxShadow: a.glow }} />
                  {!unlocked && <Lock size={12} color="var(--text-muted)" />}
                </div>
                <div style={{ fontWeight: 800, fontSize: '0.8rem', marginTop: 8 }}>{a.label}</div>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  {unlocked ? (active ? 'Equipped ✓' : 'Unlocked') : UNLOCK_HINTS[a.id] ?? 'Milestone'}
                </div>
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* Flex Title Badges */}
      <GlassCard style={{ padding: 18, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 800, color: 'var(--accent)' }}>
          <Trophy size={15} /> EQUIPPED FLEX TITLE
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {FLEX_TITLES.map((t) => {
            const unlocked = isTitleUnlocked(t.id, t.free);
            return (
              <PillButton
                key={t.id}
                active={selectedTitle === t.id}
                disabled={!unlocked}
                title={unlocked ? 'Tap to equip' : `Unlock at: ${UNLOCK_HINTS[t.id] ?? 'Milestone'}`}
                onClick={() => {
                  if (unlocked) equipFlex(selectedAura, t.id);
                }}
                style={{ fontSize: '0.78rem' }}
              >
                {!unlocked && <Lock size={12} />} {t.label}
                {!unlocked && UNLOCK_HINTS[t.id] ? ` (${UNLOCK_HINTS[t.id]})` : ''}
              </PillButton>
            );
          })}
        </div>
      </GlassCard>

      <MatchHistoryList history={history} signedIn={Boolean(user)} />
    </div>
  );
}