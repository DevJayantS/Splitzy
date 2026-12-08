import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let memoryServer = null;

function isLocalMongoUri(uri) {
  return (
    uri.includes("127.0.0.1") ||
    uri.includes("localhost")
  );
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not defined in environment variables");
  }

  mongoose.set("strictQuery", true);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: isLocalMongoUri(uri) ? 2000 : 10000,
    });
    console.log(`MongoDB connected: ${mongoose.connection.host}`);
    return { embedded: false };
  } catch (err) {
    const canFallback =
      process.env.NODE_ENV !== "production" && isLocalMongoUri(uri);

    if (!canFallback) {
      throw err;
    }

    console.log(
      "Local MongoDB not running on 27017; starting embedded MongoDB server..."
    );

    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const dbPath = path.resolve(__dirname, "../../.mongodb-data");
    fs.mkdirSync(dbPath, { recursive: true });

    try {
      memoryServer = await MongoMemoryServer.create({
        instance: {
          dbName: "splitzy",
          dbPath,
          storageEngine: "wiredTiger",
        },
      });
    } catch {
      memoryServer = await MongoMemoryServer.create({
        instance: { dbName: "splitzy" },
      });
    }

    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    console.log(`Embedded MongoDB connected: ${memUri}`);
    return { embedded: true };
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
