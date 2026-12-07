import { ApiError } from '../utils/ApiError.js';

function formatIssues(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || 'value',
    message: issue.message,
  }));
}

/**
 * Validates and replaces req.body / req.query / req.params with the parsed Zod output.
 * Usage: router.post('/', validate({ body: schema }), controller)
 */
export function validate(schemas) {
  return (req, _res, next) => {
    for (const key of ['params', 'query', 'body']) {
      const schema = schemas[key];
      if (!schema) continue;
      const result = schema.safeParse(req[key] ?? {});
      if (!result.success) {
        const errors = formatIssues(result.error);
        return next(ApiError.badRequest(errors[0]?.message || 'Invalid input', errors));
      }
      // req.query is a getter in Express 5, so shadow it with an own property
      Object.defineProperty(req, key, { value: result.data, writable: true, enumerable: true, configurable: true });
    }
    return next();
  };
}
