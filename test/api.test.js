/**
 * Integration tests for the To-Do REST API.
 *
 * Runs against a local MongoDB using a dedicated `todo_api_test` database so
 * development data is never touched. Start with:  npm test
 */
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';

const createApp = require('../app');
const { Task } = require('../models/Task');

let server;
let baseUrl;

async function request(method, path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  const text = await res.text();
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
  }
  return { status: res.status, body: json };
}

before(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/todo_api_test');
  server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});

beforeEach(async () => {
  await Task.deleteMany({});
});

test('POST /api/tasks creates a task and returns 201', async () => {
  const res = await request('POST', '/api/tasks', {
    title: '  Write report  ',
    description: '5-6 pages',
    dueDate: '2026-12-20',
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.title, 'Write report'); // trimmed
  assert.equal(res.body.isCompleted, false); // default
  assert.ok(res.body.id); // auto-generated identifier
  assert.ok(res.body.createdAt);
  assert.ok(res.body.updatedAt);

  const stored = await Task.findById(res.body.id);
  assert.ok(stored, 'task must be persisted in MongoDB');
});

test('POST /api/tasks rejects a missing title with 400', async () => {
  const res = await request('POST', '/api/tasks', { description: 'no title' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.status, 400);
});

test('POST /api/tasks rejects a title longer than 100 characters with 400', async () => {
  const res = await request('POST', '/api/tasks', { title: 'a'.repeat(101) });
  assert.equal(res.status, 400);
});

test('POST /api/tasks rejects malformed JSON with 400', async () => {
  const res = await fetch(`${baseUrl}/api/tasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{ not json',
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error.status, 400);
});

test('GET /api/tasks returns 200 with all tasks', async () => {
  await Task.create([{ title: 'one' }, { title: 'two', isCompleted: true }]);
  const res = await request('GET', '/api/tasks');
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body));
  assert.equal(res.body.length, 2);
});

test('GET /api/tasks?completed=true filters completed tasks only', async () => {
  await Task.create([
    { title: 'open task' },
    { title: 'done task', isCompleted: true },
  ]);

  const done = await request('GET', '/api/tasks?completed=true');
  assert.equal(done.status, 200);
  assert.equal(done.body.length, 1);
  assert.equal(done.body[0].title, 'done task');

  const open = await request('GET', '/api/tasks?completed=false');
  assert.equal(open.body.length, 1);
  assert.equal(open.body[0].title, 'open task');
});

test('GET /api/tasks rejects an invalid completed filter with 400', async () => {
  const res = await request('GET', '/api/tasks?completed=maybe');
  assert.equal(res.status, 400);
});

test('GET /api/tasks/:id returns 200 with the matching task', async () => {
  const task = await Task.create({ title: 'find me' });
  const res = await request('GET', `/api/tasks/${task.id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.id, task.id);
});

test('GET /api/tasks/:id returns 404 for an unknown id', async () => {
  const res = await request('GET', '/api/tasks/000000000000000000000000');
  assert.equal(res.status, 404);
  assert.equal(res.body.error.status, 404);
});

test('GET /api/tasks/:id returns 404 for a malformed id', async () => {
  const res = await request('GET', '/api/tasks/not-an-id');
  assert.equal(res.status, 404);
});

test('PUT /api/tasks/:id fully replaces the task and returns 200', async () => {
  const task = await Task.create({ title: 'old title', description: 'old' });

  const res = await request('PUT', `/api/tasks/${task.id}`, {
    title: 'new title',
    isCompleted: true,
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.title, 'new title');
  assert.equal(res.body.isCompleted, true);
  assert.equal(res.body.description, undefined); // reset by full replacement

  const stored = await Task.findById(task.id);
  assert.equal(stored.title, 'new title');
});

test('PUT /api/tasks/:id returns 400 without a title and 404 for unknown id', async () => {
  const task = await Task.create({ title: 'x' });

  const bad = await request('PUT', `/api/tasks/${task.id}`, { description: 'y' });
  assert.equal(bad.status, 400);

  const missing = await request('PUT', '/api/tasks/000000000000000000000000', { title: 'z' });
  assert.equal(missing.status, 404);
});

test('PATCH /api/tasks/:id updates only the supplied fields', async () => {
  const task = await Task.create({ title: 'keep me', description: 'keep this' });

  const res = await request('PATCH', `/api/tasks/${task.id}`, { isCompleted: true });
  assert.equal(res.status, 200);
  assert.equal(res.body.isCompleted, true);
  assert.equal(res.body.title, 'keep me');
  assert.equal(res.body.description, 'keep this');
});

test('PATCH /api/tasks/:id returns 400 for a wrong field type', async () => {
  const task = await Task.create({ title: 'x' });
  const res = await request('PATCH', `/api/tasks/${task.id}`, { isCompleted: 'yes' });
  assert.equal(res.status, 400);
});

test('DELETE /api/tasks/:id removes the task and returns 204', async () => {
  const task = await Task.create({ title: 'delete me' });

  const res = await request('DELETE', `/api/tasks/${task.id}`);
  assert.equal(res.status, 204);

  const stored = await Task.findById(task.id);
  assert.equal(stored, null);

  const again = await request('DELETE', `/api/tasks/${task.id}`);
  assert.equal(again.status, 404);
});

test('unknown routes return a 404 JSON error', async () => {
  const res = await request('GET', '/api/unknown');
  assert.equal(res.status, 404);
  assert.equal(res.body.error.status, 404);
});
