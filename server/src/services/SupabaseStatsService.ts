import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { MatchRecapPayload } from '@nightfall/shared';
import { env } from '../config/env.js';

interface ProfileRow {
  id: string;
  games_played: number;
  wins: number;
  win_streak: number;
  best_streak: number;
  mvp_awards: number;
  unlocked_auras: string[];
  unlocked_titles: string[];
}

// Determines whether a player won based on the engine's gameId, role/team, and match headline
function didPlayerWin(gameId: string, headline: string, role: string): boolean {
  const h = headline.toUpperCase();
  const r = role.toUpperCase();
  if (r === 'CONDUCTOR') return false;

  if (gameId === 'mafia') {
    if (h.includes('JESTER')) return r === 'JESTER';
    if (h.includes('MAFIA')) return r === 'MAFIA';
    if (h.includes('TOWN')) return r === 'CIVILIAN' || r === 'DOCTOR' || r === 'DETECTIVE';
  }
  if (gameId === 'undercover') {
    if (h.includes('MR. WHITE')) return r === 'MR_WHITE';
    if (h.includes('CIVILIANS')) return r === 'CIVILIAN';
    if (h.includes('UNDERCOVER')) return r === 'UNDERCOVER';
  }
  if (gameId === 'avalon') {
    if (h.includes('LOYALISTS')) return r === 'LOYALIST' || r === 'ORACLE';
    if (h.includes('SABOTEURS')) return r === 'SABOTEUR' || r === 'ASSASSIN';
  }
  if (gameId === 'wavelength') {
    if (h.includes('CRIMSON')) return r === 'CRIMSON';
    if (h.includes('INDIGO')) return r === 'INDIGO';
  }
  return false;
}

const MVP_TITLES = new Set([
  'Clutch MVP',
  'Master Gaslighter',
  'Chaos Clown',
  'Master Bluffer',
  'All-Seeing Oracle',
  'Shadow Blade',
  'Guardian Angel',
]);

export class SupabaseStatsService {
  private client: SupabaseClient | null = null;
  // Maps ephemeral room playerToken -> verified Supabase auth.users UUID
  private tokenToUserId = new Map<string, string>();

  constructor() {
    if (env.hasSupabase) {
      this.client = createClient(env.supabaseUrl, env.supabaseSecretKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
    }
  }

  async identifyPlayer(
    playerToken: string,
    accessToken: string | null
  ): Promise<{ ok: boolean; userId?: string }> {
    if (!playerToken) return { ok: false };
    if (!accessToken) {
      this.tokenToUserId.delete(playerToken);
      return { ok: true };
    }
    if (!this.client) return { ok: false };

    try {
      const { data, error } = await this.client.auth.getUser(accessToken);
      if (error || !data.user) return { ok: false };

      this.tokenToUserId.set(playerToken, data.user.id);
      // Ensure a profile row exists on first sign-in
      const defaultName =
        (data.user.user_metadata?.full_name as string | undefined)?.split(' ')[0] || 'Night Owl';
      const avatarUrl = (data.user.user_metadata?.avatar_url as string | undefined) ?? null;

      await this.client
        .from('afterhours_profiles')
        .upsert(
          { id: data.user.id, nickname: defaultName, avatar_url: avatarUrl },
          { onConflict: 'id', ignoreDuplicates: true }
        );

      return { ok: true, userId: data.user.id };
    } catch (err) {
      console.error('[SupabaseStatsService] JWT verify error:', err);
      return { ok: false };
    }
  }

  async recordCompletedMatch(
    roomCode: string,
    gameId: string,
    recap: MatchRecapPayload,
    onPlayerUpdated?: (playerToken: string) => void
  ): Promise<void> {
    if (!this.client) return;

    for (const rp of recap.players) {
      const userId = this.tokenToUserId.get(rp.playerId);
      if (!userId) continue; // Guest player — skip cloud write cleanly

      const won = didPlayerWin(gameId, recap.headline, rp.role);
      const earnedMvp = MVP_TITLES.has(rp.awardTitle);

      try {
        const { data: existing } = await this.client
          .from('afterhours_profiles')
          .select('id, games_played, wins, win_streak, best_streak, mvp_awards, unlocked_auras, unlocked_titles')
          .eq('id', userId)
          .maybeSingle<ProfileRow>();

        const gamesPlayed = (existing?.games_played ?? 0) + 1;
        const wins = (existing?.wins ?? 0) + (won ? 1 : 0);
        const winStreak = won ? (existing?.win_streak ?? 0) + 1 : 0;
        const bestStreak = Math.max(existing?.best_streak ?? 0, winStreak);
        const mvpAwards = (existing?.mvp_awards ?? 0) + (earnedMvp ? 1 : 0);

        // Automatic Milestone Cosmetics Unlocks!
        const auras = new Set(existing?.unlocked_auras ?? ['emerald', 'rose', 'violet']);
        const titles = new Set(existing?.unlocked_titles ?? ['night-owl', 'gaslighter', 'vibe-curator']);
        if (bestStreak >= 3) auras.add('cyber');       // 3-win streak -> Neon Prism Cyan
        if (mvpAwards >= 5) auras.add('gold');         // 5 MVPs -> VIP Sovereign Gold
        if (gamesPlayed >= 5) titles.add('founder');   // 5 games -> Founding Club
        if (wins >= 10) titles.add('architect');       // 10 wins -> House Architect

        await this.client.from('afterhours_profiles').upsert(
          {
            id: userId,
            games_played: gamesPlayed,
            wins,
            win_streak: winStreak,
            best_streak: bestStreak,
            mvp_awards: mvpAwards,
            unlocked_auras: Array.from(auras),
            unlocked_titles: Array.from(titles),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );

        await this.client.from('afterhours_match_history').insert({
          user_id: userId,
          room_code: roomCode,
          game_id: gameId,
          role: rp.role,
          won,
          award_title: rp.awardTitle,
          award_badge: rp.awardBadge,
          speaking_seconds: rp.speakingSeconds,
          sus_count: rp.susCount,
          headline: recap.headline,
        });

        onPlayerUpdated?.(rp.playerId);
      } catch (err) {
        console.error('[SupabaseStatsService] Failed to save match stats:', err);
      }
    }
  }
}