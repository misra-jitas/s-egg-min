"use client";

import { useEffect } from "react";

export default function ForgotPasswordError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("forgot-password: error boundary", { digest: error.digest });
  }, [error]);
  return (
    <div role="alert">
      <h2 className="auth-error-title">This page is unavailable right now.</h2>
      <button type="button" className="btn btn--primary" onClick={() => reset()}>
        Try again
      </button>
    </div>
  );
}
