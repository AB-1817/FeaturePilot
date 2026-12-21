import mongoose from 'mongoose';

const envConfigSchema = new mongoose.Schema(
  {
    enabled: {
      type: Boolean,
      default: false,
    },
    rolloutPercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    includedUserIds: {
      type: [String],
      default: [],
    },
    excludedUserIds: {
      type: [String],
      default: [],
    },
  },
  { _id: false }
);

const featureFlagSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    key: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: /^[a-z][a-z0-9_]*$/,
      minlength: 2,
      maxlength: 64,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    tags: {
      type: [String],
      default: [],
    },
    environments: {
      development: { type: envConfigSchema, default: () => ({}) },
      staging: { type: envConfigSchema, default: () => ({}) },
      production: { type: envConfigSchema, default: () => ({}) },
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

featureFlagSchema.index({ projectId: 1, key: 1 }, { unique: true });
featureFlagSchema.index({ key: 1 });
featureFlagSchema.index({ tags: 1 });

featureFlagSchema.methods.toSafeJSON = function toSafeJSON() {
  const defaultEnv = () => ({
    enabled: false,
    rolloutPercentage: 0,
    includedUserIds: [],
    excludedUserIds: [],
  });

  const envData = {};
  for (const envName of ['development', 'staging', 'production']) {
    const cfg = this.environments?.[envName];
    envData[envName] = cfg
      ? {
          enabled: Boolean(cfg.enabled),
          rolloutPercentage: Number(cfg.rolloutPercentage ?? 0),
          includedUserIds: Array.isArray(cfg.includedUserIds) ? cfg.includedUserIds : [],
          excludedUserIds: Array.isArray(cfg.excludedUserIds) ? cfg.excludedUserIds : [],
        }
      : defaultEnv();
  }

  return {
    id: this._id.toString(),
    projectId: this.projectId?.toString?.() ?? this.projectId,
    name: this.name,
    key: this.key,
    description: this.description,
    tags: this.tags ?? [],
    environments: envData,
    createdBy: this.createdBy?.toString?.() ?? this.createdBy,
    updatedBy: this.updatedBy?.toString?.() ?? this.updatedBy,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const FeatureFlag = mongoose.model('FeatureFlag', featureFlagSchema);
