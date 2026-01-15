/**
 * Admin Service - Manages system phase, voting control, and lottery state
 */
import { redis } from '../config/redis';
import { logger } from '../utils/logger';
import type {
  AdminState,
  SystemPhase,
  VotingControlPayload,
  LotteryControlPayload,
  EmergencyResetPayload,
  MusicControlPayload,
  LotteryRound,
  LotteryWinner,
} from '@gala/shared/types';
import { INITIAL_ADMIN_STATE, PRIZE_CONFIG } from '@gala/shared/types';

const ADMIN_STATE_KEY = 'gala:admin:state';

class AdminService {
  private state: AdminState;

  constructor() {
    this.state = { ...INITIAL_ADMIN_STATE };
  }

  /**
   * Initialize admin state from Redis or use default
   */
  async initialize(): Promise<void> {
    try {
      const savedState = await redis.get(ADMIN_STATE_KEY);
      if (savedState) {
        this.state = JSON.parse(savedState);
        logger.info('Admin state restored from Redis');
      } else {
        await this.saveState();
        logger.info('Admin state initialized with defaults');
      }
    } catch (error) {
      logger.error({ error }, 'Failed to initialize admin state');
    }
  }

  /**
   * Save current state to Redis
   */
  private async saveState(): Promise<void> {
    this.state.lastUpdated = Date.now();
    await redis.set(ADMIN_STATE_KEY, JSON.stringify(this.state));
  }

  /**
   * Get current admin state
   */
  getState(): AdminState {
    return { ...this.state };
  }

  /**
   * Check if voting is currently open
   */
  isVotingOpen(): boolean {
    return this.state.voting.subPhase === 'OPEN';
  }

  /**
   * Get voting status for error messages
   */
  getVotingStatus(): { isOpen: boolean; reason: string } {
    const subPhase = this.state.voting.subPhase;
    if (subPhase === 'OPEN') {
      return { isOpen: true, reason: '' };
    } else if (subPhase === 'PAUSED') {
      return { isOpen: false, reason: '投票已暂停' };
    } else {
      return { isOpen: false, reason: '投票通道已关闭' };
    }
  }

  /**
   * Change system phase
   */
  async setPhase(phase: SystemPhase): Promise<{ success: boolean; message?: string }> {
    try {
      this.state.systemPhase = phase;
      await this.saveState();
      logger.info({ phase }, 'System phase changed');
      return { success: true };
    } catch (error) {
      logger.error({ error, phase }, 'Failed to change phase');
      return { success: false, message: 'Failed to change phase' };
    }
  }

  /**
   * Control voting state
   */
  async controlVoting(action: VotingControlPayload['action']): Promise<{ success: boolean; message?: string }> {
    try {
      switch (action) {
        case 'open':
          if (this.state.voting.subPhase === 'OPEN') {
            return { success: false, message: 'Voting is already open' };
          }
          this.state.voting.subPhase = 'OPEN';
          this.state.voting.openedAt = Date.now();
          break;
        case 'close':
          if (this.state.voting.subPhase === 'CLOSED') {
            return { success: false, message: 'Voting is already closed' };
          }
          this.state.voting.subPhase = 'CLOSED';
          this.state.voting.closedAt = Date.now();
          break;
        case 'pause':
          if (this.state.voting.subPhase !== 'OPEN') {
            return { success: false, message: 'Voting is not open' };
          }
          this.state.voting.subPhase = 'PAUSED';
          break;
        case 'resume':
          if (this.state.voting.subPhase !== 'PAUSED') {
            return { success: false, message: 'Voting is not paused' };
          }
          this.state.voting.subPhase = 'OPEN';
          break;
      }
      await this.saveState();
      logger.info({ action, subPhase: this.state.voting.subPhase }, 'Voting control action');
      return { success: true };
    } catch (error) {
      logger.error({ error, action }, 'Failed to control voting');
      return { success: false, message: 'Failed to control voting' };
    }
  }

  /**
   * Control lottery state machine
   */
  async controlLottery(
    action: LotteryControlPayload['action'],
    round?: LotteryRound
  ): Promise<{ success: boolean; message?: string; data?: { winners?: LotteryWinner[] } }> {
    try {
      switch (action) {
        case 'start_galaxy':
          if (this.state.lottery.subPhase !== 'IDLE') {
            return { success: false, message: 'Lottery is not in IDLE state' };
          }
          this.state.lottery.subPhase = 'GALAXY';
          this.state.lottery.startedAt = Date.now();
          break;

        case 'start_storm':
          if (this.state.lottery.subPhase !== 'GALAXY') {
            return { success: false, message: 'Must be in GALAXY state to start storm' };
          }
          this.state.lottery.subPhase = 'STORM';
          this.state.lottery.stormStartedAt = Date.now();
          break;

        case 'stop_reveal':
          if (this.state.lottery.subPhase !== 'STORM') {
            return { success: false, message: 'Must be in STORM state to reveal' };
          }
          // Pick random winners (simplified - in production would use database)
          const winners = this.pickRandomWinners();
          this.state.lottery.subPhase = 'REVEAL';
          this.state.lottery.currentWinners = winners;
          // After reveal animation, set to COMPLETE
          setTimeout(() => {
            this.state.lottery.subPhase = 'COMPLETE';
            this.saveState();
          }, 3000);
          await this.saveState();
          return { success: true, data: { winners } };

        case 'next_round':
          if (this.state.lottery.subPhase !== 'COMPLETE') {
            return { success: false, message: 'Current round not complete' };
          }
          if (this.state.lottery.round >= 4) {
            return { success: false, message: 'Already at final round' };
          }
          const nextRound = (this.state.lottery.round + 1) as LotteryRound;
          const prizeConfig = PRIZE_CONFIG.find(p => p.round === nextRound);
          this.state.lottery.round = nextRound;
          this.state.lottery.subPhase = 'IDLE';
          this.state.lottery.currentWinners = [];
          this.state.lottery.stormStartedAt = undefined;
          if (prizeConfig) {
            this.state.lottery.prizeLevel = prizeConfig.level;
            this.state.lottery.prizeName = prizeConfig.name;
            this.state.lottery.winnerCount = prizeConfig.winnerCount;
          }
          break;

        case 'reset':
          this.state.lottery = {
            round: 1,
            subPhase: 'IDLE',
            prizeLevel: '特等奖',
            prizeName: 'iPhone 16 Pro Max',
            winnerCount: 1,
            currentWinners: [],
          };
          break;
      }
      await this.saveState();
      logger.info({ action, lotteryState: this.state.lottery }, 'Lottery control action');
      return { success: true };
    } catch (error) {
      logger.error({ error, action }, 'Failed to control lottery');
      return { success: false, message: 'Failed to control lottery' };
    }
  }

  /**
   * Pick random winners (simplified implementation)
   */
  private pickRandomWinners(): LotteryWinner[] {
    const prizeConfig = PRIZE_CONFIG.find(p => p.round === this.state.lottery.round);
    const count = prizeConfig?.winnerCount || 1;
    
    // Demo winners for testing
    const demoNames = [
      { id: 'w1', name: '张明', department: '技术部' },
      { id: 'w2', name: '李华', department: '市场部' },
      { id: 'w3', name: '王强', department: '产品部' },
      { id: 'w4', name: '赵丽', department: '设计部' },
      { id: 'w5', name: '刘伟', department: '运营部' },
      { id: 'w6', name: '陈晨', department: '财务部' },
      { id: 'w7', name: '周杰', department: '人事部' },
      { id: 'w8', name: '吴欣', department: '销售部' },
      { id: 'w9', name: '郑雪', department: '技术部' },
      { id: 'w10', name: '孙浩', department: '市场部' },
    ];
    
    // Shuffle and pick
    const shuffled = [...demoNames].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }

  /**
   * Emergency reset
   */
  async emergencyReset(
    scope: EmergencyResetPayload['scope'],
    confirmCode: string
  ): Promise<{ success: boolean; message?: string }> {
    if (confirmCode !== 'RESET') {
      return { success: false, message: 'Invalid confirmation code' };
    }

    try {
      if (scope === 'all' || scope === 'voting') {
        this.state.voting = {
          subPhase: 'CLOSED',
          totalVotes: 0,
        };
        // Clear voting data in Redis
        await redis.del('gala:votes:*');
      }

      if (scope === 'all' || scope === 'lottery') {
        this.state.lottery = {
          round: 1,
          subPhase: 'IDLE',
          prizeLevel: '特等奖',
          prizeName: 'iPhone 16 Pro Max',
          winnerCount: 1,
          currentWinners: [],
        };
      }

      if (scope === 'all') {
        this.state.systemPhase = 'IDLE';
        this.state.music = {
          isPlaying: false,
          track: 'none',
          volume: 0.7,
        };
      }

      await this.saveState();
      logger.warn({ scope }, 'Emergency reset executed');
      return { success: true };
    } catch (error) {
      logger.error({ error, scope }, 'Failed to execute emergency reset');
      return { success: false, message: 'Failed to execute emergency reset' };
    }
  }

  /**
   * Control music
   */
  async controlMusic(
    action: MusicControlPayload['action'],
    track?: MusicControlPayload['track']
  ): Promise<{ success: boolean; message?: string }> {
    try {
      switch (action) {
        case 'play':
          this.state.music.isPlaying = true;
          if (track) this.state.music.track = track;
          break;
        case 'stop':
          this.state.music.isPlaying = false;
          break;
        case 'change_track':
          if (track) this.state.music.track = track;
          break;
      }
      await this.saveState();
      logger.info({ action, musicState: this.state.music }, 'Music control action');
      return { success: true };
    } catch (error) {
      logger.error({ error, action }, 'Failed to control music');
      return { success: false, message: 'Failed to control music' };
    }
  }

  /**
   * Update total vote count
   */
  async updateTotalVotes(count: number): Promise<void> {
    this.state.voting.totalVotes = count;
    await this.saveState();
  }
}

export const adminService = new AdminService();
