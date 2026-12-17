import { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, User, X } from 'lucide-react';
import { socket } from '../../socket/socketClient';
import { getPlayerToken } from '../../socket/playerSession';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';

interface AdminVerifyModalProps {
  open: boolean;
  onCancel: () => void;
  onResolved: (verifiedAdmin: boolean) => void;
}

export function AdminVerifyModal({ open, onCancel, onResolved }: AdminVerifyModalProps) {
  const [step, setStep] = useState<'ASK' | 'PIN'>('ASK');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    if (open) {
      setStep('ASK');
      setPin('');
      setErrorText('');
      setBusy(false);
    }
  }, [open]);

  const submitPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    setBusy(true);
    setErrorText('');

    socket.emit('admin:verifyPin', { pin, playerToken: getPlayerToken() }, (res) => {
      setBusy(false);
      if (res.ok) {
        sessionStorage.setItem('afterhours_admin_verified', '1');
        onResolved(true);
      } else {
        setErrorText('Wrong password — nice try! Retry or continue as a regular player.');
        setPin('');
      }
    });
  };

  return (
    <ModalShell open={open} onClose={onCancel} maxWidth={410} zIndex={96}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 900, color: 'var(--accent)' }}>
          <ShieldCheck size={17} /> RESERVED NICKNAME
        </div>
        <PillButton onClick={onCancel} style={{ padding: '4px 8px' }}>
          <X size={14} />
        </PillButton>
      </div>

      {step === 'ASK' ? (
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ fontSize: '0.86rem', fontWeight: 700, lineHeight: 1.5 }}>
            <strong>mohh</strong> is a reserved Game Admin nickname!
          </div>
          <div
            style={{
              padding: '9px 12px',
              borderRadius: 12,
              background: 'var(--accent-soft)',
              fontSize: '0.78rem',
              lineHeight: 1.45,
            }}
          >
            You can still play as <strong>mohh</strong>, but fair warning: if someone summons the real
            Admin to your party, your name will automatically morph into a random hash (like{' '}
            <code>mohh_a7f2</code>) 😂
          </div>
          <div style={{ fontSize: '0.82rem', fontWeight: 700 }}>Are you the Game Admin?</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <PillButton onClick={() => onResolved(false)} style={{ justifyContent: 'center', fontSize: '0.78rem' }}>
              <User size={14} /> No, Just Playing
            </PillButton>
            <PillButton
              variant="primary"
              onClick={() => setStep('PIN')}
              style={{ justifyContent: 'center', fontSize: '0.78rem' }}
            >
              <KeyRound size={14} /> Yes, I’m Admin
            </PillButton>
          </div>
        </div>
      ) : (
        <form onSubmit={submitPin} style={{ display: 'grid', gap: 10 }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>
            Enter Admin password to claim reserved powers:
          </div>
          <input
            autoFocus
            type="password"
            inputMode="numeric"
            placeholder="Password..."
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="bloomm-pill"
            style={{ width: '100%', padding: '10px 14px', cursor: 'text', letterSpacing: 3 }}
          />

          {errorText && (
            <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#fb7185' }}>{errorText}</div>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <PillButton onClick={() => onResolved(false)} style={{ flex: 1, justifyContent: 'center', fontSize: '0.76rem' }}>
              Continue as Guest
            </PillButton>
            <PillButton
              variant="primary"
              type="submit"
              disabled={busy}
              style={{ flex: 1, justifyContent: 'center', fontSize: '0.76rem' }}
            >
              {busy ? 'Checking...' : 'Verify Admin'}
            </PillButton>
          </div>
        </form>
      )}
    </ModalShell>
  );
}