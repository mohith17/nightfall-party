import { useEffect, useState } from 'react';
import {
  Eye,
  Image,
  Lock,
  LogIn,
  LogOut,
  Mic,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  AURA_STYLES,
  FLEX_TITLES,
  getAuraMeta,
  getStoredFlex,
  getTitleMeta,
  isAdminVerifiedSession,
  isPlusUnlockedLocally,
} from '../config/flexCatalog';
import {
  SCENE_PACKS,
  ScenePackItem,
  VOICE_PERSONAS,
  VoicePersonaItem,
} from '../config/packCatalog';
import { useAuthProfile } from '../auth/useAuthProfile';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';
import { MatchHistoryList } from '../components/profile/MatchHistoryList';
import { FuelDevModal } from '../components/store/FuelDevModal';
import { PackPreviewModal } from '../components/store/PackPreviewModal';
import { TalkToDevModal } from '../components/dev/TalkToDevModal';

const UNLOCK_HINTS: Record<string, string> = {
  cyber: '3 Win Streak or Plus',
  gold: '5 MVPs or Plus',
  founder: '5 Matches or Plus',
  architect: '10 Wins or Plus',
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
    refreshProfile,
    claimPack,
  } = useAuthProfile();

  const initial = getStoredFlex();
  const [selectedAura, setSelectedAura] = useState(initial.flexAura);
  const [selectedTitle, setSelectedTitle] = useState(initial.flexTitle);
  const [equippedScene, setEquippedScene] = useState(
    () => localStorage.getItem('afterhours_scene_pack') || 'scene-starlit'
  );
  const [equippedVoice, setEquippedVoice] = useState(
    () => localStorage.getItem('afterhours_voice_persona') || 'voice-dj'
  );
  const [fuelOpen, setFuelOpen] = useState(false);
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [previewScene, setPreviewScene] = useState<ScenePackItem | null>(null);
  const [previewVoice, setPreviewVoice] = useState<VoicePersonaItem | null>(null);
  const [packMsg, setPackMsg] = useState('');

  const hasAdminVip = isAdminVerifiedSession();
  const hasPlus = hasAdminVip || isPlusUnlockedLocally() || Boolean(profile?.is_plus);
  const creditsLeft = profile?.pack_credits ?? 0;

  useEffect(() => {
    if (profile) {
      setSelectedAura(profile.flex_aura);
      setSelectedTitle(profile.flex_title);
    }
  }, [profile]);

  const activeAuraObj = getAuraMeta(selectedAura);
  const activeTitleObj = getTitleMeta(selectedTitle);

  const isAuraUnlocked = (id: string, isFree: boolean) =>
    isFree || hasPlus || Boolean(profile?.unlocked_auras?.includes(id));

  const isTitleUnlocked = (id: string, isFree: boolean) =>
    isFree || hasPlus || Boolean(profile?.unlocked_titles?.includes(id));

  const isPackOwned = (id: string, isFree: boolean) =>
    isFree || hasAdminVip || Boolean(profile?.unlocked_packs?.includes(id));

  const equipFlex = (nextAura: string, nextTitle: string) => {
    setSelectedAura(nextAura);
    setSelectedTitle(nextTitle);
    void saveCloudFlex(nextAura, nextTitle);
  };

  const handleClaimOrUnlock = async (itemId: string) => {
    setPackMsg('');
    if (creditsLeft > 0) {
      const res = await claimPack(itemId);
      setPackMsg(res.ok ? (res.message ?? 'Pack unlocked!') : (res.error ?? 'Could not claim pack.'));
      if (res.ok) {
        setPreviewScene(null);
        setPreviewVoice(null);
      }
      return;
    }
    setPreviewScene(null);
    setPreviewVoice(null);
    setFuelOpen(true);
  };

  const gamesPlayed = profile?.games_played ?? 0;
  const winRate = gamesPlayed > 0 ? Math.round(((profile?.wins ?? 0) / gamesPlayed) * 100) : 0;

  return (
    <div style={{ maxWidth: 860, margin: '20px auto', padding: '0 14px', display: 'grid', gap: 14 }}>
      {/* Profile Header & Cloud Stats */}
      <GlassCard style={{ padding: 20, display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              overflow: 'hidden',
              background: 'var(--accent-soft)',
              border: `3px solid ${activeAuraObj.color}`,
              boxShadow: activeAuraObj.glow,
              display: 'grid',
              placeItems: 'center',
              fontWeight: 900,
              fontSize: '1.25rem',
              flexShrink: 0,
            }}
          >
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.nickname} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              (profile?.nickname ?? 'AH').slice(0, 2).toUpperCase()
            )}
          </div>

          <div style={{ flex: 1, minWidth: 180 }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--accent)' }}>
              {hasPlus ? '⚡ AFTERHOURS PLUS FOUNDER' : user ? 'CLOUD SYNCED PROFILE' : 'GUEST PROFILE'}
            </div>
            <h1 style={{ fontSize: '1.3rem', marginTop: 2 }}>
              {profile?.nickname || user?.email?.split('@')[0] || 'Your AfterHours Identity'}
            </h1>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              <span className="bloomm-pill" style={{ padding: '4px 10px', fontSize: '0.72rem', borderColor: activeAuraObj.color }}>
                {activeTitleObj.label}
              </span>
              {creditsLeft > 0 && (
                <span className="bloomm-pill" style={{ padding: '4px 10px', fontSize: '0.72rem', borderColor: '#f59e0b', color: '#f59e0b' }}>
                  🎟️ {creditsLeft} Pack Pick{creditsLeft > 1 ? 's' : ''} Available
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <PillButton
              onClick={() => setFuelOpen(true)}
              style={{ fontSize: '0.76rem', borderColor: '#f59e0b', color: '#f59e0b' }}
            >
              <Zap size={14} /> Plus (Soon)
            </PillButton>

            {isSupabaseConfigured &&
              (user ? (
                <PillButton onClick={() => void signOut()} style={{ fontSize: '0.76rem' }}>
                  <LogOut size={14} /> Sign Out
                </PillButton>
              ) : (
                <PillButton variant="primary" disabled={loading} onClick={() => void signInWithGoogle()} style={{ fontSize: '0.76rem' }}>
                  <LogIn size={14} /> Sign in with Google
                </PillButton>
              ))}
          </div>
        </div>

        {authError && <div style={{ fontSize: '0.76rem', color: '#fb7185', fontWeight: 700 }}>{authError}</div>}
        {packMsg && <div style={{ fontSize: '0.78rem', color: '#22c55e', fontWeight: 800 }}>{packMsg}</div>}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {[
            { label: 'MATCHES', val: String(gamesPlayed) },
            { label: 'WIN RATE', val: `${winRate}%` },
            { label: 'STREAK', val: `${profile?.win_streak ?? 0} 🔥` },
            { label: 'MVPS', val: String(profile?.mvp_awards ?? 0) },
          ].map((stat) => (
            <div key={stat.label} style={{ padding: '10px 8px', borderRadius: 14, background: 'var(--bg-pill)', textAlign: 'center' }}>
              <div style={{ fontSize: '1.02rem', fontWeight: 900 }}>{stat.val}</div>
              <div style={{ fontSize: '0.64rem', fontWeight: 800, color: 'var(--text-muted)', marginTop: 2 }}>{stat.label}</div>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Living Scene Packs */}
      <GlassCard style={{ padding: 18, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 900, color: 'var(--accent)' }}>
            <Image size={15} /> LIVING SCENE PACKS (UI BACKGROUNDS + AMBIENT AUDIO)
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Tap Preview for 80% full-screen live vibe</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          {SCENE_PACKS.map((sc) => {
            const owned = isPackOwned(sc.id, sc.free);
            const active = equippedScene === sc.id;
            return (
              <div
                key={sc.id}
                className="bloomm-card"
                style={{
                  padding: 13,
                  display: 'grid',
                  gap: 8,
                  background: `linear-gradient(145deg, ${sc.gradient[0]}dd, ${sc.gradient[1]}dd)`,
                  borderColor: active ? sc.accent : 'var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 900, fontSize: '0.86rem', color: '#fff' }}>
                    {sc.emoji} {sc.name}
                  </span>
                  <span className="bloomm-pill" style={{ padding: '2px 8px', fontSize: '0.64rem', color: sc.accent, borderColor: sc.accent }}>
                    {sc.free ? 'FREE' : owned ? 'OWNED' : 'SOON'}
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', color: '#cbd5e1', lineHeight: 1.4 }}>{sc.tagline}</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <PillButton onClick={() => setPreviewScene(sc)} style={{ flex: 1, justifyContent: 'center', padding: '5px 8px', fontSize: '0.72rem' }}>
                    <Eye size={13} /> Preview 80%
                  </PillButton>
                  {owned ? (
                    <PillButton
                      variant={active ? 'primary' : 'pill'}
                      onClick={() => {
                        setEquippedScene(sc.id);
                        localStorage.setItem('afterhours_scene_pack', sc.id);
                      }}
                      style={{ flex: 1, justifyContent: 'center', padding: '5px 8px', fontSize: '0.72rem' }}
                    >
                      {active ? 'Equipped ✓' : 'Equip'}
                    </PillButton>
                  ) : (
                    <PillButton
                      onClick={() => void handleClaimOrUnlock(sc.id)}
                      style={{ flex: 1, justifyContent: 'center', padding: '5px 8px', fontSize: '0.72rem' }}
                    >
                      <Lock size={12} /> {creditsLeft > 0 ? 'Claim' : 'Soon'}
                    </PillButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* Voice Personas */}
      <GlassCard style={{ padding: 18, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 900, color: 'var(--accent)' }}>
            <Mic size={15} /> VOICE PERSONAS (COLORED TAG + SPEAKING EMOJI + ABILITY)
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Test any persona live for 7 seconds</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          {VOICE_PERSONAS.map((vp) => {
            const owned = isPackOwned(vp.id, vp.free);
            const active = equippedVoice === vp.id;
            return (
              <div
                key={vp.id}
                className="bloomm-card"
                style={{
                  padding: 13,
                  display: 'grid',
                  gap: 7,
                  background: 'var(--bg-pill)',
                  borderColor: active ? vp.tagColor : 'var(--border-subtle)',
                  boxShadow: active ? vp.tagGlow : undefined,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 900, fontSize: '0.86rem', color: vp.tagColor }}>
                    {vp.emoji} {vp.name}
                  </span>
                  <span className="bloomm-pill" style={{ padding: '2px 8px', fontSize: '0.64rem', borderColor: vp.tagColor, color: vp.tagColor }}>
                    {vp.free ? 'FREE' : owned ? 'OWNED' : 'SOON'}
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>{vp.vibe}</div>
                <div style={{ fontSize: '0.7rem', fontWeight: 700 }}>
                  ⚡ {vp.abilityName}: <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>{vp.speakingBurst}</span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <PillButton onClick={() => setPreviewVoice(vp)} style={{ flex: 1, justifyContent: 'center', padding: '5px 8px', fontSize: '0.72rem' }}>
                    <Mic size={13} /> 7s Preview
                  </PillButton>
                  {owned ? (
                    <PillButton
                      variant={active ? 'primary' : 'pill'}
                      onClick={() => {
                        setEquippedVoice(vp.id);
                        localStorage.setItem('afterhours_voice_persona', vp.id);
                      }}
                      style={{ flex: 1, justifyContent: 'center', padding: '5px 8px', fontSize: '0.72rem' }}
                    >
                      {active ? 'Equipped ✓' : 'Equip'}
                    </PillButton>
                  ) : (
                    <PillButton
                      onClick={() => void handleClaimOrUnlock(vp.id)}
                      style={{ flex: 1, justifyContent: 'center', padding: '5px 8px', fontSize: '0.72rem' }}
                    >
                      <Lock size={12} /> {creditsLeft > 0 ? 'Claim' : 'Soon'}
                    </PillButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* Speaking-Ring Auras & Titles */}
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
                  else setFuelOpen(true);
                }}
                className="bloomm-card"
                style={{
                  padding: 12,
                  textAlign: 'left',
                  cursor: 'pointer',
                  opacity: unlocked ? 1 : 0.72,
                  borderColor: active ? a.color : 'var(--border-subtle)',
                  background: active ? 'var(--accent-soft)' : 'var(--bg-pill)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ width: 14, height: 14, borderRadius: '50%', background: a.color, boxShadow: a.glow }} />
                  {!unlocked && <Lock size={12} color="#f59e0b" />}
                </div>
                <div style={{ fontWeight: 800, fontSize: '0.8rem', marginTop: 8 }}>{a.label}</div>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  {unlocked ? (active ? 'Equipped ✓' : 'Unlocked') : UNLOCK_HINTS[a.id] ?? 'Plus'}
                </div>
              </button>
            );
          })}
        </div>
      </GlassCard>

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
                onClick={() => {
                  if (unlocked) equipFlex(selectedAura, t.id);
                  else setFuelOpen(true);
                }}
                style={{ fontSize: '0.78rem', opacity: unlocked ? 1 : 0.75 }}
              >
                {!unlocked && <Lock size={12} color="#f59e0b" />} {t.label}
              </PillButton>
            );
          })}
        </div>
      </GlassCard>

      <MatchHistoryList history={history} signedIn={Boolean(user)} />

      <FuelDevModal
        open={fuelOpen}
        onClose={() => setFuelOpen(false)}
        onUnlocked={() => refreshProfile()}
        onOpenTalkToDev={() => {
          setFuelOpen(false);
          setDevModalOpen(true);
        }}
      />

      <TalkToDevModal
        open={devModalOpen}
        initialTab="FEEDBACK"
        onClose={() => setDevModalOpen(false)}
      />

      <PackPreviewModal
        scene={previewScene}
        voice={previewVoice}
        isUnlocked={
          previewScene
            ? isPackOwned(previewScene.id, previewScene.free)
            : previewVoice
              ? isPackOwned(previewVoice.id, previewVoice.free)
              : false
        }
        creditsLeft={creditsLeft}
        onClose={() => {
          setPreviewScene(null);
          setPreviewVoice(null);
        }}
        onClaimOrUnlock={(id) => void handleClaimOrUnlock(id)}
      />
    </div>
  );
}