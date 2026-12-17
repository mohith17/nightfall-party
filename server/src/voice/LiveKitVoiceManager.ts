import { AccessToken, RoomServiceClient, TrackType } from 'livekit-server-sdk';
import { LiveKitTokenResponse, VoicePermissions } from '@nightfall/shared';
import { env } from '../config/env.js';

export class LiveKitVoiceManager {
  private roomService: RoomServiceClient | null = null;
  private inFlight = new Set<string>();
  private queuedMatrix = new Map<string, Record<string, VoicePermissions>>();

  // Cache the last applied voice matrix per room so unchanged actions don't spam LiveKit
  private lastMatrixSig = new Map<string, string>();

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

  // Helper to turn a voice matrix into a deterministic string for fast change detection
  private buildSignature(matrix: Record<string, VoicePermissions>): string {
    return Object.keys(matrix)
      .sort()
      .map((id) => {
        const p = matrix[id];
        return `${id}:S[${[...p.canSpeakTo].sort().join(',')}]:H[${[...p.canHearFrom].sort().join(',')}]`;
      })
      .join('|');
  }

  async syncRoomPermissions(
    roomCode: string,
    matrix: Record<string, VoicePermissions>,
    force = false
  ): Promise<void> {
    if (!this.roomService) return;
    const key = roomCode.toUpperCase();

    // Skip LiveKit API call if voice permissions are identical (e.g., Wavelength dial drag)
    const sig = this.buildSignature(matrix);
    if (!force && this.lastMatrixSig.get(key) === sig) return;
    this.lastMatrixSig.set(key, sig);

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

      // Map each participant's published AUDIO track SIDs so we can isolate who hears whom
      const audioTracksByPeer = new Map<string, string[]>();
      for (const peer of participants) {
        const audioSids = peer.tracks
          .filter((t) => t.type === TrackType.AUDIO && Boolean(t.sid))
          .map((t) => t.sid);
        audioTracksByPeer.set(peer.identity, audioSids);
      }

      await Promise.all(
        participants.map(async (p) => {
          const perms = matrix[p.identity];
          if (!perms) return;

          // 1. Control whether this player is allowed to publish mic audio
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

          // 2. Server-side subscription isolation: only subscribe to allowed speakers' audio tracks
          const allowedHearSet = new Set(perms.canHearFrom);
          const allowSids: string[] = [];
          const blockSids: string[] = [];

          for (const [peerId, sids] of audioTracksByPeer.entries()) {
            if (peerId === p.identity || sids.length === 0) continue;
            if (allowedHearSet.has(peerId)) allowSids.push(...sids);
            else blockSids.push(...sids);
          }

          if (allowSids.length > 0) {
            await this.roomService
              ?.updateSubscriptions(lkRoom, p.identity, allowSids, true)
              .catch(() => {});
          }
          if (blockSids.length > 0) {
            await this.roomService
              ?.updateSubscriptions(lkRoom, p.identity, blockSids, false)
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
    const key = roomCode.toUpperCase();
    this.queuedMatrix.delete(key);
    this.lastMatrixSig.delete(key);
    await this.roomService.deleteRoom(this.toLiveKitRoomName(key)).catch(() => {});
  }
}