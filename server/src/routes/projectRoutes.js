import { Router } from 'express';
import { evaluateSimulator } from '../controllers/evaluationController.js';
import {
  createNewProject,
  getAllProjects,
  getProject,
  getProjectAuditLogs,
  patchProject,
  removeProject,
  rotateKey,
} from '../controllers/projectController.js';
import { requireAuth, verifyOrigin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminEvaluateSchema } from '../validators/evaluationValidators.js';
import {
  auditLogQuerySchema,
  createProjectSchema,
  projectParamsSchema,
  rotateKeyParamsSchema,
  updateProjectSchema,
} from '../validators/projectValidators.js';
import flagRoutes from './flagRoutes.js';

const router = Router();

router.use(requireAuth, verifyOrigin);

router.get('/', getAllProjects);
router.post('/', validate({ body: createProjectSchema }), createNewProject);
router.get('/:projectId', validate({ params: projectParamsSchema }), getProject);
router.patch(
  '/:projectId',
  validate({ params: projectParamsSchema, body: updateProjectSchema }),
  patchProject
);
router.delete('/:projectId', validate({ params: projectParamsSchema }), removeProject);

router.post(
  '/:projectId/keys/:environment/rotate',
  validate({ params: rotateKeyParamsSchema }),
  rotateKey
);

router.post(
  '/:projectId/evaluate',
  validate({ params: projectParamsSchema, body: adminEvaluateSchema }),
  evaluateSimulator
);

router.get(
  '/:projectId/audit-logs',
  validate({ params: projectParamsSchema, query: auditLogQuerySchema }),
  getProjectAuditLogs
);

router.use('/:projectId/flags', flagRoutes);

export default router;
