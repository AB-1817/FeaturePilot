import { AUTH_COOKIE_NAME } from '../config/constants.js';
import {
  authenticateUser,
  getAuthCookieOptions,
} from '../services/authService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, token } = await authenticateUser(email, password);

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  return sendSuccess(res, { user });
});

export const logout = asyncHandler(async (req, res) => {
  const cookieOpts = getAuthCookieOptions();
  delete cookieOpts.maxAge;
  res.clearCookie(AUTH_COOKIE_NAME, cookieOpts);
  return sendSuccess(res, { loggedOut: true });
});

export const me = asyncHandler(async (req, res) => {
  return sendSuccess(res, { user: req.user.toSafeJSON() });
});
