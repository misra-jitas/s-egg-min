/**
 * Auth-only Turso store. Same contract as the main `lib/store/`, but
 * targets a separate Turso db (env `AUTH_TURSO_DATABASE_URL` /
 * `AUTH_TURSO_AUTH_TOKEN`).
 *
 * Per CLAUDE.md §3 / BRIEF.md > Persistence: auth credentials always
 * live in Turso, even when the main store is sheets/jsonrepo. For
 * s-egg-min the main store is also Turso, so this is a sibling instance.
 *
 * The audit table for auth writes lives in this same auth db, so
 * password changes / sign-in events / role flips are isolated from
 * note CRUD.
 */

// NOTE: no `import "server-only"` so scripts/migrate.ts and scripts/seed.ts
// can reach this module under tsx (the runtime check trips outside Next).
// The use of `process.env.AUTH_TURSO_*` and the libsql client below is
// already implicitly server-only — there's no client codepath that benefits
// from importing this.
import type {
  AuditCtx,
  Filter,
  Migration,
  OvenStore,
  Patch,
  Row,
} from "@/lib/store/types";
import { auditTargetFor, buildAuditEvent } from "@/lib/store/audit";

type LibsqlClient = {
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
  const url = process.env.AUTH_TURSO_DATABASE_URL;
  const authToken = process.env.AUTH_TURSO_AUTH_TOKEN;
  if (!url) {
    throw new Error("auth-store: AUTH_TURSO_DATABASE_URL is not set");
  }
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
  // password_hash must NEVER be written to the audit log. Strip it from
  // before/after snapshots when the entity is auth_profile.
  const sanitize = (r: Row | null): Row | null => {
    if (r == null) return null;
    if (args.entity !== "auth_profile") return r;
    const { password_hash: _ph, ...rest } = r as Row & { password_hash?: unknown };
    void _ph;
    return rest;
  };
  await c.execute({
    sql: `INSERT INTO ${target} (ts, actor, action, entity, entity_id, before_json, after_json, ip)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      ev.ts,
      ev.actor,
      ev.action,
      ev.entity,
      ev.entity_id,
      ev.before == null ? null : JSON.stringify(sanitize(ev.before)),
      ev.after == null ? null : JSON.stringify(sanitize(ev.after)),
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

function sqlType(t: string): string {
  switch (t) {
    case "text":
      return "TEXT";
    case "integer":
      return "INTEGER";
    case "real":
      return "REAL";
    case "boolean":
      return "INTEGER";
    case "timestamp":
      return "TEXT";
    case "json":
      return "TEXT";
    default:
      throw new Error(`auth-store.migrate: unknown column type ${t}`);
  }
}

function sqlLiteral(v: unknown): string {
  if (v === null) return "NULL";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "1" : "0";
  return `'${String(v).replace(/'/g, "''")}'`;
}

let cached: OvenStore | null = null;

export function getAuthStore(): OvenStore {
  if (cached) return cached;
  cached = {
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
        throw new Error(`auth-store.insert: empty row for ${table}`);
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
        throw new Error(`auth-store.update: empty patch for ${table}/${id}`);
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
        throw new Error(`auth-store.update: row ${table}/${id} disappeared mid-write`);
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
            break;
        }
      }
      await ensureAuditTable(auditTargetFor(new Date().toISOString()));
    },
  };
  return cached;
}
