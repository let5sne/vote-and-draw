/**
 * 节目配置服务测试
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { programConfigService } from '../services/program-config.service';

describe('节目配置服务测试', () => {
    beforeAll(async () => {
        await programConfigService.load();
    });

    describe('配置加载', () => {
        it('应该能加载节目列表', () => {
            const programs = programConfigService.getPrograms();
            expect(programs).toBeDefined();
            expect(programs.length).toBeGreaterThan(0);
        });

        it('应该能加载设置', () => {
            const settings = programConfigService.getSettings();
            expect(settings).toBeDefined();
            expect(typeof settings.allowLateCatch).toBe('boolean');
            expect(typeof settings.maxVotesPerUser).toBe('number');
        });
    });

    describe('节目操作', () => {
        it('应该能按ID查找节目', () => {
            const program = programConfigService.getProgramById('p1');
            expect(program).toBeDefined();
            expect(program?.id).toBe('p1');
        });

        it('查找不存在的节目应返回undefined', () => {
            const program = programConfigService.getProgramById('non-existent');
            expect(program).toBeUndefined();
        });

        it('应该能获取带运行时字段的节目列表', () => {
            const votingPrograms = programConfigService.getVotingPrograms();
            expect(votingPrograms).toBeDefined();
            expect(votingPrograms.length).toBeGreaterThan(0);
            // 检查运行时字段
            const first = votingPrograms[0];
            expect(first.status).toBe('pending');
            expect(first.votes).toBe(0);
            expect(first.stamps).toEqual([]);
        });
    });

    describe('完整配置', () => {
        it('应该能获取完整配置', () => {
            const config = programConfigService.getFullConfig();
            expect(config).toBeDefined();
            expect(config.programs).toBeDefined();
            expect(config.settings).toBeDefined();
        });
    });
});
