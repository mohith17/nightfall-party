import { ChatChannel, ChatMessage, Player, RoomPoll } from '@nightfall/shared';

export class RoomChatAndPollManager {
  public chatLog: ChatMessage[] = [];
  public activePoll: RoomPoll | null = null;

  pushSystemMessage(senderName: string, text: string): void {
    this.chatLog.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: 'SYSTEM',
      senderName,
      text,
      channel: 'PUBLIC',
      timestamp: Date.now(),
    });
    if (this.chatLog.length > 80) this.chatLog.shift();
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
    if (this.chatLog.length > 80) this.chatLog.shift();
  }

  addPlayerMessage(
    sender: Player,
    rawText: string,
    inGame: boolean,
    phaseName: string,
    isGhost: boolean,
    canSpeakCount: number
  ): boolean {
    const text = rawText.trim().slice(0, 280);
    if (!text) return false;
    if (inGame && sender.inWaitingLounge) return false;

    let channel: ChatChannel = 'PUBLIC';
    if (inGame) {
      if (isGhost) {
        channel = 'GHOST';
      } else if (phaseName.startsWith('NIGHT_')) {
        if (phaseName === 'NIGHT_MAFIA' && canSpeakCount > 0) {
          channel = 'MAFIA';
        } else {
          return false;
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
    if (this.chatLog.length > 80) this.chatLog.shift();
    return true;
  }

  getVisibleChatFor(
    player: Player,
    inGame: boolean,
    view: { myRole?: string; isAlive?: boolean } | null
  ): ChatMessage[] {
    return this.chatLog.filter((m) => {
      if (m.channel === 'PUBLIC') return true;
      if (!inGame || !view || player.inWaitingLounge) return false;
      if (m.channel === 'MAFIA') return view.myRole === 'MAFIA' || view.myRole === 'CONDUCTOR';
      if (m.channel === 'GHOST') return !view.isAlive || view.myRole === 'CONDUCTOR';
      return false;
    });
  }

  createKickPoll(requester: Player, target: Player, totalPlayers: number): string | null {
    this.activePoll = {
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

    this.activePoll = {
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
    if (!this.activePoll || this.activePoll.resolved) return null;
    if (optionIndex < 0 || optionIndex >= this.activePoll.options.length) return null;
    this.activePoll.votes[playerId] = optionIndex;
    return this.evaluatePoll(totalPlayers);
  }

  private evaluatePoll(totalPlayers: number): string | null {
    const poll = this.activePoll;
    if (!poll || poll.resolved) return null;
    const majority = Math.floor(totalPlayers / 2) + 1;
    const counts = poll.options.map((_, idx) =>
      Object.values(poll.votes).filter((v) => v === idx).length
    );

    if (poll.kind === 'KICK' && poll.targetPlayerId) {
      if (counts[0] >= majority) {
        poll.resolved = true;
        poll.resultText = 'Majority voted YES — player removed.';
        return poll.targetPlayerId;
      }
      if (counts[1] >= majority) {
        poll.resolved = true;
        poll.resultText = 'Majority voted NO — player stays.';
      }
    } else if (Object.keys(poll.votes).length >= totalPlayers) {
      poll.resolved = true;
      const max = Math.max(...counts);
      poll.resultText = `Winner: ${poll.options[counts.indexOf(max)]}`;
    }
    return null;
  }
}