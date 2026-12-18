const { AppError } = require('../utils/AppError');

// validate({ body, params, query }) parses each part with its zod schema and replaces it with the parsed value,
// so controllers only ever see trimmed, typed, whitelisted input.
const validate = (schemas) => (req, res, next) => {
  const details = [];
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part] ?? {});
    if (result.success) {
      req[part] = result.data;
    } else {
      for (const issue of result.error.issues) {
        details.push({ location: part, path: issue.path.join('.'), message: issue.message });
      }
    }
  }
  if (details.length) return next(new AppError(422, 'VALIDATION_ERROR', 'Request validation failed', details));
  return next();
};

module.exports = { validate };
