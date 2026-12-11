import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart2, Crown, Send, UserX, X } from 'lucide-react';
import { ChatMessage, Player, RoomPoll } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';

interface ChatAndPollDrawerProps {
  players: Player[];
  myId: string;
  chat: ChatMessage[];
  poll: RoomPoll | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ChatAndPollDrawer({
  players,
  myId,
  chat,
  poll,
  isOpen,
  onClose,
}: ChatAndPollDrawerProps) {
  const [text, setText] = useState('');
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [question, setQuestion] = useState('');
  const [opt1, setOpt1] = useState('Yes');
  const [opt2, setOpt2] = useState('No');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const amIHost = players.some((p) => p.id === myId && p.isHost);
  const otherPlayers = players.filter((p) => p.id !== myId);

  useEffect(() => {
    if (!isOpen || showPollCreator) return;
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat.length, isOpen, showPollCreator]);

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    socket.emit('chat:send', text);
    setText('');
  };

  const createCustomPoll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !opt1.trim() || !opt2.trim()) return;
    socket.emit('poll:createCustom', { question, options: [opt1, opt2] });
    setQuestion('');
    setShowPollCreator(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          className="bloomm-card"
          style={{
            position: 'fixed',
            bottom: 'calc(var(--nightfall-dock-h, 134px) + 12px)',
            left: 12,
            right: 12,
            maxWidth: 440,
            margin: '0 auto',
            padding: 16,
            zIndex: 62,
            maxHeight: '62vh',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            overflowX: 'hidden',
            boxSizing: 'border-box',
            boxShadow: '0 14px 40px rgba(0, 0, 0, 0.18)',
          }}
        >
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>Squad Chat & Controls</span>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setShowPollCreator((v) => !v)}
                className="bloomm-pill"
                style={{ padding: '4px 10px', fontSize: '0.72rem' }}
              >
                <BarChart2 size={13} /> {showPollCreator ? 'Back to Chat' : '+ Poll / Host'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="bloomm-pill"
                style={{ padding: '4px 8px' }}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Active Poll Card */}
          {poll && (
            <div
              style={{
                padding: 10,
                borderRadius: 14,
                background: 'var(--accent-soft)',
                border: '1px solid var(--accent)',
                display: 'grid',
                gap: 6,
              }}
            >
              <div style={{ fontWeight: 800, fontSize: '0.82rem' }}>{poll.question}</div>
              <div style={{ display: 'grid', gap: 5 }}>
                {poll.options.map((opt, idx) => {
                  const count = Object.values(poll.votes).filter((v) => v === idx).length;
                  const myVote = poll.votes[myId] === idx;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={poll.resolved}
                      onClick={() => socket.emit('poll:vote', idx)}
                      className="bloomm-pill"
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        justifyContent: 'space-between',
                        padding: '6px 10px',
                        fontSize: '0.76rem',
                        borderColor: myVote ? 'var(--accent)' : 'var(--border-subtle)',
                        fontWeight: myVote ? 800 : 600,
                      }}
                    >
                      <span>{opt}</span>
                      <span>{count} votes</span>
                    </button>
                  );
                })}
              </div>
              {poll.resultText && (
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--accent)' }}>
                  {poll.resultText}
                </div>
              )}
            </div>
          )}

          {showPollCreator ? (
            <div style={{ display: 'grid', gap: 12, overflowY: 'auto', overflowX: 'hidden' }}>
              <form onSubmit={createCustomPoll} style={{ display: 'grid', gap: 8 }}>
                <input
                  placeholder="Poll question (e.g. Skip vote?)"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  className="bloomm-pill"
                  style={{
                    width: '100%',
                    minWidth: 0,
                    boxSizing: 'border-box',
                    padding: '9px 12px',
                    cursor: 'text',
                  }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <input
                    placeholder="Option 1"
                    value={opt1}
                    onChange={(e) => setOpt1(e.target.value)}
                    className="bloomm-pill"
                    style={{
                      width: '100%',
                      minWidth: 0,
                      boxSizing: 'border-box',
                      padding: '9px 12px',
                      cursor: 'text',
                    }}
                  />
                  <input
                    placeholder="Option 2"
                    value={opt2}
                    onChange={(e) => setOpt2(e.target.value)}
                    className="bloomm-pill"
                    style={{
                      width: '100%',
                      minWidth: 0,
                      boxSizing: 'border-box',
                      padding: '9px 12px',
                      cursor: 'text',
                    }}
                  />
                </div>
                <button
                  type="submit"
                  className="bloomm-btn-primary"
                  style={{ width: '100%', boxSizing: 'border-box', justifyContent: 'center' }}
                >
                  Launch Poll
                </button>
              </form>

              {amIHost && otherPlayers.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--accent)', marginBottom: 6 }}>
                    👑 GIVE HOST CROWN TO
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {otherPlayers.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          socket.emit('room:transferHost', p.id);
                          setShowPollCreator(false);
                        }}
                        className="bloomm-pill"
                        style={{
                          fontSize: '0.74rem',
                          padding: '5px 10px',
                          borderColor: 'var(--accent)',
                          fontWeight: 700,
                        }}
                      >
                        <Crown size={12} color="var(--accent)" /> {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {otherPlayers.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                    VOTE TO KICK AFK PLAYER
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {otherPlayers.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          socket.emit('poll:createKick', p.id);
                          setShowPollCreator(false);
                        }}
                        className="bloomm-pill"
                        style={{ fontSize: '0.72rem', padding: '4px 9px' }}
                      >
                        <UserX size={12} /> {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  overflowX: 'hidden',
                  display: 'grid',
                  gap: 6,
                  paddingRight: 4,
                  minHeight: 110,
                }}
              >
                {chat.length === 0 ? (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: 24 }}>
                    No messages yet. Drop a clue or bluff!
                  </div>
                ) : (
                  chat.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        fontSize: '0.8rem',
                        padding: '6px 10px',
                        borderRadius: 12,
                        wordBreak: 'break-word',
                        background:
                          m.channel === 'MAFIA'
                            ? 'rgba(225, 29, 72, 0.12)'
                            : m.channel === 'GHOST'
                              ? 'rgba(99, 102, 241, 0.12)'
                              : 'var(--bg-pill)',
                      }}
                    >
                      <span style={{ fontWeight: 800, marginRight: 6 }}>
                        {m.channel !== 'PUBLIC' ? `[${m.channel}] ` : ''}
                        {m.senderName}:
                      </span>
                      <span>{m.text}</span>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={sendChat} style={{ display: 'flex', gap: 6 }}>
                <input
                  placeholder="Type a message..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  className="bloomm-pill"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    boxSizing: 'border-box',
                    padding: '8px 12px',
                    cursor: 'text',
                  }}
                />
                <button type="submit" className="bloomm-btn-primary" style={{ padding: '8px 12px', flexShrink: 0 }}>
                  <Send size={14} />
                </button>
              </form>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}