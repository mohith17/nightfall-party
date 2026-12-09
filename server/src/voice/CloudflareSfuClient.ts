import { IceServerConfig, SfuSessionDescription } from '@nightfall/shared';
import { env } from '../config/env.js';

export interface SfuTrackObject {
  location: 'local' | 'remote';
  mid?: string;
  trackName: string;
  sessionId?: string;
}

export interface SfuTracksResponse {
  requiresImmediateRenegotiation?: boolean;
  sessionDescription?: SfuSessionDescription;
  tracks?: SfuTrackObject[];
}

export class CloudflareSfuClient {
  private get baseUrl(): string {
    return `https://rtc.live.cloudflare.com/v1/apps/${env.cfAppId}`;
  }

  private async request<T>(path: string, method: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${env.cfApiToken}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`Cloudflare SFU ${res.status}: ${await res.text()}`);
    return (await res.json()) as T;
  }

  getIceServers(): IceServerConfig[] {
    return [{ urls: 'stun:stun.cloudflare.com:3478' }];
  }

  async createSession(): Promise<string> {
    const data = await this.request<{ sessionId: string }>('/sessions/new', 'POST');
    return data.sessionId;
  }

  async addTracks(
    sessionId: string,
    tracks: SfuTrackObject[],
    sessionDescription?: SfuSessionDescription
  ): Promise<SfuTracksResponse> {
    return this.request<SfuTracksResponse>(`/sessions/${sessionId}/tracks/new`, 'POST', {
      sessionDescription,
      tracks,
    });
  }

  async closeTracks(sessionId: string, mids: string[]): Promise<SfuTracksResponse> {
    return this.request<SfuTracksResponse>(`/sessions/${sessionId}/tracks/close`, 'PUT', {
      tracks: mids.map((mid) => ({ mid })),
      force: true,
    });
  }

  async renegotiate(sessionId: string, sessionDescription: SfuSessionDescription): Promise<void> {
    await this.request(`/sessions/${sessionId}/renegotiate`, 'PUT', { sessionDescription });
  }
}