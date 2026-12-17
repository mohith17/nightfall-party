import { ChatChannel, ChatMessage, Player, RoomPoll } from '@nightfall/shared';

export class RoomChatAndPollManager {
  public chatLog: ChatMessage[] = [];
  private _activePoll: RoomPoll | null = null;
  private pollClearAt = 0;

  get activePoll(): RoomPoll | null {
    if (!this._activePoll) return null;
    const now = Date.now();

    if (!this._activePoll.resolved && now >= this._activePoll.expiresAt) {
      this._activePoll.resolved = true;
      this._activePoll.resultText = 'Poll ended (time expired).';
      this.pollClearAt = now + 5_000;
    }

    if (this._activePoll.resolved && this.pollClearAt > 0 && now >= this.pollClearAt) {
      this._activePoll = null;
      this.pollClearAt = 0;
    }
    return this._activePoll;
  }

  pushSystemMessage(senderName: string, text: string): void {
    this.chatLog.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: 'SYSTEM',
      senderName,
      text,
      channel: 'PUBLIC',
      timestamp: Date.now(),
    });
    if (this.chatLog.length > 100) this.chatLog.shift();
  }

  // Private admin-only chatbox alert (includes clickable room link & direct reply code)
  pushPrivateAdminMessage(
    targetPlayerId: string,
    senderName: string,
    text: string,
    actionUrl?: string,
    actionLabel?: string,
    summonRoomCode?: string
  ): void {
    this.chatLog.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: 'ADMIN_ALERT',
      senderName,
      text,
      channel: 'ADMIN',
      timestamp: Date.now(),
      targetPlayerId,
      actionUrl,
      actionLabel,
      summonRoomCode,
    });
    if (this.chatLog.length > 100) this.chatLog.shift();
  }

  pushAnonymousWhisper(text: string): void {
    this.chatLog.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: 'ANON',
      senderName: '🕵️ Anonymous Whisper',
      text,
      channel: 'PUBLIC',
      timestamp: Date.now(),
    });
    if (this.chatLog.length > 100) this.chatLog.shift();
  }

  addPlayerMessage(
    sender: Player,
    rawText: string,
    requestedChannel: ChatChannel | undefined,
    inGame: boolean,
    phaseName: string,
    view: { myRole?: string; isAlive?: boolean } | null
  ): boolean {
    const text = rawText.trim().slice(0, 280);
    if (!text || (inGame && sender.inWaitingLounge)) return false;

    let channel: ChatChannel = 'PUBLIC';
    if (inGame && view && phaseName !== 'GAME_OVER') {
      if (!view.isAlive) {
        channel = 'GHOST';
      } else {
        const roleChannel: ChatChannel | null =
          view.myRole === 'MAFIA'
            ? 'MAFIA'
            : view.myRole === 'DOCTOR'
              ? 'DOCTOR'
              : view.myRole === 'DETECTIVE'
                ? 'DETECTIVE'
                : null;

        if (phaseName.startsWith('NIGHT_')) {
          if (!roleChannel) return false;
          channel = roleChannel;
        } else if (requestedChannel && requestedChannel === roleChannel) {
          channel = roleChannel;
        }
      }
    }

    this.chatLog.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: sender.id,
      senderName: sender.name,
      text,
      channel,
      timestamp: Date.now(),
    });
    if (this.chatLog.length > 100) this.chatLog.shift();
    return true;
  }

  editMessage(requesterId: string, messageId: string, rawText: string): boolean {
    const text = rawText.trim().slice(0, 280);
    if (!text) return false;
    const msg = this.chatLog.find((m) => m.id === messageId);
    if (!msg || msg.senderId !== requesterId) return false;
    msg.text = text;
    msg.edited = true;
    return true;
  }

  deleteMessage(requester: Player, messageId: string): boolean {
    const idx = this.chatLog.findIndex((m) => m.id === messageId);
    if (idx === -1) return false;
    const msg = this.chatLog[idx];
    if (msg.senderId !== requester.id && !requester.isHost) return false;
    this.chatLog.splice(idx, 1);
    return true;
  }

  getVisibleChatFor(
    player: Player,
    inGame: boolean,
    phaseName: string,
    view: { myRole?: string; isAlive?: boolean } | null
  ): ChatMessage[] {
    const unlockAll =
      !inGame ||
      phaseName === 'GAME_OVER' ||
      player.inWaitingLounge ||
      view?.myRole === 'CONDUCTOR';

    return this.chatLog.filter((m) => {
      // Private ADMIN messages are strictly visible ONLY to the targeted verified admin
      if (m.channel === 'ADMIN') {
        return Boolean(player.isAdmin && m.targetPlayerId === player.id);
      }
      if (unlockAll || m.channel === 'PUBLIC') return true;
      if (!view) return false;
      if (m.channel === 'GHOST') return !view.isAlive;
      return m.channel === view.myRole;
    });
  }

  createKickPoll(requester: Player, target: Player, totalPlayers: number): string | null {
    this.pollClearAt = 0;
    this._activePoll = {
      id: `poll-${Date.now()}`,
      kind: 'KICK',
      question: `Vote to kick ${target.name}?`,
      targetPlayerId: target.id,
      options: ['Kick Out', 'Keep in Room'],
      votes: { [requester.id]: 0 },
      createdBy: requester.name,
      expiresAt: Date.now() + 25_000,
      resolved: false,
    };
    return this.evaluatePoll(totalPlayers);
  }

  createCustomPoll(requester: Player, question: string, options: string[]): boolean {
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean).slice(0, 4);
    if (!question.trim() || cleanOpts.length < 2) return false;
    this.pollClearAt = 0;
    this._activePoll = {
      id: `poll-${Date.now()}`,
      kind: 'CUSTOM',
      question: question.trim().slice(0, 100),
      options: cleanOpts,
      votes: {},
      createdBy: requester.name,
      expiresAt: Date.now() + 30_000,
      resolved: false,
    };
    return true;
  }

  votePoll(playerId: string, optionIndex: number, totalPlayers: number): string | null {
    const poll = this.activePoll;
    if (!poll || poll.resolved) return null;
    if (optionIndex < 0 || optionIndex >= poll.options.length) return null;
    poll.votes[playerId] = optionIndex;
    return this.evaluatePoll(totalPlayers);
  }

  private evaluatePoll(totalPlayers: number): string | null {
    const poll = this._activePoll;
    if (!poll || poll.resolved) return null;
    const majority = Math.floor(totalPlayers / 2) + 1;
    const counts = poll.options.map((_, idx) =>
      Object.values(poll.votes).filter((v) => v === idx).length
    );

    if (poll.kind === 'KICK' && poll.targetPlayerId) {
      if (counts[0] >= majority) {
        poll.resolved = true;
        poll.resultText = 'Majority voted YES — player removed.';
        this.pollClearAt = Date.now() + 8_000;
        return poll.targetPlayerId;
      }
      if (counts[1] >= majority) {
        poll.resolved = true;
        poll.resultText = 'Majority voted NO — player stays.';
        this.pollClearAt = Date.now() + 8_000;
      }
    } else if (Object.keys(poll.votes).length >= totalPlayers) {
      poll.resolved = true;
      const max = Math.max(...counts);
      poll.resultText = `Winner: ${poll.options[counts.indexOf(max)]}`;
      this.pollClearAt = Date.now() + 8_000;
    }
    return null;
  }
}