import mongoose from 'mongoose';

/**
 * Establishes connection to MongoDB using MONGO_URI from environment variables.
 * Exits the process on initial connection failure so orchestrators can retry cleanly.
 */
export async function connectDB(uri = process.env.MONGO_URI) {
  if (!uri) {
    throw new Error('MONGO_URI is not defined in environment variables.');
  }

  const conn = await mongoose.connect(uri);
  console.log(`[DB] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
