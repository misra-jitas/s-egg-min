export default function Loading() {
  return (
    <div aria-busy="true" className="auth-skeleton-stack">
      <div className="auth-skeleton auth-skeleton-heading" />
      <div className="auth-skeleton auth-skeleton-sub auth-skeleton-sub--narrow" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="auth-skeleton auth-skeleton-row" />
      ))}
    </div>
  );
}
