/**
 * oven-s — Google Sheets adapter.
 *
 * One tab per entity. Header row defines columns. Audit goes to a
 * sibling tab audit_YYYY_MM (one per month).
 *
 * Required env: GOOGLE_SERVICE_ACCOUNT_JSON, SHEET_ID.
 * Phase 02 auto-creates the spreadsheet when GOOGLE_SERVICE_ACCOUNT_JSON
 * is present on the operator's shell; otherwise the operator creates
 * the sheet, shares with the service account email, pastes SHEET_ID.
 *
 * Caveats baked into the brief guidance:
 *   - ~300–600 ms per call. Don't read in render loops.
 *   - 60 req/min/user free quota. Cache in server-component fetch.
 *   - No real joins. Multi-entity queries do N reads. Acceptable below
 *     ~10 k rows total.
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

type SheetsApi = {
  spreadsheets: {
    values: {
      get: (args: { spreadsheetId: string; range: string }) => Promise<{
        data: { values?: string[][] };
      }>;
      append: (args: {
        spreadsheetId: string;
        range: string;
        valueInputOption: "RAW" | "USER_ENTERED";
        requestBody: { values: unknown[][] };
      }) => Promise<unknown>;
      update: (args: {
        spreadsheetId: string;
        range: string;
        valueInputOption: "RAW" | "USER_ENTERED";
        requestBody: { values: unknown[][] };
      }) => Promise<unknown>;
      clear: (args: { spreadsheetId: string; range: string }) => Promise<unknown>;
    };
    batchUpdate: (args: {
      spreadsheetId: string;
      requestBody: { requests: unknown[] };
    }) => Promise<unknown>;
    get: (args: { spreadsheetId: string }) => Promise<{
      data: { sheets?: { properties?: { title?: string } }[] };
    }>;
  };
};

let api: SheetsApi | null = null;
let spreadsheetId: string | null = null;
const knownTabs = new Set<string>();
const headerCache = new Map<string, string[]>();

function getApi(): { api: SheetsApi; spreadsheetId: string } {
  if (api && spreadsheetId) return { api, spreadsheetId };
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const id = process.env.SHEET_ID;
  if (!raw) throw new Error("sheets adapter: GOOGLE_SERVICE_ACCOUNT_JSON unset");
  if (!id) throw new Error("sheets adapter: SHEET_ID unset");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { google } = require("googleapis") as {
    google: {
      auth: { GoogleAuth: new (config: unknown) => unknown };
      sheets: (config: { version: "v4"; auth: unknown }) => SheetsApi;
    };
  };
  const credentials = JSON.parse(raw) as Record<string, unknown>;
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  api = google.sheets({ version: "v4", auth });
  spreadsheetId = id;
  return { api, spreadsheetId };
}

async function ensureTab(tab: string, headers?: string[]): Promise<void> {
  if (knownTabs.has(tab)) return;
  const { api, spreadsheetId } = getApi();
  const meta = await api.spreadsheets.get({ spreadsheetId });
  const existing = (meta.data.sheets ?? [])
    .map((s) => s.properties?.title)
    .filter((t): t is string => typeof t === "string");
  existing.forEach((t) => knownTabs.add(t));
  if (knownTabs.has(tab)) return;
  await api.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [{ addSheet: { properties: { title: tab } } }],
    },
  });
  knownTabs.add(tab);
  if (headers && headers.length > 0) {
    await api.spreadsheets.values.update({
      spreadsheetId,
      range: `${tab}!A1:${columnLetter(headers.length)}1`,
      valueInputOption: "RAW",
      requestBody: { values: [headers] },
    });
    headerCache.set(tab, headers);
  }
}

async function getHeaders(tab: string): Promise<string[]> {
  const cached = headerCache.get(tab);
  if (cached) return cached;
  const { api, spreadsheetId } = getApi();
  const res = await api.spreadsheets.values.get({
    spreadsheetId,
    range: `${tab}!1:1`,
  });
  const headers = (res.data.values?.[0] ?? []).map(String);
  headerCache.set(tab, headers);
  return headers;
}

function rowsFromValues(values: string[][], headers: string[]): Row[] {
  return values.map((arr) => {
    const row: Row = {};
    headers.forEach((h, i) => {
      row[h] = parseCell(arr[i]);
    });
    return row;
  });
}

function parseCell(v: unknown): unknown {
  if (v == null || v === "") return null;
  if (typeof v !== "string") return v;
  if (v === "true") return true;
  if (v === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}

function serialiseCell(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function columnLetter(n: number): string {
  let out = "";
  let x = n;
  while (x > 0) {
    const r = (x - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    x = Math.floor((x - 1) / 26);
  }
  return out || "A";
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
  const headers = ["ts", "actor", "action", "entity", "entity_id", "before_json", "after_json", "ip"];
  await ensureTab(target, headers);
  const { api, spreadsheetId } = getApi();
  await api.spreadsheets.values.append({
    spreadsheetId,
    range: `${target}!A:H`,
    valueInputOption: "RAW",
    requestBody: {
      values: [
        [
          ev.ts,
          ev.actor,
          ev.action,
          ev.entity,
          ev.entity_id,
          ev.before == null ? "" : JSON.stringify(ev.before),
          ev.after == null ? "" : JSON.stringify(ev.after),
          ev.ip ?? "",
        ],
      ],
    },
  });
}

export function createSheetsStore(): OvenStore {
  return {
    async list(table, filter) {
      const { api, spreadsheetId } = getApi();
      const headers = await getHeaders(table);
      const res = await api.spreadsheets.values.get({
        spreadsheetId,
        range: `${table}!A2:${columnLetter(headers.length)}`,
      });
      let rows = rowsFromValues(res.data.values ?? [], headers);
      if (filter?.where) {
        rows = rows.filter((r) =>
          Object.entries(filter.where!).every(([k, v]) => r[k] === v)
        );
      }
      if (filter?.order && filter.order.length > 0) {
        const [first] = filter.order;
        rows.sort((a, b) => {
          const av = a[first.field];
          const bv = b[first.field];
          const cmp = av == null ? -1 : bv == null ? 1 : av < bv ? -1 : av > bv ? 1 : 0;
          return first.dir === "desc" ? -cmp : cmp;
        });
      }
      const start = filter?.offset ?? 0;
      const end = filter?.limit != null ? start + filter.limit : undefined;
      return rows.slice(start, end);
    },

    async read(table, id) {
      const all = await this.list(table, { where: { id } });
      return all[0] ?? null;
    },

    async insert(table, row, ctx) {
      const { api, spreadsheetId } = getApi();
      const headers = await getHeaders(table);
      const values = headers.map((h) => serialiseCell(row[h] ?? null));
      await api.spreadsheets.values.append({
        spreadsheetId,
        range: `${table}!A:${columnLetter(headers.length)}`,
        valueInputOption: "RAW",
        requestBody: { values: [values] },
      });
      await appendAudit(ctx, {
        action: "insert",
        entity: table,
        entity_id: String(row.id ?? ""),
        before: null,
        after: row,
      });
      return row;
    },

    async update(table, id, patch, ctx) {
      const before = await this.read(table, id);
      if (!before) {
        throw new Error(`sheets.update: ${table}/${id} not found`);
      }
      const after: Row = { ...before, ...patch };
      // Sheets row index = position in list + 2 (1 for header, 1 for 1-index).
      const all = await this.list(table);
      const idx = all.findIndex((r) => r.id === id);
      if (idx < 0) {
        throw new Error(`sheets.update: ${table}/${id} disappeared mid-write`);
      }
      const headers = await getHeaders(table);
      const values = headers.map((h) => serialiseCell(after[h] ?? null));
      const { api, spreadsheetId } = getApi();
      await api.spreadsheets.values.update({
        spreadsheetId,
        range: `${table}!A${idx + 2}:${columnLetter(headers.length)}${idx + 2}`,
        valueInputOption: "RAW",
        requestBody: { values: [values] },
      });
      await appendAudit(ctx, {
        action: "update",
        entity: table,
        entity_id: id,
        before,
        after,
      });
      return after;
    },

    async delete(table, id, ctx) {
      const before = await this.read(table, id);
      if (!before) return;
      const all = await this.list(table);
      const idx = all.findIndex((r) => r.id === id);
      if (idx < 0) return;
      const headers = await getHeaders(table);
      const { api, spreadsheetId } = getApi();
      await api.spreadsheets.values.clear({
        spreadsheetId,
        range: `${table}!A${idx + 2}:${columnLetter(headers.length)}${idx + 2}`,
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
      for (const step of plan.steps) {
        if (step.kind === "create_table") {
          await ensureTab(
            step.name,
            step.columns.map((c) => c.name)
          );
        } else if (step.kind === "ensure_sheet_tab") {
          await ensureTab(step.name, step.headers);
        } else if (step.kind === "add_column") {
          const headers = await getHeaders(step.table);
          if (!headers.includes(step.column.name)) {
            const next = [...headers, step.column.name];
            const { api, spreadsheetId } = getApi();
            await api.spreadsheets.values.update({
              spreadsheetId,
              range: `${step.table}!A1:${columnLetter(next.length)}1`,
              valueInputOption: "RAW",
              requestBody: { values: [next] },
            });
            headerCache.set(step.table, next);
          }
        }
        // raw_sql / ensure_json_file are no-ops on sheets.
      }
      // Pre-create current-month audit tab.
      const target = auditTargetFor(new Date().toISOString());
      await ensureTab(target, [
        "ts",
        "actor",
        "action",
        "entity",
        "entity_id",
        "before_json",
        "after_json",
        "ip",
      ]);
    },
  };
}
