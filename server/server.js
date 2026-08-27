import "dotenv/config";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";
import expenseRoutes from "./routes/expenses.js";
import { terminateOCR } from "./services/receiptOCR.js";

const app = express();
const PORT = Number(process.env.PORT) || 5000;

const allowedOrigins = (
  process.env.CLIENT_URLS ||
  "http://localhost:5173,http://127.0.0.1:5173"
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.disable("x-powered-by");

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }

      const normalizedOrigin = origin.replace(/\/+$/, "");

      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      const error = new Error(
        `CORS blocked origin: ${origin}`
      );
      error.statusCode = 403;
      return callback(error);
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);

app.use(
  express.json({
    limit: "1mb"
  })
);

app.get("/api/health", (req, res) => {
  const databaseConnected =
    mongoose.connection.readyState === 1;

  return res.status(200).json({
    status: "okay",
    service: "SpendSnap AI API",
    database: databaseConnected
      ? "connected"
      : "disconnected",
    timestamp: new Date().toISOString()
  });
});

function requireDatabase(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      message:
        "Database is not connected yet. Please try again shortly."
    });
  }

  next();
}

app.use(
  "/api/expenses",
  requireDatabase,
  expenseRoutes
);

app.use((req, res) => {
  return res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
});

app.use((error, req, res, next) => {
  console.error("SERVER ERROR:", error);

  if (error.name === "MulterError") {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        message: "Receipt image must be smaller than 8 MB"
      });
    }

    return res.status(400).json({
      message: error.message
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      message: "This exact receipt image has already been added."
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({
      message: "Invalid resource ID"
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      message: error.message
    });
  }

  return res
    .status(error.statusCode || 500)
    .json({
      message:
        error.statusCode && error.statusCode < 500
          ? error.message
          : "Something went wrong on the server"
    });
});

let reconnectTimer = null;
let shuttingDown = false;

async function connectDatabase() {
  if (shuttingDown) return;

  if (!process.env.MONGO_URI) {
    console.error(
      "❌ MONGO_URI is missing from server/.env"
    );
    return;
  }

  if (
    mongoose.connection.readyState === 1 ||
    mongoose.connection.readyState === 2
  ) {
    return;
  }

  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000
    });

    console.log("✅ MongoDB connected");
  } catch (error) {
    console.error(
      "❌ MongoDB connection failed:",
      error.message
    );

    if (!shuttingDown) {
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(
        connectDatabase,
        5000
      );
    }
  }
}

mongoose.connection.on("disconnected", () => {
  if (shuttingDown) return;

  console.warn("⚠️ MongoDB disconnected");

  clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(
    connectDatabase,
    5000
  );
});

const server = app.listen(
  PORT,
  "0.0.0.0",
  () => {
    console.log(
      `🚀 SpendSnap API listening on port ${PORT}`
    );
    console.log(
      `❤️ Health: http://localhost:${PORT}/api/health`
    );

    connectDatabase();
  }
);

async function shutdown(signal) {
  if (shuttingDown) return;

  shuttingDown = true;
  clearTimeout(reconnectTimer);

  console.log(`\n${signal} received. Shutting down...`);

  server.close(async () => {
    await Promise.allSettled([
      terminateOCR(),
      mongoose.disconnect()
    ]);

    process.exit(0);
  });

  setTimeout(() => {
    process.exit(1);
  }, 10000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
