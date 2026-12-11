// export interface IceServerConfig {
//   urls: string | string[];
//   username?: string;
//   credential?: string;
// }

// export interface SfuSessionDescription {
//   type: 'offer' | 'answer';
//   sdp: string;
// }

// export interface VoiceInitResponse {
//   ok: boolean;
//   sessionId?: string;
//   iceServers?: IceServerConfig[];
//   error?: string;
// }

// export interface VoiceSyncResponse {
//   ok: boolean;
//   requiresRenegotiation?: boolean;
//   sessionDescription?: SfuSessionDescription;
//   allowedSpeakerIds?: string[];
//   error?: string;
// }

// export interface VoiceSignalPayload {
//   targetId: string;
//   description?: { type: 'offer' | 'answer'; sdp: string };
//   candidate?: Record<string, unknown>;
// }

// export interface IncomingVoiceSignal {
//   fromId: string;
//   description?: { type: 'offer' | 'answer'; sdp: string };
//   candidate?: Record<string, unknown>;
// }

export interface LiveKitTokenResponse {
  ok: boolean;
  url?: string;
  token?: string;
  error?: string;
}