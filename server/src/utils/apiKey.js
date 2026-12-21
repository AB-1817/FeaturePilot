import crypto from 'node:crypto';
import { ENV_KEY_PREFIXES } from '../config/constants.js';

/**
 * Generates a cryptographically secure random API key for a given environment.
 * The returned plaintext key MUST only be returned once to the caller and never stored.
 */
export function generateEnvironmentApiKey(environment) {
  const prefix = ENV_KEY_PREFIXES[environment];
  if (!prefix) {
    throw new Error(`Unsupported environment: ${environment}`);
  }

  const randomPart = crypto.randomBytes(24).toString('base64url');
  const plainKey = `${prefix}${randomPart}`;
  const keyHash = hashApiKey(plainKey);
  const displayPrefix = `${prefix}${randomPart.slice(0, 6)}...`;

  return {
    plainKey,
    keyHash,
    prefix: displayPrefix,
    rotatedAt: new Date(),
  };
}

/**
 * Computes a deterministic SHA-256 hex digest of an API key.
 * API keys are high-entropy random tokens, so fast SHA-256 hashing is appropriate
 * and allows O(1) indexed lookup by hash without exposing plaintext.
 */
export function hashApiKey(plainKey) {
  return crypto.createHash('sha256').update(plainKey, 'utf8').digest('hex');
}

/**
 * Timing-safe comparison of two hex digests.
 */
export function hashesEqual(hashA, hashB) {
  if (typeof hashA !== 'string' || typeof hashB !== 'string') return false;
  const bufA = Buffer.from(hashA, 'hex');
  const bufB = Buffer.from(hashB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
