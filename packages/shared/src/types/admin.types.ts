// Admin Control Panel Types - State Machine & Control Events

// ============================================================================
// System Phase State Machine
// ============================================================================

export type SystemPhase = 'IDLE' | 'VOTING' | 'LOTTERY' | 'RESULTS';

export type VotingSubPhase = 'CLOSED' | 'OPEN' | 'PAUSED';

export type LotterySubPhase =
  | 'IDLE'           // Waiting to start
  | 'GALAXY'         // Showing participants
  | 'STORM'          // Rolling animation
  | 'REVEAL'         // Revealing winners
  | 'COMPLETE';      // Winners displayed

export type LotteryRound = 1 | 2 | 3 | 4;

// ============================================================================
// Admin State
// ============================================================================

export interface AdminState {
  systemPhase: SystemPhase;
  voting: VotingState;
  lottery: LotteryState;
  music: MusicState;
  lastUpdated: number;
}

export interface VotingState {
  subPhase: VotingSubPhase;
  openedAt?: number;
  closedAt?: number;
  totalVotes: number;
}

export interface LotteryState {
  round: LotteryRound;
  subPhase: LotterySubPhase;
  prizeLevel: string;
  prizeName: string;
  winnerCount: number;
  currentWinners: LotteryWinner[];
  startedAt?: number;
  stormStartedAt?: number;  // For safety delay calculation
}

export interface LotteryWinner {
  id: string;
  name: string;
  department: string;
}

export interface MusicState {
  isPlaying: boolean;
  track: 'bgm' | 'lottery' | 'fanfare' | 'none';
  volume: number;
}

// ============================================================================
// Admin Control Payloads
// ============================================================================

export interface PhaseChangePayload {
  phase: SystemPhase;
  timestamp: number;
}

export interface VotingControlPayload {
  action: 'open' | 'close' | 'pause' | 'resume';
  timestamp: number;
}

export interface LotteryControlPayload {
  action: 'start_galaxy' | 'start_storm' | 'stop_reveal' | 'next_round' | 'reset';
  round?: LotteryRound;
  winnerIds?: string[];  // For reveal action
  timestamp: number;
}

export interface EmergencyResetPayload {
  scope: 'all' | 'voting' | 'lottery';
  confirmCode: string;  // Safety: require confirmation code
  timestamp: number;
}

export interface MusicControlPayload {
  action: 'play' | 'stop' | 'change_track';
  track?: MusicState['track'];
  volume?: number;
}

export interface AdminStateSyncPayload {
  state: AdminState;
  requestedBy?: string;
}

// ============================================================================
// Prize Configuration
// ============================================================================

export interface PrizeConfig {
  round: LotteryRound;
  level: string;
  name: string;
  winnerCount: number;
  zodiacFilter?: string;  // Round 4: 'horse'
}

export const PRIZE_CONFIG: PrizeConfig[] = [
  { round: 1, level: '特等奖', name: 'iPhone 16 Pro Max', winnerCount: 1 },
  { round: 2, level: '一等奖', name: 'iPad Pro', winnerCount: 3 },
  { round: 3, level: '二等奖', name: 'AirPods Pro', winnerCount: 5 },
  { round: 4, level: '三等奖', name: '京东卡 500元', winnerCount: 10, zodiacFilter: 'horse' },
];

// ============================================================================
// Initial State
// ============================================================================

export const INITIAL_ADMIN_STATE: AdminState = {
  systemPhase: 'IDLE',
  voting: {
    subPhase: 'CLOSED',
    totalVotes: 0,
  },
  lottery: {
    round: 1,
    subPhase: 'IDLE',
    prizeLevel: '特等奖',
    prizeName: 'iPhone 16 Pro Max',
    winnerCount: 1,
    currentWinners: [],
  },
  music: {
    isPlaying: false,
    track: 'none',
    volume: 0.7,
  },
  lastUpdated: Date.now(),
};
