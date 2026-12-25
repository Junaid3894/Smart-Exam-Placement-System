const { AppError } = require('../utils/errors');

function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      return next(new AppError(issues[0]?.message || 'Validation error', 400, 'VALIDATION_ERROR', issues));
    }
    req[source] = parsed.data;
    next();
  };
}

module.exports = validate;
