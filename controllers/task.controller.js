/**
 * Task controllers — all business logic for /api/tasks lives here so the
 * route file only deals with HTTP wiring.
 */
const { Task } = require('../models/Task');
const { validateTaskPayload, isValidObjectId } = require('../middleware/validate');

/** Standard JSON error envelope. */
function sendError(res, status, message) {
  return res.status(status).json({ error: { status, message } });
}

/**
 * CREATE — POST /api/tasks
 * Validates the payload, persists the task and returns 201 Created.
 */
async function createTask(req, res) {
  const { errors, value } = validateTaskPayload(req.body, 'create');
  if (errors.length > 0) {
    return sendError(res, 400, `Validation failed: ${errors.join(' ')}`);
  }

  const task = await Task.create(value);
  return res.status(201).json(task);
}

/**
 * READ ALL — GET /api/tasks
 * Supports optional filtering: ?completed=true|false
 * Returns 200 OK with a JSON array (possibly filtered).
 */
async function listTasks(req, res) {
  const filter = {};
  const { completed, search } = req.query;

  if (completed !== undefined) {
    if (completed !== 'true' && completed !== 'false') {
      return sendError(res, 400, 'Query parameter "completed" must be "true" or "false".');
    }
    filter.isCompleted = completed === 'true';
  }

  if (search !== undefined) {
    if (typeof search !== 'string' || search.trim() === '') {
      return sendError(res, 400, 'Query parameter "search" must be a non-empty string.');
    }
    // Case-insensitive partial match on title or description.
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { description: regex }];
  }

  const tasks = await Task.find(filter).sort({ createdAt: -1 });
  return res.status(200).json(tasks);
}

/**
 * READ INDIVIDUAL — GET /api/tasks/:id
 * 200 OK with the matching task, or 404 Not Found.
 */
async function getTask(req, res) {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return sendError(res, 404, `Task with id "${id}" not found.`);
  }

  const task = await Task.findById(id);
  if (!task) {
    return sendError(res, 404, `Task with id "${id}" not found.`);
  }
  return res.status(200).json(task);
}

/**
 * UPDATE — PUT /api/tasks/:id  (full replacement)
 * Validates the incoming modifications, returns 200 OK with the fully
 * updated object, or 404 Not Found.
 */
async function replaceTask(req, res) {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return sendError(res, 404, `Task with id "${id}" not found.`);
  }

  const { errors, value } = validateTaskPayload(req.body, 'full-update');
  if (errors.length > 0) {
    return sendError(res, 400, `Validation failed: ${errors.join(' ')}`);
  }

  // Full replacement: fields absent from the payload are reset to defaults.
  const update = { $set: {}, $unset: {} };
  update.$set.title = value.title;
  update.$set.isCompleted = value.isCompleted ?? false;
  if (value.description === undefined) update.$unset.description = '';
  else update.$set.description = value.description;
  if (value.dueDate === undefined) update.$unset.dueDate = '';
  else update.$set.dueDate = value.dueDate;

  const task = await Task.findByIdAndUpdate(id, update, {
    new: true, // return the modified document
    runValidators: true,
  });

  if (!task) {
    return sendError(res, 404, `Task with id "${id}" not found.`);
  }
  return res.status(200).json(task);
}

/**
 * UPDATE — PATCH /api/tasks/:id  (partial update)
 * Only the supplied fields are modified.
 */
async function updateTask(req, res) {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return sendError(res, 404, `Task with id "${id}" not found.`);
  }

  const { errors, value } = validateTaskPayload(req.body, 'partial-update');
  if (errors.length > 0) {
    return sendError(res, 400, `Validation failed: ${errors.join(' ')}`);
  }

  // Only the supplied fields are modified; an explicit `null` clears the field.
  const update = { $set: {}, $unset: {} };
  for (const [key, val] of Object.entries(value)) {
    if (val === undefined) update.$unset[key] = '';
    else update.$set[key] = val;
  }

  if (Object.keys(update.$set).length === 0 && Object.keys(update.$unset).length === 0) {
    // Empty / no-op patch: return the untouched resource.
    const existing = await Task.findById(id);
    if (!existing) {
      return sendError(res, 404, `Task with id "${id}" not found.`);
    }
    return res.status(200).json(existing);
  }

  const task = await Task.findByIdAndUpdate(id, update, {
    new: true,
    runValidators: true,
  });

  if (!task) {
    return sendError(res, 404, `Task with id "${id}" not found.`);
  }
  return res.status(200).json(task);
}

/**
 * DELETE — DELETE /api/tasks/:id
 * Removes the resource; returns 204 No Content (or 404 when missing).
 */
async function deleteTask(req, res) {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return sendError(res, 404, `Task with id "${id}" not found.`);
  }

  const task = await Task.findByIdAndDelete(id);
  if (!task) {
    return sendError(res, 404, `Task with id "${id}" not found.`);
  }
  return res.status(204).send();
}

module.exports = {
  createTask,
  listTasks,
  getTask,
  replaceTask,
  updateTask,
  deleteTask,
};
