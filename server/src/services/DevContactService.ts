import {
  AdminSummonAlert,
  DevActionResponse,
  DevFeedbackPayload,
  DevSummonPayload,
} from '@nightfall/shared';
import { env } from '../config/env.js';

const SUMMON_COOLDOWN_MS = 27 * 60 * 1000; // 27-minute cooldown per room/sender
const REPLY_WINDOW_MS = 60 * 60 * 1000;    // Admin can reply to a summoning room for 60 mins
const FEEDBACK_WINDOW_MS = 60 * 60 * 1000; // Max 3 Gmail reports per hour per sender

export class DevContactService {
  private lastSummonByKey = new Map<string, number>();
  private summonReplyWindows = new Map<string, number>(); // roomCode -> expiresAt
  private feedbackTimestamps = new Map<string, number[]>();

  // Only allows Admin to text a room that summoned them first
  canReplyToRoom(roomCode: string): boolean {
    const clean = roomCode.trim().toUpperCase();
    const expiresAt = this.summonReplyWindows.get(clean) ?? 0;
    if (Date.now() > expiresAt) {
      this.summonReplyWindows.delete(clean);
      return false;
    }
    return true;
  }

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

    if (cleanCode) {
      this.summonReplyWindows.set(cleanCode, Date.now() + REPLY_WINDOW_MS);
    }

    // 1. If verified admin ("mohh") is currently online, send straight into their game chatbox!
    if (deliverInAppToAdmin && deliverInAppToAdmin(alert)) {
      this.lastSummonByKey.set(cooldownKey, Date.now());
      return {
        ok: true,
        message: 'Dev is online right now! Fired your room link straight into his game chat 👀',
      };
    }

    // 2. Admin is offline -> Send clean summon email straight to Dev's Gmail via Resend
    const emailBody = [
      `🚨 AFTERHOURS SUMMON!`,
      `From: ${cleanName}`,
      cleanCode ? `Room: ${cleanCode} (${cleanGame})` : 'Room: Not created yet',
      `Note: "${cleanNote}"`,
      ``,
      `Tap to join: ${joinUrl}`,
    ].join('\n');

    if (env.resendApiKey && env.devEmail) {
      try {
        const subject = cleanCode
          ? `🚨 AfterHours Summon — Room ${cleanCode} (${cleanName})`
          : `🚨 AfterHours Summon from ${cleanName}`;
        await this.sendResendEmail(subject, emailBody);
        this.lastSummonByKey.set(cooldownKey, Date.now());
        return {
          ok: true,
          message: 'Invite emailed straight to the Dev’s Gmail! If he’s around, he’ll pull up 👀',
        };
      } catch (err) {
        console.error('[DevContactService] Gmail summon failed:', err);
        return { ok: false, message: 'Mail relay hiccuped — try again in a minute!' };
      }
    }

    this.lastSummonByKey.set(cooldownKey, Date.now());
    console.log('\n[DEV SUMMON LOGGED]\n' + emailBody + '\n');
    return {
      ok: true,
      message: 'Dev signal logged on server! (Add RESEND_API_KEY + DEV_EMAIL in env to email Gmail.)',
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
      message: 'Feedback logged on server! (Add RESEND_API_KEY + DEV_EMAIL in env to forward to Gmail.)',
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