import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import authRoute from "./Routes/route.js";
import notesRoute from "./Routes/noteRoute.js";
import connectDatabase, { disconnectDatabase } from "./database/db.js";

const app = express();

// Serialize requests sharing this isolate's Mongoose connection.
let requestQueue = Promise.resolve();

const allowedOrigins = [
  process.env.FRONTEND_URL,
  process.env.FRONTEND_LIVE_URL,
  "http://localhost:5173",
]
  .filter(Boolean)
  .flatMap((origin) => origin.split(",").map((item) => item.trim()));

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));
app.use(express.urlencoded({ extended: false, limit: "64kb" }));
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin))
        return callback(null, true);
      return callback(new Error("Origin is not allowed by CORS"));
    },
    credentials: true,
  }),
);

app.use(async (req, res, next) => {
  let release;
  let cleanupPromise;

  const previousRequest = requestQueue;

  requestQueue = new Promise((resolve) => {
    release = resolve;
  });

  await previousRequest;

  const cleanup = () => {
    if (!cleanupPromise) {
      cleanupPromise = disconnectDatabase()
        .catch((error) => {
          console.error("MongoDB disconnect error:", error.message);
        })
        .finally(() => {
          release();
        });
    }

    return cleanupPromise;
  };

  const originalEnd = res.end.bind(res);
  let ending = false;

  res.end = (...args) => {
    if (ending) return res;

    ending = true;

    cleanup().then(() => {
      originalEnd(...args);
    });

    return res;
  };

  try {
    await connectDatabase();
    next();
  } catch (error) {
    await cleanup();
    next(error);
  }
});

app.get("/api/health", (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  return res.status(connected ? 200 : 503).json({
    status: connected ? "success" : "unavailable",
    database: connected ? "connected" : "disconnected",
  });
});

app.use("/api/auth", authRoute);
app.use("/note", notesRoute);

app.use((_req, res) => res.status(404).json({ message: "Route not found" }));

app.use((error, _req, res, _next) => {
  if (error.message === "Origin is not allowed by CORS") {
    return res.status(403).json({ message: "Origin is not allowed" });
  }
  console.error("Unhandled API error:", error.message);
  return res.status(500).json({ message: "Internal server error" });
});

export default app;
