import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart2, Check, Crown, Pencil, Send, Trash2, UserX, X } from 'lucide-react';
import { ChatChannel, ChatMessage, Player, RoomPoll } from '@nightfall/shared';
import { socket } from '../../socket/socketClient';

interface ChatAndPollDrawerProps {
  players: Player[];
  myId: string;
  myRole?: string;
  isAlive?: boolean;
  phaseName?: string;
  chat: ChatMessage[];
  poll: RoomPoll | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ChatAndPollDrawer({
  players,
  myId,
  myRole,
  isAlive = true,
  phaseName = 'LOBBY',
  chat,
  poll,
  isOpen,
  onClose,
}: ChatAndPollDrawerProps) {
  const [text, setText] = useState('');
  const [targetChannel, setTargetChannel] = useState<ChatChannel>('PUBLIC');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [question, setQuestion] = useState('');
  const [opt1, setOpt1] = useState('Yes');
  const [opt2, setOpt2] = useState('No');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replySentStatus, setReplySentStatus] = useState<Record<string, string>>({});
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const amIHost = players.some((p) => p.id === myId && p.isHost);
  const otherPlayers = players.filter((p) => p.id !== myId);

  const secretChannel: ChatChannel | null =
    phaseName === 'LOBBY' || phaseName === 'GAME_OVER'
      ? null
      : !isAlive
        ? 'GHOST'
        : myRole === 'MAFIA'
          ? 'MAFIA'
          : myRole === 'DOCTOR'
            ? 'DOCTOR'
            : myRole === 'DETECTIVE'
              ? 'DETECTIVE'
              : null;

  const isNight = phaseName.startsWith('NIGHT_');

  useEffect(() => {
    if (isNight && secretChannel) setTargetChannel(secretChannel);
    else if (!secretChannel) setTargetChannel('PUBLIC');
  }, [isNight, secretChannel]);

  useEffect(() => {
    if (!isOpen || showPollCreator) return;
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat.length, isOpen, showPollCreator]);

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const channel = isNight && secretChannel ? secretChannel : targetChannel;
    socket.emit('chat:send', { text, channel });
    setText('');
  };

  const saveEdit = (messageId: string) => {
    if (!editDraft.trim()) return;
    socket.emit('chat:edit', { messageId, text: editDraft });
    setEditingId(null);
    setEditDraft('');
  };

  const sendSummonReply = (messageId: string, roomCode: string, textOverride?: string) => {
    const replyText = (textOverride ?? replyDrafts[messageId] ?? '').trim();
    if (!replyText) return;
    socket.emit('admin:replySummon', { roomCode, text: replyText }, (res) => {
      setReplySentStatus((prev) => ({ ...prev, [messageId]: res.message }));
      if (res.ok) setReplyDrafts((prev) => ({ ...prev, [messageId]: '' }));
    });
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
            maxHeight: '64vh',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            overflowX: 'hidden',
            boxShadow: '0 14px 40px rgba(0, 0, 0, 0.18)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>Squad & Role Chat</span>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setShowPollCreator((v) => !v)}
                className="bloomm-pill"
                style={{ padding: '4px 10px', fontSize: '0.72rem' }}
              >
                <BarChart2 size={13} /> {showPollCreator ? 'Back to Chat' : '+ Poll / Host'}
              </button>
              <button type="button" onClick={onClose} className="bloomm-pill" style={{ padding: '4px 8px' }}>
                <X size={14} />
              </button>
            </div>
          </div>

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
            <div style={{ display: 'grid', gap: 12, overflowY: 'auto' }}>
              <form onSubmit={createCustomPoll} style={{ display: 'grid', gap: 8 }}>
                <input
                  placeholder="Poll question (e.g. Skip vote?)"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  className="bloomm-pill"
                  style={{ width: '100%', padding: '9px 12px', cursor: 'text' }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <input value={opt1} onChange={(e) => setOpt1(e.target.value)} className="bloomm-pill" style={{ width: '100%', padding: '9px 12px', cursor: 'text' }} />
                  <input value={opt2} onChange={(e) => setOpt2(e.target.value)} className="bloomm-pill" style={{ width: '100%', padding: '9px 12px', cursor: 'text' }} />
                </div>
                <button type="submit" className="bloomm-btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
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
                        style={{ fontSize: '0.74rem', padding: '5px 10px', borderColor: 'var(--accent)', fontWeight: 700 }}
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
              {secretChannel && (
                <div style={{ display: 'flex', gap: 6 }}>
                  {!isNight && (
                    <button
                      type="button"
                      onClick={() => setTargetChannel('PUBLIC')}
                      className="bloomm-pill"
                      style={{
                        padding: '4px 10px',
                        fontSize: '0.72rem',
                        borderColor: targetChannel === 'PUBLIC' ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      Public Chat
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTargetChannel(secretChannel)}
                    className="bloomm-pill"
                    style={{
                      padding: '4px 10px',
                      fontSize: '0.72rem',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                      fontWeight: 800,
                    }}
                  >
                    🔒 {secretChannel} SECRET CHAT
                  </button>
                </div>
              )}

              <div style={{ flex: 1, overflowY: 'auto', display: 'grid', gap: 6, paddingRight: 4, minHeight: 110 }}>
                {chat.length === 0 ? (
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center', marginTop: 24 }}>
                    No messages yet. Drop a clue or bluff!
                  </div>
                ) : (
                  chat.map((m) => {
                    const canEdit = m.senderId === myId;
                    const canDelete = m.senderId === myId || amIHost;
                    const isEditing = editingId === m.id;

                    return (
                      <div
                        key={m.id}
                        style={{
                          fontSize: '0.8rem',
                          padding: '7px 10px',
                          borderRadius: 12,
                          wordBreak: 'break-word',
                          background:
                            m.channel === 'ADMIN'
                              ? 'rgba(245, 158, 11, 0.2)'
                              : m.channel === 'MAFIA'
                                ? 'rgba(225, 29, 72, 0.14)'
                                : m.channel === 'DOCTOR'
                                  ? 'rgba(16, 185, 129, 0.14)'
                                  : m.channel === 'DETECTIVE'
                                    ? 'rgba(56, 189, 248, 0.14)'
                                    : m.channel === 'GHOST'
                                      ? 'rgba(99, 102, 241, 0.14)'
                                      : 'var(--bg-pill)',
                          border: m.channel === 'ADMIN' ? '1px solid #f59e0b' : undefined,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontWeight: 800, fontSize: '0.74rem' }}>
                            {m.channel !== 'PUBLIC' ? `[${m.channel}] ` : ''}
                            {m.senderName}
                            {m.edited ? ' (edited)' : ''}
                          </span>

                          {(canEdit || canDelete) && !isEditing && (
                            <span style={{ display: 'inline-flex', gap: 6 }}>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(m.id);
                                    setEditDraft(m.text);
                                  }}
                                  title="Edit message"
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                                >
                                  <Pencil size={12} />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => socket.emit('chat:delete', m.id)}
                                  title="Delete message"
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#fb7185' }}
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </span>
                          )}
                        </div>

                        {isEditing ? (
                          <div style={{ display: 'flex', gap: 5, marginTop: 5 }}>
                            <input
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              className="bloomm-pill"
                              style={{ flex: 1, padding: '4px 9px', fontSize: '0.76rem', cursor: 'text' }}
                            />
                            <button
                              type="button"
                              onClick={() => saveEdit(m.id)}
                              className="bloomm-pill"
                              style={{ padding: '4px 8px', color: '#16a34a' }}
                            >
                              <Check size={13} />
                            </button>
                          </div>
                        ) : (
                          <div style={{ marginTop: 2 }}>
                            <div>{m.text}</div>
                            {m.actionUrl && (
                              <a
                                href={m.actionUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="bloomm-pill"
                                style={{
                                  marginTop: 6,
                                  padding: '4px 10px',
                                  fontSize: '0.72rem',
                                  textDecoration: 'none',
                                  borderColor: 'var(--accent)',
                                  color: 'var(--accent)',
                                }}
                              >
                                {m.actionLabel ?? 'Open Room Link'}
                              </a>
                            )}
                            {m.channel === 'ADMIN' && m.summonRoomCode && (
                              <div style={{ display: 'grid', gap: 5, marginTop: 7 }}>
                                <div style={{ display: 'flex', gap: 5 }}>
                                  <input
                                    placeholder={`Reply to Room ${m.summonRoomCode}...`}
                                    value={replyDrafts[m.id] ?? ''}
                                    onChange={(e) =>
                                      setReplyDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))
                                    }
                                    className="bloomm-pill"
                                    style={{ flex: 1, minWidth: 0, padding: '4px 9px', fontSize: '0.72rem', cursor: 'text' }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => sendSummonReply(m.id, m.summonRoomCode!)}
                                    className="bloomm-btn-primary"
                                    style={{ padding: '4px 9px', fontSize: '0.72rem' }}
                                  >
                                    Reply
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    sendSummonReply(
                                      m.id,
                                      m.summonRoomCode!,
                                      'Heyy thanks for the invite, I’ll join real soon! 🔥'
                                    )
                                  }
                                  className="bloomm-pill"
                                  style={{ padding: '3px 9px', fontSize: '0.68rem', justifySelf: 'start' }}
                                >
                                  ⚡ Quick: “Thanks for the invite, joining soon!”
                                </button>
                                {replySentStatus[m.id] && (
                                  <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#16a34a' }}>
                                    {replySentStatus[m.id]}
                                    </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={sendChat} style={{ display: 'flex', gap: 6 }}>
                <input
                  placeholder={
                    isNight && !secretChannel
                      ? 'Night silence — only active roles can use secret chat...'
                      : `Message ${isNight && secretChannel ? secretChannel : targetChannel}...`
                  }
                  disabled={isNight && !secretChannel}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  className="bloomm-pill"
                  style={{ flex: 1, minWidth: 0, padding: '8px 12px', cursor: 'text' }}
                />
                <button
                  type="submit"
                  disabled={isNight && !secretChannel}
                  className="bloomm-btn-primary"
                  style={{ padding: '8px 12px', flexShrink: 0 }}
                >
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