import { useState } from 'react';
import { Bell, Trash2, X } from 'lucide-react';
import { AdminSummonAlert } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';
import { ModalShell } from '../../ui/primitives/ModalShell';
import { PillButton } from '../../ui/primitives/PillButton';

export interface BellNotification {
  id: string;
  kind: 'SUMMON' | 'DEV_REPLY';
  title: string;
  body: string;
  roomCode?: string;
  joinUrl?: string;
  timestamp: number;
  read: boolean;
}

interface NotificationCenterProps {
  items: BellNotification[];
  open: boolean;
  onClose: () => void;
  onClearAll: () => void;
  activeSummonToast: AdminSummonAlert | null;
  onDismissSummonToast: () => void;
  devReplyBanner: string | null;
}

export function NotificationCenter({
  items,
  open,
  onClose,
  onClearAll,
  activeSummonToast,
  onDismissSummonToast,
  devReplyBanner,
}: NotificationCenterProps) {
  const [toastReplyText, setToastReplyText] = useState('');
  const [inboxDrafts, setInboxDrafts] = useState<Record<string, string>>({});
  const [replyStatus, setReplyStatus] = useState<Record<string, string>>({});

  const sendReply = (roomCode: string, text: string, key?: string) => {
    const clean = text.trim();
    if (!roomCode || !clean) return;
    socket.emit('admin:replySummon', { roomCode, text: clean }, (res) => {
      if (key) {
        setReplyStatus((prev) => ({ ...prev, [key]: res.message }));
        if (res.ok) setInboxDrafts((prev) => ({ ...prev, [key]: '' }));
      } else if (res.ok) {
        setToastReplyText('');
        onDismissSummonToast();
      }
    });
  };

  return (
    <>
      {/* Live Dev Reply Banner for Players */}
      {devReplyBanner && (
        <div
          className="bloomm-card"
          style={{
            position: 'fixed',
            top: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 96,
            padding: '10px 16px',
            borderColor: 'var(--accent)',
            fontSize: '0.82rem',
            fontWeight: 800,
          }}
        >
          {devReplyBanner}
        </div>
      )}

      {/* Live Incoming Summon Toast for Online Admin */}
      {activeSummonToast && (
        <div
          className="bloomm-card"
          style={{
            position: 'fixed',
            top: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 97,
            padding: '12px 15px',
            borderColor: '#f59e0b',
            display: 'grid',
            gap: 8,
            width: 'min(440px, 92vw)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 800 }}>
              🚨 {activeSummonToast.fromName} ({activeSummonToast.roomCode || 'Home'}): “{activeSummonToast.note}”
            </div>
            <button
              type="button"
              onClick={onDismissSummonToast}
              className="bloomm-pill"
              style={{ padding: '3px 8px', fontSize: '0.72rem' }}
            >
              ✕
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <a
              href={activeSummonToast.joinUrl}
              target="_blank"
              rel="noreferrer"
              className="bloomm-btn-primary"
              style={{ padding: '5px 11px', fontSize: '0.73rem', textDecoration: 'none' }}
            >
              🚀 Join {activeSummonToast.roomCode || 'Room'}
            </a>
            {activeSummonToast.roomCode && (
              <button
                type="button"
                onClick={() =>
                  sendReply(
                    activeSummonToast.roomCode,
                    'Heyy thanks for the invite, I’ll join real soon! 🔥'
                  )
                }
                className="bloomm-pill"
                style={{ padding: '5px 10px', fontSize: '0.72rem', borderColor: '#f59e0b' }}
              >
                ⚡ “Joining soon!”
              </button>
            )}
          </div>

          {activeSummonToast.roomCode && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendReply(activeSummonToast.roomCode, toastReplyText);
              }}
              style={{ display: 'flex', gap: 6 }}
            >
              <input
                placeholder="Type a custom reply back to their room..."
                value={toastReplyText}
                onChange={(e) => setToastReplyText(e.target.value)}
                className="bloomm-pill"
                style={{ flex: 1, minWidth: 0, padding: '6px 10px', fontSize: '0.74rem', cursor: 'text' }}
              />
              <button type="submit" className="bloomm-btn-primary" style={{ padding: '6px 12px', fontSize: '0.74rem' }}>
                Send
              </button>
            </form>
          )}
        </div>
      )}

      {/* Notification Bell Inbox Modal */}
      <ModalShell open={open} onClose={onClose} maxWidth={440} zIndex={95}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 900, color: 'var(--accent)' }}>
            <Bell size={16} /> NOTIFICATIONS ({items.length})
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {items.length > 0 && (
              <PillButton onClick={onClearAll} title="Clear inbox" style={{ padding: '4px 8px', color: '#fb7185' }}>
                <Trash2 size={13} />
              </PillButton>
            )}
            <PillButton onClick={onClose} style={{ padding: '4px 8px' }}>
              <X size={14} />
            </PillButton>
          </div>
        </div>

        {items.length === 0 ? (
          <div style={{ padding: '24px 10px', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            All quiet right now. Room summons &amp; Dev replies will land here!
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8, maxHeight: '55vh', overflowY: 'auto' }}>
            {items.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: item.kind === 'SUMMON' ? 'rgba(245, 158, 11, 0.14)' : 'var(--bg-pill)',
                  border: `1px solid ${item.kind === 'SUMMON' ? '#f59e0b' : 'var(--border-subtle)'}`,
                  display: 'grid',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', fontWeight: 800 }}>
                  <span>{item.title}</span>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                    {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div style={{ fontSize: '0.8rem' }}>{item.body}</div>

                {item.kind === 'SUMMON' && (
                  <div style={{ display: 'grid', gap: 6, marginTop: 2 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {item.joinUrl && (
                        <a
                          href={item.joinUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="bloomm-btn-primary"
                          style={{ padding: '4px 10px', fontSize: '0.72rem', textDecoration: 'none' }}
                        >
                          🚀 Join {item.roomCode || 'Room'}
                        </a>
                      )}
                      {item.roomCode && (
                        <button
                          type="button"
                          onClick={() =>
                            sendReply(item.roomCode!, 'Heyy thanks for the invite, joining soon! 🔥', item.id)
                          }
                          className="bloomm-pill"
                          style={{ padding: '4px 9px', fontSize: '0.7rem' }}
                        >
                          ⚡ Quick Reply
                        </button>
                      )}
                    </div>

                    {item.roomCode && (
                      <div style={{ display: 'flex', gap: 5 }}>
                        <input
                          placeholder={`Reply to ${item.roomCode}...`}
                          value={inboxDrafts[item.id] ?? ''}
                          onChange={(e) => setInboxDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                          className="bloomm-pill"
                          style={{ flex: 1, minWidth: 0, padding: '5px 9px', fontSize: '0.72rem', cursor: 'text' }}
                        />
                        <button
                          type="button"
                          onClick={() => sendReply(item.roomCode!, inboxDrafts[item.id] ?? '', item.id)}
                          className="bloomm-btn-primary"
                          style={{ padding: '5px 10px', fontSize: '0.72rem' }}
                        >
                          Send
                        </button>
                      </div>
                    )}
                    {replyStatus[item.id] && (
                      <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#16a34a' }}>
                        {replyStatus[item.id]}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </ModalShell>
    </>
  );
}