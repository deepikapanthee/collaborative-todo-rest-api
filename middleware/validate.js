/**
 * Request validation helpers.
 *
 * Hand-rolled, dependency-free validators that turn an incoming JSON payload
 * into a normalized task payload, collecting every problem into a single
 * 400 Bad Request response instead of failing one field at a time.
 */
const mongoose = require('mongoose');
const { TITLE_MAX_LENGTH } = require('../models/Task');

/**
 * Validate and normalize the body of POST / PUT / PATCH /api/tasks.
 *
 * Rules:
 *  - `title` is required for POST and PUT (full replacement).
 *  - `title` is optional for PATCH (partial update) but must be a valid
 *    non-empty, trimmed string of at most 100 characters when present.
 *  - `description` must be a string when present.
 *  - `isCompleted` must be a boolean when present.
 *  - `dueDate` must be a valid date when present.
 *  - Unknown keys are rejected to keep the API surface predictable.
 *
 * @param {object} body    parsed JSON request body
 * @param {'create'|'full-update'|'partial-update'} mode
 * @returns {{ errors: string[], value: object }}
 */
function validateTaskPayload(body, mode) {
  const errors = [];
  const value = {};

  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: ['Request body must be a JSON object.'], value };
  }

  const allowedKeys = ['title', 'description', 'isCompleted', 'dueDate'];
  for (const key of Object.keys(body)) {
    if (!allowedKeys.includes(key)) {
      errors.push(`Unknown field "${key}". Allowed fields: ${allowedKeys.join(', ')}.`);
    }
  }

  const hasTitle = Object.prototype.hasOwnProperty.call(body, 'title');
  const titleRequired = mode !== 'partial-update';

  if (titleRequired && !hasTitle) {
    errors.push('Field "title" is required.');
  } else if (hasTitle) {
    if (typeof body.title !== 'string') {
      errors.push('Field "title" must be a string.');
    } else {
      const title = body.title.trim();
      if (title.length === 0) {
        errors.push('Field "title" must not be empty.');
      } else if (title.length > TITLE_MAX_LENGTH) {
        errors.push(`Field "title" must be at most ${TITLE_MAX_LENGTH} characters.`);
      } else {
        value.title = title;
      }
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'description')) {
    if (body.description === null || body.description === undefined) {
      // Treat explicit null as "clear the value" on updates, ignore on create.
      if (mode !== 'create') value.description = undefined;
    } else if (typeof body.description !== 'string') {
      errors.push('Field "description" must be a string.');
    } else {
      value.description = body.description.trim();
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'isCompleted')) {
    if (typeof body.isCompleted !== 'boolean') {
      errors.push('Field "isCompleted" must be a boolean (true or false).');
    } else {
      value.isCompleted = body.isCompleted;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'dueDate')) {
    if (body.dueDate === null || body.dueDate === undefined) {
      if (mode !== 'create') value.dueDate = undefined;
    } else {
      const parsed = new Date(body.dueDate);
      if (Number.isNaN(parsed.getTime())) {
        errors.push('Field "dueDate" must be a valid ISO-8601 date/timestamp.');
      } else {
        value.dueDate = parsed;
      }
    }
  }

  return { errors, value };
}

/**
 * Validate the `:id` path parameter.
 *
 * @param {string} id
 * @returns {boolean} true when the id is a syntactically valid ObjectId
 */
function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

module.exports = { validateTaskPayload, isValidObjectId };
