export default function AdminLoading() {
  return (
    <main aria-busy="true" aria-label="Loading admin page" className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="h-14 animate-pulse rounded-xl bg-white shadow-sm" />
        <div className="h-72 animate-pulse rounded-xl bg-white shadow-sm" />
      </div>
    </main>
  );
}
