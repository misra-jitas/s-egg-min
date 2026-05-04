/**
 * oven-s — Turso (libSQL) adapter.
 *
 * SQL-native. Audit log lives in a sibling table audit_YYYY_MM (one
 * per month), automatically created on first write to a new month.
 *
 * Required env: TURSO_DATABASE_URL, TURSO_AUTH_TOKEN.
 * Phase 02 auto-provisions the db when TURSO_API_TOKEN is present on
 * the operator's shell; otherwise the operator runs:
 *   turso db create <project>-s
 *   turso db tokens create <project>-s
 */

import type {
  AuditCtx,
  Filter,
  Migration,
  OvenStore,
  Patch,
  Row,
} from "./types";
import { auditTargetFor, buildAuditEvent } from "./audit";

// libsql client is an optional dep; load lazily.
type LibsqlClient = {
  // oven-s-1.0.4: Real @libsql/client.execute accepts string | InStatement.
  // Plain string is required for SQL with no params (passing
  // {sql, args:undefined} crashes with Object.entries(undefined)).
  execute: (
    stmt: string | { sql: string; args?: unknown[] }
  ) => Promise<{
    rows: Record<string, unknown>[];
    columns: string[];
  }>;
  close: () => void;
};

let client: LibsqlClient | null = null;

function getClient(): LibsqlClient {
  if (client) return client;
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url) {
    throw new Error("turso adapter: TURSO_DATABASE_URL is not set");
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createClient } = require("@libsql/client") as {
    createClient: (config: { url: string; authToken?: string }) => LibsqlClient;
  };
  client = createClient({ url, authToken });
  return client;
}

const ensuredAuditTables = new Set<string>();

async function ensureAuditTable(target: string): Promise<void> {
  if (ensuredAuditTables.has(target)) return;
  const c = getClient();
  // oven-s-1.0.3: libSQL client crashes on `execute({sql, args: undefined})`
  // with `Object.entries(undefined)`. Pass plain string when no args needed.
  await c.execute(
    `CREATE TABLE IF NOT EXISTS ${target} (
      ts TEXT NOT NULL,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      before_json TEXT,
      after_json TEXT,
      ip TEXT
    )`
  );
  ensuredAuditTables.add(target);
}

async function appendAudit(
  ctx: AuditCtx,
  args: {
    action: "insert" | "update" | "delete" | "seed";
    entity: string;
    entity_id: string;
    before: Row | null;
    after: Row | null;
  }
): Promise<void> {
  const ev = buildAuditEvent({
    actor: ctx.actor,
    ip: ctx.ip ?? null,
    ...args,
  });
  const target = auditTargetFor(ev.ts);
  await ensureAuditTable(target);
  const c = getClient();
  await c.execute({
    sql: `INSERT INTO ${target} (ts, actor, action, entity, entity_id, before_json, after_json, ip)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      ev.ts,
      ev.actor,
      ev.action,
      ev.entity,
      ev.entity_id,
      ev.before == null ? null : JSON.stringify(ev.before),
      ev.after == null ? null : JSON.stringify(ev.after),
      ev.ip ?? null,
    ],
  });
}

function buildWhere(filter?: Filter): { sql: string; args: unknown[] } {
  if (!filter?.where) return { sql: "", args: [] };
  const keys = Object.keys(filter.where);
  if (keys.length === 0) return { sql: "", args: [] };
  const clauses = keys.map((k) => `${k} = ?`);
  return { sql: ` WHERE ${clauses.join(" AND ")}`, args: keys.map((k) => filter.where![k]) };
}

function buildOrderLimit(filter?: Filter): string {
  let out = "";
  if (filter?.order && filter.order.length > 0) {
    const parts = filter.order.map((o) => `${o.field} ${o.dir.toUpperCase()}`);
    out += ` ORDER BY ${parts.join(", ")}`;
  }
  if (filter?.limit != null) out += ` LIMIT ${filter.limit}`;
  if (filter?.offset != null) out += ` OFFSET ${filter.offset}`;
  return out;
}

export function createTursoStore(): OvenStore {
  return {
    async list(table, filter) {
      const c = getClient();
      const { sql: where, args } = buildWhere(filter);
      const tail = buildOrderLimit(filter);
      const res = await c.execute({ sql: `SELECT * FROM ${table}${where}${tail}`, args });
      return res.rows as Row[];
    },

    async read(table, id) {
      const c = getClient();
      const res = await c.execute({
        sql: `SELECT * FROM ${table} WHERE id = ? LIMIT 1`,
        args: [id],
      });
      return (res.rows[0] as Row | undefined) ?? null;
    },

    async insert(table, row, ctx) {
      const c = getClient();
      const cols = Object.keys(row);
      if (cols.length === 0) {
        throw new Error(`turso.insert: empty row for ${table}`);
      }
      const placeholders = cols.map(() => "?").join(", ");
      const values = cols.map((k) => row[k] ?? null);
      await c.execute({
        sql: `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${placeholders})`,
        args: values,
      });
      const id = String(row.id ?? "");
      await appendAudit(ctx, {
        action: "insert",
        entity: table,
        entity_id: id,
        before: null,
        after: row,
      });
      return row;
    },

    async update(table, id, patch, ctx) {
      const c = getClient();
      const before = await this.read(table, id);
      const cols = Object.keys(patch);
      if (cols.length === 0) {
        throw new Error(`turso.update: empty patch for ${table}/${id}`);
      }
      const set = cols.map((k) => `${k} = ?`).join(", ");
      const values = cols.map((k) => patch[k] ?? null);
      await c.execute({
        sql: `UPDATE ${table} SET ${set} WHERE id = ?`,
        args: [...values, id],
      });
      const after = await this.read(table, id);
      await appendAudit(ctx, {
        action: "update",
        entity: table,
        entity_id: id,
        before,
        after,
      });
      if (after == null) {
        throw new Error(`turso.update: row ${table}/${id} disappeared mid-write`);
      }
      return after;
    },

    async delete(table, id, ctx) {
      const c = getClient();
      const before = await this.read(table, id);
      await c.execute({
        sql: `DELETE FROM ${table} WHERE id = ?`,
        args: [id],
      });
      await appendAudit(ctx, {
        action: "delete",
        entity: table,
        entity_id: id,
        before,
        after: null,
      });
    },

    async migrate(plan: Migration) {
      const c = getClient();
      for (const step of plan.steps) {
        switch (step.kind) {
          case "create_table": {
            const cols = step.columns
              .map((col) => {
                const parts = [col.name, sqlType(col.type)];
                if (col.primary) parts.push("PRIMARY KEY");
                if (col.nullable === false) parts.push("NOT NULL");
                if (col.default !== undefined) {
                  parts.push(`DEFAULT ${sqlLiteral(col.default)}`);
                }
                return parts.join(" ");
              })
              .join(", ");
            // oven-s-1.0.3: plain string, not {sql} object — see ensureAuditTable.
            await c.execute(`CREATE TABLE IF NOT EXISTS ${step.name} (${cols})`);
            break;
          }
          case "add_column": {
            const col = step.column;
            const parts = [col.name, sqlType(col.type)];
            if (col.nullable === false) parts.push("NOT NULL");
            if (col.default !== undefined) parts.push(`DEFAULT ${sqlLiteral(col.default)}`);
            await c.execute(`ALTER TABLE ${step.table} ADD COLUMN ${parts.join(" ")}`);
            break;
          }
          case "raw_sql": {
            await c.execute(step.sql);
            break;
          }
          default:
            // ensure_sheet_tab / ensure_json_file are no-ops on turso.
            break;
        }
      }
      // Pre-create the current month's audit table.
      await ensureAuditTable(auditTargetFor(new Date().toISOString()));
    },
  };
}

function sqlType(t: string): string {
  switch (t) {
    case "text":
      return "TEXT";
    case "integer":
      return "INTEGER";
    case "real":
      return "REAL";
    case "boolean":
      return "INTEGER"; // SQLite has no bool; 0/1
    case "timestamp":
      return "TEXT";
    case "json":
      return "TEXT";
    default:
      throw new Error(`turso.migrate: unknown column type ${t}`);
  }
}

function sqlLiteral(v: unknown): string {
  if (v === null) return "NULL";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "1" : "0";
  return `'${String(v).replace(/'/g, "''")}'`;
}
