import mongoose from 'mongoose';

const incidentUpdateSchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['Investigating', 'Identified', 'Resolved'],
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['Investigating', 'Identified', 'Resolved'],
      default: 'Investigating',
    },
    severity: {
      type: String,
      enum: ['SEV-1', 'SEV-2', 'SEV-3'],
      default: 'SEV-2',
    },
    updates: {
      type: [incidentUpdateSchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });

export const Incident = mongoose.model('Incident', incidentSchema);
