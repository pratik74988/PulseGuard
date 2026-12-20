/**
 * Custom application error carrying an HTTP status code and optional details.
 */
export class AppError extends Error {
  constructor(message, statusCode = 500, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    errors: [],
  });
}

/**
 * Centralized Express error handler returning a consistent JSON envelope:
 * { success: false, message: "...", errors: [...] }
 */
export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = Array.isArray(err.errors) ? err.errors : [];

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Database validation failed';
    errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path} format`;
    errors = [{ field: err.path, message: `"${err.value}" is not valid` }];
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'Duplicate resource conflict';
    errors = Object.keys(err.keyPattern || {}).map((field) => ({
      field,
      message: `${field} must be unique`,
    }));
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors,
  });
}
