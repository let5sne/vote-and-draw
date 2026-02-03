import { Router, IRouter } from 'express';
import multer from 'multer';
import { participantService } from '../services/participant.service';
import { prizeConfigService } from '../services/prize-config.service';
import { programConfigService } from '../services/program-config.service';
import { adminService } from '../services/admin.service';
import { requireAdmin } from '../middleware/auth';
import { createSessionToken } from '../utils/auth';
import { config } from '../config';

const router: IRouter = Router();
const upload = multer({ storage: multer.memoryStorage() });

/**
 * POST /api/admin/login
 * Admin login to obtain session token
 */
router.post('/login', async (req, res, next) => {
  try {
    const { accessCode } = req.body as { accessCode?: string };
    if (!accessCode) {
      return res.status(400).json({ success: false, error: '访问码不能为空' });
    }
    if (!config.adminAccessCode) {
      return res.status(500).json({ success: false, error: '服务端未配置访问码' });
    }
    if (accessCode !== config.adminAccessCode) {
      return res.status(401).json({ success: false, error: '访问码错误' });
    }

    const sessionToken = await createSessionToken(
      { userId: 'admin_main', userName: 'Admin Console', role: 'admin' },
      config.adminTokenTtlSeconds
    );

    return res.json({
      success: true,
      data: {
        sessionToken,
        expiresIn: config.adminTokenTtlSeconds,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Admin auth guard (applies to all routes below)
router.use(requireAdmin);

/**
 * GET /api/admin/stats
 * Get system statistics
 */
router.get('/stats', async (_req, res, next) => {
  try {
    // TODO: Implement admin stats
    return res.json({
      success: true,
      data: {
        totalUsers: participantService.getCount(),
        totalVotes: 0,
        activeConnections: 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/admin/prizes
 * Get prize configuration
 */
router.get('/prizes', async (_req, res, next) => {
  try {
    const config = prizeConfigService.getFullConfig();
    return res.json({
      success: true,
      data: config,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/admin/prizes
 * Update prize configuration
 */
router.put('/prizes', async (req, res, next) => {
  try {
    const { prizes, settings } = req.body;

    if (prizes) {
      const result = await prizeConfigService.updatePrizes(prizes);
      if (!result.success) {
        return res.status(400).json({ success: false, error: result.error });
      }
    }

    if (settings) {
      const result = await prizeConfigService.updateSettings(settings);
      if (!result.success) {
        return res.status(400).json({ success: false, error: result.error });
      }
    }

    return res.json({
      success: true,
      data: prizeConfigService.getFullConfig(),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/admin/programs
 * Get program configuration
 */
router.get('/programs', async (_req, res, next) => {
  try {
    const config = programConfigService.getFullConfig();
    return res.json({
      success: true,
      data: config,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/admin/programs
 * Update program configuration
 */
router.put('/programs', async (req, res, next) => {
  try {
    const { programs, settings } = req.body;

    if (programs) {
      const result = await programConfigService.updatePrograms(programs);
      if (!result.success) {
        return res.status(400).json({ success: false, error: result.error });
      }
    }

    if (settings) {
      const result = await programConfigService.updateSettings(settings);
      if (!result.success) {
        return res.status(400).json({ success: false, error: result.error });
      }
    }

    return res.json({
      success: true,
      data: programConfigService.getFullConfig(),
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/admin/draw/start
 * Start a lucky draw
 */
router.post('/draw/start', async (_req, res, next) => {
  try {
    // TODO: Implement draw start
    return res.json({
      success: true,
      message: 'Draw started',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/admin/draw/stop
 * Stop the current draw
 */
router.post('/draw/stop', async (_req, res, next) => {
  try {
    // TODO: Implement draw stop
    return res.json({
      success: true,
      message: 'Draw stopped',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/admin/participants/import
 * Import participants from Excel file
 * Expected columns: 岗位, 姓名, 年份
 */
router.post('/participants/import', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: '请上传 Excel 文件',
      });
    }

    const result = await participantService.importFromExcel(req.file.buffer);

    return res.json({
      success: result.success,
      data: {
        totalCount: result.totalCount,
        importedCount: result.importedCount,
        tagDistribution: result.tagDistribution,
        errors: result.errors,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/admin/participants
 * Get all participants with statistics
 */
router.get('/participants', async (_req, res, next) => {
  try {
    const participants = participantService.getAll();
    const stats = participantService.getStats();
    return res.json({
      success: true,
      data: {
        count: participants.length,
        tagDistribution: stats.tagDistribution,
        participants,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/admin/lottery/results
 * Get all lottery results from database
 */
router.get('/lottery/results', async (_req, res, next) => {
  try {
    const results = await adminService.getLotteryResults();
    return res.json({
      success: true,
      data: results,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/admin/lottery/history
 * Clear all lottery history (requires confirmation code)
 */
router.delete('/lottery/history', async (req, res, next) => {
  try {
    const { confirmCode } = req.body;
    const result = await adminService.clearLotteryHistory(confirmCode);
    if (result.success) {
      return res.json({
        success: true,
        message: result.message,
        data: result.cleared,
      });
    } else {
      return res.status(400).json({
        success: false,
        error: result.message,
      });
    }
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/admin/lottery/redraw
 * Redraw current round - clears current round winners and allows re-drawing
 */
router.post('/lottery/redraw', async (_req, res, next) => {
  try {
    const result = await adminService.redrawCurrentRound();
    if (result.success) {
      return res.json({
        success: true,
        message: result.message,
      });
    } else {
      return res.status(400).json({
        success: false,
        error: result.message,
      });
    }
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/admin/cleanup
 * Advanced data cleanup with granular control
 * Body: { lottery?: { redis?: boolean; mysql?: boolean }, voting?: { redis?: boolean; mysql?: boolean }, confirmCode: string }
 */
router.post('/cleanup', async (req, res, next) => {
  try {
    const { lottery, voting, confirmCode } = req.body;
    const result = await adminService.advancedCleanup({ lottery, voting }, confirmCode);
    if (result.success) {
      return res.json({
        success: true,
        message: result.message,
        data: result.results,
      });
    } else {
      return res.status(400).json({
        success: false,
        error: result.message,
      });
    }
  } catch (error) {
    next(error);
  }
});

export default router;
