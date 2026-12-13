/**
 * Central error handling middleware.
 *
 * Every error thrown (or passed to `next(err)`) anywhere in the application
 * funnels through here so the client always receives a clean, structured JSON
 * error body and never a raw stack trace.
 *
 * Error shape: { "error": { "status": <code>, "message": "<human readable>" } }
 */

/** HTTP status used for unexpected runtime failures. */
const INTERNAL_STATUS = 500;

/**
 * 404 fallback for unknown routes (mounted after all routers).
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      status: 404,
      message: `Route ${req.method} ${req.originalUrl} not found.`,
    },
  });
}

/**
 * Global error catcher.
 *
 * @param {Error} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // Malformed JSON body produced by express.json() -> 400, not 500.
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({
      error: { status: 400, message: 'Invalid JSON in request body.' },
    });
  }

  // Body parser payload too large -> 413.
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      error: { status: 413, message: 'Request body is too large.' },
    });
  }

  // Mongoose validation errors coming from the model layer -> 400.
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      error: { status: 400, message: messages.join(' ') || 'Validation failed.' },
    });
  }

  // Cast errors (unexpected ObjectId formats slipping past pre-checks) -> 404.
  if (err.name === 'CastError') {
    return res.status(404).json({
      error: { status: 404, message: `Resource with id "${err.value}" not found.` },
    });
  }

  // Anything else is an unexpected runtime failure: log it server-side, but
  // return a clean 500 without leaking the stack trace to the client.
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 500
    ? err.status
    : INTERNAL_STATUS;

  if (status >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl} ->`, err);
  }

  return res.status(status).json({
    error: {
      status,
      message: status >= 500
        ? 'Internal Server Error. The request could not be completed.'
        : err.message || 'Request failed.',
    },
  });
}

/**
 * Wrap an async route handler so rejected promises reach the global
 * error handler instead of hanging the request.
 *
 * @param {(req: any, res: any, next: Function) => Promise<any>} fn
 */
function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = { errorHandler, notFoundHandler, asyncHandler };
