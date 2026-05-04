"use client";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { boundaryCopy } from "@/lib/auth/copy";

export default function ErrorPage(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorBoundary {...props} body={boundaryCopy.errorRoute.forgotPassword} />;
}
