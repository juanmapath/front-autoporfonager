export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-56 bg-slate-200 rounded-xl" />
          <div className="h-4 w-80 bg-slate-100 rounded-lg" />
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-subtle text-xs font-semibold text-slate-muted shadow-card-subtle">
          <span className="w-3 h-3 rounded-full border-2 border-tech-blue/30 border-t-tech-blue animate-spin" />
          <span>Cargando vista...</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2 h-32 bg-white border border-slate-subtle rounded-2xl p-5 shadow-card-subtle space-y-3">
          <div className="h-4 w-40 bg-slate-200 rounded" />
          <div className="flex gap-2">
            <div className="h-9 w-28 bg-slate-100 rounded-xl" />
            <div className="h-9 w-28 bg-slate-100 rounded-xl" />
            <div className="h-9 w-28 bg-slate-100 rounded-xl" />
          </div>
        </div>
        <div className="h-32 bg-white border border-slate-subtle rounded-2xl p-5 shadow-card-subtle space-y-3">
          <div className="h-4 w-28 bg-slate-200 rounded" />
          <div className="h-8 w-36 bg-slate-200 rounded-lg" />
        </div>
      </div>

      <div className="h-64 bg-white border border-slate-subtle rounded-2xl p-6 shadow-card-subtle space-y-4">
        <div className="h-5 w-48 bg-slate-200 rounded" />
        <div className="space-y-3">
          <div className="h-10 w-full bg-slate-100 rounded-xl" />
          <div className="h-10 w-full bg-slate-100 rounded-xl" />
          <div className="h-10 w-full bg-slate-100 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
