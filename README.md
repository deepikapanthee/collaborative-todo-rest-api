# Collaborative To-Do List — REST API

A complete, production-ready **REST API collection** for a collaborative To-Do
List application, built with **Node.js + Express + MongoDB (Mongoose)**.

Implements strict RESTful naming, HTTP method routing, request/response
validation, consistent status-code signalling, database persistence and
centralised error handling.

## Endpoints

| Action         | Method & Path             | Success  | Error cases                                        |
| -------------- | ------------------------- | -------- | -------------------------------------------------- |
| **CREATE**     | `POST /api/tasks`         | `201`    | `400` invalid payload (missing/blank/long `title`) |
| **READ ALL**   | `GET /api/tasks`          | `200`    | `400` invalid query param                          |
| **READ ONE**   | `GET /api/tasks/:id`      | `200`    | `404` unknown/malformed id                         |
| **UPDATE**     | `PUT /api/tasks/:id`      | `200`    | `400` invalid payload, `404` unknown id            |
| **UPDATE**     | `PATCH /api/tasks/:id`    | `200`    | `400` invalid payload, `404` unknown id            |
| **DELETE**     | `DELETE /api/tasks/:id`   | `204`    | `404` unknown id                                   |
| Health check   | `GET /health`             | `200`    | —                                                  |

### Filtering

```
GET /api/tasks                 # all tasks
GET /api/tasks?completed=true  # only completed tasks
GET /api/tasks?completed=false # only open tasks
GET /api/tasks?search=report   # case-insensitive title/description search
```

### Error envelope

All errors return a clean JSON body — never a raw stack trace:

```json
{ "error": { "status": 404, "message": "Task with id \"...\" not found." } }
```

### Task object

```json
{
  "id": "6b1e89e83bf4fc52c83de8d9",
  "title": "Write assignment report",
  "description": "5-6 pages",
  "isCompleted": false,
  "dueDate": "2026-12-20T00:00:00.000Z",
  "createdAt": "2026-12-13T12:04:56.785Z",
  "updatedAt": "2026-12-13T12:04:56.785Z"
}
```

## Project structure

```
.
├── server.js                       # entry point: env, DB connection, HTTP listener
├── app.js                          # Express app factory (middleware + routes)
├── config/
│   └── db.js                       # Mongoose connection + graceful shutdown
├── models/
│   └── Task.js                     # Task data model (schema & validation)
├── controllers/
│   └── task.controller.js          # business logic for the 5 endpoints
├── routes/
│   └── task.routes.js              # RESTful HTTP method routing
├── middleware/
│   ├── validate.js                 # request payload validation
│   └── errorHandler.js             # 404 fallback + global error catcher
├── postman/
│   └── Collaborative-ToDo-List-API.postman_collection.json
├── api.http                        # VS Code REST Client / IntelliJ requests
├── docs/
│   └── DATABASE_SETUP.md           # database setup proof & instructions
├── test/                           # integration tests (node --test)
├── .env.example                    # environment template
└── REPORT.md                       # project report draft (APA 7th)
```

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Configure the database (see docs/DATABASE_SETUP.md)
cp .env.example .env

# 3. Run the server (MongoDB must be running locally)
npm start

# 4. Exercise the API
curl -X POST http://localhost:3000/api/tasks \
  -H 'Content-Type: application/json' \
  -d '{"title":"My first task"}'
curl http://localhost:3000/api/tasks
```

## Testing

```bash
npm test        # integration tests against a running local MongoDB
```

## API client collection

Import either file into your HTTP client:

- `postman/Collaborative-ToDo-List-API.postman_collection.json` → Postman
- `api.http` → VS Code REST Client / IntelliJ HTTP Client

Both contain pre-configured sample requests (and negative tests) for all five
endpoints.

## License

MIT
