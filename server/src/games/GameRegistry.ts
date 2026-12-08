import { IGameEngine } from '@nightfall/shared';

export class GameRegistry {
  private readonly engines = new Map<string, IGameEngine>();

  register(engine: IGameEngine): void {
    this.engines.set(engine.gameId, engine);
  }

  get(gameId: string): IGameEngine {
    const engine = this.engines.get(gameId);
    if (!engine) throw new Error(`Unknown game engine: ${gameId}`);
    return engine;
  }
}