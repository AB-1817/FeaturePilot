import mongoose from 'mongoose';

const environmentKeySchema = new mongoose.Schema(
  {
    keyHash: {
      type: String,
      required: true,
      select: false,
    },
    prefix: {
      type: String,
      required: true,
    },
    rotatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    environmentKeys: {
      development: { type: environmentKeySchema, required: true },
      staging: { type: environmentKeySchema, required: true },
      production: { type: environmentKeySchema, required: true },
    },
    createdBy: {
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

projectSchema.index({ 'environmentKeys.development.keyHash': 1 }, { unique: true });
projectSchema.index({ 'environmentKeys.staging.keyHash': 1 }, { unique: true });
projectSchema.index({ 'environmentKeys.production.keyHash': 1 }, { unique: true });
projectSchema.index({ createdBy: 1 });

projectSchema.methods.toSafeJSON = function toSafeJSON() {
  const safeKeys = {};
  for (const envName of ['development', 'staging', 'production']) {
    const entry = this.environmentKeys?.[envName];
    safeKeys[envName] = entry
      ? {
          prefix: entry.prefix,
          rotatedAt: entry.rotatedAt,
        }
      : null;
  }

  return {
    id: this._id.toString(),
    name: this.name,
    slug: this.slug,
    description: this.description,
    environmentKeys: safeKeys,
    createdBy: this.createdBy?.toString?.() ?? this.createdBy,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Project = mongoose.model('Project', projectSchema);
