/**
 * oven-s — persistence adapter factory.
 *
 * Host code imports ONLY from this module:
 *
 *   import { getStore } from "@/lib/store";
 *   const store = getStore();
 *   await store.insert("locations", { id, name }, { actor: userId });
 *
 * Backend selection is captured at infra phase into config.ts (see
 * sibling file). Runtime branching only happens here, so app/ stays
 * adapter-agnostic.
 */

import type { Backend, OvenStore } from "./types";
import { config } from "./config";

let cached: OvenStore | null = null;

/** Singleton accessor. Idempotent; safe to call from any module. */
export function getStore(): OvenStore {
  if (cached) return cached;
  cached = build(config.backend);
  return cached;
}

/** Test seam: replace the cached store. Do NOT call from app/. */
export function _setStoreForTesting(store: OvenStore | null): void {
  cached = store;
}

function build(backend: Backend): OvenStore {
  switch (backend) {
    case "turso": {
      // Lazy require so projects that don't pick turso don't load libsql.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { createTursoStore } = require("./turso") as typeof import("./turso");
      return createTursoStore();
    }
    case "sheets": {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { createSheetsStore } = require("./sheets") as typeof import("./sheets");
      return createSheetsStore();
    }
    case "jsonrepo": {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { createJsonRepoStore } = require("./jsonrepo") as typeof import("./jsonrepo");
      return createJsonRepoStore();
    }
    case "pocketbase": {
      // Override path. Implementation lives in a separate file the
      // bake adds when BRIEF.md picks pocketbase. Helpful failure for
      // a not-yet-implemented adapter:
      throw new Error(
        "store: pocketbase adapter is a documented override; phase 02 must " +
          "scaffold lib/store/pocketbase.ts before getStore() is called."
      );
    }
    default: {
      const _exhaustive: never = backend;
      throw new Error(`store: unknown backend ${String(_exhaustive)}`);
    }
  }
}

export type { Backend, OvenStore, Row, Patch, Filter, AuditCtx, AuditEvent } from "./types";
