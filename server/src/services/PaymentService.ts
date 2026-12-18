import crypto from 'node:crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

export interface FuelPack {
  id: 'chai' | 'monster' | 'plus' | 'movie' | 'custom';
  name: string;
  emoji: string;
  amountInr: number;
  tagline: string;
  perks: string[];
  grantsPlus: boolean;
  pickCredits: number;
  highlight?: boolean;
}

export const FUEL_PACKS: FuelPack[] = [
  {
    id: 'chai',
    name: 'Cutting Chai',
    emoji: '☕',
    amountInr: 29,
    tagline: 'Cheaper than Swiggy delivery fees. Keeps the dev’s eyes open past 2 AM.',
    perks: ['Unlocks 👑 Founding Club title', 'Sends an instant hype ping to the dev'],
    grantsPlus: false,
    pickCredits: 0,
  },
  {
    id: 'monster',
    name: 'White Monster Can',
    emoji: '🥤',
    amountInr: 125,
    tagline: 'Zero sugar, 100% questionable 3 AM coding decisions that somehow work.',
    perks: ['Includes 1 Premium Pack Pick (Scene or Voice Persona)', 'Unlocks 👑 Founding Club title'],
    grantsPlus: false,
    pickCredits: 1,
  },
  {
    id: 'plus',
    name: 'AfterHours Plus',
    emoji: '⚡',
    amountInr: 199,
    tagline: 'Founder Pass — flex across every squad lobby & pick your 2 favorite packs forever.',
    perks: ['Pick ANY 2 Premium Packs (Living Scenes or Voice Personas)', 'VIP Sovereign Gold & Neon Prism Auras', 'Founding Club & House Architect titles'],
    grantsPlus: true,
    pickCredits: 2,
    highlight: true,
  },
  {
    id: 'movie',
    name: 'Send Dev to a Movie',
    emoji: '🍿',
    amountInr: 350,
    tagline: 'Force one lonely dev to leave VS Code, touch grass & catch an IMAX show.',
    perks: ['Pick ANY 3 Premium Packs + full VIP Auras', 'Top-tier Patron badge & eternal gratitude'],
    grantsPlus: true,
    pickCredits: 3,
  },
];

interface PendingOrderMeta {
  packId: string;
  packName: string;
  emoji: string;
  amountInr: number;
  grantsPlus: boolean;
  pickCredits: number;
}

export class PaymentService {
  private supabase: SupabaseClient | null = null;
  // Locks exact order amount & perks server-side so custom amounts cannot be tampered with
  private pendingOrders = new Map<string, PendingOrderMeta>();

  constructor() {
    if (env.hasSupabase) {
      this.supabase = createClient(env.supabaseUrl, env.supabaseSecretKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
    }
  }

  getPublicConfig() {
    return {
      razorpayEnabled: env.hasRazorpay,
      razorpayKeyId: env.hasRazorpay ? env.razorpayKeyId : null,
      upiFallbackId: env.devUpiId || null,
      upiFallbackName: env.devUpiName,
      packs: FUEL_PACKS,
    };
  }

  async createOrder(packId: string, note = '', customAmountInr?: number) {
    let meta: PendingOrderMeta;

    if (packId === 'custom') {
      const amt = Math.round(Number(customAmountInr));
      if (!Number.isFinite(amt) || amt < 10 || amt > 10_000) {
        return { ok: false, error: 'Custom amount must be between ₹10 and ₹10,000.' };
      }
      meta = {
        packId: 'custom',
        packName: 'Custom Dev Fuel',
        emoji: '💎',
        amountInr: amt,
        grantsPlus: amt >= 199,
        pickCredits: amt >= 350 ? 3 : amt >= 199 ? 2 : amt >= 125 ? 1 : 0,
      };
    } else {
      const pack = FUEL_PACKS.find((p) => p.id === packId);
      if (!pack) return { ok: false, error: 'Invalid pack selected.' };
      meta = {
        packId: pack.id,
        packName: pack.name,
        emoji: pack.emoji,
        amountInr: pack.amountInr,
        grantsPlus: pack.grantsPlus,
        pickCredits: pack.pickCredits,
      };
    }

    if (!env.hasRazorpay) {
      return { ok: false, error: 'Razorpay keys are not configured on the server yet.' };
    }

    const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: meta.amountInr * 100, // Razorpay expects paise
        currency: 'INR',
        receipt: `ah_${meta.packId}_${Date.now().toString(36)}`,
        notes: {
          packId: meta.packId,
          packName: meta.packName,
          supporterNote: note.trim().slice(0, 140),
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('[PaymentService] Razorpay create order failed:', res.status, errText);
      return { ok: false, error: 'Payment gateway hiccuped — try again in a moment.' };
    }

    const order = (await res.json()) as { id: string; amount: number; currency: string };
    this.pendingOrders.set(order.id, meta);

    return {
      ok: true,
      keyId: env.razorpayKeyId,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      packName: meta.packName,
      emoji: meta.emoji,
    };
  }

  async verifyAndFulfill(params: {
    packId: string;
    orderId: string;
    paymentId: string;
    signature: string;
    accessToken?: string | null;
    supporterName?: string;
    note?: string;
  }) {
    if (!env.hasRazorpay) return { ok: false, error: 'Razorpay not configured.' };

    // 1. Strict cryptographic HMAC-SHA256 verification
    const expected = crypto
      .createHmac('sha256', env.razorpayKeySecret)
      .update(`${params.orderId}|${params.paymentId}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expected, 'utf8');
    const actualBuf = Buffer.from((params.signature ?? '').trim(), 'utf8');
    const valid =
      expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!valid) return { ok: false, error: 'Payment signature verification failed.' };

    const savedMeta = this.pendingOrders.get(params.orderId);
    this.pendingOrders.delete(params.orderId);

    const fallbackPack = FUEL_PACKS.find((p) => p.id === params.packId);
    const meta: PendingOrderMeta = savedMeta ?? {
      packId: fallbackPack?.id ?? 'custom',
      packName: fallbackPack?.name ?? 'Custom Dev Fuel',
      emoji: fallbackPack?.emoji ?? '💎',
      amountInr: fallbackPack?.amountInr ?? 29,
      grantsPlus: fallbackPack?.grantsPlus ?? false,
      pickCredits: fallbackPack?.pickCredits ?? 0,
    };

    let userId: string | null = null;
    if (this.supabase && params.accessToken) {
      const { data } = await this.supabase.auth.getUser(params.accessToken);
      userId = data.user?.id ?? null;
    }

    const cleanName = (params.supporterName ?? '').trim().slice(0, 40) || 'A Kind Legend';
    const cleanNote = (params.note ?? '').trim().slice(0, 160);

    if (this.supabase) {
      try {
        await this.supabase.from('afterhours_payments').upsert(
          {
            user_id: userId,
            pack_id: meta.packId,
            amount_inr: meta.amountInr,
            razorpay_order_id: params.orderId,
            razorpay_payment_id: params.paymentId,
            supporter_name: cleanName,
            note: cleanNote || null,
          },
          { onConflict: 'razorpay_order_id', ignoreDuplicates: true }
        );

        if (userId) {
          const { data: existing } = await this.supabase
            .from('afterhours_profiles')
            .select('unlocked_auras, unlocked_titles, is_plus, pack_credits')
            .eq('id', userId)
            .maybeSingle<{
              unlocked_auras: string[];
              unlocked_titles: string[];
              is_plus: boolean;
              pack_credits: number;
            }>();

          const auras = new Set(existing?.unlocked_auras ?? ['emerald', 'rose', 'violet']);
          const titles = new Set(existing?.unlocked_titles ?? ['night-owl', 'gaslighter', 'vibe-curator']);
          if (meta.amountInr >= 29) titles.add('founder');
          if (meta.grantsPlus) {
            auras.add('gold');
            auras.add('cyber');
            titles.add('architect');
          }

          await this.supabase.from('afterhours_profiles').upsert(
            {
              id: userId,
              is_plus: Boolean(existing?.is_plus || meta.grantsPlus),
              supporter_tier: meta.packId,
              pack_credits: (existing?.pack_credits ?? 0) + meta.pickCredits,
              unlocked_auras: Array.from(auras),
              unlocked_titles: Array.from(titles),
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'id' }
          );
        }
      } catch (err) {
        console.error('[PaymentService] Supabase unlock error:', err);
      }
    }

    void this.notifyDevByEmail(meta, cleanName, cleanNote, params.paymentId);

    return {
      ok: true,
      grantsPlus: meta.grantsPlus,
      pickCreditsAdded: meta.pickCredits,
      message:
        meta.pickCredits > 0
          ? `${meta.emoji} Thank you! You got +${meta.pickCredits} Pack Pick Credit${meta.pickCredits > 1 ? 's' : ''} — go claim your favorite Scenes or Voice Personas in Flex Closet!`
          : `${meta.emoji} ₹${meta.amountInr} received! You just fueled the dev’s late-night grind ❤️`,
    };
  }

  // Lets a signed-in supporter spend 1 Pack Pick Credit to permanently unlock a Scene or Voice Persona
  async claimPackWithCredit(accessToken: string | null, packItemId: string) {
    if (!this.supabase || !accessToken) {
      return { ok: false, error: 'Sign in with Google first to claim packs.' };
    }
    const cleanId = packItemId.trim().slice(0, 40);
    if (!cleanId) return { ok: false, error: 'Invalid pack ID.' };

    const { data } = await this.supabase.auth.getUser(accessToken);
    const userId = data.user?.id;
    if (!userId) return { ok: false, error: 'Session expired — sign in again.' };

    const { data: prof } = await this.supabase
      .from('afterhours_profiles')
      .select('pack_credits, unlocked_packs')
      .eq('id', userId)
      .maybeSingle<{ pack_credits: number; unlocked_packs: string[] }>();

    const owned = new Set(prof?.unlocked_packs ?? []);
    if (owned.has(cleanId)) return { ok: true, message: 'Already unlocked!' };
    if ((prof?.pack_credits ?? 0) <= 0) {
      return { ok: false, error: 'No Pack Pick Credits left — grab AfterHours Plus (₹199) for 2 picks!' };
    }

    owned.add(cleanId);
    await this.supabase
      .from('afterhours_profiles')
      .update({
        pack_credits: (prof?.pack_credits ?? 1) - 1,
        unlocked_packs: Array.from(owned),
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);

    return { ok: true, message: 'Pack unlocked forever! Go equip it in Flex Closet 🔥' };
  }

  private async notifyDevByEmail(
    meta: PendingOrderMeta,
    supporterName: string,
    note: string,
    paymentId: string
  ) {
    if (!env.resendApiKey || !env.devEmail) return;
    try {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'AfterHours Bot <onboarding@resend.dev>',
          to: [env.devEmail],
          subject: `💸 ₹${meta.amountInr} ${meta.emoji} ${meta.packName} from ${supporterName}!`,
          text: [
            `Someone just fueled AfterHours!`,
            `Pack: ${meta.emoji} ${meta.packName} (₹${meta.amountInr})`,
            `From: ${supporterName}`,
            `Note: ${note || '(No note)'}`,
            `Payment ID: ${paymentId}`,
          ].join('\n'),
        }),
      });
    } catch (err) {
      console.error('[PaymentService] Dev receipt email failed:', err);
    }
  }
}