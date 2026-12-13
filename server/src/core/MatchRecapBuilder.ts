import { IGameEngine, MatchRecapPayload, Player, RecapPlayerAward } from '@nightfall/shared';

export function buildMatchRecapPayload(
  gameId: string,
  players: Player[],
  engine: IGameEngine,
  gameState: unknown,
  totalSusReceived: Map<string, number>,
  speakingMs: Map<string, number>
): MatchRecapPayload {
  let rawHeadline: string | null = null;

  const rawPlayers = players.map((p) => {
    const view = engine.sanitizeForPlayer(gameState, p.id) as {
      myRole?: string;
      myTeam?: string;
      isAlive?: boolean;
      winner?: string | null;
      headline?: string | null;
    } | null;

    if (view?.headline) rawHeadline = view.headline;

    return {
      playerId: p.id,
      playerName: p.name,
      role: view?.myRole ?? view?.myTeam ?? 'PLAYER',
      isAlive: view?.isAlive ?? true,
      winner: view?.winner ?? null,
      susCount: totalSusReceived.get(p.id) ?? 0,
      speakingSeconds: Math.round((speakingMs.get(p.id) ?? 0) / 1000),
    };
  });

  const topYapper = [...rawPlayers].sort((a, b) => b.speakingSeconds - a.speakingSeconds)[0];
  const topSus = [...rawPlayers].sort((a, b) => b.susCount - a.susCount)[0];
  const jesterWon = rawPlayers.some((p) => p.winner === 'JESTER');

  const awards: RecapPlayerAward[] = rawPlayers.map((rp) => {
    let awardTitle = 'Squad Member';
    let awardBadge = '✨';

    if (rp.role === 'CONDUCTOR') {
      awardTitle = 'Game Master';
      awardBadge = '👑';
    } else if (rp.role === 'JESTER' && jesterWon) {
      awardTitle = 'Chaos Clown';
      awardBadge = '🃏';
    } else if (rp.role === 'ORACLE') {
      awardTitle = 'All-Seeing Oracle';
      awardBadge = '🔮';
    } else if (rp.role === 'ASSASSIN') {
      awardTitle = 'Shadow Blade';
      awardBadge = '🗡️';
    } else if (rp.role === 'MR_WHITE') {
      awardTitle = 'Master Bluffer';
      awardBadge = '🤍';
    } else if (rp.role === 'UNDERCOVER') {
      awardTitle = 'Double Agent';
      awardBadge = '🕵️';
    } else if (rp.role === 'MAFIA' && rp.isAlive) {
      awardTitle = 'Master Gaslighter';
      awardBadge = '🎭';
    } else if (topYapper && topYapper.playerId === rp.playerId && rp.speakingSeconds >= 5) {
      awardTitle = 'Certified Yapper';
      awardBadge = '🎙️';
    } else if (topSus && topSus.playerId === rp.playerId && rp.susCount >= 2) {
      awardTitle = 'Public Enemy #1';
      awardBadge = '👀';
    } else if (rp.role === 'DOCTOR' && rp.isAlive) {
      awardTitle = 'Guardian Angel';
      awardBadge = '🩺';
    } else if (rp.role === 'DETECTIVE') {
      awardTitle = 'Sherlock Vibes';
      awardBadge = '🔍';
    } else if (!rp.isAlive) {
      awardTitle = 'Fallen Hero';
      awardBadge = '💀';
    } else {
      awardTitle = 'Clutch MVP';
      awardBadge = '🏆';
    }

    return {
      playerId: rp.playerId,
      playerName: rp.playerName,
      role: rp.role,
      isAlive: rp.isAlive,
      awardTitle,
      awardBadge,
      susCount: rp.susCount,
      speakingSeconds: rp.speakingSeconds,
    };
  });

  let headline = rawHeadline ?? 'Match Complete!';
  if (gameId === 'mafia') {
    const mafiaAlive = rawPlayers.some((p) => p.role === 'MAFIA' && p.isAlive);
    headline = jesterWon
      ? '🃏 The Jester Tricked Everyone!'
      : mafiaAlive
        ? 'Mafia Controlled the Night!'
        : 'Town Unmasked the Syndicate!';
  }

  return { headline, players: awards };
}