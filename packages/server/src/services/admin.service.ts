/**
 * Admin Service - Manages system phase, voting control, and lottery state
 */
import { EventEmitter } from 'events';
import { redis } from '../config/redis';
import { prisma } from '../config/db';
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
   * Update event title
   */
  async setEventTitle(title: string): Promise<{ success: boolean; message?: string }> {
    try {
      this.state.eventTitle = title;
      await this.saveState();
      logger.info({ title }, 'Event title updated');
      return { success: true };
    } catch (error) {
      logger.error({ error, title }, 'Failed to update event title');
      return { success: false, message: 'Failed to update event title' };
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
          // Pick random winners from participants
          const winners = this.pickRandomWinners();
          this.state.lottery.subPhase = 'REVEAL';
          this.state.lottery.currentWinners = winners;

          // Persist winners to database
          await this.persistLotteryResults(winners);

          // Auto-play reveal music - horse for round 4, fanfare for others
          this.state.music.isPlaying = true;
          this.state.music.track = this.state.lottery.round === 4 ? 'horse' : 'fanfare';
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
          // 仅重置当前轮次状态到 IDLE，不清理数据
          this.state.lottery.subPhase = 'IDLE';
          this.state.lottery.currentWinners = [];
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
   * Redraw current round - clears current round winners and resets state
   * Allows re-drawing the same round
   */
  async redrawCurrentRound(): Promise<{ success: boolean; message?: string }> {
    try {
      const currentRound = this.state.lottery.round;

      // Clear current round winners from Redis
      const roundWinnersKey = `draw:round:${currentRound}:winners`;
      const winnersToRemove = await redis.smembers(roundWinnersKey);

      if (winnersToRemove.length > 0) {
        // Remove from global winners set
        await redis.srem('draw:winners', ...winnersToRemove);
        // Clear round-specific winners
        await redis.del(roundWinnersKey);
      }

      // Reset lottery state to IDLE for current round
      this.state.lottery.subPhase = 'IDLE';
      this.state.lottery.currentWinners = [];

      await this.saveState();
      // Broadcast state change to all clients
      this.emit('stateChange', this.getState());

      logger.warn({ round: currentRound, clearedWinners: winnersToRemove.length }, 'Current round redrawn');

      return { success: true, message: `第${currentRound}轮已重置，可重新抽取` };
    } catch (error) {
      logger.error({ error }, 'Failed to redraw current round');
      return { success: false, message: 'Failed to redraw current round' };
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
   * Persist lottery results to database
   */
  private async persistLotteryResults(winners: LotteryWinner[]): Promise<void> {
    try {
      const drawId = `draw-${Date.now()}`;
      const prizeLevel = this.state.lottery.prizeLevel;
      const prizeName = this.state.lottery.prizeName;
      const round = this.state.lottery.round;

      // Create draw results in database
      await prisma.drawResult.createMany({
        data: winners.map(winner => ({
          drawId,
          prizeLevel,
          prizeName,
          winnerId: winner.id,
          winnerName: winner.name,
          winnerDepartment: winner.department,
          drawnBy: 'system',
        })),
      });

      // Create or update draw session
      await prisma.drawSession.upsert({
        where: { id: drawId },
        create: {
          id: drawId,
          prizeLevel,
          prizeName,
          totalPrizes: winners.length,
          drawnCount: winners.length,
          isActive: false,
          startedAt: new Date(),
          endedAt: new Date(),
        },
        update: {
          drawnCount: winners.length,
          endedAt: new Date(),
        },
      });

      logger.info(
        { drawId, round, prizeName, winnerCount: winners.length },
        'Lottery results persisted to database'
      );
    } catch (error) {
      logger.error({ error }, 'Failed to persist lottery results');
      // Don't throw - we don't want to break the lottery flow if DB fails
    }
  }

  /**
   * Get all lottery results from database
   */
  async getLotteryResults(): Promise<{
    draws: Array<{
      id: string;
      prizeLevel: string;
      prizeName: string;
      winners: Array<{
        id: string;
        name: string;
        department: string;
      }>;
      drawnAt: Date;
    }>;
  }> {
    try {
      const results = await prisma.drawResult.findMany({
        orderBy: { drawnAt: 'desc' },
      });

      // Group by drawId
      const grouped = new Map<string, typeof results>();
      for (const result of results) {
        const existing = grouped.get(result.drawId) || [];
        existing.push(result);
        grouped.set(result.drawId, existing);
      }

      const draws = Array.from(grouped.entries()).map(([drawId, winners]) => ({
        id: drawId,
        prizeLevel: winners[0]?.prizeLevel || '',
        prizeName: winners[0]?.prizeName || '',
        winners: winners.map(w => ({
          id: w.winnerId,
          name: w.winnerName,
          department: w.winnerDepartment,
        })),
        drawnAt: winners[0]?.drawnAt || new Date(),
      }));

      return { draws };
    } catch (error) {
      logger.error({ error }, 'Failed to get lottery results');
      return { draws: [] };
    }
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
        // Clear voting data in Redis and Database
        await this.clearVotingRedisData();
        await this.clearVotingDbData();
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
        // Clear lottery data in Redis and Database
        await this.clearLotteryRedisData();
        await this.clearLotteryDbData();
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

  /**
   * Clear lottery-related Redis keys
   */
  private async clearLotteryRedisData(): Promise<void> {
    const patterns = [
      'draw:winners*',
      'draw:pool:*',
      'draw:history',
      'draw:excluded',
      'draw:temp:*',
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

    logger.info('Lottery Redis data cleared');
  }

  /**
   * Clear lottery results from database
   */
  private async clearLotteryDbData(): Promise<void> {
    try {
      // Delete all draw results
      await prisma.drawResult.deleteMany({});
      // Delete all draw sessions
      await prisma.drawSession.deleteMany({});
      logger.info('Lottery database records cleared');
    } catch (error) {
      logger.error({ error }, 'Failed to clear lottery database records');
      // Don't throw - we don't want to break the reset flow if DB fails
    }
  }

  /**
   * Clear voting results from database
   */
  private async clearVotingDbData(): Promise<void> {
    try {
      // Delete all votes
      await prisma.vote.deleteMany({});
      // Delete all vote counts
      await prisma.voteCount.deleteMany({});
      logger.info('Voting database records cleared');
    } catch (error) {
      logger.error({ error }, 'Failed to clear voting database records');
      // Don't throw - we don't want to break the reset flow if DB fails
    }
  }

  /**
   * Clear all lottery data (Redis + Database)
   * This is a destructive operation and should be used with caution
   */
  async clearLotteryHistory(confirmCode: string): Promise<{ success: boolean; message?: string; cleared?: { db: number; redis: boolean } }> {
    if (confirmCode !== 'CLEAR_LOTTERY') {
      return { success: false, message: 'Invalid confirmation code. Use CLEAR_LOTTERY to confirm.' };
    }

    try {
      // Clear Redis data
      await this.clearLotteryRedisData();

      // Clear database records
      const dbResult = await prisma.drawResult.count();
      await this.clearLotteryDbData();

      logger.warn('Lottery history cleared by admin');
      return {
        success: true,
        message: 'Lottery history cleared successfully',
        cleared: {
          db: dbResult,
          redis: true,
        },
      };
    } catch (error) {
      logger.error({ error }, 'Failed to clear lottery history');
      return { success: false, message: 'Failed to clear lottery history' };
    }
  }

  /**
   * Advanced data cleanup - clears data by type and storage layer
   * This provides granular control over what data to clear
   */
  async advancedCleanup(
    options: {
      lottery?: { redis?: boolean; mysql?: boolean };
      voting?: { redis?: boolean; mysql?: boolean };
    },
    confirmCode: string
  ): Promise<{
    success: boolean;
    message?: string;
    results?: {
      lottery?: { redis: boolean; mysql: boolean; dbCount: number };
      voting?: { redis: boolean; mysql: boolean; dbCount: number };
    };
  }> {
    if (confirmCode !== 'ADVANCED_CLEANUP') {
      return { success: false, message: 'Invalid confirmation code. Use ADVANCED_CLEANUP to confirm.' };
    }

    const results: {
      lottery?: { redis: boolean; mysql: boolean; dbCount: number };
      voting?: { redis: boolean; mysql: boolean; dbCount: number };
    } = {};

    try {
      // Handle lottery cleanup
      if (options.lottery) {
        const lotteryResult: { redis: boolean; mysql: boolean; dbCount: number } = {
          redis: false,
          mysql: false,
          dbCount: 0,
        };

        if (options.lottery.redis) {
          await this.clearLotteryRedisData();
          lotteryResult.redis = true;
        }

        if (options.lottery.mysql) {
          lotteryResult.dbCount = await prisma.drawResult.count();
          await this.clearLotteryDbData();
          lotteryResult.mysql = true;
        }

        results.lottery = lotteryResult;
      }

      // Handle voting cleanup
      if (options.voting) {
        const votingResult: { redis: boolean; mysql: boolean; dbCount: number } = {
          redis: false,
          mysql: false,
          dbCount: 0,
        };

        if (options.voting.redis) {
          await this.clearVotingRedisData();
          votingResult.redis = true;
        }

        if (options.voting.mysql) {
          votingResult.dbCount = await prisma.vote.count();
          await this.clearVotingDbData();
          votingResult.mysql = true;
        }

        results.voting = votingResult;
      }

      logger.warn({ options, results }, 'Advanced cleanup executed by admin');
      return {
        success: true,
        message: 'Advanced cleanup completed successfully',
        results,
      };
    } catch (error) {
      logger.error({ error, options }, 'Failed to execute advanced cleanup');
      return { success: false, message: 'Failed to execute advanced cleanup' };
    }
  }
}

export const adminService = new AdminService();
