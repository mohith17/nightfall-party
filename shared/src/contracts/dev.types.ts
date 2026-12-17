// Types for Talk-to-Dev summon alerts, admin in-app pings, and Gmail feedback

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
  contact?: string;
  message: string;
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

// Delivered in real time to verified admin ("mohh") when they are online
export interface AdminSummonAlert {
  id: string;
  fromName: string;
  roomCode: string;
  gameId: string;
  note: string;
  joinUrl: string;
  timestamp: number;
}