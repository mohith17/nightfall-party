import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, MessageCircle, Send, UserX, X } from 'lucide-react';
import { ChatMessage, Player, RoomPoll } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';

interface ChatAndPollDrawerProps {
  players: Player[];
  myId: string;
  chat: ChatMessage[];
  poll: RoomPoll | null;
}

export function ChatAndPollDrawer({ players, myId, chat, poll }: ChatAndPollDrawerProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'CHAT' | 'POLLS'>('CHAT');
  const [text, setText] = useState('');
  const [kickTarget, setKickTarget] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState('Yes, No');

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    socket.emit('chat:send', text);
    setText('');
  };

  const launchKick = () => {
    if (!kickTarget) return;
    socket.emit('poll:createKick', kickTarget);
    setKickTarget('');
  };

  const launchCustomPoll = (e: React.FormEvent) => {
    e.preventDefault();
    const opts = pollOptions.split(',').map((o) => o.trim()).filter(Boolean);
    if (!pollQuestion.trim() || opts.length < 2) return;
    socket.emit('poll:createCustom', { question: pollQuestion, options: opts });
    setPollQuestion('');
  };

  const hasActivePoll = Boolean(poll && !poll.resolved);

  return (
    <>
      {/* Floating Chat & Vote Toggle Pill */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="bloomm-btn-primary"
        style={{
          position: 'fixed',
          bottom: 20,
          right: 20,
          borderRadius: 999,
          padding: '12px 18px',
          zIndex: 55,
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <MessageCircle size={18} />
        Chat & Votes
        {(chat.length > 0 || hasActivePoll) && (
          <span
            style={{
              background: '#ffffff',
              color: '#1f1b1b',
              borderRadius: 999,
              padding: '1px 7px',
              fontSize: '0.75rem',
              fontWeight: 800,
            }}
          >
            {hasActivePoll ? 'POLL' : chat.length}
          </span>
        )}
      </button>

      {/* Slide-Up Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            className="bloomm-card"
            style={{
              position: 'fixed',
              bottom: 78,
              right: 20,
              width: 'min(360px, calc(100vw - 40px))',
              height: 440,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              zIndex: 60,
            }}
          >
            {/* Header Tabs */}
            <div
              style={{
                padding: '12px 14px',
                borderBottom: '1px solid var(--border-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  onClick={() => setTab('CHAT')}
                  className={tab === 'CHAT' ? 'bloomm-btn-primary' : 'bloomm-pill'}
                  style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                >
                  <MessageCircle size={14} /> Chat
                </button>
                <button
                  onClick={() => setTab('POLLS')}
                  className={tab === 'POLLS' ? 'bloomm-btn-primary' : 'bloomm-pill'}
                  style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                >
                  <BarChart3 size={14} /> Vote & Kick
                </button>
              </div>
              <button onClick={() => setOpen(false)} className="bloomm-pill" style={{ padding: 6 }}>
                <X size={15} />
              </button>
            </div>

            {tab === 'CHAT' ? (
              <>
                <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {chat.length === 0 && (
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', textAlign: 'center', marginTop: 40 }}>
                      No messages yet. Night chat is automatically isolated by role!
                    </p>
                  )}
                  {chat.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        background: m.senderId === myId ? 'var(--accent-soft)' : 'var(--bg-pill)',
                        padding: '8px 12px',
                        borderRadius: 14,
                        fontSize: '0.86rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 800, color: 'var(--accent)' }}>
                        <span>{m.senderName}</span>
                        {m.channel !== 'PUBLIC' && <span>{m.channel}</span>}
                      </div>
                      <div style={{ marginTop: 2 }}>{m.text}</div>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={sendMessage}
                  style={{ padding: 10, borderTop: '1px solid var(--border-subtle)', display: 'flex', gap: 8 }}
                >
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Type a message..."
                    className="bloomm-pill"
                    style={{ flex: 1, cursor: 'text' }}
                  />
                  <button type="submit" className="bloomm-btn-primary" style={{ padding: '8px 14px', borderRadius: 999 }}>
                    <Send size={15} />
                  </button>
                </form>
              </>
            ) : (
              <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'grid', gap: 14, alignContent: 'start' }}>
                {/* Live Poll Display */}
                {poll && (
                  <div style={{ background: 'var(--bg-pill)', padding: 12, borderRadius: 16 }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--accent)' }}>
                      STARTED BY {poll.createdBy.toUpperCase()}
                    </div>
                    <div style={{ fontWeight: 800, marginTop: 2 }}>{poll.question}</div>

                    <div style={{ display: 'grid', gap: 6, marginTop: 10 }}>
                      {poll.options.map((opt, idx) => {
                        const count = Object.values(poll.votes).filter((v) => v === idx).length;
                        const myPick = poll.votes[myId] === idx;
                        return (
                          <button
                            key={idx}
                            disabled={poll.resolved}
                            onClick={() => socket.emit('poll:vote', idx)}
                            className={myPick ? 'bloomm-btn-primary' : 'bloomm-pill'}
                            style={{ justifyContent: 'space-between', width: '100%' }}
                          >
                            <span>{opt}</span>
                            <span>{count}</span>
                          </button>
                        );
                      })}
                    </div>

                    {poll.resultText && (
                      <div style={{ marginTop: 8, fontSize: '0.8rem', fontWeight: 700, color: 'var(--accent)' }}>
                        {poll.resultText}
                      </div>
                    )}
                  </div>
                )}

                {/* Start Vote-Kick */}
                <div style={{ background: 'var(--bg-pill)', padding: 12, borderRadius: 16 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <UserX size={15} color="#fb7185" /> Democratic Vote-Kick
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <select
                      value={kickTarget}
                      onChange={(e) => setKickTarget(e.target.value)}
                      className="bloomm-pill"
                      style={{ flex: 1 }}
                    >
                      <option value="">Choose player...</option>
                      {players
                        .filter((p) => p.id !== myId)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                    <button onClick={launchKick} className="bloomm-btn-primary" style={{ padding: '8px 12px' }}>
                      Start
                    </button>
                  </div>
                </div>

                {/* Start Custom Room Poll */}
                <form onSubmit={launchCustomPoll} style={{ background: 'var(--bg-pill)', padding: 12, borderRadius: 16, display: 'grid', gap: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.85rem' }}>Create Custom Poll</div>
                  <input
                    placeholder="Question (e.g. Play Undercover next?)"
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    className="bloomm-pill"
                    style={{ width: '100%', cursor: 'text' }}
                  />
                  <input
                    placeholder="Options (comma separated)"
                    value={pollOptions}
                    onChange={(e) => setPollOptions(e.target.value)}
                    className="bloomm-pill"
                    style={{ width: '100%', cursor: 'text' }}
                  />
                  <button type="submit" className="bloomm-btn-primary" style={{ width: '100%' }}>
                    Launch Poll
                  </button>
                </form>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}