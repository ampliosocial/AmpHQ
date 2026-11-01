export default function ClientsLoading() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="flex flex-col items-center gap-4">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--border-subtle)] border-t-[var(--color-primary)]" />
        <p className="text-sm text-[var(--text-muted)]">Loading clients...</p>
      </div>
    </div>
  );
}
