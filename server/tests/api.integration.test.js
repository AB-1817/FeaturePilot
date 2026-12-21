import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { FeatureFlag } from '../src/models/FeatureFlag.js';
import { Project } from '../src/models/Project.js';
import { User } from '../src/models/User.js';
import { hashPassword } from '../src/services/authService.js';

let mongoServer;
let app;
let adminCookie;

const ADMIN_EMAIL = 'admin@featurepilot.test';
const ADMIN_PASSWORD = 'StrongTestPassword123!';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongoServer = await MongoMemoryServer.create();
  await connectDatabase(mongoServer.getUri());
  app = createApp();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    FeatureFlag.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  const passwordHash = await hashPassword(ADMIN_PASSWORD);
  await User.create({
    name: 'Test Admin',
    email: ADMIN_EMAIL,
    passwordHash,
    role: 'admin',
  });

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

  expect(loginRes.status).toBe(200);
  const setCookie = loginRes.headers['set-cookie'];
  adminCookie = Array.isArray(setCookie) ? setCookie[0] : setCookie;
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('FeaturePilot API integration tests', () => {
  it('authenticates valid credentials via HttpOnly cookie and rejects invalid ones', async () => {
    const validRes = await request(app)
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

    expect(validRes.status).toBe(200);
    expect(validRes.body.success).toBe(true);
    expect(validRes.body.data.user.email).toBe(ADMIN_EMAIL);
    expect(validRes.body.data.user.passwordHash).toBeUndefined();
    expect(validRes.body.data.token).toBeUndefined();
    expect(validRes.headers['set-cookie'][0]).toMatch(/HttpOnly/i);

    const invalidRes = await request(app)
      .post('/api/auth/login')
      .send({ email: ADMIN_EMAIL, password: 'wrong-password' });

    expect(invalidRes.status).toBe(401);
    expect(invalidRes.body.success).toBe(false);
    expect(invalidRes.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('blocks unauthenticated access to protected admin APIs', async () => {
    const res = await request(app).get('/api/projects');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');

    const summaryRes = await request(app).get('/api/dashboard/summary');
    expect(summaryRes.status).toBe(401);
  });

  it('creates a project with distinct prefixed API keys and stores only hashes', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Cookie', adminCookie)
      .send({
        name: 'Commerce App',
        description: 'Main storefront',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);

    const { project, apiKeys } = res.body.data;
    expect(project.slug).toBe('commerce-app');
    expect(apiKeys.development).toMatch(/^fp_dev_/);
    expect(apiKeys.staging).toMatch(/^fp_stg_/);
    expect(apiKeys.production).toMatch(/^fp_prd_/);

    // Ensure plaintext keys are NEVER persisted in MongoDB.
    const rawDoc = await Project.findById(project.id)
      .select(
        '+environmentKeys.development.keyHash +environmentKeys.staging.keyHash +environmentKeys.production.keyHash'
      )
      .lean();

    expect(rawDoc.environmentKeys.development.keyHash).not.toBe(apiKeys.development);
    expect(rawDoc.environmentKeys.staging.keyHash).not.toBe(apiKeys.staging);
    expect(rawDoc.environmentKeys.production.keyHash).not.toBe(apiKeys.production);
    expect(JSON.stringify(rawDoc)).not.toContain(apiKeys.development);
    expect(JSON.stringify(rawDoc)).not.toContain(apiKeys.staging);
    expect(JSON.stringify(rawDoc)).not.toContain(apiKeys.production);

    // Subsequent GET must never expose plaintext keys or key hashes.
    const getRes = await request(app)
      .get(`/api/projects/${project.id}`)
      .set('Cookie', adminCookie);

    expect(getRes.status).toBe(200);
    expect(getRes.body.data.project.environmentKeys.production.keyHash).toBeUndefined();
    expect(getRes.body.data.project.environmentKeys.production.prefix).toMatch(/^fp_prd_/);
  });

  it('supports full feature flag CRUD, validation, duplicate rejection, and audit logs', async () => {
    const projectRes = await request(app)
      .post('/api/projects')
      .set('Cookie', adminCookie)
      .send({ name: 'Web App' });

    const projectId = projectRes.body.data.project.id;

    // Invalid flag payload
    const badRes = await request(app)
      .post(`/api/projects/${projectId}/flags`)
      .set('Cookie', adminCookie)
      .send({
        name: 'Bad Flag',
        key: 'INVALID KEY!',
      });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.code).toBe('VALIDATION_ERROR');

    // Create valid flag
    const createRes = await request(app)
      .post(`/api/projects/${projectId}/flags`)
      .set('Cookie', adminCookie)
      .send({
        name: 'AI Recommendations',
        key: 'ai_recommendations',
        description: 'Personalized product suggestions',
        tags: ['ai', 'commerce'],
        environments: {
          development: { enabled: true, rolloutPercentage: 100 },
          staging: { enabled: true, rolloutPercentage: 50 },
          production: {
            enabled: true,
            rolloutPercentage: 20,
            includedUserIds: ['beta_1'],
            excludedUserIds: ['blocked_1'],
          },
        },
      });

    expect(createRes.status).toBe(201);
    const flagId = createRes.body.data.flag.id;

    // Reject duplicate key in same project
    const dupRes = await request(app)
      .post(`/api/projects/${projectId}/flags`)
      .set('Cookie', adminCookie)
      .send({
        name: 'Duplicate',
        key: 'ai_recommendations',
      });
    expect(dupRes.status).toBe(409);

    // Update rollout percentage
    const patchRes = await request(app)
      .patch(`/api/projects/${projectId}/flags/${flagId}`)
      .set('Cookie', adminCookie)
      .send({
        environments: {
          production: { rolloutPercentage: 50 },
        },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.flag.environments.production.rolloutPercentage).toBe(50);

    // Project deletion is blocked while flag exists
    const blockedDeleteRes = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set('Cookie', adminCookie);
    expect(blockedDeleteRes.status).toBe(409);
    expect(blockedDeleteRes.body.error.code).toBe('PROJECT_HAS_FLAGS');

    // Delete flag
    const deleteRes = await request(app)
      .delete(`/api/projects/${projectId}/flags/${flagId}`)
      .set('Cookie', adminCookie);
    expect(deleteRes.status).toBe(200);

    // Audit logs preserve history even after deletion
    const auditRes = await request(app)
      .get(`/api/projects/${projectId}/audit-logs`)
      .set('Cookie', adminCookie);
    expect(auditRes.status).toBe(200);

    const actions = auditRes.body.data.items.map((item) => item.action);
    expect(actions).toContain('project.created');
    expect(actions).toContain('flag.created');
    expect(actions).toContain('flag.rollout_updated');
    expect(actions).toContain('flag.deleted');
  });

  it('evaluates flags via public API key and invalidates previous key on rotation', async () => {
    const projectRes = await request(app)
      .post('/api/projects')
      .set('Cookie', adminCookie)
      .send({ name: 'Storefront' });

    const { project, apiKeys } = projectRes.body.data;

    await request(app)
      .post(`/api/projects/${project.id}/flags`)
      .set('Cookie', adminCookie)
      .send({
        name: 'New Dashboard',
        key: 'new_dashboard',
        environments: {
          production: {
            enabled: true,
            rolloutPercentage: 0,
            includedUserIds: ['vip_user'],
            excludedUserIds: [],
          },
        },
      });

    // Missing API key rejected
    const missingKeyRes = await request(app)
      .post('/api/v1/evaluate')
      .send({ userId: 'vip_user' });
    expect(missingKeyRes.status).toBe(401);

    // Invalid API key rejected
    const invalidKeyRes = await request(app)
      .post('/api/v1/evaluate')
      .set('X-FeaturePilot-Key', 'fp_prd_invalid_key_123')
      .send({ userId: 'vip_user' });
    expect(invalidKeyRes.status).toBe(401);

    // Valid production API key works
    const evalRes = await request(app)
      .post('/api/v1/evaluate')
      .set('X-FeaturePilot-Key', apiKeys.production)
      .send({
        userId: 'vip_user',
        flagKeys: ['new_dashboard', 'missing_flag'],
      });

    expect(evalRes.status).toBe(200);
    expect(evalRes.body.data).toEqual({
      project: 'storefront',
      environment: 'production',
      userId: 'vip_user',
      flags: {
        new_dashboard: { enabled: true, reason: 'user_included' },
        missing_flag: { enabled: false, reason: 'flag_not_found' },
      },
    });

    // Admin simulator endpoint returns identical decision
    const simRes = await request(app)
      .post(`/api/projects/${project.id}/evaluate`)
      .set('Cookie', adminCookie)
      .send({
        environment: 'production',
        userId: 'vip_user',
        flagKeys: ['new_dashboard', 'missing_flag'],
      });
    expect(simRes.status).toBe(200);
    expect(simRes.body.data).toEqual(evalRes.body.data);

    // Rotate production API key
    const rotateRes = await request(app)
      .post(`/api/projects/${project.id}/keys/production/rotate`)
      .set('Cookie', adminCookie);
    expect(rotateRes.status).toBe(200);
    const newProdKey = rotateRes.body.data.apiKey;
    expect(newProdKey).toMatch(/^fp_prd_/);
    expect(newProdKey).not.toBe(apiKeys.production);

    // Old key MUST be rejected immediately
    const oldKeyRes = await request(app)
      .post('/api/v1/evaluate')
      .set('X-FeaturePilot-Key', apiKeys.production)
      .send({ userId: 'vip_user' });
    expect(oldKeyRes.status).toBe(401);
    expect(oldKeyRes.body.error.code).toBe('INVALID_API_KEY');

    // New key works
    const newKeyRes = await request(app)
      .post('/api/v1/evaluate')
      .set('X-FeaturePilot-Key', newProdKey)
      .send({ userId: 'vip_user' });
    expect(newKeyRes.status).toBe(200);
    expect(newKeyRes.body.data.flags.new_dashboard.enabled).toBe(true);

    // Audit log does not leak raw API keys
    const auditLogs = await AuditLog.find({ projectId: project.id }).lean();
    const serialized = JSON.stringify(auditLogs);
    expect(serialized).not.toContain(apiKeys.production);
    expect(serialized).not.toContain(newProdKey);
  });

  it('returns real database-backed dashboard summary statistics', async () => {
    const p = await request(app)
      .post('/api/projects')
      .set('Cookie', adminCookie)
      .send({ name: 'Analytics App' });

    await request(app)
      .post(`/api/projects/${p.body.data.project.id}/flags`)
      .set('Cookie', adminCookie)
      .send({
        name: 'Dark Mode',
        key: 'dark_mode',
        environments: {
          development: { enabled: true, rolloutPercentage: 100 },
          staging: { enabled: false, rolloutPercentage: 0 },
          production: { enabled: true, rolloutPercentage: 25 },
        },
      });

    const summaryRes = await request(app)
      .get('/api/dashboard/summary')
      .set('Cookie', adminCookie);

    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.totals).toEqual({
      projects: 1,
      flags: 1,
      enabledFlags: 1,
    });
    expect(summaryRes.body.data.environments.find((e) => e.environment === 'production')).toMatchObject({
      enabledFlags: 1,
      disabledFlags: 0,
      averageRollout: 25,
    });
  });
});
