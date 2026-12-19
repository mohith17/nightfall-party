import { randomInt } from 'node:crypto';
import {
  Player,
  RadarBoardView,
  RadarShip,
  RadarShot,
  RadarStrikeView,
} from '@nightfall/shared';
import { IDuoGameEngine, SanitizedDuoState } from './IDuoGameEngine.js';

const GRID_SIZE = 7;

const FLEET_BLUEPRINT: Array<{ id: RadarShip['id']; name: string; size: number }> = [
  { id: 'carrier', name: 'Carrier', size: 4 },
  { id: 'cruiser', name: 'Cruiser', size: 3 },
  { id: 'sub', name: 'Submarine', size: 2 },
];

interface RadarStrikeState {
  playerIds: [string, string];
  playerNames: [string, string];
  phase: 'SETUP' | 'BATTLE' | 'FINISHED';
  ready: [boolean, boolean];
  turnIndex: 0 | 1;
  ships: [RadarShip[], RadarShip[]];
  shotsReceived: [RadarShot[], RadarShot[]];
  lastEvent: string;
  status: 'PLAYING' | 'FINISHED';
  winnerId: string | null;
  headline: string;
}

function computeShipCells(startCell: number, size: number, horizontal: boolean): number[] | null {
  if (!Number.isInteger(startCell) || startCell < 0 || startCell >= GRID_SIZE * GRID_SIZE) {
    return null;
  }
  const r = Math.floor(startCell / GRID_SIZE);
  const c = startCell % GRID_SIZE;
  if (horizontal && c + size > GRID_SIZE) return null;
  if (!horizontal && r + size > GRID_SIZE) return null;

  const cells: number[] = [];
  for (let i = 0; i < size; i++) {
    cells.push(horizontal ? r * GRID_SIZE + (c + i) : (r + i) * GRID_SIZE + c);
  }
  return cells;
}

function generateRandomFleet(): RadarShip[] {
  const occupied = new Set<number>();
  const fleet: RadarShip[] = [];

  for (const spec of FLEET_BLUEPRINT) {
    let placed: number[] | null = null;
    for (let attempt = 0; attempt < 200; attempt++) {
      const horiz = randomInt(0, 2) === 0;
      const cell = randomInt(0, GRID_SIZE * GRID_SIZE);
      const cells = computeShipCells(cell, spec.size, horiz);
      if (cells && cells.every((x) => !occupied.has(x))) {
        placed = cells;
        break;
      }
    }
    const finalCells = placed ?? Array.from({ length: spec.size }, (_, i) => fleet.length * GRID_SIZE + i);
    finalCells.forEach((x) => occupied.add(x));
    fleet.push({ id: spec.id, name: spec.name, size: spec.size, cells: finalCells, sunk: false });
  }
  return fleet;
}

export class RadarStrikeEngine implements IDuoGameEngine<RadarStrikeState> {
  readonly gameId = 'radar-strike' as const;
  readonly title = 'Radar Strike';

  initMatch(players: [Player, Player]): RadarStrikeState {
    return {
      playerIds: [players[0].id, players[1].id],
      playerNames: [players[0].name, players[1].name],
      phase: 'SETUP',
      ready: [false, false],
      turnIndex: 0,
      ships: [generateRandomFleet(), generateRandomFleet()],
      shotsReceived: [[], []],
      lastEvent: 'Deploy your 3 ships (or tap Randomize) and lock Ready!',
      status: 'PLAYING',
      winnerId: null,
      headline: '',
    };
  }

  handleAction(state: RadarStrikeState, playerId: string, rawAction: unknown): boolean {
    if (state.status !== 'PLAYING') return false;
    const seatIdx = state.playerIds.indexOf(playerId);
    if (seatIdx === -1) return false;

    const action = rawAction as {
      type?: string;
      shipId?: RadarShip['id'];
      cell?: number;
      horizontal?: boolean;
    } | null;

    if (state.phase === 'SETUP') {
      if (action?.type === 'RANDOMIZE' && !state.ready[seatIdx]) {
        state.ships[seatIdx] = generateRandomFleet();
        return true;
      }

      if (action?.type === 'PLACE_SHIP' && !state.ready[seatIdx]) {
        const targetShip = state.ships[seatIdx].find((s) => s.id === action.shipId);
        if (!targetShip) return false;
        const cells = computeShipCells(Number(action.cell), targetShip.size, Boolean(action.horizontal));
        if (!cells) return false;

        const others = new Set(
          state.ships[seatIdx]
            .filter((s) => s.id !== targetShip.id)
            .flatMap((s) => s.cells)
        );
        if (cells.some((c) => others.has(c))) return false;

        targetShip.cells = cells;
        return true;
      }

      if (action?.type === 'READY_FLEET') {
        state.ready[seatIdx] = true;
        if (state.ready[0] && state.ready[1]) {
          state.phase = 'BATTLE';
          state.turnIndex = 0;
          state.lastEvent = `🎯 Both fleets deployed! ${state.playerNames[0]} fires first!`;
        } else {
          state.lastEvent = `✅ ${state.playerNames[seatIdx]} locked fleet — waiting for opponent!`;
        }
        return true;
      }
      return false;
    }

    if (state.phase === 'BATTLE' && action?.type === 'FIRE' && seatIdx === state.turnIndex) {
      const cell = Number(action.cell);
      if (!Number.isInteger(cell) || cell < 0 || cell >= GRID_SIZE * GRID_SIZE) return false;

      const enemyIdx: 0 | 1 = seatIdx === 0 ? 1 : 0;
      const enemyShots = state.shotsReceived[enemyIdx];
      if (enemyShots.some((s) => s.cell === cell)) return false;

      const enemyShips = state.ships[enemyIdx];
      const hitShip = enemyShips.find((s) => s.cells.includes(cell));
      const isHit = Boolean(hitShip);
      enemyShots.push({ cell, hit: isHit });

      if (hitShip) {
        const hitSet = new Set(enemyShots.filter((s) => s.hit).map((s) => s.cell));
        if (hitShip.cells.every((c) => hitSet.has(c))) {
          hitShip.sunk = true;
          state.lastEvent = `🔥 ${state.playerNames[seatIdx]} SUNK ${state.playerNames[enemyIdx]}’s ${hitShip.name}! Fire again!`;
        } else {
          state.lastEvent = `💥 DIRECT HIT by ${state.playerNames[seatIdx]}! Bonus shot!`;
        }

        if (enemyShips.every((s) => s.sunk)) {
          state.phase = 'FINISHED';
          state.status = 'FINISHED';
          state.winnerId = state.playerIds[seatIdx];
          state.headline = `🚢 ${state.playerNames[seatIdx]} wiped out the enemy fleet!`;
        }
      } else {
        state.turnIndex = enemyIdx;
        state.lastEvent = `💧 Splash! ${state.playerNames[seatIdx]} missed — ${state.playerNames[enemyIdx]}’s turn!`;
      }
      return true;
    }

    return false;
  }

  sanitizeForViewer(state: RadarStrikeState, viewerId: string): SanitizedDuoState {
    const myIdx = state.playerIds.indexOf(viewerId);
    const revealAll = state.status === 'FINISHED';

    const buildBoard = (idx: 0 | 1): RadarBoardView => {
      const ships = state.ships[idx];
      const canSeeShips = revealAll || myIdx === idx;
      return {
        shotsReceived: state.shotsReceived[idx],
        sunkShips: ships.filter((s) => s.sunk),
        allShips: canSeeShips ? ships : null,
        shipsRemaining: ships.filter((s) => !s.sunk).length,
      };
    };

    const view: RadarStrikeView = {
      gridSize: GRID_SIZE,
      phase: state.phase,
      ready: [state.ready[0], state.ready[1]],
      turnIndex: state.turnIndex,
      boards: [buildBoard(0), buildBoard(1)],
      lastEvent: state.lastEvent,
    };

    // Score = enemy ships sunk (0 to 3)
    const p0Sunk = state.ships[1].filter((s) => s.sunk).length;
    const p1Sunk = state.ships[0].filter((s) => s.sunk).length;

    return {
      status: state.status,
      winnerId: state.winnerId,
      headline: state.headline || undefined,
      scores: [p0Sunk, p1Sunk],
      view,
    };
  }
}