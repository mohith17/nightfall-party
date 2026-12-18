import { IcebreakerMood } from '@nightfall/shared';

export const ICEBREAKER_DECKS: Record<IcebreakerMood, string[]> = {
  CHILL: [
    'What is a 2 AM comfort food you would never say no to?',
    'Which movie or anime could you erase from your memory just to watch for the first time again?',
    'What is the most peaceful memory you have from the past year?',
    'If our whole squad moved into one big house, who is cooking and who is getting kicked out first?',
    'What song instantly puts you in a late-night drive mood?',
    'What is a weirdly specific skill you are secretly proud of?',
    'If you had a free flight tomorrow morning anywhere in India or abroad, where are you landing?',
    'What is the best ₹100 or less you have ever spent?',
    'What hobby did you quit way too early that you want to restart?',
    'Which fictional character matches your real-life energy the most?',
  ],
  SPICY: [
    'Drop an unpopular opinion that would get you instantly roasted in this group.',
    'Who in this room is the worst liar when playing Mafia — and who is genuinely scary good?',
    'What is the most dramatic excuse you have ever used to cancel plans?',
    'Who here would survive last in a zombie apocalypse, and why?',
    'What is a green flag everyone praises that actually annoys you?',
    'If someone in this room suddenly became a billionaire, who would ghost the group first?',
    'What is the pettiest reason you ever held a grudge?',
    'Who in this voice call takes the longest to reply on WhatsApp?',
    'What is a movie everyone calls a masterpiece that you secretly found boring?',
    'Confess one harmless rule you break almost every week.',
  ],
  CHAOS: [
    'Pitch the worst startup idea possible in 15 seconds — everyone rates it out of 10.',
    'If you had to fight 100 duck-sized horses or 1 horse-sized duck with someone in this call, who is your partner?',
    'You have 10 seconds to defend your most embarrassing search history topic (real or fake).',
    'Assign everyone in this room a role in a Bollywood heist movie.',
    'If aliens landed right now and asked to speak to one person from this call, who are we sacrificing?',
    'Make up a fake conspiracy theory about the host and deliver it with a 100% straight face.',
    'Who here is most likely to accidentally start a cult?',
    'You can delete one app from existence forever to cause maximum chaos. Which one goes?',
    'Describe your current life vibe using only a cricket commentary line.',
    'If this room had a reality TV show name, what would Episode 1 be titled?',
  ],
};

// Extracts a valid 11-character YouTube video ID from any youtube.com, youtu.be, shorts, live, or raw ID
export function extractYouTubeVideoId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Direct 11-character YouTube ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(normalized);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0] ?? '';
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host.endsWith('youtube.com')) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

      const parts = url.pathname.split('/').filter(Boolean);
      if (['embed', 'shorts', 'live', 'v'].includes(parts[0] ?? '')) {
        const id = parts[1] ?? '';
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}