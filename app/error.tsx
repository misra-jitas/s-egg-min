"use client";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { boundaryCopy } from "@/lib/auth/copy";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorBoundary error={error} reset={reset} body={boundaryCopy.errorGeneric} size="md" />;
}
