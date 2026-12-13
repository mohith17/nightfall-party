import { useEffect, useState } from 'react';
import { Feather, Send } from 'lucide-react';
import { socket } from '../../../socket/socketClient';
import { ModalShell } from '../../../ui/primitives/ModalShell';
import { PillButton } from '../../../ui/primitives/PillButton';

interface LastWillModalProps {
  open: boolean;
  secondsLeft: number | null;
}

export function LastWillModal({ open, secondsLeft }: LastWillModalProps) {
  const [text, setText] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setText('');
      setSubmitted(false);
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitted) return;
    setSubmitted(true);
    socket.emit('game:action', { type: 'SUBMIT_LAST_WILL', text });
  };

  const remaining = Math.min(10, Math.max(0, secondsLeft ?? 10));
  const barPercent = (remaining / 10) * 100;

  return (
    <ModalShell open={open} onClose={() => {}} maxWidth={440} zIndex={96}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.78rem', fontWeight: 900, color: '#fb7185' }}>
          <Feather size={16} /> FINAL WORDS · {remaining}S
        </div>
      </div>

      <div style={{ fontSize: '0.92rem', fontWeight: 800 }}>
        💀 You were eliminated! Leave a 1-sentence Last Will for the town before silence falls:
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8 }}>
        <input
          autoFocus
          maxLength={140}
          disabled={submitted}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Drop your final clue or accusation..."
          className="bloomm-pill"
          style={{ flex: 1, minWidth: 0, padding: '10px 14px', cursor: 'text' }}
        />
        <PillButton variant="primary" type="submit" disabled={submitted}>
          <Send size={14} /> {submitted ? 'Sealed ✓' : 'Post'}
        </PillButton>
      </form>

      <div style={{ height: 4, borderRadius: 999, background: 'var(--bg-pill)', overflow: 'hidden' }}>
        <div
          style={{
            width: `${barPercent}%`,
            height: '100%',
            background: '#fb7185',
            transition: 'width 250ms linear',
          }}
        />
      </div>
    </ModalShell>
  );
}