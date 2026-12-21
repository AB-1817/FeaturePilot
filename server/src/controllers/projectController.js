import { listProjectAuditLogs } from '../services/auditService.js';
import {
  createProject,
  deleteProject,
  getProjectById,
  listProjects,
  rotateEnvironmentApiKey,
  updateProject,
} from '../services/projectService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getAllProjects = asyncHandler(async (req, res) => {
  const projects = await listProjects();
  return sendSuccess(res, { projects });
});

export const getProject = asyncHandler(async (req, res) => {
  const project = await getProjectById(req.params.projectId);
  return sendSuccess(res, { project });
});

export const createNewProject = asyncHandler(async (req, res) => {
  const result = await createProject({
    ...req.body,
    actorId: req.user._id,
  });
  return sendSuccess(res, result, 201);
});

export const patchProject = asyncHandler(async (req, res) => {
  const project = await updateProject({
    projectId: req.params.projectId,
    updates: req.body,
    actorId: req.user._id,
  });
  return sendSuccess(res, { project });
});

export const removeProject = asyncHandler(async (req, res) => {
  const result = await deleteProject({
    projectId: req.params.projectId,
    actorId: req.user._id,
  });
  return sendSuccess(res, result);
});

export const rotateKey = asyncHandler(async (req, res) => {
  const result = await rotateEnvironmentApiKey({
    projectId: req.params.projectId,
    environment: req.params.environment,
    actorId: req.user._id,
  });
  return sendSuccess(res, result);
});

export const getProjectAuditLogs = asyncHandler(async (req, res) => {
  await getProjectById(req.params.projectId);
  const result = await listProjectAuditLogs({
    projectId: req.params.projectId,
    ...req.query,
  });
  return sendSuccess(res, result);
});
