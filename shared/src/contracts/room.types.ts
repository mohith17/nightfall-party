export type ThemeId = 'pastel-cream' | 'burgundy-noir' | 'midnight-slate';
export type ConductorMode = 'SYSTEM' | 'HUMAN';
export type RoomStatus = 'LOBBY' | 'IN_GAME';
export type ChatChannel = 'PUBLIC' | 'MAFIA' | 'DOCTOR' | 'DETECTIVE' | 'GHOST';

export type VoiceHealthStatus =
  | 'HEALTHY'
  | 'CONNECTING'
  | 'MIC_BLOCKED'
  | 'MIC_BUSY'
  | 'NO_MIC'
  | 'AUTOPLAY_BLOCKED'
  | 'SFU_FAILED';

export interface MafiaSettings {
  mafiaCount: number;
  doctorCount: number;
  detectiveCount: number;
  debateSeconds: 60 | 90 | 120;
  nightSeconds: 15 | 25 | 35;
}

export interface Player {
  id: string;
  name: string;
  avatarSeed: string;
  isHost: boolean;
  isConductor: boolean;
  isConnected: boolean;
  isMuted: boolean;
  inWaitingLounge?: boolean;
  readyInLobby?: boolean;
  voiceHealth?: VoiceHealthStatus;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  channel: ChatChannel;
  timestamp: number;
  edited?: boolean;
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
  status: RoomStatus;
  isPublic: boolean;        // If true, appears on /hub Live Lounges
  startedInLounge: boolean; // True when created via "Go to Lounge"
  players: Player[];
  maxPlayers: number;
  mafiaSettings: MafiaSettings;
}

// Public-safe summary shown on the /hub directory (never leaks secret game state)
export interface PublicRoomSummary {
  code: string;
  gameId: string;
  status: RoomStatus;
  startedInLounge: boolean;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  theme: ThemeId;
}