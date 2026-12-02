import type { Request, Response } from "express";
import app from "./app";
import { env } from "./config/env";
import { pool } from "./config/db";
import { initDb } from "./db/initDb";

// Vercel runs the app as a serverless function: it imports this file and calls
// the exported handler for each request. It never calls listen().
const isServerless = Boolean(process.env.VERCEL);

// Tables are created once per cold start; every request waits for the same promise.
let dbReady: Promise<void> | undefined;
function ensureDb(): Promise<void> {
  if (!dbReady) {
    dbReady = initDb().catch((error) => {
      dbReady = undefined; // retry on the next request instead of caching a failure
      throw error;
    });
  }
  return dbReady;
}

export default async function handler(req: Request, res: Response): Promise<void> {
  try {
    await ensureDb();
  } catch (error) {
    console.error("Database initialisation failed:", error);
    res.status(500).json({ success: false, message: "Database unavailable" });
    return;
  }
  app(req, res);
}

async function start(): Promise<void> {
  await ensureDb();

  const server = app.listen(env.port, (error?: Error) => {
    if (error) {
      console.error("Failed to start server:", error.message);
      process.exit(1);
    }
    console.log(`Server running on port ${env.port}`);
  });

  // Hosting platforms send SIGTERM when they stop or redeploy the app.
  const shutdown = (): void => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

if (!isServerless) {
  start().catch((error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
  });
}
