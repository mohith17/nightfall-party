import { randomInt } from 'node:crypto';

export const SPECTRUM_CARDS: [string, string][] = [
  ['Overrated', 'Underrated'],
  ['Harmless', 'Menacing'],
  ['Street Food', 'Fine Dining'],
  ['Gully Cricket', 'World Cup Final'],
  ['Cold Take', 'Spicy Hot Take'],
  ['Guilty Pleasure', 'Masterpiece'],
  ['Useless Superpower', 'God-Tier Power'],
  ['Total Scam', 'Worth Every Rupee'],
  ['Introvert Heaven', 'Extrovert Heaven'],
  ['Chaotic', 'Organized'],
  ['Bad First Date', 'Dream First Date'],
  ['Forgotten Fast', 'Core Memory'],
  ['Needs Ketchup', 'Ruined by Ketchup'],
  ['Easy to Fake', 'Impossible to Fake'],
  ['10 AM Energy', '3 AM Energy'],
  ['Boring Chore', 'Weirdly Satisfying'],
  ['Cheap', 'Luxury'],
  ['Looks Heavy', 'Actually Heavy'],
  ['Smells Terrible', 'Smells Amazing'],
  ['Movie Villain', 'Misunderstood Hero'],
  ['Red Flag', 'Green Flag'],
  ['Main Character', 'NPC'],
  ['Snack', 'Full Meal'],
  ['Kids Love It', 'Adults Love It'],
  ['Happens Once', 'Happens Every Day'],
  ['Safe Bet', 'Pure Gamble'],
  ['Quiet', 'Deafening'],
  ['Old School', 'Futuristic'],
  ['Bad Excuse', 'Unbeatable Excuse'],
  ['Fragile', 'Indestructible'],
  ['Normal Pet', 'Call Forest Dept'],
  ['Low Effort', 'Try-Hard'],
  ['Mildly Annoying', 'Instant Rage'],
  ['Temp Trend', 'Timeless Classic'],
  ['Easy to Lose', 'Impossible to Lose'],
  ['Terrible Gift', 'Best Gift Ever'],
  ['Slow', 'Blink and Miss It'],
  ['Legal But Feels Illegal', 'Illegal But Feels Legal'],
  ['Dry', 'Soggy'],
  ['Mainstream', 'Underground'],
];

export function pickSpectrumCard(): { leftLabel: string; rightLabel: string; targetCenter: number } {
  const pair = SPECTRUM_CARDS[randomInt(0, SPECTRUM_CARDS.length)];
  // Keep bullseye center between 8 and 92 so Left and Right bets always have room
  const targetCenter = randomInt(8, 93);
  return {
    leftLabel: pair[0],
    rightLabel: pair[1],
    targetCenter,
  };
}