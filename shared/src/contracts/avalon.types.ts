export type AvalonRole = 'LOYALIST' | 'ORACLE' | 'SABOTEUR' | 'ASSASSIN';

export type AvalonPhase =
  | 'ROLE_REVEAL'
  | 'TEAM_PROPOSAL'
  | 'TEAM_VOTE'
  | 'MISSION_ACTION'
  | 'MISSION_REVEAL'
  | 'ASSASSIN_SHOT'
  | 'GAME_OVER';

export type AvalonWinner = 'LOYALISTS' | 'SABOTEURS' | null;

export type AvalonAction =
  | { type: 'TOGGLE_NOMINEE'; targetId: string }
  | { type: 'SUBMIT_TEAM' }
  | { type: 'VOTE_TEAM'; approve: boolean }
  | { type: 'PLAY_MISSION_CARD'; success: boolean }
  | { type: 'ASSASSIN_GUESS'; targetId: string };

export interface AvalonMissionRecord {
  missionNumber: number;
  requiredSize: number;
  requiresTwoFails: boolean;
  status: 'PENDING' | 'ACTIVE' | 'SUCCESS' | 'SABOTAGED';
  sabotageCount: number | null;
}

export interface AvalonPlayerView {
  id: string;
  role: AvalonRole | 'UNKNOWN';
  hasVotedTeam: boolean;
  lastVoteApprove: boolean | null;
  onMissionTeam: boolean;
  hasPlayedMission: boolean;
}

export interface AvalonClientView {
  phase: AvalonPhase;
  missionNumber: number;
  rejectedProposalStreak: number;
  leaderId: string;
  requiredTeamSize: number;
  proposedTeamIds: string[];
  myRole: AvalonRole | 'CONDUCTOR';
  knownEvilIds: string[];
  players: AvalonPlayerView[];
  myTeamVote: boolean | null;
  myMissionCard: boolean | null;
  missions: AvalonMissionRecord[];
  loyalistScore: number;
  saboteurScore: number;
  headline: string | null;
  assassinId: string | null;
  assassinTargetId: string | null;
  winner: AvalonWinner;
}