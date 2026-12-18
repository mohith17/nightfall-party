import { useState } from 'react';
import { Check, Heart, Lock, Mail, Sparkles, X, Zap } from 'lucide-react';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';

interface FuelPack {
  id: 'chai' | 'monster' | 'plus' | 'movie';
  name: string;
  emoji: string;
  amountInr: number;
  tagline: string;
  perks: string[];
  highlight?: boolean;
}

const PREVIEW_PACKS: FuelPack[] = [
  {
    id: 'chai',
    name: 'Cutting Chai',
    emoji: '☕',
    amountInr: 29,
    tagline: 'Cheaper than Swiggy delivery fees. Keeps the dev’s eyes open past 2 AM.',
    perks: ['Unlocks 👑 Founding Club title', 'Sends an instant hype ping to the dev'],
  },
  {
    id: 'monster',
    name: 'White Monster Can',
    emoji: '🥤',
    amountInr: 125,
    tagline: 'Zero sugar, 100% questionable 3 AM coding decisions that somehow work.',
    perks: ['Includes 1 Premium Pack Pick (Scene or Voice Persona)', 'Unlocks 👑 Founding Club title'],
  },
  {
    id: 'plus',
    name: 'AfterHours Plus',
    emoji: '⚡',
    amountInr: 199,
    tagline: 'Founder Pass — flex across every squad lobby & pick your 2 favorite packs forever.',
    perks: [
      'Pick ANY 2 Premium Packs (Living Scenes or Voice Personas)',
      'VIP Sovereign Gold & Neon Prism Auras',
      'Founding Club & House Architect titles',
    ],
    highlight: true,
  },
  {
    id: 'movie',
    name: 'Send Dev to a Movie',
    emoji: '🍿',
    amountInr: 350,
    tagline: 'Force one lonely dev to leave VS Code, touch grass & catch an IMAX show.',
    perks: ['Pick ANY 3 Premium Packs + full VIP Auras', 'Top-tier Patron badge & eternal gratitude'],
  },
];

interface FuelDevModalProps {
  open: boolean;
  onClose: () => void;
  onOpenTalkToDev: () => void;
  onUnlocked?: () => void;
}

export function FuelDevModal({ open, onClose, onOpenTalkToDev }: FuelDevModalProps) {
  const [selectedId, setSelectedId] = useState<FuelPack['id']>('plus');
  const activePack = PREVIEW_PACKS.find((p) => p.id === selectedId) ?? PREVIEW_PACKS[2];

  return (
    <ModalShell open={open} onClose={onClose} maxWidth={540} zIndex={96}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 900, color: 'var(--accent)' }}>
          <Zap size={17} /> AFTERHOURS PLUS &amp; FUEL THE DEV
        </div>
        <PillButton onClick={onClose} style={{ padding: '4px 8px' }}>
          <X size={15} />
        </PillButton>
      </div>

      <div
        style={{
          padding: '10px 13px',
          borderRadius: 14,
          background: 'var(--accent-soft)',
          fontSize: '0.78rem',
          lineHeight: 1.48,
        }}
      >
        <Heart size={13} style={{ display: 'inline', verticalAlign: -2, marginRight: 5 }} color="var(--accent)" />
        Built solo with <strong>zero ads &amp; zero pay-to-win</strong>. UPI payments &amp; Founder Packs are{' '}
        <strong>launching soon</strong>—for now, enjoy AfterHours free and drop your wishes or pack ideas straight
        to the dev’s inbox!
      </div>

      {/* 4 Preview Tiers */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
        {PREVIEW_PACKS.map((pack) => {
          const active = selectedId === pack.id;
          return (
            <button
              key={pack.id}
              type="button"
              onClick={() => setSelectedId(pack.id)}
              className="bloomm-card"
              style={{
                padding: 12,
                textAlign: 'left',
                cursor: 'pointer',
                display: 'grid',
                gap: 5,
                borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                background: active ? 'var(--accent-soft)' : 'var(--bg-pill)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '1.1rem' }}>{pack.emoji}</span>
                <span
                  className="bloomm-pill"
                  style={{
                    padding: '2px 9px',
                    fontSize: '0.74rem',
                    fontWeight: 900,
                    background: pack.highlight ? 'var(--accent)' : 'var(--bg-card)',
                    color: pack.highlight ? '#fff' : 'var(--text-primary)',
                  }}
                >
                  ₹{pack.amountInr}
                </span>
              </div>
              <div style={{ fontWeight: 900, fontSize: '0.85rem' }}>{pack.name}</div>
              <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', lineHeight: 1.38 }}>
                {pack.tagline}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Pack Perks Preview */}
      <div style={{ padding: '10px 13px', borderRadius: 14, background: 'var(--bg-pill)', display: 'grid', gap: 4 }}>
        <div style={{ fontSize: '0.68rem', fontWeight: 900, color: 'var(--accent)' }}>
          {activePack.emoji} PLANNED PERKS FOR {activePack.name.toUpperCase()}
        </div>
        {activePack.perks.map((perk) => (
          <div key={perk} style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
            <Check size={13} color="#22c55e" /> {perk}
          </div>
        ))}
      </div>

      {/* Locked Pay Button + Redirect to Talk to Dev (Gmail) */}
      <div style={{ display: 'grid', gap: 8 }}>
        <PillButton
          disabled
          style={{ justifyContent: 'center', padding: '10px 16px', fontSize: '0.8rem', opacity: 0.65 }}
        >
          <Lock size={14} /> UPI Checkout Coming Soon (₹{activePack.amountInr} · {activePack.name})
        </PillButton>

        <PillButton
          variant="primary"
          onClick={onOpenTalkToDev}
          style={{ justifyContent: 'center', padding: '11px 18px', fontSize: '0.85rem' }}
        >
          <Mail size={15} /> Send Your Wishes &amp; Hype to the Dev Instead
        </PillButton>
      </div>

      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'center' }}>
        <Sparkles size={11} style={{ display: 'inline', verticalAlign: -1, marginRight: 3 }} />
        Want a specific Scene or Voice Persona first? Tell the dev via Gmail—early feedback shapes what drops next!
      </div>
    </ModalShell>
  );
}