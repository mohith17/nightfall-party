export type ConductorMode = 'SYSTEM' | 'HUMAN';
export type ThemeId = 'pastel-cream' | 'burgundy-noir' | 'midnight-velvet';
export type ChatChannel = 'PUBLIC' | 'MAFIA' | 'GHOST';

export interface MafiaSettings {
  mafiaCount: number;
  doctorCount: number;
  detectiveCount: number;
  debateSeconds: 60 | 90 | 120;
}

export interface Player {
  id: string; // Persistent sessionToken so browser refresh keeps your seat & role
  name: string;
  avatarSeed: string;
  isHost: boolean;
  isConductor: boolean;
  isConnected: boolean;
  isMuted: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  channel: ChatChannel;
  timestamp: number;
}

export interface RoomPoll {
  id: string;
  kind: 'KICK' | 'CUSTOM';
  question: string;
  targetPlayerId?: string;
  options: string[];
  votes: Record<string, number>;
  createdBy: string;
  expiresAt: number;
  resolved: boolean;
  resultText?: string;
}

export interface RoomState {
  code: string;
  gameId: string;
  theme: ThemeId;
  conductorMode: ConductorMode;
  status: 'LOBBY' | 'IN_GAME' | 'ENDED';
  players: Player[];
  maxPlayers: number;
  mafiaSettings: MafiaSettings;
}