import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      index: true,
    },
    entityType: {
      type: String,
      enum: ['project', 'feature_flag', 'api_key'],
      required: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    description: {
      type: String,
      required: true,
      maxlength: 500,
    },
    changes: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

auditLogSchema.index({ projectId: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ projectId: 1, action: 1 });
auditLogSchema.index({ entityType: 1 });

auditLogSchema.methods.toSafeJSON = function toSafeJSON() {
  const actor = this.actorId && typeof this.actorId === 'object' && this.actorId.email
    ? {
        id: this.actorId._id.toString(),
        name: this.actorId.name,
        email: this.actorId.email,
      }
    : {
        id: this.actorId?.toString?.() ?? this.actorId,
        name: null,
        email: null,
      };

  return {
    id: this._id.toString(),
    actor,
    projectId: this.projectId?.toString?.() ?? this.projectId,
    action: this.action,
    entityType: this.entityType,
    entityId: this.entityId ? this.entityId.toString() : null,
    description: this.description,
    changes: this.changes ?? null,
    createdAt: this.createdAt,
  };
};

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
