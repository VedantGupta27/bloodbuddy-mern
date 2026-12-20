import mongoose from 'mongoose';

const DEFAULT_URI = 'mongodb://127.0.0.1:27017/bloodbuddy';

/**
 * Connects Mongoose to MongoDB (local or Atlas) using MONGODB_URI from .env.
 * Fails fast with a readable message instead of silently falling back to files.
 */
export async function connectDB() {
  const uri = process.env.MONGODB_URI?.trim() || DEFAULT_URI;
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5 });
    console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
  } catch (err) {
    console.error(`[DB] Could not connect to MongoDB at ${uri.replace(/\/\/.*@/, '//***@')}`);
    console.error(`     ${err.message}`);
    console.error(
      '     Start MongoDB locally or set MONGODB_URI in server/.env (Atlas works too).',
    );
    process.exit(1);
  }
  // Make sure the 2dsphere + TTL + unique indexes exist before serving traffic.
  await mongoose.syncIndexes();
}
