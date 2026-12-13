/**
 * Task Data Model (Mongoose schema).
 *
 * Schema attributes:
 *  - id           : auto-generated MongoDB ObjectId exposed as `_id` / `id`
 *  - title        : String, required, trimmed, maximum 100 characters
 *  - description  : String, optional
 *  - isCompleted  : Boolean, defaults to false
 *  - dueDate      : Date/Timestamp, optional
 *  - createdAt / updatedAt : automatic system timestamps
 */
const mongoose = require('mongoose');

const { Schema, model } = mongoose;

const TITLE_MAX_LENGTH = 100;

const taskSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minlength: [1, 'title must not be empty'],
      maxlength: [TITLE_MAX_LENGTH, `title must be at most ${TITLE_MAX_LENGTH} characters`],
    },
    description: {
      type: String,
      trim: true,
      default: undefined,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    dueDate: {
      type: Date,
      default: undefined,
    },
  },
  {
    // Automatic system timestamps.
    timestamps: true,
    // Expose `id` (string) in addition to `_id` and drop the raw __v field.
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

// Helpful compound index for the common "list my open tasks" query.
taskSchema.index({ isCompleted: 1, createdAt: -1 });

const Task = model('Task', taskSchema);

module.exports = { Task, TITLE_MAX_LENGTH };
