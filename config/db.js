/**
 * Database connection layer.
 *
 * Establishes a single Mongoose connection to MongoDB using the connection
 * string supplied by the environment (MONGODB_URI) and wires the process
 * lifecycle events so the connection is closed gracefully on shutdown.
 */
const mongoose = require('mongoose');

/**
 * Connect to MongoDB.
 * Retries are intentionally left to the caller / process manager so that
 * failures surface immediately as a clean startup error.
 *
 * @returns {Promise<typeof mongoose>}
 */
async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/todo_api';

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(uri, {
    // Mongoose 8 defaults are sufficient; these options keep queries snappy.
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });

  console.log(`[db] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);

  // Surface unexpected connection drops instead of failing silently.
  mongoose.connection.on('error', (err) => {
    console.error(`[db] MongoDB connection error: ${err.message}`);
  });
  mongoose.connection.on('disconnected', () => {
    console.warn('[db] MongoDB disconnected.');
  });

  return conn;
}

/**
 * Close the MongoDB connection (used on shutdown and in tests).
 */
async function disconnectDB() {
  await mongoose.connection.close();
  console.log('[db] MongoDB connection closed.');
}

module.exports = { connectDB, disconnectDB };
