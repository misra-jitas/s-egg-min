/**
 * oven-s — Vercel Blob primitive (oven-s-1.0.4).
 *
 * Wrapper around `@vercel/blob` with a per-bucket MIME + size gate
 * and the same `ActionResult` shape the rest of `lib/store/` uses.
 *
 * **Privacy model**: Vercel Blob's `access: "public"` means the URL
 * is unguessable (long random suffix), not world-readable. We rely on
 * that property + an app-layer gate at `app/api/blob/[bucket]/[id]/route.ts`
 * that validates the user session before responding. Public buckets
 * (e.g. news covers) skip the API gate; private buckets MUST go
 * through it.
 *
 * Required env: BLOB_READ_WRITE_TOKEN. Vercel auto-provisions when
 * the operator runs `vercel blob create-store <name>` and ticks
 * "Connect to project".
 *
 * **The bake configures `BUCKETS` per project from
 * `BRIEF.md > Stack overrides > Storage`.** The defaults below are
 * placeholder examples; phase 02 overwrites them with the brief's
 * actual buckets + caps.
 *
 * Lazy-loaded so eggs that don't use blob storage don't pay the cost.
 */

export type BlobAccess = "public" | "private";

export interface BlobBucketConfig {
  /** MIME pattern allowed (e.g. /^image\/(jpeg|png|webp|avif)$/). */
  mime: RegExp;
  /** Max bytes accepted by the gate. */
  maxBytes: number;
  /** Public = direct URL ok in HTML; Private = must go through API gate. */
  access: BlobAccess;
}

/**
 * Phase 02 overwrites this map per project. Default placeholders below
 * are deliberately wrong for production — they exist only so the
 * type-checker is happy in a fresh template.
 */
export const BUCKETS: Record<string, BlobBucketConfig> = {
  // Example placeholder. Replace via brief.
  "default": {
    mime: /^.+$/,
    maxBytes: 5_000_000,
    access: "public",
  },
};

export type BlobResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: BlobErrorCode; message: string } };

export type BlobErrorCode = "type" | "size" | "storage" | "unknown_bucket";

/**
 * Gate + upload. Returns the blob's `path` (always) and `url`
 * (only for public buckets — private buckets serve through API gate
 * and you should never expose the raw URL in HTML).
 */
export async function putBlob(
  bucket: string,
  file: Blob | Buffer | ArrayBuffer,
  mime: string,
  sizeBytes: number
): Promise<BlobResult<{ path: string; url?: string }>> {
  const gate = BUCKETS[bucket];
  if (!gate) {
    return { ok: false, error: { code: "unknown_bucket", message: `bucket '${bucket}' not configured` } };
  }
  if (!gate.mime.test(mime)) {
    return { ok: false, error: { code: "type", message: "MIME no permitido" } };
  }
  if (sizeBytes > gate.maxBytes) {
    return { ok: false, error: { code: "size", message: "Archivo demasiado grande" } };
  }

  const ext = (mime.split("/")[1] ?? "bin").replace(/[^a-z0-9]/gi, "");
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
  const path = `${bucket}/${id}.${ext}`;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { put } = require("@vercel/blob") as typeof import("@vercel/blob");
    const res = await put(path, file as Blob, {
      access: "public",        // Always "public" at Vercel level; gate via API for private buckets.
      addRandomSuffix: false,  // Path already has a uuid; no need for double random.
      contentType: mime,
    });
    return {
      ok: true,
      data: {
        path,
        url: gate.access === "public" ? res.url : undefined,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: { code: "storage", message: msg } };
  }
}

/**
 * Resolve a blob path to a fetchable URL. For public buckets, returns
 * the raw Vercel URL. For private buckets, callers should hand back
 * `/api/blob/<bucket>/<id>` instead — and the API route uses
 * `streamBlob()` below to stream the bytes after session check.
 */
export function publicUrlFor(bucket: string, path: string, vercelUrl?: string): string | null {
  const gate = BUCKETS[bucket];
  if (!gate) return null;
  if (gate.access !== "public") return null;
  return vercelUrl ?? null;
}

/**
 * Stream a blob's bytes for the API gate route. Validates the bucket
 * exists; the SESSION + ROLE check is the caller's job (do it BEFORE
 * calling this function).
 */
export async function streamBlob(bucket: string, path: string): Promise<Response> {
  const gate = BUCKETS[bucket];
  if (!gate) {
    return new Response("not found", { status: 404 });
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { head } = require("@vercel/blob") as typeof import("@vercel/blob");
  try {
    const meta = await head(path);
    const upstream = await fetch(meta.url);
    if (!upstream.ok || !upstream.body) {
      return new Response("upstream error", { status: 502 });
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "content-type": meta.contentType ?? "application/octet-stream",
        "content-length": String(meta.size),
        "cache-control": "private, max-age=300",
      },
    });
  } catch {
    return new Response("not found", { status: 404 });
  }
}

/**
 * Delete a blob. Use in form-validation cleanup paths.
 */
export async function deleteBlob(path: string): Promise<BlobResult<void>> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { del } = require("@vercel/blob") as typeof import("@vercel/blob");
    await del(path);
    return { ok: true, data: undefined };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, error: { code: "storage", message: msg } };
  }
}
