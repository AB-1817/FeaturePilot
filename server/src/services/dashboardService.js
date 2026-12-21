import { AuditLog } from '../models/AuditLog.js';
import { FeatureFlag } from '../models/FeatureFlag.js';
import { Project } from '../models/Project.js';

export async function getDashboardSummary() {
  const [totalProjects, totalFlags, flagStatsAgg, projects, recentActivity] = await Promise.all([
    Project.countDocuments(),
    FeatureFlag.countDocuments(),
    FeatureFlag.aggregate([
      {
        $group: {
          _id: null,
          devEnabled: { $sum: { $cond: ['$environments.development.enabled', 1, 0] } },
          stgEnabled: { $sum: { $cond: ['$environments.staging.enabled', 1, 0] } },
          prdEnabled: { $sum: { $cond: ['$environments.production.enabled', 1, 0] } },
          anyEnabled: {
            $sum: {
              $cond: [
                {
                  $or: [
                    '$environments.development.enabled',
                    '$environments.staging.enabled',
                    '$environments.production.enabled',
                  ],
                },
                1,
                0,
              ],
            },
          },
          avgDevRollout: { $avg: '$environments.development.rolloutPercentage' },
          avgStgRollout: { $avg: '$environments.staging.rolloutPercentage' },
          avgPrdRollout: { $avg: '$environments.production.rolloutPercentage' },
        },
      },
    ]),
    Project.find().sort({ createdAt: -1 }).limit(10),
    AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('actorId', 'name email')
      .populate('projectId', 'name slug'),
  ]);

  const stats = flagStatsAgg[0] ?? {
    devEnabled: 0,
    stgEnabled: 0,
    prdEnabled: 0,
    anyEnabled: 0,
    avgDevRollout: 0,
    avgStgRollout: 0,
    avgPrdRollout: 0,
  };

  const perProjectCounts = await FeatureFlag.aggregate([
    {
      $group: {
        _id: '$projectId',
        totalFlags: { $sum: 1 },
        devEnabled: { $sum: { $cond: ['$environments.development.enabled', 1, 0] } },
        stgEnabled: { $sum: { $cond: ['$environments.staging.enabled', 1, 0] } },
        prdEnabled: { $sum: { $cond: ['$environments.production.enabled', 1, 0] } },
      },
    },
  ]);

  const projectCountMap = new Map(perProjectCounts.map((item) => [item._id.toString(), item]));

  return {
    totals: {
      projects: totalProjects,
      flags: totalFlags,
      enabledFlags: stats.anyEnabled,
    },
    environments: [
      {
        environment: 'development',
        label: 'Development',
        enabledFlags: stats.devEnabled,
        disabledFlags: Math.max(0, totalFlags - stats.devEnabled),
        averageRollout: Math.round(stats.avgDevRollout ?? 0),
      },
      {
        environment: 'staging',
        label: 'Staging',
        enabledFlags: stats.stgEnabled,
        disabledFlags: Math.max(0, totalFlags - stats.stgEnabled),
        averageRollout: Math.round(stats.avgStgRollout ?? 0),
      },
      {
        environment: 'production',
        label: 'Production',
        enabledFlags: stats.prdEnabled,
        disabledFlags: Math.max(0, totalFlags - stats.prdEnabled),
        averageRollout: Math.round(stats.avgPrdRollout ?? 0),
      },
    ],
    projects: projects.map((project) => {
      const pStats = projectCountMap.get(project._id.toString()) ?? {
        totalFlags: 0,
        devEnabled: 0,
        stgEnabled: 0,
        prdEnabled: 0,
      };
      return {
        ...project.toSafeJSON(),
        stats: {
          totalFlags: pStats.totalFlags,
          enabledByEnvironment: {
            development: pStats.devEnabled,
            staging: pStats.stgEnabled,
            production: pStats.prdEnabled,
          },
        },
      };
    }),
    recentActivity: recentActivity.map((log) => ({
      ...log.toSafeJSON(),
      project:
        log.projectId && typeof log.projectId === 'object' && log.projectId.slug
          ? {
              id: log.projectId._id.toString(),
              name: log.projectId.name,
              slug: log.projectId.slug,
            }
          : null,
    })),
  };
}
