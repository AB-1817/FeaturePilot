import { Router } from 'express';
import { sendSuccess } from '../utils/apiResponse.js';
import authRoutes from './authRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import evaluationRoutes from './evaluationRoutes.js';
import projectRoutes from './projectRoutes.js';

const router = Router();

router.get('/health', (req, res) => {
  sendSuccess(res, {
    status: 'ok',
    service: 'featurepilot-api',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/projects', projectRoutes);
router.use('/v1', evaluationRoutes);

export default router;
