import mongoose from 'mongoose';

const healthCheckSchema = new mongoose.Schema({
  service: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service',
    required: true,
    index: true,
  },
  statusCode: {
    type: Number,
    default: null,
  },
  responseTimeMs: {
    type: Number,
    required: true,
    min: 0,
  },
  isSuccess: {
    type: Boolean,
    required: true,
  },
  errorMessage: {
    type: String,
    default: null,
  },
  checkedAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

healthCheckSchema.index({ service: 1, checkedAt: -1 });

export const HealthCheck = mongoose.model('HealthCheck', healthCheckSchema);
