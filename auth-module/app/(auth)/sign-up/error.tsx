"use client";

import { useEffect } from "react";

export default function SignUpError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("sign-up: error boundary", { digest: error.digest });
  }, [error]);

  return (
    <div role="alert">
      <h2 className="auth-error-title">Sign-up is unavailable right now.</h2>
      <p className="auth-error-body">
        Please refresh and try again. If the problem persists, contact support.
      </p>
      <button type="button" className="btn btn--primary" onClick={() => reset()}>
        Try again
      </button>
    </div>
  );
}
