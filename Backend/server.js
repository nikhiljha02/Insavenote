import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";
import connectDatabase from "./database/db.js";
import { assertNoteEncryptionKey } from "./database/noteCrypto.js";

const port = Number(process.env.PORT) || 8080;

async function startServer() {
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    throw new Error("Set SESSION_SECRET to a random value of at least 32 characters");
  }
  assertNoteEncryptionKey();
  await connectDatabase();

  const server = app.listen(port, () => {
    console.log(`InSaveNote API listening on port ${port}`);
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    });
  }
}

startServer().catch((error) => {
  console.error("Could not start the InSaveNote API:", error.message);
  process.exitCode = 1;
});
