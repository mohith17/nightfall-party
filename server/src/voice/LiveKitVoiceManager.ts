import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { LiveKitTokenResponse, VoicePermissions } from '@nightfall/shared';
import { env } from '../config/env.js';

export class LiveKitVoiceManager {
  private roomService: RoomServiceClient | null = null;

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
    const lkRoom = this.toLiveKitRoomName(roomCode);

    try {
      const participants = await this.roomService.listParticipants(lkRoom);
      if (participants.length === 0) return;

      const tracksByIdentity = new Map<string, string[]>();
      for (const p of participants) {
        const sids = p.tracks.map((t) => t.sid).filter(Boolean);
        tracksByIdentity.set(p.identity, sids);
      }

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

          const hearSet = new Set(perms.canHearFrom);
          const allowedSids: string[] = [];
          const blockedSids: string[] = [];

          for (const [otherId, sids] of tracksByIdentity.entries()) {
            if (otherId === p.identity || sids.length === 0) continue;
            if (hearSet.has(otherId)) {
              allowedSids.push(...sids);
            } else {
              blockedSids.push(...sids);
            }
          }

          if (allowedSids.length > 0) {
            await this.roomService
              ?.updateSubscriptions(lkRoom, p.identity, allowedSids, true)
              .catch(() => {});
          }
          if (blockedSids.length > 0) {
            await this.roomService
              ?.updateSubscriptions(lkRoom, p.identity, blockedSids, false)
              .catch(() => {});
          }
        })
      );
    } catch {
      // LiveKit room is created lazily when the first participant connects
    }
  }

  async deleteRoom(roomCode: string): Promise<void> {
    if (!this.roomService) return;
    await this.roomService.deleteRoom(this.toLiveKitRoomName(roomCode)).catch(() => {});
  }
}