// Honeypot field. Bots (especially form-fillers driven by JS) tend to fill
// every visible-or-invisible input. Real users can't see it (visually hidden,
// off-screen via `.auth-honeypot`) and assistive tech skips it (`aria-hidden`,
// `tabIndex={-1}`).
//
// The companion server-side check is `isHoneypotTriggered(hp)` in
// `lib/auth/security.ts`. Schemas in `lib/auth/schemas.ts` enforce the field
// name `hp` with `z.string().max(0)`.
//
// This is a server component — it has zero client cost.

export function Honeypot() {
  return (
    <div aria-hidden="true" className="auth-honeypot">
      <label htmlFor="hp-field">
        Leave this field blank
        <input
          id="hp-field"
          type="text"
          name="hp"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </label>
    </div>
  );
}
