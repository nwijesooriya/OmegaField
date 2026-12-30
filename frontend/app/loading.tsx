import { Container } from "@/components/container";

export default function Loading() {
  return (
    <main aria-busy="true" aria-label="Loading page" className="min-h-[60vh] bg-[#f4efe7] px-4 py-9">
      <Container className="space-y-6">
        <div className="h-8 w-2/3 animate-pulse rounded bg-slate-200" />
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="h-72 animate-pulse rounded-lg bg-slate-200 lg:col-span-2" />
          <div className="h-72 animate-pulse rounded-lg bg-slate-200" />
        </div>
      </Container>
    </main>
  );
}
