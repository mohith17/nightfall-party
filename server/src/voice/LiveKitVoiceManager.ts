import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { LiveKitTokenResponse, VoicePermissions } from '@nightfall/shared';
import { env } from '../config/env.js';

export class LiveKitVoiceManager {
  private roomService: RoomServiceClient | null = null;
  private inFlight = new Set<string>();
  private queuedMatrix = new Map<string, Record<string, VoicePermissions>>();

  constructor() {
    if (env.hasLiveKit) {
      const httpHost = env.livekitUrl
        .replace(/^wss:\/\//i, 'https://')
        .replace(/^ws:\/\//i, 'http://');
      this.roomService = new RoomServiceClient(
        httpHost,
        env.livekitApiKey,
        env.livekitApiSecret
      );
    }
  }

  private toLiveKitRoomName(roomCode: string): string {
    return `nightfall-${roomCode.toUpperCase()}`;
  }

  async createToken(
    roomCode: string,
    playerId: string,
    playerName: string
  ): Promise<LiveKitTokenResponse> {
    if (!env.hasLiveKit) {
      return {
        ok: false,
        error: 'LIVEKIT_URL / API keys missing on server',
      };
    }

    const at = new AccessToken(env.livekitApiKey, env.livekitApiSecret, {
      identity: playerId,
      name: playerName,
      ttl: '6h',
    });

    at.addGrant({
      roomJoin: true,
      room: this.toLiveKitRoomName(roomCode),
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    return {
      ok: true,
      url: env.livekitUrl,
      token: await at.toJwt(),
    };
  }

  async syncRoomPermissions(
    roomCode: string,
    matrix: Record<string, VoicePermissions>
  ): Promise<void> {
    if (!this.roomService) return;
    const key = roomCode.toUpperCase();

    // Coalesce concurrent sync calls into a single sequential pass per room
    if (this.inFlight.has(key)) {
      this.queuedMatrix.set(key, matrix);
      return;
    }

    this.inFlight.add(key);
    try {
      await this.applyPermissions(key, matrix);
      while (this.queuedMatrix.has(key)) {
        const nextMatrix = this.queuedMatrix.get(key)!;
        this.queuedMatrix.delete(key);
        await this.applyPermissions(key, nextMatrix);
      }
    } finally {
      this.inFlight.delete(key);
    }
  }

  private async applyPermissions(
    roomCode: string,
    matrix: Record<string, VoicePermissions>
  ): Promise<void> {
    if (!this.roomService) return;
    const lkRoom = this.toLiveKitRoomName(roomCode);

    try {
      const participants = await this.roomService.listParticipants(lkRoom);
      if (participants.length === 0) return;

      await Promise.all(
        participants.map(async (p) => {
          const perms = matrix[p.identity];
          if (!perms) return;

          const canPublish = perms.canSpeakTo.length > 0;
          await this.roomService
            ?.updateParticipant(lkRoom, p.identity, {
              permission: {
                canPublish,
                canSubscribe: true,
                canPublishData: true,
              },
            })
            .catch(() => {});
        })
      );
    } catch {
      // LiveKit room is created lazily when the first participant connects
    }
  }

  async deleteRoom(roomCode: string): Promise<void> {
    if (!this.roomService) return;
    const key = roomCode.toUpperCase();
    this.queuedMatrix.delete(key);
    await this.roomService.deleteRoom(this.toLiveKitRoomName(key)).catch(() => {});
  }
}