/**
 * Admin Service - Manages system phase, voting control, and lottery state
 */
import { EventEmitter } from 'events';
import { redis } from '../config/redis';
import { logger } from '../utils/logger';
import { prizeConfigService } from './prize-config.service';
import { programConfigService } from './program-config.service';
import { participantService } from './participant.service';
import type {
  AdminState,
  SystemPhase,
  VotingControlPayload,
  LotteryControlPayload,
  EmergencyResetPayload,
  MusicControlPayload,
  LotteryRound,
  LotteryWinner,
  VotingProgram,
  VoteStamp,
} from '@gala/shared/types';
import { INITIAL_ADMIN_STATE, PRIZE_CONFIG } from '@gala/shared/types';
import { VOTE_KEYS, TICKET_TYPES } from '@gala/shared/constants';

const ADMIN_STATE_KEY = 'gala:admin:state';

class AdminService extends EventEmitter {
  private state: AdminState;

  constructor() {
    super();
    this.state = { ...INITIAL_ADMIN_STATE };
  }

  /**
   * Initialize admin state from Redis or use default
   */
  async initialize(): Promise<void> {
    try {
      const savedState = await redis.get(ADMIN_STATE_KEY);
      if (savedState) {
        const parsed = JSON.parse(savedState);
        const configPrograms = programConfigService.getVotingPrograms();
        const savedPrograms = (parsed?.voting?.programs || []) as VotingProgram[];
        const mergedPrograms = configPrograms.map((program) => {
          const saved = savedPrograms.find(p => p.id === program.id);
          return {
            ...program,
            status: saved?.status ?? program.status,
            votes: saved?.votes ?? 0,
            stamps: saved?.stamps ?? [],
          };
        });
        // Deep merge to ensure new fields have defaults
        this.state = {
          ...INITIAL_ADMIN_STATE,
          ...parsed,
          voting: {
            ...INITIAL_ADMIN_STATE.voting,
            ...parsed.voting,
            // 始终从配置服务加载最新的 programs 和 awards
            programs: mergedPrograms,
            awards: programConfigService.getAwards(),
          },
          lottery: {
            ...INITIAL_ADMIN_STATE.lottery,
            ...parsed.lottery,
          },
          music: {
            ...INITIAL_ADMIN_STATE.music,
            ...parsed.music,
          },
        };
        logger.info('Admin state restored from Redis (merged with defaults)');
      } else {
        const programSettings = programConfigService.getSettings();
        this.state = {
          ...INITIAL_ADMIN_STATE,
          voting: {
            ...INITIAL_ADMIN_STATE.voting,
            programs: programConfigService.getVotingPrograms(),
            awards: programConfigService.getAwards(),
            allowLateCatch: programSettings.allowLateCatch,
          },
        };
        await this.saveState();
        logger.info('Admin state initialized with defaults');
      }

      // Sync actual vote counts from Redis (VotingEngine is source of truth)
      await this.syncVotesFromRedis();


      // 从配置文件刷新当前轮次的奖项信息
      await this.refreshPrizeFromConfig();
    } catch (error) {
      logger.error({ error }, 'Failed to initialize admin state');
    }
  }

  /**
   * Refresh lottery prize info from config file
   */
  async refreshPrizeFromConfig(): Promise<void> {
    try {
      const prizes = prizeConfigService.getPrizes();
      const currentPrize = prizes.find(p => p.round === this.state.lottery.round);
      if (currentPrize) {
        this.state.lottery.prizeLevel = currentPrize.level;
        this.state.lottery.prizeName = currentPrize.name;
        this.state.lottery.winnerCount = currentPrize.winnerCount;
        await this.saveState();
        logger.info({
          round: this.state.lottery.round,
          level: currentPrize.level,
          name: currentPrize.name
        }, 'Prize config refreshed from config file');
      }
    } catch (error) {
      logger.error({ error }, 'Failed to refresh prize config');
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

  // ============================================================================
  // Program Voting Control
  // ============================================================================

  /**
   * Start voting for a specific program by ID
   */
  async startProgramVoting(programId: string): Promise<{ success: boolean; message?: string }> {
    try {
      const programs = this.state.voting.programs;
      const targetProgram = programs.find(p => p.id === programId);

      if (!targetProgram) {
        return { success: false, message: 'Program not found' };
      }

      // Mark previous current program as completed
      if (this.state.voting.currentProgramId) {
        const prevProgram = programs.find(p => p.id === this.state.voting.currentProgramId);
        if (prevProgram && prevProgram.status === 'voting') {
          prevProgram.status = 'completed';
        }
      }

      // Set new current program
      targetProgram.status = 'voting';
      this.state.voting.currentProgramId = programId;
      this.state.voting.currentProgramIndex = programs.indexOf(targetProgram);
      this.state.voting.votingStartedAt = Date.now();

      await this.saveState();
      logger.info({ programId, programName: targetProgram.name }, 'Program voting started');
      return { success: true };
    } catch (error) {
      logger.error({ error, programId }, 'Failed to start program voting');
      return { success: false, message: 'Failed to start program voting' };
    }
  }

  /**
   * Move to next program in order
   */
  async nextProgram(): Promise<{ success: boolean; message?: string; programId?: string }> {
    try {
      const programs = this.state.voting.programs;

      // Find next pending program
      const nextProgram = programs.find(p => p.status === 'pending');

      if (!nextProgram) {
        return { success: false, message: 'No more programs to vote' };
      }

      const result = await this.startProgramVoting(nextProgram.id);
      if (result.success) {
        return { success: true, programId: nextProgram.id };
      }
      return result;
    } catch (error) {
      logger.error({ error }, 'Failed to move to next program');
      return { success: false, message: 'Failed to move to next program' };
    }
  }

  /**
   * Reorder programs (only pending ones can be reordered)
   */
  async reorderPrograms(programIds: string[]): Promise<{ success: boolean; message?: string }> {
    try {
      const programs = this.state.voting.programs;

      // Validate all IDs exist
      for (const id of programIds) {
        if (!programs.find(p => p.id === id)) {
          return { success: false, message: `Program ${id} not found` };
        }
      }

      // Reorder: completed/voting first, then pending in new order
      const completed = programs.filter(p => p.status === 'completed' || p.status === 'voting');
      const pending = programIds
        .filter(id => programs.find(p => p.id === id)?.status === 'pending')
        .map(id => programs.find(p => p.id === id)!);

      this.state.voting.programs = [...completed, ...pending];

      await this.saveState();
      logger.info({ newOrder: programIds }, 'Programs reordered');
      return { success: true };
    } catch (error) {
      logger.error({ error }, 'Failed to reorder programs');
      return { success: false, message: 'Failed to reorder programs' };
    }
  }

  /**
   * Toggle late catch (补投票) setting
   */
  async toggleLateCatch(enabled: boolean): Promise<{ success: boolean }> {
    this.state.voting.allowLateCatch = enabled;
    await this.saveState();
    logger.info({ allowLateCatch: enabled }, 'Late catch setting changed');
    return { success: true };
  }

  /**
   * Add a vote stamp to a program (for display on big screen)
   */
  async addVoteStamp(
    programId: string,
    userName: string,
    department: string,
    ticketType: string,
    options?: { revokedProgramId?: string }
  ): Promise<{ success: boolean; stamp?: VoteStamp; programVotes?: number; totalVotes?: number; revokedProgramId?: string; revokedProgramVotes?: number }> {
    const program = this.state.voting.programs.find(p => p.id === programId);
    if (!program) {
      return { success: false };
    }

    let wasReplacement = false;
    let revokedProgramVotes: number | undefined;
    const revokedProgramId = options?.revokedProgramId;
    if (revokedProgramId && revokedProgramId !== programId) {
      const revokedProgram = this.state.voting.programs.find(p => p.id === revokedProgramId);
      if (revokedProgram && revokedProgram.votes > 0) {
        revokedProgram.votes -= 1;
        revokedProgramVotes = revokedProgram.votes;
        wasReplacement = true;
      }
    }

    const now = new Date();
    const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;

    const stamp: VoteStamp = {
      id: `stamp_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      userName,
      department,
      ticketType,
      x: 10 + Math.random() * 80,  // Random X position (10-90%)
      y: 10 + Math.random() * 80,  // Random Y position (10-90%)
      rotation: -30 + Math.random() * 60,  // Random rotation (-30 to +30 degrees)
      timestamp: Date.now(),
      date: dateStr,
    };

    if (!program.stamps) program.stamps = [];
    program.stamps.push(stamp);
    program.votes++;
    if (!wasReplacement) {
      this.state.voting.totalVotes++;
    }

    await this.saveState();
    return {
      success: true,
      stamp,
      programVotes: program.votes,
      totalVotes: this.state.voting.totalVotes,
      revokedProgramId,
      revokedProgramVotes,
    };
  }

  /**
   * Check if user can vote for a program
   */
  canVoteForProgram(programId: string): { canVote: boolean; reason?: string } {
    const program = this.state.voting.programs.find(p => p.id === programId);
    if (!program) {
      return { canVote: false, reason: '节目不存在' };
    }

    if (this.state.voting.subPhase !== 'OPEN') {
      return { canVote: false, reason: '投票通道未开放' };
    }

    if (program.status === 'pending') {
      return { canVote: false, reason: '该节目投票尚未开始' };
    }

    if (program.status === 'completed' && !this.state.voting.allowLateCatch) {
      return { canVote: false, reason: '该节目投票已结束' };
    }

    // Can vote for 'voting' status, or 'completed' if allowLateCatch is true
    return { canVote: true };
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
          // Auto-play lottery music
          this.state.music.isPlaying = true;
          this.state.music.track = 'lottery';
          break;

        case 'stop_reveal':
          if (this.state.lottery.subPhase !== 'STORM') {
            return { success: false, message: 'Must be in STORM state to reveal' };
          }
          // Pick random winners (simplified - in production would use database)
          const winners = this.pickRandomWinners();
          this.state.lottery.subPhase = 'REVEAL';
          this.state.lottery.currentWinners = winners;
          // Auto-play fanfare music
          this.state.music.isPlaying = true;
          this.state.music.track = 'fanfare';
          // After reveal animation, set to COMPLETE and stop music
          setTimeout(() => {
            this.state.lottery.subPhase = 'COMPLETE';
            this.state.music.isPlaying = false;
            this.state.music.track = 'none';
            this.saveState();
            // Emit event to broadcast state change
            this.emit('stateChange', this.getState());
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
          // 使用服务器配置
          const serverPrizes = prizeConfigService.getPrizes();
          const prizeConfig = serverPrizes.find(p => p.round === nextRound) || PRIZE_CONFIG.find(p => p.round === nextRound);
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
          // 使用服务器配置获取第一轮奖项
          const resetPrizes = prizeConfigService.getPrizes();
          const firstPrize = resetPrizes.find(p => p.round === 1) || resetPrizes[0] || PRIZE_CONFIG[0];
          this.state.lottery = {
            round: 1,
            subPhase: 'IDLE',
            prizeLevel: firstPrize?.level || '第一轮抽奖',
            prizeName: firstPrize?.name || '幸运伴手礼',
            winnerCount: firstPrize?.winnerCount || 7,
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
   * Pick random winners from real participants
   */
  private pickRandomWinners(): LotteryWinner[] {
    const prizes = prizeConfigService.getPrizes();
    const prizeConfig = prizes.find(p => p.round === this.state.lottery.round) || PRIZE_CONFIG.find(p => p.round === this.state.lottery.round);
    const count = prizeConfig?.winnerCount || 1;

    // 从导入的参与者中抽取
    const allParticipants = participantService.getAll();

    if (allParticipants.length === 0) {
      logger.warn('No participants available, using demo data');
      // 降级到 demo 数据
      const demoNames = [
        { id: 'demo1', name: '张三', department: '待导入' },
        { id: 'demo2', name: '李四', department: '待导入' },
        { id: 'demo3', name: '王五', department: '待导入' },
      ];
      return demoNames.slice(0, count);
    }

    // 根据当前轮次的 poolTag 过滤参与者
    let eligibleParticipants = allParticipants;
    const poolTag = (prizeConfig as any)?.poolTag;
    if (poolTag && poolTag !== 'all') {
      eligibleParticipants = allParticipants.filter((p: any) => p.tags?.includes(poolTag));
    }

    // 随机抽取
    const shuffled = [...eligibleParticipants].sort(() => Math.random() - 0.5);
    const winners = shuffled.slice(0, count).map((p: any) => ({
      id: p.id,
      name: p.name,
      department: p.position, // 岗位作为部门显示
    }));

    return winners;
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
        const programSettings = programConfigService.getSettings();
        this.state.voting = {
          ...INITIAL_ADMIN_STATE.voting,
          programs: programConfigService.getVotingPrograms(),
          awards: programConfigService.getAwards(),
          allowLateCatch: programSettings.allowLateCatch,
        };
        // Clear voting data in Redis
        await this.clearVotingRedisData();
      }

      if (scope === 'all' || scope === 'lottery') {
        // 从配置获取第一轮奖项
        const prizes = prizeConfigService.getPrizes();
        const firstPrize = prizes.find(p => p.round === 1) || prizes[0];
        this.state.lottery = {
          round: 1,
          subPhase: 'IDLE',
          prizeLevel: firstPrize?.level || '第一轮抽奖',
          prizeName: firstPrize?.name || '幸运伴手礼',
          winnerCount: firstPrize?.winnerCount || 7,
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
  /**
   * Sync vote counts from Redis (source of truth) to local state
   */
  async syncVotesFromRedis(): Promise<void> {
    try {
      let total = 0;
      for (const program of this.state.voting.programs) {
        let count = 0;
        for (const ticketType of TICKET_TYPES) {
          const key = VOTE_KEYS.count(program.id, ticketType);
          const value = await redis.get(key);
          if (value) {
            const parsed = Number.parseInt(value, 10);
            if (!Number.isNaN(parsed)) {
              count += parsed;
            }
          }
        }
        program.votes = count;
        total += count;
      }
      this.state.voting.totalVotes = total;

      // We don't save state here immediately to avoid overwriting other potential changes 
      // during init, but since we called this in initialize(), we should save.
      await this.saveState();
      logger.info({ totalVotes: total }, 'Synced vote counts from Redis');
    } catch (error) {
      logger.error({ error }, 'Failed to sync votes from Redis');
    }
  }

  /**
   * Clear voting-related Redis keys (both new ticket system and legacy)
   */
  private async clearVotingRedisData(): Promise<void> {
    const patterns = [
      'vote:count:*',
      'vote:user:*',
      'vote:program:*',
      'vote:leaderboard:*',
      'vote:category:*',
      'vote:sync:queue',
      'sync:queue:votes',
      'vote:lock:*',
      'lock:vote:*',
      'leaderboard:*',
    ];

    for (const pattern of patterns) {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 1000);
        cursor = nextCursor;
        if (keys.length > 0) {
          await redis.del(...keys);
        }
      } while (cursor !== '0');
    }
  }
}

export const adminService = new AdminService();
