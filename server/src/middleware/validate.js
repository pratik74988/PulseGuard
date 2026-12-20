import mongoose from 'mongoose';

/**
 * Validates request body/query against a Zod schema and replaces the property
 * with the coerced & stripped result.
 */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    // Drop empty-string optional query params so filters like ?environment= don't fail enum checks.
    const raw =
      source === 'query'
        ? Object.fromEntries(Object.entries(req.query || {}).filter(([, v]) => v !== ''))
        : req[source];

    const result = schema.safeParse(raw);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    req[source] = result.data;
    return next();
  };
}

/**
 * Rejects malformed MongoDB ObjectIds before hitting the database.
 */
export function validateObjectId(paramName = 'id') {
  return (req, res, next) => {
    const id = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${paramName} format`,
        errors: [{ field: paramName, message: `"${id}" is not a valid MongoDB ObjectId` }],
      });
    }
    return next();
  };
}
