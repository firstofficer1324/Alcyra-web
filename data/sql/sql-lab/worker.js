import { PGlite } from "https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.6.3/dist/index.js";

let database = null;
let initialising = null;

async function createDatabase() {
  const pg = await PGlite.create({
    dataDir: "memory://",
    postgresqlconf: ["statement_timeout = '8000ms'", "lock_timeout = '3000ms'"]
  });

  const datasetFiles = ["commerce.sql", "media.sql", "marketing.sql"];
  for (const fileName of datasetFiles) {
    const response = await fetch(new URL(`./datasets/${fileName}`, import.meta.url));
    if (!response.ok) {
      await pg.close();
      throw new Error(`Could not load ${fileName} (${response.status}).`);
    }
    const setupSql = await response.text();
    await pg.exec(setupSql);
  }
  return pg;
}

async function getDatabase() {
  if (database) return database;
  if (!initialising) {
    initialising = createDatabase()
      .then((pg) => {
        database = pg;
        initialising = null;
        return pg;
      })
      .catch((error) => {
        initialising = null;
        throw error;
      });
  }
  return initialising;
}

function serialiseValue(value) {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (Array.isArray(value)) return value.map(serialiseValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serialiseValue(item)]));
  }
  return value;
}

function serialiseResults(results) {
  return results.map((result) => ({
    command: result.command || "Statement",
    rowCount: result.rowCount ?? null,
    affectedRows: result.affectedRows ?? null,
    columns: (result.fields || []).map((field) => field.name),
    rows: (result.rows || []).map((row) => serialiseValue(row))
  }));
}

async function inspectDatabase(pg) {
  const result = await pg.query(`
    SELECT table_name, column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name NOT LIKE 'pg_%'
    ORDER BY table_name, ordinal_position;
  `);

  const tables = new Map();
  for (const row of result.rows) {
    if (!tables.has(row.table_name)) tables.set(row.table_name, []);
    tables.get(row.table_name).push({
      name: row.column_name,
      type: row.data_type,
      nullable: row.is_nullable === "YES"
    });
  }

  return Array.from(tables.entries()).map(([name, columns]) => ({ name, columns }));
}

async function handleMessage(message) {
  const { action, sql } = message;

  if (action === "init") {
    const pg = await getDatabase();
    return { ready: true, tables: await inspectDatabase(pg) };
  }

  if (action === "reset") {
    if (database) await database.close();
    database = null;
    initialising = null;
    const pg = await getDatabase();
    return { ready: true, tables: await inspectDatabase(pg) };
  }

  if (action === "schema") {
    const pg = await getDatabase();
    return { tables: await inspectDatabase(pg) };
  }

  if (action === "run") {
    const pg = await getDatabase();
    if (typeof sql !== "string" || !sql.trim()) throw new Error("Write a SQL query before running it.");
    if (sql.length > 16000) throw new Error("This query is longer than the 16,000-character lab limit.");

    const blockedPatterns = [
      /\bcopy\b/i,
      /\bcreate\s+extension\b/i,
      /\balter\s+system\b/i,
      /\b(create|drop)\s+database\b/i,
      /\b(load|listen|notify)\b/i,
      /\b(set|reset)\s+(session\s+|local\s+)?statement_timeout\b/i,
      /\breset\s+all\b/i
    ];
    if (blockedPatterns.some((pattern) => pattern.test(sql))) {
      throw new Error("That command is disabled in this learning sandbox. Ordinary SELECT, INSERT, UPDATE, DELETE and table-definition statements are supported.");
    }

    await pg.exec("SET statement_timeout = '8000ms'; SET lock_timeout = '3000ms';");
    const results = await pg.exec(sql);
    return { results: serialiseResults(results) };
  }

  throw new Error("Unknown SQL Lab action.");
}

self.addEventListener("message", async (event) => {
  const { requestId, ...message } = event.data || {};
  try {
    const data = await handleMessage(message);
    self.postMessage({ requestId, ok: true, data });
  } catch (error) {
    self.postMessage({
      requestId,
      ok: false,
      error: error instanceof Error ? error.message : String(error)
    });
  }
});
