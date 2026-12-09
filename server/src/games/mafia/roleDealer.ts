import { MafiaRole } from '@nightfall/shared';
import { MafiaParticipant } from './mafiaState.js';

export function dealMafiaRoles(playerIds: string[]): Record<string, MafiaParticipant> {
  const count = playerIds.length;
  const mafiaCount = count >= 12 ? 4 : count >= 9 ? 3 : count >= 6 ? 2 : 1;

  const deck: MafiaRole[] = [
    ...Array<MafiaRole>(mafiaCount).fill('MAFIA'),
    'DOCTOR',
    'DETECTIVE',
  ];

  while (deck.length < count) {
    deck.push('CIVILIAN');
  }

  // Fisher-Yates unbiased shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  const participants: Record<string, MafiaParticipant> = {};
  playerIds.forEach((id, idx) => {
    participants[id] = { id, role: deck[idx], isAlive: true };
  });
  return participants;
}