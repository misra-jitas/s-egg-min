"use client";

import { useEffect } from "react";

export default function GlobalErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html>
      <body>
        <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "1.5rem", fontFamily: "system-ui, sans-serif" }}>
          <div style={{ maxWidth: "28rem", width: "100%", border: "1px solid #fecaca", background: "#fef2f2", borderRadius: "0.5rem", padding: "1.5rem", fontSize: "0.875rem" }}>
            <h1 style={{ fontWeight: 600, fontSize: "1rem", marginBottom: "0.5rem" }}>
              Something went wrong
            </h1>
            <p style={{ color: "#334155", marginBottom: "0.75rem" }}>
              The application encountered an unexpected error.
            </p>
            <button
              onClick={reset}
              style={{ borderRadius: "0.375rem", background: "#0f172a", color: "white", padding: "0.375rem 0.75rem", fontSize: "0.875rem", border: "none", cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
