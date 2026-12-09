import { SfuSessionDescription, VoiceInitResponse, VoiceSyncResponse } from '@nightfall/shared';
import { env } from '../config/env.js';
import { CloudflareSfuClient } from './CloudflareSfuClient.js';

interface PlayerVoiceSession {
  sessionId: string;
  published: boolean;
  subscribedMids: Map<string, string>; // speakerPlayerId -> remote mid
}

export class VoiceSessionManager {
  private readonly sfu = new CloudflareSfuClient();
  private readonly sessions = new Map<string, PlayerVoiceSession>();

  async initPlayerSession(playerId: string): Promise<VoiceInitResponse> {
    if (!env.hasCloudflareVoice) {
      return { ok: false, error: 'Cloudflare Realtime keys not set in server/.env' };
    }
    const sessionId = await this.sfu.createSession();
    this.sessions.set(playerId, {
      sessionId,
      published: false,
      subscribedMids: new Map(),
    });
    return { ok: true, sessionId, iceServers: this.sfu.getIceServers() };
  }

  async publishMicTrack(
    playerId: string,
    offer: SfuSessionDescription,
    mid: string
  ): Promise<VoiceSyncResponse> {
    const session = this.sessions.get(playerId);
    if (!session) return { ok: false, error: 'Voice session not initialized' };

    const res = await this.sfu.addTracks(
      session.sessionId,
      [{ location: 'local', mid, trackName: 'mic-audio' }],
      offer
    );
    session.published = true;
    return {
      ok: true,
      requiresRenegotiation: res.requiresImmediateRenegotiation,
      sessionDescription: res.sessionDescription,
    };
  }

  async syncAllowedTracks(
    viewerId: string,
    allowedSpeakerIds: string[]
  ): Promise<VoiceSyncResponse> {
    const viewer = this.sessions.get(viewerId);
    if (!viewer) return { ok: false, error: 'No active voice session' };

    const allowedSet = new Set(allowedSpeakerIds.filter((id) => id !== viewerId));

    // 1. Revoke tracks for speakers no longer allowed (e.g., Night phase started)
    const midsToClose: string[] = [];
    for (const [speakerId, mid] of viewer.subscribedMids.entries()) {
      if (!allowedSet.has(speakerId)) {
        midsToClose.push(mid);
        viewer.subscribedMids.delete(speakerId);
      }
    }
    if (midsToClose.length > 0) {
      await this.sfu.closeTracks(viewer.sessionId, midsToClose);
    }

    // 2. Subscribe to newly allowed speakers who have published audio
    const tracksToPull: {
      location: 'remote';
      sessionId: string;
      trackName: string;
      speakerId: string;
    }[] = [];
    for (const speakerId of allowedSet) {
      if (viewer.subscribedMids.has(speakerId)) continue;
      const speakerSession = this.sessions.get(speakerId);
      if (!speakerSession?.published) continue;
      tracksToPull.push({
        location: 'remote' as const,
        sessionId: speakerSession.sessionId,
        trackName: 'mic-audio',
        speakerId,
      });
    }

    if (tracksToPull.length === 0) {
      return { ok: true, requiresRenegotiation: false, allowedSpeakerIds: [...allowedSet] };
    }

    const res = await this.sfu.addTracks(
      viewer.sessionId,
      tracksToPull.map(({ location, sessionId, trackName }) => ({ location, sessionId, trackName }))
    );

    res.tracks?.forEach((t, idx) => {
      const speakerId = tracksToPull[idx]?.speakerId;
      if (speakerId && t.mid) viewer.subscribedMids.set(speakerId, t.mid);
    });

    return {
      ok: true,
      requiresRenegotiation: res.requiresImmediateRenegotiation,
      sessionDescription: res.sessionDescription,
      allowedSpeakerIds: [...allowedSet],
    };
  }

  async completeRenegotiation(playerId: string, answer: SfuSessionDescription): Promise<void> {
    const session = this.sessions.get(playerId);
    if (session) await this.sfu.renegotiate(session.sessionId, answer);
  }

  removePlayer(playerId: string): void {
    this.sessions.delete(playerId);
  }
}