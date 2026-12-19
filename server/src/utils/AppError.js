// An expected, client-facing error. Anything else that reaches the error handler is a 500.
class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const notFound = (what = 'Resource') => new AppError(404, 'NOT_FOUND', `${what} not found`);

module.exports = { AppError, notFound };
