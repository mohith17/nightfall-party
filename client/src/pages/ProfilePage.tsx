import { useState } from 'react';
import { Crown, Lock, Sparkles, Trophy } from 'lucide-react';
import { socket } from '../socket/socketClient';
import {
  AURA_STYLES,
  FLEX_TITLES,
  getAuraMeta,
  getStoredFlex,
  getTitleMeta,
  isAdminVerifiedSession,
  saveStoredFlex,
} from '../config/flexCatalog';
import { GlassCard } from '../ui/primitives/GlassCard';
import { PillButton } from '../ui/primitives/PillButton';

export function ProfilePage() {
  const initial = getStoredFlex();
  const [selectedAura, setSelectedAura] = useState(initial.flexAura);
  const [selectedTitle, setSelectedTitle] = useState(initial.flexTitle);
  const hasVipAccess = isAdminVerifiedSession();

  const activeAuraObj = getAuraMeta(selectedAura);
  const activeTitleObj = getTitleMeta(selectedTitle);

  const equipFlex = (nextAura: string, nextTitle: string) => {
    setSelectedAura(nextAura);
    setSelectedTitle(nextTitle);
    saveStoredFlex(nextAura, nextTitle);
    // Sync immediately if the socket is already live
    if (socket.connected) {
      socket.emit('player:updateFlex', { flexAura: nextAura, flexTitle: nextTitle });
    }
  };

  return (
    <div style={{ maxWidth: 680, margin: '24px auto', padding: '0 16px', display: 'grid', gap: 14 }}>
      {/* Live Avatar & Speaking Aura Preview */}
      <GlassCard style={{ padding: 22, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div
          style={{
            width: 66,
            height: 66,
            borderRadius: '50%',
            background: 'var(--accent-soft)',
            border: `3px solid ${activeAuraObj.color}`,
            boxShadow: activeAuraObj.glow,
            display: 'grid',
            placeItems: 'center',
            fontWeight: 900,
            fontSize: '1.3rem',
            transition: 'border-color 180ms ease, box-shadow 180ms ease',
          }}
        >
          AH
        </div>
        <div style={{ flex: 1, minWidth: 200 }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--accent)' }}>
            FLEX CLOSET · LIVE IN ALL ROOMS
          </div>
          <h1 style={{ fontSize: '1.35rem', marginTop: 2 }}>Your AfterHours Identity</h1>
          <span
            className="bloomm-pill"
            style={{
              marginTop: 6,
              padding: '4px 11px',
              fontSize: '0.74rem',
              borderColor: activeAuraObj.color,
            }}
          >
            {activeTitleObj.label}
          </span>
        </div>
        <PillButton disabled style={{ fontSize: '0.76rem' }}>
          <Crown size={14} /> Google Cloud Sync (Next: 3C-B)
        </PillButton>
      </GlassCard>

      {/* Speaking-Ring Aura Selector */}
      <GlassCard style={{ padding: 18, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 800, color: 'var(--accent)' }}>
          <Sparkles size={15} /> VOICE SPEAKING-RING AURAS
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
          {AURA_STYLES.map((a) => {
            const unlocked = a.free || hasVipAccess;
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
                  opacity: unlocked ? 1 : 0.6,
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
                  {unlocked ? (active ? 'Equipped ✓' : 'Unlocked') : 'AfterHours Plus'}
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
            const unlocked = t.free || hasVipAccess;
            return (
              <PillButton
                key={t.id}
                active={selectedTitle === t.id}
                disabled={!unlocked}
                onClick={() => {
                  if (unlocked) equipFlex(selectedAura, t.id);
                }}
                style={{ fontSize: '0.78rem' }}
              >
                {!unlocked && <Lock size={12} />} {t.label}
              </PillButton>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}