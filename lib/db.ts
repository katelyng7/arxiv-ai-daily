import Database from "better-sqlite3";
import path from "path";
import { DailyDigest } from "./types";

// Singleton database instance
let db: Database.Database | null = null;

/**
 * Initializes and returns the SQLite database instance.
 * Creates the daily_summaries table if it doesn't exist.
 */
function getDb(): Database.Database {
  if (!db) {
    const dbPath = path.join(process.cwd(), "data.sqlite");
    db = new Database(dbPath);
    
    // Enable WAL mode for better concurrency
    db.pragma("journal_mode = WAL");
    
    // Create the table if it doesn't exist
    db.exec(`
      CREATE TABLE IF NOT EXISTS daily_summaries (
        date TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
    `);
  }
  return db;
}

/**
 * Retrieves a cached daily summary from the database.
 * 
 * @param date - Date in YYYY-MM-DD format
 * @returns DailyDigest if found, null otherwise
 */
export function getDailySummary(date: string): DailyDigest | null {
  const database = getDb();
  
  const stmt = database.prepare("SELECT data FROM daily_summaries WHERE date = ?");
  const row = stmt.get(date) as { data: string } | undefined;
  
  console.log("DB: getDailySummary for date", date, "=>", row ? "HIT" : "MISS");
  
  if (!row) {
    return null;
  }
  
  try {
    return JSON.parse(row.data) as DailyDigest;
  } catch (err) {
    console.error("Failed to parse DailyDigest from DB for date", date, err);
    return null;
  }
}

/**
 * Saves a daily digest to the database.
 * 
 * @param date - Date in YYYY-MM-DD format
 * @param digest - DailyDigest object to save
 */
export function saveDailySummary(date: string, digest: DailyDigest): void {
  console.log("DB: saveDailySummary for date", date);
  
  const database = getDb();
  const json = JSON.stringify(digest);
  
  const stmt = database.prepare(`
    INSERT INTO daily_summaries (date, data)
    VALUES (?, ?)
    ON CONFLICT(date) DO UPDATE SET
      data = excluded.data,
      created_at = CURRENT_TIMESTAMP
  `);
  
  stmt.run(date, json);
}
