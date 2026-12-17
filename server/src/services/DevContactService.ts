import https from 'node:https';
import http from 'node:http';
import {
  AdminSummonAlert,
  DevActionResponse,
  DevFeedbackPayload,
  DevSummonPayload,
} from '@nightfall/shared';
import { env } from '../config/env.js';

const SUMMON_COOLDOWN_MS = 27 * 60 * 1000; // 27-minute cooldown per room/sender
const FEEDBACK_WINDOW_MS = 60 * 60 * 1000; // Max 3 Gmail reports per hour per sender

// Sends an HTTPS/HTTP POST strictly over IPv4 (family: 4) so Render's shared IPv6 /64 subnet doesn't trip ntfy's 429 limit
function postJsonIPv4(
  targetUrl: string,
  payload: Record<string, unknown>,
  extraHeaders: Record<string, string> = {}
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const u = new URL(targetUrl);
    const bodyStr = JSON.stringify(payload);
    const transport = u.protocol === 'http:' ? http : https;

    const req = transport.request(
      {
        hostname: u.hostname,
        port: u.port || (u.protocol === 'http:' ? 80 : 443),
        path: u.pathname + u.search,
        method: 'POST',
        family: 4, // Force IPv4 to bypass noisy cloud IPv6 /64 buckets
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(bodyStr),
          ...extraHeaders,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body: data }));
      }
    );

    req.setTimeout(8_000, () => req.destroy(new Error('ntfy request timed out')));
    req.on('error', reject);
    req.write(bodyStr);
    req.end();
  });
}

export class DevContactService {
  private lastSummonByKey = new Map<string, number>();
  private feedbackTimestamps = new Map<string, number[]>();

  async handleSummon(
    senderKey: string,
    payload: DevSummonPayload,
    deliverInAppToAdmin?: (alert: AdminSummonAlert) => boolean
  ): Promise<DevActionResponse> {
    if (!env.devAvailable) {
      return {
        ok: false,
        message: 'Dev is currently asleep or touching grass 🌿 — drop a Gmail note in the other tab!',
      };
    }

    const cleanName = payload.senderName.trim().slice(0, 32) || 'Someone';
    const cleanCode = (payload.roomCode ?? '').trim().toUpperCase().slice(0, 4);
    const cleanGame = (payload.gameId ?? 'lounge').trim().slice(0, 24);
    const cleanNote = payload.note.trim().slice(0, 160) || 'Pull up, we need one more player!';
    const cooldownKey = cleanCode ? `room:${cleanCode}` : `user:${senderKey}`;

    const lastAt = this.lastSummonByKey.get(cooldownKey) ?? 0;
    const remainingMs = SUMMON_COOLDOWN_MS - (Date.now() - lastAt);
    if (remainingMs > 0) {
      const mins = Math.ceil(remainingMs / 60_000);
      return {
        ok: false,
        message: `Easy! Dev was already pinged — you can summon him again in ${mins}m.`,
      };
    }

    const joinUrl = cleanCode ? `${env.clientPublicUrl}/room/${cleanCode}` : env.clientPublicUrl;
    const alert: AdminSummonAlert = {
      id: `summon-${Date.now()}`,
      fromName: cleanName,
      roomCode: cleanCode,
      gameId: cleanGame,
      note: cleanNote,
      joinUrl,
      timestamp: Date.now(),
    };

    // 1. If verified admin ("mohh") is currently online on AfterHours, ping them directly in-app!
    if (deliverInAppToAdmin && deliverInAppToAdmin(alert)) {
      this.lastSummonByKey.set(cooldownKey, Date.now());
      return {
        ok: true,
        message: 'Dev is online right now! Fired your room link straight into his game chat 👀',
      };
    }

    const alertBody = [
      `From: ${cleanName}`,
      cleanCode ? `Room: ${cleanCode} (${cleanGame})` : 'Room: Not created yet',
      `Note: "${cleanNote}"`,
      `Join: ${joinUrl}`,
    ].join('\n');

    // 2. Admin is offline -> Publish JSON to ntfy.sh root over forced IPv4
    if (env.devNtfyTopic) {
      try {
        const headers: Record<string, string> = {};
        if (env.devNtfyToken) headers.Authorization = `Bearer ${env.devNtfyToken}`;

        const res = await postJsonIPv4(
          env.devNtfyUrl,
          {
            topic: env.devNtfyTopic,
            title: cleanCode ? `AfterHours Summon — Room ${cleanCode}` : 'AfterHours Summon',
            message: alertBody,
            priority: 4,
            tags: ['rotating_light', 'video_game'],
            click: joinUrl,
            actions: [{ action: 'view', label: `Join ${cleanCode || 'AfterHours'}`, url: joinUrl }],
          },
          headers
        );

        if (res.status >= 200 && res.status < 300) {
          this.lastSummonByKey.set(cooldownKey, Date.now());
          return {
            ok: true,
            message: 'Push alert fired straight to the Dev’s phone! If he isn’t staring at a bug, he’ll pull up 👀',
          };
        }

        // Log the exact ntfy JSON reason (e.g. 42908 daily IP quota) so we can see it clearly in Render
        console.error(`[DevContactService] ntfy IPv4 failed (${res.status}): ${res.body.slice(0, 200)}`);
      } catch (err) {
        console.error('[DevContactService] ntfy IPv4 request error:', err);
      }
    }

    // 3. Silent Gmail backup via Resend so summons still reach you even if Render's shared IPv4 hits 429
    if (env.resendApiKey && env.devEmail) {
      try {
        const subject = cleanCode
          ? `🚨 AfterHours Summon — Room ${cleanCode} (${cleanName})`
          : `🚨 AfterHours Summon from ${cleanName}`;
        await this.sendResendEmail(subject, alertBody);
        this.lastSummonByKey.set(cooldownKey, Date.now());
        return {
          ok: true,
          message: 'Alert sent to the Dev! If he isn’t staring at a bug, he’ll pull up 👀',
        };
      } catch (err) {
        console.error('[DevContactService] Gmail summon fallback failed:', err);
        return { ok: false, message: 'Alert relay hiccuped — try again in a minute!' };
      }
    }

    this.lastSummonByKey.set(cooldownKey, Date.now());
    console.log('\n[DEV SUMMON LOGGED]\n' + alertBody + '\n');
    return {
      ok: true,
      message: 'Dev signal logged on server! (Add DEV_NTFY_TOPIC in server env to push to phone.)',
    };
  }

  async handleFeedback(senderKey: string, payload: DevFeedbackPayload): Promise<DevActionResponse> {
    const cleanMsg = payload.message.trim().slice(0, 1200);
    if (cleanMsg.length < 4) {
      return { ok: false, message: 'Write at least a few words so the Dev knows what happened!' };
    }

    const now = Date.now();
    const recent = (this.feedbackTimestamps.get(senderKey) ?? []).filter(
      (ts) => now - ts < FEEDBACK_WINDOW_MS
    );
    if (recent.length >= 3) {
      return { ok: false, message: 'Slow down! Max 3 feedback notes per hour.' };
    }
    recent.push(now);
    this.feedbackTimestamps.set(senderKey, recent);

    const cleanName = payload.senderName.trim().slice(0, 40) || 'Anonymous';
    const cleanContact = payload.contact?.trim().slice(0, 80) || 'Not provided';
    const dbg = payload.debugContext ?? {};
    const subject = `[AfterHours ${payload.category}] from ${cleanName}`;
    const bodyText = [
      `Category: ${payload.category}`,
      `From: ${cleanName}`,
      `Contact: ${cleanContact}`,
      ``,
      `Message:`,
      cleanMsg,
      ``,
      `--- Auto Debug Context ---`,
      `Room: ${dbg.roomCode ?? 'None'} | Game: ${dbg.gameId ?? 'None'} | Phase: ${dbg.phase ?? 'None'}`,
      `Viewport: ${dbg.viewport ?? 'Unknown'}`,
      `Browser: ${dbg.userAgent ?? 'Unknown'}`,
    ].join('\n');

    if (env.resendApiKey && env.devEmail) {
      try {
        await this.sendResendEmail(subject, bodyText);
        return {
          ok: true,
          message: 'Delivered straight to the Dev’s Gmail! You just made his whole week ❤️',
        };
      } catch (err) {
        console.error('[DevContactService] Gmail send failed:', err);
        return { ok: false, message: 'Email relay hiccuped — try again in a minute!' };
      }
    }

    console.log(`\n[DEV FEEDBACK]\n${subject}\n${bodyText}\n`);
    return {
      ok: true,
      message: 'Feedback logged on server! (Add RESEND_API_KEY + DEV_EMAIL in .env to forward to Gmail.)',
    };
  }

  private async sendResendEmail(subject: string, text: string): Promise<void> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'AfterHours Bot <onboarding@resend.dev>',
        to: [env.devEmail],
        subject,
        text,
      }),
    });
    if (!res.ok) throw new Error(`Resend status ${res.status}`);
  }
}