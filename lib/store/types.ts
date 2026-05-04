/**
 * oven-s — agnostic persistence adapter contract.
 * Convention version: oven-s-1.0.
 *
 * The ONLY public types host code (anything under app/) is allowed to
 * import. Backend-specific types (libsql Client, Sheets API responses,
 * Octokit Repos) MUST stay inside lib/store/.
 *
 * Audit-ctx is mandatory on every write. The adapter calls
 * audit.append() internally — host code cannot forget. This is what
 * makes the polish honesty grep work:
 *
 *   rg -U "store\.(insert|update|delete)\([^)]*\)" app/ \
 *     | rg -v "ctx[,)]"
 *
 * Result count → KPIS.pass1.json > convention_violations.unaudited_writes.
 * Pass-1 floor: unaudited_writes == 0.
 */

export type Backend = "turso" | "sheets" | "jsonrepo" | "pocketbase";

/** A single record. Stringly-typed to keep the contract trivial. */
export type Row = Record<string, unknown> & { id?: string };

/** Subset of a Row used for partial updates. */
export type Patch = Record<string, unknown>;

/**
 * Filter for list(). Kept deliberately small: equality + simple operators.
 * Adapters translate to their native query language; complex queries
 * should be encapsulated as named helpers in lib/store/queries.ts rather
 * than expanding this surface.
 */
export interface Filter {
  where?: Record<string, unknown>;
  limit?: number;
  offset?: number;
  order?: { field: string; dir: "asc" | "desc" }[];
}

/**
 * Required on every write. Forces the caller to declare WHO did the
 * mutation — and incidentally why, when relevant.
 */
export interface AuditCtx {
  /** User id, "system", or "anonymous". */
  actor: string;
  /** Captured from the request when available. */
  ip?: string;
  /** Optional human-readable cause (e.g. "weekly close"). */
  reason?: string;
}

/**
 * Audit row schema. Column-aligned with auth-module's auth_audit_log so
 * a lift from oven-s to oven-1.0 keeps history queryable.
 */
export interface AuditEvent {
  ts: string;                       // ISO-8601
  actor: string;
  action: "insert" | "update" | "delete" | "seed";
  entity: string;                   // table / sheet tab / json key
  entity_id: string;
  before: Row | null;
  after: Row | null;
  ip?: string | null;
}

/** Migration plan: a list of named steps. Adapter interprets per backend. */
export interface Migration {
  version: string;                  // e.g. "001_init"
  steps: MigrationStep[];
}

export type MigrationStep =
  | { kind: "create_table"; name: string; columns: ColumnSpec[] }
  | { kind: "add_column"; table: string; column: ColumnSpec }
  | { kind: "raw_sql"; sql: string }                 // turso / pocketbase only
  | { kind: "ensure_sheet_tab"; name: string; headers: string[] } // sheets only
  | { kind: "ensure_json_file"; path: string; initial: unknown }; // jsonrepo only

export interface ColumnSpec {
  name: string;
  type: "text" | "integer" | "real" | "boolean" | "timestamp" | "json";
  nullable?: boolean;
  primary?: boolean;
  default?: unknown;
}

/**
 * The whole store contract. Three reference implementations live in
 * sibling files (turso.ts, sheets.ts, jsonrepo.ts). The factory in
 * index.ts picks one based on the BRIEF.md > Persistence value
 * captured into config.ts at infra phase.
 */
export interface OvenStore {
  list(table: string, filter?: Filter): Promise<Row[]>;
  read(table: string, id: string): Promise<Row | null>;
  insert(table: string, row: Row, ctx: AuditCtx): Promise<Row>;
  update(table: string, id: string, patch: Patch, ctx: AuditCtx): Promise<Row>;
  delete(table: string, id: string, ctx: AuditCtx): Promise<void>;
  migrate(plan: Migration): Promise<void>;
}
