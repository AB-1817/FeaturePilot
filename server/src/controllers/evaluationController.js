import { MAX_EVALUATE_FLAGS } from '../config/constants.js';
import { FeatureFlag } from '../models/FeatureFlag.js';
import { Project } from '../models/Project.js';
import { evaluateFlagsMap } from '../services/evaluationService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { notFound } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function runEvaluation({ project, environment, userId, flagKeys }) {
  let targetFlags;
  let requestedKeys;

  if (Array.isArray(flagKeys) && flagKeys.length > 0) {
    requestedKeys = [...new Set(flagKeys.map((k) => k.trim().toLowerCase()))];
    targetFlags = await FeatureFlag.find({
      projectId: project._id,
      key: { $in: requestedKeys },
    }).lean();
  } else {
    targetFlags = await FeatureFlag.find({ projectId: project._id })
      .sort({ key: 1 })
      .limit(MAX_EVALUATE_FLAGS)
      .lean();
    requestedKeys = targetFlags.map((flag) => flag.key);
  }

  const flagsMap = new Map(targetFlags.map((flag) => [flag.key, flag]));
  const flags = evaluateFlagsMap({
    flagsMap,
    environment,
    flagKeys: requestedKeys,
    userId,
  });

  return {
    project: project.slug,
    environment,
    userId,
    flags,
  };
}

export const evaluatePublic = asyncHandler(async (req, res) => {
  const { project, environment } = req.apiContext;
  const { userId, flagKeys } = req.body;

  const data = await runEvaluation({ project, environment, userId, flagKeys });
  return sendSuccess(res, data);
});

export const evaluateSimulator = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.projectId);
  if (!project) {
    throw notFound('Project not found', 'PROJECT_NOT_FOUND');
  }

  const { environment, userId, flagKeys } = req.body;
  const data = await runEvaluation({ project, environment, userId, flagKeys });
  return sendSuccess(res, data);
});
