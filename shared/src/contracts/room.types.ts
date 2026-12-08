export type ConductorMode = 'SYSTEM' | 'HUMAN';
export type ThemeId = 'pastel-cream' | 'burgundy-noir' | 'midnight-velvet';

export interface Player {
  id: string;
  name: string;
  avatarSeed: string;
  isHost: boolean;
  isConductor: boolean;
  isConnected: boolean;
  isMuted: boolean;
}

export interface RoomState {
  code: string;
  gameId: string;
  theme: ThemeId;
  conductorMode: ConductorMode;
  status: 'LOBBY' | 'IN_GAME' | 'ENDED';
  players: Player[];
  maxPlayers: number;
}