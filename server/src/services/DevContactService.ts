import {
  DevActionResponse,
  DevFeedbackPayload,
  DevSummonPayload,
} from '@nightfall/shared';
import { env } from '../config/env.js';

const SUMMON_COOLDOWN_MS = 15 * 60 * 1000; // 15 min cooldown per room/sender so trolls can't spam you
const FEEDBACK_WINDOW_MS = 60 * 60 * 1000; // Max 3 emails per hour per sender

export class DevContactService {
  private lastSummonByKey = new Map<string, number>();
  private feedbackTimestamps = new Map<string, number[]>();

  async handleSummon(senderKey: string, payload: DevSummonPayload): Promise<DevActionResponse> {
    if (!env.devAvailable) {
      return {
        ok: false,
        message: 'Dev is currently asleep or touching grass 🌿 — drop a Gmail note in the other tab!',
      };
    }

    const cleanName = payload.senderName.trim().slice(0, 32) || 'Someone';
    const cleanCode = (payload.roomCode ?? '').trim().toUpperCase().slice(0, 4);
    const cleanNote = payload.note.trim().slice(0, 160) || 'Pull up, we need one more player!';
    const cooldownKey = cleanCode ? `room:${cleanCode}` : `user:${senderKey}`;

    const lastAt = this.lastSummonByKey.get(cooldownKey) ?? 0;
    const remainingMs = SUMMON_COOLDOWN_MS - (Date.now() - lastAt);
    if (remainingMs > 0) {
      const mins = Math.ceil(remainingMs / 60_000);
      return {
        ok: false,
        message: `Easy! Dev was already pinged — wait ${mins}m before summoning him again.`,
      };
    }

    this.lastSummonByKey.set(cooldownKey, Date.now());
    const joinLink = cleanCode ? `${env.clientPublicUrl}/room/${cleanCode}` : env.clientPublicUrl;
    const whatsappText = [
      `🚨 AFTERHOURS SUMMON!`,
      `From: ${cleanName}`,
      cleanCode ? `Room: ${cleanCode} (${payload.gameId ?? 'lounge'})` : `Room: Not created yet`,
      `Note: "${cleanNote}"`,
      `Join: ${joinLink}`,
    ].join('\n');

    // Send via CallMeBot WhatsApp webhook if configured
    if (env.devWhatsappPhone && env.devCallmebotKey) {
      try {
        const url =
          `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(env.devWhatsappPhone)}` +
          `&text=${encodeURIComponent(whatsappText)}` +
          `&apikey=${encodeURIComponent(env.devCallmebotKey)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`WhatsApp webhook status ${res.status}`);
        return {
          ok: true,
          message: 'Ping fired straight to the Dev’s WhatsApp! If he isn’t staring at a bug, he’ll pull up 👀',
        };
      } catch (err) {
        console.error('[DevContactService] WhatsApp ping failed:', err);
        return {
          ok: false,
          message: 'WhatsApp carrier pigeon got lost — try sending a Gmail note instead!',
        };
      }
    }

    // Local/unconfigured fallback: prints to your server logs so you can test the flow immediately
    console.log('\n[DEV SUMMON - ADD CALLMEBOT ENV VARS TO SEND TO WHATSAPP]\n' + whatsappText + '\n');
    return {
      ok: true,
      message: 'Dev signal logged! (Add CallMeBot keys in server .env to receive live WhatsApp pings.)',
    };
  }

  async handleFeedback(senderKey: string, payload: DevFeedbackPayload): Promise<DevActionResponse> {
    const cleanMsg = payload.message.trim().slice(0, 1200);
    if (cleanMsg.length < 4) {
      return { ok: false, message: 'Write at least a few words so the Dev knows what happened!' };
    }

    // Rate limit to 3 submissions per hour per user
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

    // Send straight to your Gmail via Resend REST API (free tier: 3,000 emails/month)
    if (env.resendApiKey && env.devEmail) {
      try {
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
            text: bodyText,
          }),
        });
        if (!res.ok) throw new Error(`Resend status ${res.status}`);
        return {
          ok: true,
          message: 'Delivered straight to the Dev’s Gmail! You just made his whole week ❤️',
        };
      } catch (err) {
        console.error('[DevContactService] Gmail send failed:', err);
        return {
          ok: false,
          message: 'Email relay hiccuped — try again in a minute!',
        };
      }
    }

    console.log(`\n[DEV FEEDBACK - ADD RESEND_API_KEY & DEV_EMAIL]\n${subject}\n${bodyText}\n`);
    return {
      ok: true,
      message: 'Feedback logged on server! (Add RESEND_API_KEY + DEV_EMAIL in .env to forward to Gmail.)',
    };
  }
}