/**
 * Visually hidden honeypot. Bots fill it; humans don't.
 * Returns name="hp" so server actions can detect it via FormData.
 */

export function Honeypot() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        left: "-10000px",
        top: "auto",
        width: "1px",
        height: "1px",
        overflow: "hidden",
      }}
    >
      <label htmlFor="hp-website">Website</label>
      <input
        type="text"
        id="hp-website"
        name="hp"
        tabIndex={-1}
        autoComplete="off"
        defaultValue=""
      />
    </div>
  );
}
