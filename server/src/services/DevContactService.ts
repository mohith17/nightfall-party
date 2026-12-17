import {
  DevActionResponse,
  DevFeedbackPayload,
  DevSummonPayload,
} from '@nightfall/shared';
import { env } from '../config/env.js';

const SUMMON_COOLDOWN_MS = 15 * 60 * 1000; // 15-min cooldown per room/sender to stop spam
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
    const cleanGame = (payload.gameId ?? 'lounge').trim().slice(0, 24);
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

    const joinLink = cleanCode ? `${env.clientPublicUrl}/room/${cleanCode}` : env.clientPublicUrl;
    const alertBody = [
      `From: ${cleanName}`,
      cleanCode ? `Room: ${cleanCode} (${cleanGame})` : 'Room: Not created yet',
      `Note: "${cleanNote}"`,
      `Tap to join: ${joinLink}`,
    ].join('\n');

    // Primary: Instant free phone push via ntfy.sh (Priority 4 = pop-over + sound)
    if (env.devNtfyTopic) {
      try {
        const endpoint = `${env.devNtfyUrl}/${encodeURIComponent(env.devNtfyTopic)}`;
        const title = cleanCode
          ? `AfterHours Summon - Room ${cleanCode}`
          : 'AfterHours Summon - Lonely Dev Needed';

        const res = await fetch(endpoint, {
          method: 'POST',
          body: alertBody,
          headers: {
            // Keep HTTP headers strictly ASCII; ntfy converts Tags shortcodes into emojis automatically
            Title: title,
            Priority: 'high',
            Tags: 'rotating_light,video_game',
            Click: joinLink,
            Actions: `view, Join ${cleanCode || 'AfterHours'}, ${joinLink}`,
          },
        });
        if (!res.ok) throw new Error(`ntfy status ${res.status}`);

        this.lastSummonByKey.set(cooldownKey, Date.now());
        return {
          ok: true,
          message: 'Push alert fired straight to the Dev’s phone! If he isn’t staring at a bug, he’ll pull up 👀',
        };
      } catch (err) {
        console.error('[DevContactService] ntfy push failed:', err);
        return {
          ok: false,
          message: 'Phone alert relay hiccuped — try sending a Gmail note in the other tab!',
        };
      }
    }

    // Optional fallback: CallMeBot WhatsApp if configured instead
    if (env.devWhatsappPhone && env.devCallmebotKey) {
      try {
        const url =
          `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(env.devWhatsappPhone)}` +
          `&text=${encodeURIComponent(`🚨 AFTERHOURS SUMMON!\n${alertBody}`)}` +
          `&apikey=${encodeURIComponent(env.devCallmebotKey)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`WhatsApp webhook status ${res.status}`);

        this.lastSummonByKey.set(cooldownKey, Date.now());
        return {
          ok: true,
          message: 'Ping fired straight to the Dev’s WhatsApp! If he isn’t staring at a bug, he’ll pull up 👀',
        };
      } catch (err) {
        console.error('[DevContactService] WhatsApp ping failed:', err);
        return {
          ok: false,
          message: 'Ping relay got lost — try sending a Gmail note instead!',
        };
      }
    }

    // Local/unconfigured fallback: prints cleanly in server terminal
    this.lastSummonByKey.set(cooldownKey, Date.now());
    console.log('\n[DEV SUMMON - SET DEV_NTFY_TOPIC IN .ENV FOR PHONE PUSH]\n' + alertBody + '\n');
    return {
      ok: true,
      message: 'Dev signal logged! (Add DEV_NTFY_TOPIC in server env to ping your phone live.)',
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