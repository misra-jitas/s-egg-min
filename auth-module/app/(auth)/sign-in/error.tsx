"use client";

import { useEffect } from "react";

export default function SignInError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("sign-in: error boundary", { digest: error.digest });
  }, [error]);

  return (
    <div role="alert">
      <h2 className="auth-error-title">Sign-in is unavailable right now.</h2>
      <p className="auth-error-body">
        Please refresh the page and try again. If the problem persists, contact support.
      </p>
      <button type="button" className="btn btn--primary" onClick={() => reset()}>
        Try again
      </button>
    </div>
  );
}
