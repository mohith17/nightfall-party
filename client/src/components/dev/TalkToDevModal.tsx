import { useEffect, useState } from 'react';
import { Bug, Coffee, Flame, Lightbulb, MessageCircle, Send, X } from 'lucide-react';
import { FeedbackCategory } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';

interface TalkToDevModalProps {
  open: boolean;
  onClose: () => void;
  defaultName?: string;
  roomCode?: string;
  gameId?: string;
  phaseName?: string;
}

const SUMMON_PRESETS = [
  'Short 1 player for Mafia, pull up!',
  'Come chill in our Lounge 🛋️',
  'Your game just glitched, come witness it 😭',
];

export function TalkToDevModal({
  open,
  onClose,
  defaultName = '',
  roomCode = '',
  gameId = '',
  phaseName = '',
}: TalkToDevModalProps) {
  const [tab, setTab] = useState<'SUMMON' | 'FEEDBACK'>('SUMMON');
  const [senderName, setSenderName] = useState(defaultName);
  const [codeInput, setCodeInput] = useState(roomCode);
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<FeedbackCategory>('IDEA');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  // Keep room code & nickname synced when opened from inside a live room
  useEffect(() => {
    if (!open) return;
    setStatus(null);
    if (defaultName) setSenderName(defaultName);
    if (roomCode) setCodeInput(roomCode);
  }, [open, defaultName, roomCode]);

  const sendSummon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socket.connected) {
      return setStatus({ ok: false, text: 'Server is still waking up — try again in a few seconds!' });
    }
    setBusy(true);
    setStatus(null);
    socket.emit(
      'dev:summon',
      {
        senderName: senderName.trim() || 'A generous soul',
        roomCode: codeInput.trim().toUpperCase(),
        gameId: gameId || 'lounge',
        note: note.trim() || SUMMON_PRESETS[0],
      },
      (res) => {
        setBusy(false);
        setStatus({ ok: res.ok, text: res.message });
        if (res.ok) setNote('');
      }
    );
  };

  const sendFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return setStatus({ ok: false, text: 'Drop a quick message first!' });
    if (!socket.connected) {
      return setStatus({ ok: false, text: 'Server is still waking up — try again in a few seconds!' });
    }
    setBusy(true);
    setStatus(null);
    socket.emit(
      'dev:feedback',
      {
        category,
        senderName: senderName.trim() || 'Anonymous',
        contact: contact.trim(),
        message,
        debugContext: {
          roomCode: roomCode || undefined,
          gameId: gameId || undefined,
          phase: phaseName || undefined,
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          userAgent: navigator.userAgent.slice(0, 120),
        },
      },
      (res) => {
        setBusy(false);
        setStatus({ ok: res.ok, text: res.message });
        if (res.ok) setMessage('');
      }
    );
  };

  return (
    <ModalShell open={open} onClose={onClose} maxWidth={460} zIndex={94}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 900, color: 'var(--accent)' }}>
          <Coffee size={17} /> TALK TO THE DEV
        </div>
        <PillButton onClick={onClose} style={{ padding: '4px 8px' }}>
          <X size={15} />
        </PillButton>
      </div>

      {/* Comedy backstory tucked cleanly inside the modal, never cluttering the main heading */}
      <div
        style={{
          padding: '10px 13px',
          borderRadius: 14,
          background: 'var(--accent-soft)',
          fontSize: '0.78rem',
          lineHeight: 1.45,
        }}
      >
        <strong>Plot twist:</strong> One lonely dev coded a 15-player party app because his friends kept
        flaking on Mafia night. Short a player? <strong>Summon him to your room</strong>—or roast his bugs.
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <PillButton
          active={tab === 'SUMMON'}
          onClick={() => {
            setTab('SUMMON');
            setStatus(null);
          }}
          style={{ justifyContent: 'center', fontSize: '0.76rem' }}
        >
          <MessageCircle size={14} /> Summon (WhatsApp)
        </PillButton>
        <PillButton
          active={tab === 'FEEDBACK'}
          onClick={() => {
            setTab('FEEDBACK');
            setStatus(null);
          }}
          style={{ justifyContent: 'center', fontSize: '0.76rem' }}
        >
          <Bug size={14} /> Bugs / Ideas (Gmail)
        </PillButton>
      </div>

      {tab === 'SUMMON' ? (
        <form onSubmit={sendSummon} style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 8 }}>
            <input
              placeholder="Your name"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className="bloomm-pill"
              style={{ width: '100%', padding: '9px 12px', cursor: 'text' }}
            />
            <input
              placeholder="CODE"
              maxLength={4}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              className="bloomm-pill"
              style={{ width: '100%', textAlign: 'center', letterSpacing: 2, cursor: 'text' }}
            />
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {SUMMON_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setNote(preset)}
                className="bloomm-pill"
                style={{ padding: '4px 10px', fontSize: '0.7rem' }}
              >
                {preset}
              </button>
            ))}
          </div>

          <input
            placeholder="Quick message to his WhatsApp..."
            maxLength={160}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="bloomm-pill"
            style={{ width: '100%', padding: '9px 12px', cursor: 'text' }}
          />

          <PillButton variant="primary" type="submit" disabled={busy} style={{ justifyContent: 'center' }}>
            <Send size={14} /> {busy ? 'Paging Dev...' : 'Send Automatic WhatsApp Ping'}
          </PillButton>
        </form>
      ) : (
        <form onSubmit={sendFeedback} style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {(
              [
                { id: 'BUG', label: 'Bug', icon: <Bug size={13} /> },
                { id: 'IDEA', label: 'Idea', icon: <Lightbulb size={13} /> },
                { id: 'ROAST', label: 'Roast', icon: <Flame size={13} /> },
              ] as const
            ).map((item) => (
              <PillButton
                key={item.id}
                active={category === item.id}
                onClick={() => setCategory(item.id)}
                style={{ flex: 1, justifyContent: 'center', padding: '6px 8px', fontSize: '0.75rem' }}
              >
                {item.icon} {item.label}
              </PillButton>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <input
              placeholder="Your nickname"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className="bloomm-pill"
              style={{ width: '100%', padding: '9px 12px', cursor: 'text' }}
            />
            <input
              placeholder="Reply handle (optional)"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="bloomm-pill"
              style={{ width: '100%', padding: '9px 12px', cursor: 'text' }}
            />
          </div>

          <textarea
            rows={3}
            maxLength={1000}
            placeholder="Tell me what broke, what feature you want, or how to make AfterHours cooler..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="bloomm-card"
            style={{
              width: '100%',
              padding: '10px 13px',
              borderRadius: 14,
              fontFamily: 'inherit',
              fontSize: '0.82rem',
              color: 'var(--text-primary)',
              resize: 'vertical',
            }}
          />

          <PillButton variant="primary" type="submit" disabled={busy} style={{ justifyContent: 'center' }}>
            <Send size={14} /> {busy ? 'Sending to Gmail...' : 'Send Straight to Dev’s Gmail'}
          </PillButton>
        </form>
      )}

      {status && (
        <div
          style={{
            padding: '9px 12px',
            borderRadius: 12,
            fontSize: '0.78rem',
            fontWeight: 700,
            background: status.ok ? 'rgba(22, 163, 74, 0.14)' : 'rgba(251, 113, 133, 0.14)',
            color: status.ok ? '#16a34a' : '#e11d48',
          }}
        >
          {status.text}
        </div>
      )}
    </ModalShell>
  );
}