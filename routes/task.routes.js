/**
 * Task route module — RESTful mapping for the Task resource.
 *
 *   POST   /api/tasks       CREATE
 *   GET    /api/tasks       READ ALL     (?completed=true|false, ?search=...)
 *   GET    /api/tasks/:id   READ ONE
 *   PUT    /api/tasks/:id   UPDATE (full replacement)
 *   PATCH  /api/tasks/:id   UPDATE (partial)
 *   DELETE /api/tasks/:id   DELETE
 */
const { Router } = require('express');
const controller = require('../controllers/task.controller');
const { asyncHandler } = require('../middleware/errorHandler');

const router = Router();

router
  .route('/')
  .post(asyncHandler(controller.createTask))
  .get(asyncHandler(controller.listTasks));

router
  .route('/:id')
  .get(asyncHandler(controller.getTask))
  .put(asyncHandler(controller.replaceTask))
  .patch(asyncHandler(controller.updateTask))
  .delete(asyncHandler(controller.deleteTask));

module.exports = router;
