// Types for the "Talk to Dev" WhatsApp summon & Gmail feedback system

export type FeedbackCategory = 'BUG' | 'IDEA' | 'ROAST';

export interface DevSummonPayload {
  roomCode?: string;
  gameId?: string;
  senderName: string;
  note: string;
}

export interface DevFeedbackPayload {
  category: FeedbackCategory;
  senderName: string;
  contact?: string; // Optional email/Instagram handle if they want a reply
  message: string;
  // Silently captured client telemetry so bugs are easy to reproduce
  debugContext?: {
    roomCode?: string;
    gameId?: string;
    phase?: string;
    viewport?: string;
    userAgent?: string;
  };
}

export interface DevActionResponse {
  ok: boolean;
  message: string;
}