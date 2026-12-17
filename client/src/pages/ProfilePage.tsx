import { useState } from 'react';
import { Crown, Lock, Sparkles, Trophy } from 'lucide-react';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';

const AURA_STYLES = [
  { id: 'emerald', label: 'Classic Mint', color: '#22c55e', unlocked: true },
  { id: 'rose', label: 'Velvet Rose', color: '#fb7185', unlocked: true },
  { id: 'gold', label: 'VIP Sovereign Gold', color: '#f59e0b', unlocked: false },
  { id: 'cyber', label: 'Neon Prism', color: '#38bdf8', unlocked: false },
];

const FLEX_TITLES = [
  { id: 'night-owl', label: '🦉 Certified Night Owl', unlocked: true },
  { id: 'gaslighter', label: '🎭 Master Gaslighter', unlocked: true },
  { id: 'founder', label: '👑 Founding Club Member', unlocked: false },
];

export function ProfilePage() {
  const [selectedAura, setSelectedAura] = useState(
    () => localStorage.getItem('afterhours_aura') ?? 'emerald'
  );
  const [selectedTitle, setSelectedTitle] = useState(
    () => localStorage.getItem('afterhours_title') ?? 'night-owl'
  );

  const activeAuraObj = AURA_STYLES.find((a) => a.id === selectedAura) ?? AURA_STYLES[0];
  const activeTitleObj = FLEX_TITLES.find((t) => t.id === selectedTitle) ?? FLEX_TITLES[0];

  const pickAura = (id: string, unlocked: boolean) => {
    if (!unlocked) return;
    setSelectedAura(id);
    localStorage.setItem('afterhours_aura', id);
  };

  const pickTitle = (id: string, unlocked: boolean) => {
    if (!unlocked) return;
    setSelectedTitle(id);
    localStorage.setItem('afterhours_title', id);
  };

  return (
    <div style={{ maxWidth: 680, margin: '24px auto', padding: '0 16px', display: 'grid', gap: 14 }}>
      {/* Live Avatar & Flex Preview */}
      <GlassCard style={{ padding: 22, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div
          style={{
            width: 66,
            height: 66,
            borderRadius: '50%',
            background: 'var(--accent-soft)',
            border: `3px solid ${activeAuraObj.color}`,
            boxShadow: `0 0 22px ${activeAuraObj.color}`,
            display: 'grid',
            placeItems: 'center',
            fontWeight: 900,
            fontSize: '1.3rem',
          }}
        >
          AH
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--accent)' }}>
            FLEX CLOSET · PREVIEW
          </div>
          <h1 style={{ fontSize: '1.35rem', marginTop: 2 }}>Your AfterHours Identity</h1>
          <span className="bloomm-pill" style={{ marginTop: 6, padding: '4px 11px', fontSize: '0.74rem' }}>
            {activeTitleObj.label}
          </span>
        </div>
        <PillButton disabled style={{ fontSize: '0.76rem' }}>
          <Crown size={14} /> Google Sync (Sprint 3C)
        </PillButton>
      </GlassCard>

      {/* Speaking-Ring Aura Selector */}
      <GlassCard style={{ padding: 18, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 800, color: 'var(--accent)' }}>
          <Sparkles size={15} /> VOICE SPEAKING-RING AURAS
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
          {AURA_STYLES.map((a) => {
            const active = selectedAura === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => pickAura(a.id, a.unlocked)}
                className="bloomm-card"
                style={{
                  padding: 12,
                  textAlign: 'left',
                  cursor: a.unlocked ? 'pointer' : 'not-allowed',
                  opacity: a.unlocked ? 1 : 0.6,
                  borderColor: active ? a.color : 'var(--border-subtle)',
                  background: active ? 'var(--accent-soft)' : 'var(--bg-pill)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ width: 14, height: 14, borderRadius: '50%', background: a.color, boxShadow: `0 0 10px ${a.color}` }} />
                  {!a.unlocked && <Lock size={12} color="var(--text-muted)" />}
                </div>
                <div style={{ fontWeight: 800, fontSize: '0.8rem', marginTop: 8 }}>{a.label}</div>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  {a.unlocked ? (active ? 'Equipped' : 'Unlocked') : 'AfterHours Plus'}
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
          {FLEX_TITLES.map((t) => (
            <PillButton
              key={t.id}
              active={selectedTitle === t.id}
              disabled={!t.unlocked}
              onClick={() => pickTitle(t.id, t.unlocked)}
              style={{ fontSize: '0.78rem' }}
            >
              {!t.unlocked && <Lock size={12} />} {t.label}
            </PillButton>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}