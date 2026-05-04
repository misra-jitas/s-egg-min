/**
 * oven-s — append-only audit log.
 *
 * Same row schema regardless of backend. Adapters route the actual
 * write to a SQL table (turso) / sheet tab (sheets) / NDJSON file
 * (jsonrepo). The polish phase counts:
 *
 *   audit_coverage.writes_total    = inserts + updates + deletes via store
 *   audit_coverage.writes_audited  = audit rows produced by those calls
 *   audit_coverage.ratio           = audited / total
 *
 * Pass-1 floor: ratio == 1.0.
 *
 * Audit is monthly-rotated. The current target is computed from the
 * row's timestamp:
 *
 *   audit_2026_05  ← May 2026 events
 *   audit_2026_06  ← June 2026 events
 *
 * Adapters must idempotently create the table/tab/file on first write
 * to a new month (the migrate() pass at infra phase pre-creates the
 * "current" one; the runtime path handles month rollovers).
 */

import type { AuditEvent } from "./types";

/** Compute the rotation target name for an event timestamp. */
export function auditTargetFor(tsIso: string): string {
  const d = new Date(tsIso);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`audit: invalid timestamp ${tsIso}`);
  }
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `audit_${yyyy}_${mm}`;
}

/** Now, in ISO-8601 UTC. Convenience to keep adapter call sites short. */
export function nowIso(): string {
  return new Date().toISOString();
}

/**
 * Adapter-facing audit appender. Each backend implementation creates
 * one of these in its constructor and uses it for every mutation.
 *
 * The signature deliberately mirrors AuditEvent so adapters can build
 * the row inline and pass it through.
 */
export interface AuditAppender {
  append(ev: AuditEvent): Promise<void>;
}

/**
 * Standard event constructor. Adapters call this to build the row from
 * a write outcome before appending. Centralising it here keeps the
 * shape identical across backends.
 */
export function buildAuditEvent(args: {
  actor: string;
  action: AuditEvent["action"];
  entity: string;
  entity_id: string;
  before: AuditEvent["before"];
  after: AuditEvent["after"];
  ip?: string | null;
}): AuditEvent {
  return {
    ts: nowIso(),
    actor: args.actor,
    action: args.action,
    entity: args.entity,
    entity_id: args.entity_id,
    before: args.before,
    after: args.after,
    ip: args.ip ?? null,
  };
}
