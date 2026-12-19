import { DuoGameId } from '@nightfall/shared';

export interface DuoGameMeta {
  id: DuoGameId;
  title: string;
  emoji: string;
  vibe: string;
  desc: string;
  available: boolean;
}

export const DUO_GAMES: DuoGameMeta[] = [
  {
    id: 'mind-meld',
    title: 'Mind Meld',
    emoji: '🧠',
    vibe: 'CO-OP TELEPATHY',
    desc: 'Secretly type a word and bridge the gap until both of you lock the exact same word.',
    available: true,
  },
  {
    id: 'poison-cup',
    title: 'Poison Cup',
    emoji: '☠️',
    vibe: '1V1 BLUFFING',
    desc: 'Secretly poison 1 of 3 chalices, bluff on live voice & cams, first to 3 points wins.',
    available: true,
  },
  {
    id: 'fuse-rush',
    title: 'Fuse Rush',
    emoji: '💣',
    vibe: 'WORD BOMB',
    desc: 'Ticking bomb speeds up every turn — type a valid prompt word before it blows!',
    available: true,
  },
  {
    id: 'infinity-xo',
    title: 'Infinity X/O',
    emoji: '♾️',
    vibe: 'ZERO DRAWS',
    desc: 'Only 3 marks stay on the board — your 4th erases your oldest. Pure traps, first to 2.',
    available: true,
  },
  {
    id: 'radar-strike',
    title: 'Radar Strike',
    emoji: '🚢',
    vibe: '7×7 SONAR',
    desc: 'Hide 3 ships on a neon sonar grid and hunt your friend’s fleet. Hit = bonus shot!',
    available: true,
  },
];

export function getDuoMeta(gameId: DuoGameId): DuoGameMeta {
  return DUO_GAMES.find((g) => g.id === gameId) ?? DUO_GAMES[0];
}