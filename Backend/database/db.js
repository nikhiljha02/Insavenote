
import mongoose from "mongoose";

export default async function connectDatabase() {
  const mongoUri =
    process.env.MONGODB_URI || process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is not configured");
  }

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS:
      Number(process.env.MONGO_CONNECT_TIMEOUT_MS) || 10000,
  });

  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

