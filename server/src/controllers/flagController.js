import {
  createFlag,
  deleteFlag,
  getFlagById,
  listFlags,
  updateFlag,
} from '../services/flagService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getFlags = asyncHandler(async (req, res) => {
  const result = await listFlags({
    projectId: req.params.projectId,
    ...req.query,
  });
  return sendSuccess(res, result);
});

export const getFlag = asyncHandler(async (req, res) => {
  const flag = await getFlagById({
    projectId: req.params.projectId,
    flagId: req.params.flagId,
  });
  return sendSuccess(res, { flag });
});

export const createNewFlag = asyncHandler(async (req, res) => {
  const flag = await createFlag({
    projectId: req.params.projectId,
    payload: req.body,
    actorId: req.user._id,
  });
  return sendSuccess(res, { flag }, 201);
});

export const patchFlag = asyncHandler(async (req, res) => {
  const flag = await updateFlag({
    projectId: req.params.projectId,
    flagId: req.params.flagId,
    payload: req.body,
    actorId: req.user._id,
  });
  return sendSuccess(res, { flag });
});

export const removeFlag = asyncHandler(async (req, res) => {
  const result = await deleteFlag({
    projectId: req.params.projectId,
    flagId: req.params.flagId,
    actorId: req.user._id,
  });
  return sendSuccess(res, result);
});
