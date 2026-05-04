/**
 * oven-s — JSON-in-repo adapter.
 *
 * Reads from bundled JSON at /data/<entity>.json (built into the Next
 * app, so reads are µs). Writes commit back to the repo via the
 * GitHub Contents API.
 *
 * Required env: GITHUB_TOKEN (with contents:write), GITHUB_REPO ("owner/repo").
 *
 * Threat-model note: any anon-facing path that calls insert/update/
 * delete is a write to the repo. The brief MUST list this in
 * Threat model > GitHub-token surface and gate it (rate limit, auth,
 * Turnstile). The honesty pass at polish does not enforce this — the
 * brief does.
 *
 * Caveats:
 *   - Concurrent writes race on the file SHA. We retry up to 3 times
 *     on 409 / "expected sha" errors; beyond that we bubble the error.
 *   - Best for ≤ 500 rows per entity. Beyond that, lift to turso.
 *   - Audit log is one append-only NDJSON file per month at
 *     /data/audit_YYYY_MM.ndjson. Git history is a secondary audit
 *     channel (every write commits with a message including actor+action).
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

type OctokitContents = {
  rest: {
    repos: {
      getContent: (args: {
        owner: string;
        repo: string;
        path: string;
      }) => Promise<{
        data: { content?: string; sha?: string; type?: string };
      }>;
      createOrUpdateFileContents: (args: {
        owner: string;
        repo: string;
        path: string;
        message: string;
        content: string;
        sha?: string;
      }) => Promise<unknown>;
    };
  };
};

let octokit: OctokitContents | null = null;
let owner: string | null = null;
let repo: string | null = null;

function getOctokit(): { o: OctokitContents; owner: string; repo: string } {
  if (octokit && owner && repo) return { o: octokit, owner, repo };
  const token = process.env.GITHUB_TOKEN;
  const ref = process.env.GITHUB_REPO;
  if (!token) throw new Error("jsonrepo adapter: GITHUB_TOKEN unset");
  if (!ref) throw new Error("jsonrepo adapter: GITHUB_REPO unset");
  const [o, r] = ref.split("/");
  if (!o || !r) throw new Error(`jsonrepo adapter: GITHUB_REPO must be 'owner/repo', got '${ref}'`);
  const { Octokit } = require("@octokit/rest") as {
    Octokit: new (config: { auth: string }) => OctokitContents;
  };
  octokit = new Octokit({ auth: token });
  owner = o;
  repo = r;
  return { o: octokit, owner, repo };
}

async function readBundled(table: string): Promise<Row[]> {
  // Bundled at build: app reads from a relative path. Server-side we can
  // also read from the filesystem. For simplicity we always go through
  // the GitHub API on writes; reads can come from the bundled file.
  const fs = require("node:fs/promises") as typeof import("node:fs/promises");
  const path = require("node:path") as typeof import("node:path");
  const file = path.join(process.cwd(), "data", `${table}.json`);
  try {
    const raw = await fs.readFile(file, "utf8");
    const parsed = JSON.parse(raw) as Row[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

async function readFromGithub(path: string): Promise<{ rows: Row[] | null; sha: string | null }> {
  const { o, owner, repo } = getOctokit();
  try {
    const res = await o.rest.repos.getContent({ owner, repo, path });
    const sha = res.data.sha ?? null;
    if (!res.data.content) return { rows: [], sha };
    const decoded = Buffer.from(res.data.content, "base64").toString("utf8");
    const parsed = JSON.parse(decoded) as Row[];
    return { rows: Array.isArray(parsed) ? parsed : [], sha };
  } catch (err) {
    const e = err as { status?: number };
    if (e.status === 404) return { rows: null, sha: null };
    throw err;
  }
}

async function writeToGithub(args: {
  path: string;
  rows: Row[];
  sha: string | null;
  message: string;
}): Promise<void> {
  const { o, owner, repo } = getOctokit();
  const content = Buffer.from(JSON.stringify(args.rows, null, 2)).toString("base64");
  await o.rest.repos.createOrUpdateFileContents({
    owner,
    repo,
    path: args.path,
    message: args.message,
    content,
    sha: args.sha ?? undefined,
  });
}

async function withSha<T>(
  path: string,
  attempt: (current: { rows: Row[]; sha: string | null }) => Promise<{
    rows: Row[];
    message: string;
    result: T;
  }>
): Promise<T> {
  let lastErr: unknown = null;
  for (let i = 0; i < 3; i++) {
    const current = await readFromGithub(path);
    try {
      const next = await attempt({
        rows: current.rows ?? [],
        sha: current.sha,
      });
      await writeToGithub({
        path,
        rows: next.rows,
        sha: current.sha,
        message: next.message,
      });
      return next.result;
    } catch (err) {
      lastErr = err;
      const e = err as { status?: number };
      if (e.status !== 409) throw err;
      // 409: SHA mismatch. Retry.
    }
  }
  throw lastErr ?? new Error("jsonrepo: write failed after retries");
}

async function appendAuditNdjson(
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
  const path = `data/${target}.ndjson`;
  const { o, owner, repo } = getOctokit();
  // Read current (text), append one line, write back.
  let existing = "";
  let sha: string | undefined;
  try {
    const res = await o.rest.repos.getContent({ owner, repo, path });
    if (res.data.content) {
      existing = Buffer.from(res.data.content, "base64").toString("utf8");
    }
    sha = res.data.sha ?? undefined;
  } catch (err) {
    const e = err as { status?: number };
    if (e.status !== 404) throw err;
  }
  const next = `${existing}${existing.length > 0 && !existing.endsWith("\n") ? "\n" : ""}${JSON.stringify(ev)}\n`;
  await o.rest.repos.createOrUpdateFileContents({
    owner,
    repo,
    path,
    message: `audit: ${ev.actor} ${ev.action} ${ev.entity}/${ev.entity_id}`,
    content: Buffer.from(next).toString("base64"),
    sha,
  });
}

export function createJsonRepoStore(): OvenStore {
  return {
    async list(table, filter) {
      let rows = await readBundled(table);
      if (filter?.where) {
        rows = rows.filter((r) =>
          Object.entries(filter.where!).every(([k, v]) => r[k] === v)
        );
      }
      if (filter?.order && filter.order.length > 0) {
        const first = filter.order[0];
        if (first) {
          const f = first;
          rows.sort((a, b) => {
            const av = a[f.field];
            const bv = b[f.field];
            const cmp = av == null ? -1 : bv == null ? 1 : av < bv ? -1 : av > bv ? 1 : 0;
            return f.dir === "desc" ? -cmp : cmp;
          });
        }
      }
      const start = filter?.offset ?? 0;
      const end = filter?.limit != null ? start + filter.limit : undefined;
      return rows.slice(start, end);
    },

    async read(table, id) {
      const rows = await readBundled(table);
      const found = rows.find((r) => r.id === id);
      return found ?? null;
    },

    async insert(table, row, ctx) {
      const path = `data/${table}.json`;
      await withSha(path, async ({ rows }) => {
        const next = [...rows, row];
        return {
          rows: next,
          message: `data: insert ${table}/${row.id ?? "<no-id>"} by ${ctx.actor}`,
          result: row,
        };
      });
      await appendAuditNdjson(ctx, {
        action: "insert",
        entity: table,
        entity_id: String(row.id ?? ""),
        before: null,
        after: row,
      });
      return row;
    },

    async update(table, id, patch, ctx) {
      const path = `data/${table}.json`;
      let before: Row | null = null;
      let after: Row | null = null;
      await withSha(path, async ({ rows }) => {
        const idx = rows.findIndex((r) => r.id === id);
        if (idx < 0) throw new Error(`jsonrepo.update: ${table}/${id} not found`);
        const beforeRow = rows[idx];
        if (!beforeRow) throw new Error(`jsonrepo.update: index drifted for ${table}/${id}`);
        before = beforeRow;
        after = { ...beforeRow, ...patch };
        const next = [...rows];
        next[idx] = after;
        return {
          rows: next,
          message: `data: update ${table}/${id} by ${ctx.actor}`,
          result: after,
        };
      });
      if (after == null) throw new Error("jsonrepo.update: write reported success but row missing");
      await appendAuditNdjson(ctx, {
        action: "update",
        entity: table,
        entity_id: id,
        before,
        after,
      });
      return after;
    },

    async delete(table, id, ctx) {
      const path = `data/${table}.json`;
      let before: Row | null = null;
      await withSha(path, async ({ rows }) => {
        const idx = rows.findIndex((r) => r.id === id);
        if (idx < 0) {
          return { rows, message: `data: noop delete ${table}/${id}`, result: undefined };
        }
        const beforeRow = rows[idx];
        if (!beforeRow) throw new Error(`jsonrepo.delete: index drifted for ${table}/${id}`);
        before = beforeRow;
        const next = rows.filter((_, i) => i !== idx);
        return {
          rows: next,
          message: `data: delete ${table}/${id} by ${ctx.actor}`,
          result: undefined,
        };
      });
      if (before != null) {
        await appendAuditNdjson(ctx, {
          action: "delete",
          entity: table,
          entity_id: id,
          before,
          after: null,
        });
      }
    },

    async migrate(plan: Migration) {
      // For jsonrepo, migrate() ensures each entity's JSON file exists
      // and the current month's audit NDJSON exists. SQL steps no-op.
      for (const step of plan.steps) {
        if (step.kind === "create_table") {
          const path = `data/${step.name}.json`;
          const { rows } = await readFromGithub(path);
          if (rows == null) {
            await writeToGithub({
              path,
              rows: [],
              sha: null,
              message: `data: init ${step.name}`,
            });
          }
        } else if (step.kind === "ensure_json_file") {
          const path = step.path;
          const { rows } = await readFromGithub(path);
          if (rows == null) {
            await writeToGithub({
              path,
              rows: (Array.isArray(step.initial) ? step.initial : []) as Row[],
              sha: null,
              message: `data: init ${path}`,
            });
          }
        }
        // raw_sql / ensure_sheet_tab / add_column → no-op on jsonrepo.
      }
    },
  };
}
