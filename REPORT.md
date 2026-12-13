# Project Report — Collaborative To-Do List REST API

---

## Cover Page

**Design and Implementation of a Production-Ready REST API Collection for a Collaborative To-Do List Application**

| | |
| --- | --- |
| **Student Name** | Deepika Panthee |
| **Course** | [Course Name / Code] |
| **Instructor** | [Instructor Name] |
| **Submission Date** | 13 December 2026 |
| **Repository** | https://github.com/deepikapanthee/collaborative-todo-rest-api |

---

## 1. Introduction

Modern web applications are built around client–server architectures in which
the server exposes a well-defined application programming interface (API) that
clients consume. This project designs and implements a complete,
production-ready **REST API collection** for a collaborative To-Do List
application. The collection covers server-side architecture, HTTP method
routing, request and response validation, status-code signalling, and database
persistence (Panthee, 2026).

Representational State Transfer (REST) is an architectural style in which
resources are addressed with uniform identifiers and manipulated through a
small, uniform set of HTTP methods (Fielding, 2000). Following those
conventions, the service exposes six routes under the `/api/tasks` resource
collection: create, read-all, read-one, full update (PUT), partial update
(PATCH) and delete.

The implementation uses **Node.js 20** with the **Express** framework
(Express.js, n.d.) and **MongoDB** as the persistent data store, accessed
through the **Mongoose** object data modeling (ODM) library (MongoDB, Inc.,
n.d.). The report describes the implementation, presents the results of an
integration test suite and a live endpoint walkthrough, and concludes with an
evaluation of the delivered artefacts.

> **Deliverables in this repository:** source code (`server.js`, `app.js`,
> modular `routes/`, `controllers/`, `models/`, `middleware/` and `config/`),
> a Postman collection plus `api.http` file, the database setup proof
> (`docs/DATABASE_SETUP.md`), an automated test suite, and this report.

---

## 2. Implementation Details

### 2.1 System architecture

The application follows a layered architecture that separates transport,
business logic and persistence concerns (see *Screenshot 1: project folder
structure*):

| Layer | Files | Responsibility |
| --- | --- | --- |
| Entry point | `server.js` | Loads `.env`, connects to MongoDB, starts the HTTP listener, handles graceful shutdown |
| Application factory | `app.js` | Registers middleware, routes, the 404 fallback and the global error catcher |
| Routing | `routes/task.routes.js` | Maps HTTP methods and path parameters to controllers |
| Controllers | `controllers/task.controller.js` | Business logic, status-code decisions, validation orchestration |
| Validation | `middleware/validate.js` | Normalises and validates incoming JSON payloads |
| Error handling | `middleware/errorHandler.js` | Global error catcher and async handler wrapper |
| Persistence | `models/Task.js`, `config/db.js` | Task schema and Mongoose connection lifecycle |

Because `app.js` exports a factory rather than a listening server, the same
application object is reused by the integration tests without modification.

![Screenshot 1 — Source code repository structure](docs/screenshots/01-project-structure.png)

*Figure 1. Clean project folder containing the backend entry script, modular
routing patterns, configuration and data schema code.*

### 2.2 Database schema and persistence

The Task data model (`models/Task.js`) is defined with Mongoose and persisted
in MongoDB (see *Screenshot 2: Task schema source code*):

| Attribute | Type | Rules |
| --- | --- | --- |
| `id` | ObjectId | Auto-generated unique resource identifier, exposed as `id` |
| `title` | String | Required, trimmed, maximum 100 characters |
| `description` | String | Optional |
| `isCompleted` | Boolean | Defaults to `false` |
| `dueDate` | Date | Optional ISO-8601 timestamp |
| `createdAt` / `updatedAt` | Timestamp | Automatic system timestamps via `timestamps: true` |

![Screenshot 2 — Task data model](docs/screenshots/02-task-schema.png)

*Figure 2. Task data model source code showing the required, trimmed,
100-character title rule and the automatic system timestamps.*

A compound index on `{ isCompleted: 1, createdAt: -1 }` supports the common
"list open tasks" query. Connection settings live in `config/db.js`; the URI is
supplied by the `MONGODB_URI` environment variable, so local and cloud
(Atlas) deployments require no code changes. Full setup instructions are
documented in `docs/DATABASE_SETUP.md`.

### 2.3 Endpoint engineering

All endpoints are mapped with RESTful naming and appropriate HTTP verbs:

| Action | Method and path | Success | Error signalling |
| --- | --- | --- | --- |
| CREATE | `POST /api/tasks` | `201 Created` + new object | `400 Bad Request` when `title` is missing, blank, over 100 characters, or a field has the wrong type |
| READ ALL | `GET /api/tasks` | `200 OK` + JSON array | `400` for an invalid `completed` query value |
| READ ONE | `GET /api/tasks/:id` | `200 OK` + object | `404 Not Found` with a JSON error message |
| UPDATE | `PUT /api/tasks/:id` | `200 OK` + fully updated object | `400` invalid payload, `404` unknown id |
| UPDATE | `PATCH /api/tasks/:id` | `200 OK` + updated object | `400` invalid payload, `404` unknown id |
| DELETE | `DELETE /api/tasks/:id` | `204 No Content` | `404` unknown id |

**Filtering.** `GET /api/tasks` accepts the optional query parameter
`completed` (`true`/`false`) and a `search` string, e.g.
`GET /api/tasks?completed=true` returns only completed items; the result is
always a `200 OK` JSON array.

**Validation.** The `validateTaskPayload()` helper normalises the body
(trims `title`, parses `dueDate`, rejects unknown keys) and collects *all*
problems into a single response:

```json
{ "error": { "status": 400, "message": "Validation failed: Field \"title\" is required." } }
```

**Path parameters.** `:id` values are checked with
`mongoose.Types.ObjectId.isValid()` before querying, so a malformed identifier
produces a clean `404` instead of a Mongoose cast error.

### 2.4 Global architecture and error handling

- **Middleware layers.** `express.json({ limit: '100kb' })` safely parses
  incoming JSON bodies, `cors` handles cross-origin policy, and a lightweight
  request logger records each call in development.
- **Robust error catcher.** A single `app.use(errorHandler)` middleware sits
  after every route. It translates malformed JSON (`400`), oversized payloads
  (`413`), Mongoose validation errors (`400`) and cast errors (`404`); any
  other runtime failure — including a database drop — is logged server-side
  and returned to the client as a clean
  `500 Internal Server Error` JSON body with **no stack trace leaked**
  (see *Screenshot 3: 500 error response*).
- **Async safety.** Every controller is wrapped with `asyncHandler()` so a
  rejected promise reaches the global catcher instead of hanging the request.
- **Graceful shutdown.** `SIGINT`/`SIGTERM` close the HTTP server and the
  MongoDB connection cleanly.

![Screenshot 3 — Global error catcher and live database-drop response](docs/screenshots/03-global-error-handler.png)

*Figure 3. Global error-handling middleware (left) and a live database-drop
test (right): the raw `MongoServerSelectionError` stays in the server log
while the client receives only a clean `500 Internal Server Error` JSON body.*

### 2.5 API client collection

`postman/Collaborative-ToDo-List-API.postman_collection.json` contains
pre-configured requests with automated tests for all five endpoints, plus
negative cases (missing title, unknown id). `api.http` provides the same
requests for the VS Code REST Client and IntelliJ HTTP Client.

---

## 3. Results

### 3.1 Automated integration tests

The suite (`test/api.test.js`) runs against a dedicated `todo_api_test`
database with `npm test`. Result:

```
# tests 16
# pass 16
# fail 0
```

Coverage includes: creation and persistence, title trimming, `400` for
missing/oversized titles, malformed JSON, read-all, `completed` filtering,
read-one `200`/`404`, PUT replacement, PATCH partial update, DELETE `204` and
repeat-delete `404`, and the unknown-route fallback.

![Screenshot 4 — Automated integration test results](docs/screenshots/04-test-results.png)

*Figure 4. Integration test suite output: 16 of 16 tests passing.*

### 3.2 Live endpoint walkthrough

The API was started against a local MongoDB
(`[db] MongoDB connected: 127.0.0.1/todo_api`) and exercised with `curl`
(see *Screenshot 5: POST returning 201*, *Screenshot 6: GET returning 200*,
*Screenshot 7: 404 Not Found*):

| Request | Response status | Observed behaviour |
| --- | --- | --- |
| `POST /api/tasks` with valid payload | `201` | Task returned with `id`, `createdAt`, `updatedAt` |
| `POST /api/tasks` without `title` | `400` | Clean JSON validation error |
| `POST /api/tasks` with 120-character title | `400` | Length rule enforced |
| `POST` malformed JSON | `400` | `Invalid JSON in request body.` |
| `GET /api/tasks` | `200` | Array of stored tasks |
| `GET /api/tasks?completed=true` | `200` | Only completed tasks returned |
| `GET /api/tasks/:id` (existing) | `200` | Matching task object |
| `GET /api/tasks/:id` (unknown/malformed) | `404` | JSON error message |
| `PUT /api/tasks/:id` | `200` | Fully updated object; omitted fields reset |
| `PUT` without `title` | `400` | Validation enforced |
| `PATCH /api/tasks/:id` | `200` | Only supplied fields changed |
| `DELETE /api/tasks/:id` | `204` | Record removed from MongoDB |
| `DELETE` again | `404` | Resource already gone |
| Unknown route | `404` | JSON fallback error |

Persistence was confirmed by restarting the server and re-reading the created
records, and by inspecting the `tasks` collection directly with `mongosh`.

![Screenshot 5 — CREATE returns 201 Created](docs/screenshots/05-create-201.png)

*Figure 5. CREATE (`POST /api/tasks`) returns `201 Created` with the newly
created task object; an invalid payload returns `400 Bad Request` with a clean
JSON validation message.*

![Screenshot 6 — READ ALL returns 200 OK with query filtering](docs/screenshots/06-read-200.png)

*Figure 6. READ ALL (`GET /api/tasks?completed=true`) returns `200 OK` with
the filtered JSON array.*

![Screenshot 7 — READ ONE returns 404 Not Found](docs/screenshots/07-not-found-404.png)

*Figure 7. READ ONE (`GET /api/tasks/:id`) returns `404 Not Found` with a
proper JSON error message when the id does not exist.*

> **Note for submission:** all figures above were captured from the live
> application. During the 3–5 minute operational walkthrough video, repeat
> these steps on screen (start the server, run each request in Postman/curl)
> and add the video link here before submitting.

---

## 4. Conclusion

The project delivered a complete, production-ready REST API collection for a
collaborative To-Do List application. All required functional endpoints were
implemented with strict RESTful naming and correct HTTP semantics: `201
Created` on create, `200 OK` for reads and updates (including optional
query-parameter filtering), `204 No Content` on delete, `400 Bad Request` for
validation failures and `404 Not Found` for missing resources. A layered
architecture with central middleware, a global error catcher that never leaks
stack traces, and MongoDB persistence through Mongoose satisfy the
architectural requirements. The 16 passing integration tests, the Postman and
`api.http` collections, and the database setup documentation provide
reproducible evidence of a working system.

Possible extensions include authentication and per-user task ownership
(required for genuine collaboration), pagination for large task lists, and
rate limiting for public deployments.

---

## References

Fielding, R. T. (2000). *Architectural styles and the design of
network-based software architectures* [Doctoral dissertation, University of
California, Irvine]. https://www.ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm

Express.js. (n.d.). *Express — Fast, unopinionated, minimalist web framework
for Node.js*. Express.js. https://expressjs.com/

MongoDB, Inc. (n.d.). *Mongoose ODM — documentation*. Mongoose.
https://mongoosejs.com/

Panthee, D. (2026). *Design and implementation of a production-ready REST API
collection for a collaborative To-Do list application* [Unpublished project
report].
