import { DuoGameId } from '@nightfall/shared';
import { IDuoGameEngine } from './IDuoGameEngine.js';
import { MindMeldEngine } from './MindMeldEngine.js';
import { PoisonCupEngine } from './PoisonCupEngine.js';
import { FuseRushEngine } from './FuseRushEngine.js';
import { InfinityXOEngine } from './InfinityXOEngine.js';
import { RadarStrikeEngine } from './RadarStrikeEngine.js';

export class DuoRegistry {
  private readonly engines = new Map<DuoGameId, IDuoGameEngine>();

  constructor() {
    this.register(new MindMeldEngine());
    this.register(new PoisonCupEngine());
    this.register(new FuseRushEngine());
    this.register(new InfinityXOEngine());
    this.register(new RadarStrikeEngine());
  }

  register(engine: IDuoGameEngine): void {
    this.engines.set(engine.gameId, engine);
  }

  get(gameId: DuoGameId): IDuoGameEngine | undefined {
    return this.engines.get(gameId);
  }
}