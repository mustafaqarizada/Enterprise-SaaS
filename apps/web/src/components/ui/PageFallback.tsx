export function PageFallback() {
  return (
    <div role="status" aria-live="polite" className="flex items-center justify-center py-32">
      <div
        className="h-8 w-8 animate-spin rounded-full border-2 border-primary-fixed-dim border-t-primary"
        aria-hidden="true"
      />
      <span className="sr-only">Loading page</span>
    </div>
  );
}
