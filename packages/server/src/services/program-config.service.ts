/**
 * Program Configuration Service
 * Loads program config from JSON file and provides API for management
 */
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { logger } from '../utils/logger';
import type { VotingProgram } from '@gala/shared/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Default config path
const CONFIG_PATH = path.join(__dirname, '../../config/programs.json');

export interface ProgramConfig {
  id: string;
  name: string;
  teamName: string;
  performer?: string;   // 表演者
  order: number;
  remark?: string;      // 节目备注
}

export interface AwardConfig {
  id: string;
  name: string;
  icon: string;
  order: number;
}

export interface ProgramSettings {
  allowLateCatch: boolean;
  maxVotesPerUser: number;
}

export interface ProgramConfigFile {
  programs: ProgramConfig[];
  awards: AwardConfig[];
  settings: ProgramSettings;
}

class ProgramConfigService {
  private config: ProgramConfigFile | null = null;
  private configPath: string;

  constructor() {
    this.configPath = CONFIG_PATH;
  }

  /**
   * Load config from file
   */
  async load(): Promise<void> {
    try {
      if (fs.existsSync(this.configPath)) {
        const content = fs.readFileSync(this.configPath, 'utf-8');
        this.config = JSON.parse(content);
        logger.info({
          programCount: this.config?.programs.length,
          awardCount: this.config?.awards?.length || 0,
          configPath: this.configPath
        }, 'Program config loaded');

        // Validate: programs.length === awards.length
        if (this.config?.programs && this.config?.awards) {
          if (this.config.programs.length !== this.config.awards.length) {
            logger.warn({
              programCount: this.config.programs.length,
              awardCount: this.config.awards.length
            }, 'Warning: program count does not match award count');
          }
        }
      } else {
        logger.warn({ configPath: this.configPath }, 'Program config file not found, using defaults');
        this.config = this.getDefaults();
      }
    } catch (error) {
      logger.error({ error, configPath: this.configPath }, 'Failed to load program config');
      this.config = this.getDefaults();
    }
  }

  /**
   * Get default configuration
   */
  private getDefaults(): ProgramConfigFile {
    return {
      programs: [
        { id: 'p1', name: '龙腾四海', teamName: '市场部', performer: '待定', order: 1, remark: '赞美节目如琥珀般凝固了某个经典、美好、闪光的瞬间。' },
        { id: 'p2', name: '金马奔腾', teamName: '技术部', performer: '待定', order: 2, remark: '强调节目留下了值得回味的"声音"。' },
        { id: 'p3', name: '春风得意', teamName: '人力资源部', performer: '待定', order: 3, remark: '赞美节目引发了跨越时代的共鸣。' },
        { id: 'p4', name: '鸿运当头', teamName: '财务部', performer: '待定', order: 4, remark: '形容节目用声音和表演编织了一个时代的梦境。' },
        { id: 'p5', name: '马到成功', teamName: '运营部', performer: '待定', order: 5, remark: '既指复刻了过去的潮流，也指创造了今晚的潮流。' },
        { id: 'p6', name: '一马当先', teamName: '产品部', performer: '待定', order: 6, remark: '强调节目的独特韵味与精心打磨。' },
        { id: 'p7', name: '万马奔腾', teamName: '设计部', performer: '待定', order: 7, remark: '赞美节目与"复古70-80"主题高度契合。' },
      ],
      awards: [
        { id: 'time_amber', name: '时光琥珀奖', icon: '🏆', order: 1 },
        { id: 'echo_years', name: '岁月留声奖', icon: '🎵', order: 2 },
        { id: 'resonance', name: '风华共鸣奖', icon: '🎭', order: 3 },
        { id: 'dream_weaver', name: '光影织梦奖', icon: '✨', order: 4 },
        { id: 'trend_mark', name: '潮流印记奖', icon: '🌊', order: 5 },
        { id: 'craftsmanship', name: '匠心独韵奖', icon: '💎', order: 6 },
        { id: 'in_sync', name: '同频时代奖', icon: '📻', order: 7 },
      ],
      settings: {
        allowLateCatch: true,
        maxVotesPerUser: 7,
      },
    };
  }

  /**
   * Get all programs (for display/listing)
   */
  getPrograms(): ProgramConfig[] {
    return this.config?.programs || this.getDefaults().programs;
  }

  /**
   * Get all awards
   */
  getAwards(): AwardConfig[] {
    return this.config?.awards || this.getDefaults().awards;
  }

  /**
   * Get award by id
   */
  getAwardById(id: string): AwardConfig | undefined {
    return this.getAwards().find(a => a.id === id);
  }

  /**
   * Convert config programs to VotingProgram format (with runtime fields)
   */
  getVotingPrograms(): VotingProgram[] {
    const programs = this.getPrograms();
    return programs.map(p => ({
      ...p,
      status: 'pending' as const,
      votes: 0,
      stamps: [],
    }));
  }

  /**
   * Get program by id
   */
  getProgramById(id: string): ProgramConfig | undefined {
    return this.getPrograms().find(p => p.id === id);
  }

  /**
   * Get settings
   */
  getSettings(): ProgramSettings {
    return this.config?.settings || this.getDefaults().settings;
  }

  /**
   * Update programs and save to file
   */
  async updatePrograms(programs: ProgramConfig[]): Promise<{ success: boolean; error?: string }> {
    try {
      if (!this.config) {
        this.config = this.getDefaults();
      }
      this.config.programs = programs;
      await this.saveToFile();
      logger.info({ programCount: programs.length }, 'Programs updated');
      return { success: true };
    } catch (error) {
      logger.error({ error }, 'Failed to update programs');
      return { success: false, error: (error as Error).message };
    }
  }

  /**
   * Update awards and save to file
   */
  async updateAwards(awards: AwardConfig[]): Promise<{ success: boolean; error?: string }> {
    try {
      if (!this.config) {
        this.config = this.getDefaults();
      }
      this.config.awards = awards;
      await this.saveToFile();
      logger.info({ awardCount: awards.length }, 'Awards updated');
      return { success: true };
    } catch (error) {
      logger.error({ error }, 'Failed to update awards');
      return { success: false, error: (error as Error).message };
    }
  }

  /**
   * Update settings and save to file
   */
  async updateSettings(settings: Partial<ProgramSettings>): Promise<{ success: boolean; error?: string }> {
    try {
      if (!this.config) {
        this.config = this.getDefaults();
      }
      this.config.settings = { ...this.config.settings, ...settings };
      await this.saveToFile();
      logger.info({ settings: this.config.settings }, 'Program settings updated');
      return { success: true };
    } catch (error) {
      logger.error({ error }, 'Failed to update settings');
      return { success: false, error: (error as Error).message };
    }
  }

  /**
   * Save config to file
   */
  private async saveToFile(): Promise<void> {
    const content = JSON.stringify(this.config, null, 2);
    fs.writeFileSync(this.configPath, content, 'utf-8');
  }

  /**
   * Get full config for API response
   */
  getFullConfig(): ProgramConfigFile {
    return this.config || this.getDefaults();
  }
}

export const programConfigService = new ProgramConfigService();
