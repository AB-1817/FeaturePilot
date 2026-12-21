import { describe, expect, it } from 'vitest';
import {
  computeBucket,
  evaluateFlag,
  evaluateFlagsMap,
} from '../src/services/evaluationService.js';

function makeFlag(overrides = {}) {
  return {
    key: 'ai_recommendations',
    environments: {
      development: {
        enabled: true,
        rolloutPercentage: 100,
        includedUserIds: [],
        excludedUserIds: [],
      },
      staging: {
        enabled: false,
        rolloutPercentage: 0,
        includedUserIds: [],
        excludedUserIds: [],
      },
      production: {
        enabled: false,
        rolloutPercentage: 20,
        includedUserIds: [],
        excludedUserIds: [],
      },
      ...overrides,
    },
  };
}

describe('evaluationService', () => {
  it('returns flag_not_found when flag is missing', () => {
    const result = evaluateFlag({
      flag: null,
      environment: 'production',
      flagKey: 'non_existent',
      userId: 'user_1',
    });

    expect(result).toEqual({
      enabled: false,
      reason: 'flag_not_found',
    });
  });

  it('returns flag_disabled when environment is disabled', () => {
    const flag = makeFlag();
    const result = evaluateFlag({
      flag,
      environment: 'staging',
      flagKey: flag.key,
      userId: 'user_1',
    });

    expect(result).toEqual({
      enabled: false,
      reason: 'flag_disabled',
    });
  });

  it('defaults to flag_disabled when environment configuration is missing', () => {
    const flag = { key: 'partial_flag', environments: {} };
    const result = evaluateFlag({
      flag,
      environment: 'production',
      flagKey: flag.key,
      userId: 'user_1',
    });

    expect(result).toEqual({
      enabled: false,
      reason: 'flag_disabled',
    });
  });

  it('returns false for 0% rollout when flag is enabled', () => {
    const flag = makeFlag({
      production: {
        enabled: true,
        rolloutPercentage: 0,
        includedUserIds: [],
        excludedUserIds: [],
      },
    });

    expect(
      evaluateFlag({
        flag,
        environment: 'production',
        flagKey: flag.key,
        userId: 'user_42',
      })
    ).toEqual({
      enabled: false,
      reason: 'percentage_rollout',
    });
  });

  it('returns true for 100% rollout when flag is enabled', () => {
    const flag = makeFlag({
      production: {
        enabled: true,
        rolloutPercentage: 100,
        includedUserIds: [],
        excludedUserIds: [],
      },
    });

    expect(
      evaluateFlag({
        flag,
        environment: 'production',
        flagKey: flag.key,
        userId: 'user_42',
      })
    ).toEqual({
      enabled: true,
      reason: 'percentage_rollout',
    });
  });

  it('enables explicitly included users even at 0% rollout', () => {
    const flag = makeFlag({
      production: {
        enabled: true,
        rolloutPercentage: 0,
        includedUserIds: ['beta_user_1'],
        excludedUserIds: [],
      },
    });

    expect(
      evaluateFlag({
        flag,
        environment: 'production',
        flagKey: flag.key,
        userId: 'beta_user_1',
      })
    ).toEqual({
      enabled: true,
      reason: 'user_included',
    });
  });

  it('disables explicitly excluded users even at 100% rollout', () => {
    const flag = makeFlag({
      production: {
        enabled: true,
        rolloutPercentage: 100,
        includedUserIds: [],
        excludedUserIds: ['blocked_user_1'],
      },
    });

    expect(
      evaluateFlag({
        flag,
        environment: 'production',
        flagKey: flag.key,
        userId: 'blocked_user_1',
      })
    ).toEqual({
      enabled: false,
      reason: 'user_excluded',
    });
  });

  it('gives exclusion precedence over inclusion', () => {
    const flag = makeFlag({
      production: {
        enabled: true,
        rolloutPercentage: 100,
        includedUserIds: ['overlap_user'],
        excludedUserIds: ['overlap_user'],
      },
    });

    expect(
      evaluateFlag({
        flag,
        environment: 'production',
        flagKey: flag.key,
        userId: 'overlap_user',
      })
    ).toEqual({
      enabled: false,
      reason: 'user_excluded',
    });
  });

  it('produces deterministic results for the same user, flag, and environment', () => {
    const flag = makeFlag({
      production: {
        enabled: true,
        rolloutPercentage: 37,
        includedUserIds: [],
        excludedUserIds: [],
      },
    });

    const firstBucket = computeBucket('production', flag.key, 'user_1024');
    const firstEval = evaluateFlag({
      flag,
      environment: 'production',
      flagKey: flag.key,
      userId: 'user_1024',
    });

    for (let i = 0; i < 20; i += 1) {
      expect(computeBucket('production', flag.key, 'user_1024')).toBe(firstBucket);
      expect(
        evaluateFlag({
          flag,
          environment: 'production',
          flagKey: flag.key,
          userId: 'user_1024',
        })
      ).toEqual(firstEval);
    }
  });

  it('distributes 20% and 50% rollouts approximately according to threshold', () => {
    const sampleSize = 2000;

    const flag20 = makeFlag({
      production: {
        enabled: true,
        rolloutPercentage: 20,
        includedUserIds: [],
        excludedUserIds: [],
      },
    });

    const flag50 = makeFlag({
      production: {
        enabled: true,
        rolloutPercentage: 50,
        includedUserIds: [],
        excludedUserIds: [],
      },
    });

    let enabled20 = 0;
    let enabled50 = 0;

    for (let i = 0; i < sampleSize; i += 1) {
      const userId = `user_${i}`;
      if (
        evaluateFlag({ flag: flag20, environment: 'production', flagKey: flag20.key, userId })
          .enabled
      ) {
        enabled20 += 1;
      }
      if (
        evaluateFlag({ flag: flag50, environment: 'production', flagKey: flag50.key, userId })
          .enabled
      ) {
        enabled50 += 1;
      }
    }

    const ratio20 = enabled20 / sampleSize;
    const ratio50 = enabled50 / sampleSize;

    expect(ratio20).toBeGreaterThan(0.16);
    expect(ratio20).toBeLessThan(0.24);
    expect(ratio50).toBeGreaterThan(0.45);
    expect(ratio50).toBeLessThan(0.55);
  });

  it('evaluates different environments independently', () => {
    const flag = makeFlag({
      development: {
        enabled: true,
        rolloutPercentage: 100,
        includedUserIds: [],
        excludedUserIds: [],
      },
      production: {
        enabled: false,
        rolloutPercentage: 100,
        includedUserIds: [],
        excludedUserIds: [],
      },
    });

    expect(
      evaluateFlag({ flag, environment: 'development', flagKey: flag.key, userId: 'u_1' })
    ).toEqual({ enabled: true, reason: 'percentage_rollout' });

    expect(
      evaluateFlag({ flag, environment: 'production', flagKey: flag.key, userId: 'u_1' })
    ).toEqual({ enabled: false, reason: 'flag_disabled' });
  });

  it('handles 1% rollout deterministically against threshold 100', () => {
    const flag = makeFlag({
      production: {
        enabled: true,
        rolloutPercentage: 1,
        includedUserIds: [],
        excludedUserIds: [],
      },
    });

    const userId = 'user_100';
    const bucket = computeBucket('production', flag.key, userId);
    const result = evaluateFlag({ flag, environment: 'production', flagKey: flag.key, userId });

    expect(result.enabled).toBe(bucket < 100);
    expect(result.reason).toBe('percentage_rollout');
  });

  it('rejects invalid rolloutPercentage and invalid environment', () => {
    const badFlag = makeFlag({
      production: {
        enabled: true,
        rolloutPercentage: 150,
        includedUserIds: [],
        excludedUserIds: [],
      },
    });

    expect(() =>
      evaluateFlag({ flag: badFlag, environment: 'production', flagKey: badFlag.key, userId: 'u_1' })
    ).toThrow(/Invalid rolloutPercentage/);

    expect(() =>
      evaluateFlag({ flag: badFlag, environment: 'qa', flagKey: badFlag.key, userId: 'u_1' })
    ).toThrow(/Invalid environment/);
  });

  it('evaluates a batch of flags without leaking targeting lists', () => {
    const flag = makeFlag({
      production: {
        enabled: true,
        rolloutPercentage: 100,
        includedUserIds: ['secret_user'],
        excludedUserIds: ['banned_user'],
      },
    });
    const flagsMap = new Map([[flag.key, flag]]);

    const result = evaluateFlagsMap({
      flagsMap,
      environment: 'production',
      flagKeys: ['ai_recommendations', 'unknown_flag'],
      userId: 'normal_user',
    });

    expect(result).toEqual({
      ai_recommendations: { enabled: true, reason: 'percentage_rollout' },
      unknown_flag: { enabled: false, reason: 'flag_not_found' },
    });
    expect(result.ai_recommendations.includedUserIds).toBeUndefined();
    expect(result.ai_recommendations.excludedUserIds).toBeUndefined();
  });
});
