import { randomInt } from 'node:crypto';
import { MafiaRole, MafiaSettings } from '@nightfall/shared';
import { MafiaParticipant } from './mafiaState.js';

export function dealMafiaRoles(
  playerIds: string[],
  settings?: MafiaSettings,
  playerNames: Record<string, string> = {}
): Record<string, MafiaParticipant> {
  const count = playerIds.length;
  const mafiaCount = settings?.mafiaCount ?? (count >= 12 ? 4 : count >= 9 ? 3 : count >= 6 ? 2 : 1);
  const doctorCount = settings?.doctorCount ?? 1;
  const detectiveCount = settings?.detectiveCount ?? 1;

  if (mafiaCount < 1) throw new Error('At least 1 Mafia is required');
  if (mafiaCount + doctorCount + detectiveCount > count) {
    throw new Error(`Too many special roles (${mafiaCount + doctorCount + detectiveCount}) for ${count} players`);
  }
  if (mafiaCount >= count - mafiaCount) {
    throw new Error('Mafia count must be less than Town count at game start');
  }

  const deck: MafiaRole[] = [
    ...Array<MafiaRole>(mafiaCount).fill('MAFIA'),
    ...Array<MafiaRole>(doctorCount).fill('DOCTOR'),
    ...Array<MafiaRole>(detectiveCount).fill('DETECTIVE'),
  ];
  while (deck.length < count) deck.push('CIVILIAN');

  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  const participants: Record<string, MafiaParticipant> = {};
  playerIds.forEach((id, idx) => {
    participants[id] = {
      id,
      name: playerNames[id] || `Player ${idx + 1}`,
      role: deck[idx],
      isAlive: true,
      leftGame: false,
    };
  });
  return participants;
}