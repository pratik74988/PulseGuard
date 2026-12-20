import mongoose from 'mongoose';

const httpUrlRegex = /^https?:\/\/.+/i;

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      maxlength: [120, 'Service name cannot exceed 120 characters'],
    },
    url: {
      type: String,
      required: [true, 'Service URL is required'],
      trim: true,
      validate: {
        validator: (value) => {
          if (!httpUrlRegex.test(value)) return false;
          try {
            const parsed = new URL(value);
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
          } catch {
            return false;
          }
        },
        message: 'URL must be a valid HTTP or HTTPS URL',
      },
    },
    environment: {
      type: String,
      enum: {
        values: ['Production', 'Staging', 'Development'],
        message: 'Environment must be Production, Staging, or Development',
      },
      default: 'Production',
    },
    expectedStatus: {
      type: Number,
      default: 200,
      min: [100, 'Expected status must be at least 100'],
      max: [599, 'Expected status cannot exceed 599'],
    },
    currentStatus: {
      type: String,
      enum: ['UP', 'DOWN', 'UNKNOWN'],
      default: 'UNKNOWN',
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    lastLatencyMs: {
      type: Number,
      default: null,
    },
    monitoringEnabled: {
      type: Boolean,
      default: true,
    },
    checkIntervalMinutes: {
      type: Number,
      default: 5,
      min: [1, 'Check interval must be at least 1 minute'],
      max: [1440, 'Check interval cannot exceed 1440 minutes'],
    },
    failureThreshold: {
      type: Number,
      default: 1,
      min: [1, 'Failure threshold must be at least 1'],
      max: [10, 'Failure threshold cannot exceed 10'],
    },
    consecutiveFailures: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastSuccessAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

serviceSchema.index({ environment: 1, currentStatus: 1 });

export const Service = mongoose.model('Service', serviceSchema);
