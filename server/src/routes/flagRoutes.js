import { Router } from 'express';
import {
  createNewFlag,
  getFlag,
  getFlags,
  patchFlag,
  removeFlag,
} from '../controllers/flagController.js';
import { validate } from '../middleware/validate.js';
import {
  createFlagSchema,
  flagParamsSchema,
  flagQuerySchema,
  updateFlagSchema,
} from '../validators/flagValidators.js';
import { projectParamsSchema } from '../validators/projectValidators.js';

const router = Router({ mergeParams: true });

router.get('/', validate({ params: projectParamsSchema, query: flagQuerySchema }), getFlags);
router.post('/', validate({ params: projectParamsSchema, body: createFlagSchema }), createNewFlag);
router.get('/:flagId', validate({ params: flagParamsSchema }), getFlag);
router.patch('/:flagId', validate({ params: flagParamsSchema, body: updateFlagSchema }), patchFlag);
router.delete('/:flagId', validate({ params: flagParamsSchema }), removeFlag);

export default router;
