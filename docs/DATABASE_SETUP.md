# Database Setup Proof — MongoDB + Mongoose

This document explains how to configure the environment variables and connect
the API to a local or cloud MongoDB instance so the live endpoints can be
tested. The API uses **MongoDB** with the **Mongoose** ODM (see
`config/db.js` and `models/Task.js`).

---

## 1. Environment variables

Copy the template and edit the values:

```bash
cp .env.example .env
```

| Variable       | Required | Description                                                        | Example                                                          |
| -------------- | -------- | ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `PORT`         | No       | HTTP port the server binds to (default `3000`)                     | `3000`                                                           |
| `MONGODB_URI`  | **Yes**  | Full MongoDB connection string, including database name             | `mongodb://127.0.0.1:27017/todo_api`                             |
| `CORS_ORIGIN`  | No       | Comma-separated allowed origins (`*` = all)                         | `http://localhost:5173`                                          |

`.env` is listed in `.gitignore`, so credentials are never committed.

---

## 2. Option A — Local MongoDB (used for development & the demo)

### 2.1 Install and start MongoDB

```bash
# Debian/Ubuntu
sudo apt-get install -y mongodb-org        # or: sudo apt install mongodb
sudo systemctl start mongod
sudo systemctl status mongod               # must be "active"
```

Verify the server is listening:

```bash
mongosh --eval "db.runCommand({ ping: 1 })"
# -> { ok: 1 }
```

### 2.2 Point the API at the local instance

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/todo_api
```

`todo_api` is the database name; Mongoose creates it on first write. The
`tasks` collection is created automatically from the schema.

### 2.3 Start the API

```bash
npm install
npm start
# [db] MongoDB connected: 127.0.0.1/todo_api
# [server] To-Do REST API listening on http://localhost:3000
```

### 2.4 Confirm the data is persisted

```bash
# Create a task
curl -X POST http://localhost:3000/api/tasks \
  -H 'Content-Type: application/json' \
  -d '{"title":"Persisted task","dueDate":"2026-12-20"}'

# Restart the server, then read it back — the record survives the restart
curl http://localhost:3000/api/tasks

# Inspect the raw database (proof of persistence)
mongosh todo_api --eval "db.tasks.find().pretty()"
```

Expected shell output:

```
[db] MongoDB connected: 127.0.0.1/todo_api
[server] To-Do REST API listening on http://localhost:3000
```

---

## 3. Option B — MongoDB Atlas (cloud)

1. Create a free M0 cluster at <https://www.mongodb.com/atlas>.
2. **Database Access** → add a user with *Read and write to any database*.
3. **Network Access** → add your IP address (or `0.0.0.0/0` for quick testing).
4. **Connect** → *Drivers* → copy the connection string and replace
   `<username>`, `<password>` and the database name:

```dotenv
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/todo_api?retryWrites=true&w=majority
```

5. Restart the API — the startup log should show the Atlas host instead of
   `127.0.0.1`.

---

## 4. Data model (what gets persisted)

Defined in `models/Task.js`:

| Attribute    | Type            | Rules                                             |
| ------------ | --------------- | ------------------------------------------------- |
| `id`         | ObjectId        | Auto-generated unique resource identifier (`_id`) |
| `title`      | String          | **Required**, trimmed, max **100** characters     |
| `description`| String          | Optional                                          |
| `isCompleted`| Boolean         | Defaults to `false`                               |
| `dueDate`    | Date/Timestamp  | Optional                                          |
| `createdAt`  | Timestamp       | Automatic system timestamp (`timestamps: true`)   |
| `updatedAt`  | Timestamp       | Automatic system timestamp (`timestamps: true`)   |

---

## 5. Troubleshooting

| Symptom                                         | Fix                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------- |
| `[startup] Could not connect to MongoDB`        | Start MongoDB (`sudo systemctl start mongod`) or check `MONGODB_URI` |
| `Authentication failed`                         | Verify username/password and `authSource=admin`                     |
| `MongooseServerSelectionError: connect ETIMEDOUT` | Check network access / Atlas IP allow-list                        |
| Port already in use                             | Change `PORT` in `.env`                                             |
