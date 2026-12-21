import { getDashboardSummary } from '../services/dashboardService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getSummary = asyncHandler(async (req, res) => {
  const summary = await getDashboardSummary();
  return sendSuccess(res, summary);
});
