import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Idle pooled connections get dropped by Neon's pooler (ETIMEDOUT etc.) as a
// matter of course. Without a listener here, that 'error' event has nowhere
// to go and Node crashes the whole process — this was taking the server down
// under normal idle conditions, not just under load.
pool.on("error", (err) => {
  console.error("[db] Idle client error (connection dropped, pool recovers automatically):", err.message);
});

export const db = drizzle(pool, { schema });

export * from "./schema";
