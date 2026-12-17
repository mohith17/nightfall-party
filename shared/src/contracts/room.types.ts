export type ThemeId = 'pastel-cream' | 'burgundy-noir' | 'midnight-slate';
export type ConductorMode = 'SYSTEM' | 'HUMAN';
export type RoomStatus = 'LOBBY' | 'IN_GAME';
export type ChatChannel = 'PUBLIC' | 'MAFIA' | 'DOCTOR' | 'DETECTIVE' | 'GHOST' | 'ADMIN';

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
  isAdmin?: boolean;        // True ONLY after verifying the admin PIN on the server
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
  targetPlayerId?: string;  // Restricts private admin alerts strictly to verified admin
  actionUrl?: string;       // Clickable room invite link rendered inside the chatbox
  actionLabel?: string;
  summonRoomCode?: string;  // Room code that summoned the Dev (enables direct reply)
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
  isPublic: boolean;
  startedInLounge: boolean;
  players: Player[];
  maxPlayers: number;
  mafiaSettings: MafiaSettings;
}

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