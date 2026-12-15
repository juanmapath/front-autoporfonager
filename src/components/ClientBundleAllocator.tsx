"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  Clock,
  Loader2,
  Shield,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

const RISK_BADGE: Record<string, { label: string; cls: string }> = {
  conservative: { label: "Conservador", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  moderate: { label: "Moderado", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  growth: { label: "Crecimiento", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  aggressive: { label: "Agresivo", cls: "bg-amber-50 text-amber-800 border-amber-200" },
};

const fmtPct = (v: number | string | null | undefined) => {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (Number.isNaN(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;
};

const fmtDd = (v: number | string | null | undefined) => {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (Number.isNaN(n)) return "—";
  return `${n.toFixed(1)}%`;
};

const fmtUsd = (v: number) =>
  `$${Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ClientBundleAllocator() {
  const searchParams = useSearchParams();
  const urlPortId = searchParams.get("portfolio") ? parseInt(searchParams.get("portfolio")!, 10) : null;

  const [bundles, setBundles] = useState<any[]>([]);
  const [portfolios, setPortfolios] = useState<any[]>([]);
  const [selectedPortId, setSelectedPortId] = useState<number | null>(null);
  const [currentPortfolio, setCurrentPortfolio] = useState<any | null>(null);

  const [weights, setWeights] = useState<Record<number, number>>({});
  const [applyAt, setApplyAt] = useState<"next_session" | "next_rebalance">("next_session");
  const [cashSweepEnabled, setCashSweepEnabled] = useState<boolean>(true);
  const [pendingInfo, setPendingInfo] = useState<any | null>(null);

  const [previewPlan, setPreviewPlan] = useState<any | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const initWeightsForPortfolio = (port: any, catalog: any[]) => {
    const map: Record<number, number> = {};
    for (const b of catalog) map[b.id] = 0;
    for (const pba of port?.bundle_allocations || []) {
      const w =
        pba.pending_target_weight !== null && pba.pending_target_weight !== undefined
          ? parseFloat(pba.pending_target_weight)
          : pba.enabled
          ? parseFloat(pba.target_weight)
          : 0;
      map[pba.bundle] = Math.round(w * 10000) / 100;
    }
    setWeights(map);
    setCashSweepEnabled(Boolean(port?.cash_sweep_enabled));
    setPendingInfo(port?.pending_bundle_changes || null);
  };

  const loadData = async (preferredId?: number | null) => {
    setLoading(true);
    setError(null);
    try {
      const [bList, pList] = await Promise.all([fetchApi("/bundles/"), fetchApi("/portfolios/")]);
      const catalog = bList || [];
      const ports = pList || [];
      setBundles(catalog);
      setPortfolios(ports);
      if (ports.length > 0) {
        const targetId = preferredId ?? urlPortId ?? selectedPortId;
        const port = ports.find((p: any) => p.id === targetId) || ports[0];
        setSelectedPortId(port.id);
        setCurrentPortfolio(port);
        initWeightsForPortfolio(port, catalog);
      }
    } catch (e: any) {
      setError(e.message || "Error al cargar los Motores Inteligentes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectPortfolio = (pid: number) => {
    const port = portfolios.find((p) => p.id === pid);
    if (!port) return;
    setSelectedPortId(pid);
    setCurrentPortfolio(port);
    initWeightsForPortfolio(port, bundles);
    setPreviewPlan(null);
    setSuccessMsg(null);
    setError(null);
  };

  const totalPct = Object.values(weights).reduce((acc, v) => acc + (Number(v) || 0), 0);
  const unassignedPct = Math.max(0, Math.round((100 - totalPct) * 100) / 100);
  const equity = Number(currentPortfolio?.current_value || currentPortfolio?.initial_value || 0);

  const setWeight = (bid: number, val: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(val * 100) / 100));
    setWeights((prev) => ({ ...prev, [bid]: clamped }));
  };

  const buildPayloadItems = () =>
    Object.entries(weights).map(([bid, pct]) => ({
      bundle: Number(bid),
      target_weight: (Number(pct || 0) / 100).toFixed(4),
    }));

  const handleToggleCashSweep = async (nextVal: boolean) => {
    if (!currentPortfolio) return;
    setCashSweepEnabled(nextVal);
    try {
      await fetchApi(`/portfolios/${currentPortfolio.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ cash_sweep_enabled: nextVal }),
      });
    } catch (e: any) {
      setCashSweepEnabled(!nextVal);
      setError(e.message || "No se pudo actualizar Cash Sweep.");
    }
  };

  const handleOpenPreview = async () => {
    if (!currentPortfolio) return;
    if (totalPct > 100.01) {
      setError(`La suma de tus Motores (${totalPct.toFixed(1)}%) no puede superar 100%.`);
      return;
    }
    setPreviewLoading(true);
    setError(null);
    try {
      const plan = await fetchApi(`/portfolios/${currentPortfolio.id}/bundles/preview/`, {
        method: "POST",
        body: JSON.stringify({
          bundles: buildPayloadItems(),
          apply_at: applyAt,
        }),
      });
      if (!plan.changed) {
        setSuccessMsg("No hay cambios nuevos respecto a tu distribución actual.");
        return;
      }
      setPreviewPlan(plan);
    } catch (e: any) {
      setError(e.message || "No se pudo simular el cambio.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleConfirmSave = async () => {
    if (!currentPortfolio) return;
    setSaving(true);
    setError(null);
    try {
      await fetchApi(`/portfolios/${currentPortfolio.id}/bundles/`, {
        method: "PUT",
        body: JSON.stringify({
          bundles: buildPayloadItems(),
          apply_at: applyAt,
        }),
      });
      setPreviewPlan(null);
      setSuccessMsg(
        applyAt === "next_rebalance"
          ? "Cambio programado para tu próximo rebalanceo automático."
          : "Distribución actualizada. Se aplicará en la próxima sesión de mercado."
      );
      await loadData(currentPortfolio.id);
    } catch (e: any) {
      setError(e.message || "Error guardando tu distribución.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelPending = async () => {
    if (!currentPortfolio) return;
    setCancelling(true);
    setError(null);
    try {
      await fetchApi(`/portfolios/${currentPortfolio.id}/bundles/cancel-pending/`, { method: "POST" });
      setSuccessMsg("Cambios pendientes cancelados.");
      await loadData(currentPortfolio.id);
    } catch (e: any) {
      setError(e.message || "No se pudieron cancelar los cambios pendientes.");
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 animate-spin text-tech-blue" />
      </div>
    );
  }

  if (portfolios.length === 0) {
    return (
      <div className="max-w-xl mx-auto mt-14 p-8 bg-white rounded-2xl border border-slate-subtle text-center shadow-card-subtle">
        <Cpu className="w-10 h-10 text-tech-blue mx-auto mb-3" />
        <h2 className="font-heading font-extrabold text-xl text-navy">Primero crea tu portafolio</h2>
        <p className="text-sm text-slate-muted mt-1">
          Crea un portafolio simulado (Paper) o conectado a tu broker automático para asignar Motores Inteligentes.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-navy text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Ir a Mi Portafolio</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-tech-blue hover:underline mb-2">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a Mi Portafolio</span>
          </Link>
          <h1 className="font-heading font-extrabold text-2xl text-navy">Motores Inteligentes</h1>
          <p className="text-sm text-slate-muted mt-0.5">
            Elige qué porcentaje de tu portafolio asignar a cada Motor Inteligente. La plataforma se encarga del resto automáticamente.
          </p>
        </div>

        {/* Portfolio selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-muted">Portafolio:</span>
          <select
            value={selectedPortId ?? ""}
            onChange={(e) => handleSelectPortfolio(Number(e.target.value))}
            className="px-3.5 py-2 rounded-xl border border-slate-subtle bg-white text-xs font-bold text-navy shadow-card-subtle"
          >
            {portfolios.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.kind === "live" ? "Real" : "Paper"})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Feedback banners */}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pending bundle changes banner */}
      {pendingInfo?.pending_bundle_changes?.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-amber-900">
                Tienes un cambio programado para tu próximo rebalanceo
                {pendingInfo.estimated_apply_date ? ` (${pendingInfo.estimated_apply_date})` : ""}
              </div>
              <div className="text-amber-800 mt-0.5">
                {pendingInfo.pending_bundle_changes
                  .map(
                    (c: any) =>
                      `${c.bundle_name}: ${Math.round(c.old_weight * 100)}% → ${Math.round(c.new_weight * 100)}%`
                  )
                  .join(" · ")}
              </div>
            </div>
          </div>
          <button
            onClick={handleCancelPending}
            disabled={cancelling}
            className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 shrink-0"
          >
            {cancelling ? "Cancelando..." : "Cancelar cambio pendiente"}
          </button>
        </div>
      )}

      {/* Summary & Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-muted">Distribución asignada</div>
            <div className="flex items-baseline gap-3">
              <span
                className={`font-mono font-extrabold text-2xl ${
                  totalPct > 100.01 ? "text-red-600" : totalPct === 100 ? "text-emerald-600" : "text-navy"
                }`}
              >
                {totalPct.toFixed(1)}%
              </span>
              <span className="text-xs text-slate-muted">
                de {fmtUsd(equity)} · Efectivo libre: <strong className="font-mono text-navy">{unassignedPct.toFixed(1)}%</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Simple Cash Sweep toggle */}
            <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-subtle text-xs font-semibold text-navy cursor-pointer">
              <input
                type="checkbox"
                checked={cashSweepEnabled}
                onChange={(e) => handleToggleCashSweep(e.target.checked)}
                className="rounded border-slate-300 accent-emerald-success"
              />
              <span>Rentar efectivo libre (Cash Sweep)</span>
            </label>

            <button
              onClick={handleOpenPreview}
              disabled={previewLoading || totalPct > 100.01}
              className="px-5 py-2.5 rounded-xl bg-navy text-white text-xs font-bold hover:bg-navy/90 disabled:opacity-40 flex items-center gap-2 shadow-md"
            >
              {previewLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-emerald-success" />}
              <span>Revisar y Guardar</span>
            </button>
          </div>
        </div>

        {/* Visual allocation progress bar */}
        <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full transition-all ${
              totalPct > 100.01 ? "bg-red-500" : totalPct === 100 ? "bg-emerald-success" : "bg-tech-blue"
            }`}
            style={{ width: `${Math.min(100, totalPct)}%` }}
          />
        </div>

        {/* Unassigned cash alert */}
        {unassignedPct > 0.05 && totalPct > 0 && (
          <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              Dejarás <strong>{unassignedPct.toFixed(1)}%</strong> (~{fmtUsd((equity * unassignedPct) / 100)}) en efectivo libre
              {cashSweepEnabled
                ? " (se invertirá automáticamente en renta fija de muy bajo riesgo con Cash Sweep)."
                : " (sin invertir; activa Cash Sweep arriba si deseas rentarlo)."}
            </span>
          </div>
        )}

        {/* When to apply */}
        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3 text-xs">
          <span className="font-bold text-navy">Cuándo aplicar cambios:</span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-navy">
            <input
              type="radio"
              name="clientApplyAt"
              checked={applyAt === "next_session"}
              onChange={() => setApplyAt("next_session")}
            />
            <span>En la próxima sesión de mercado (Por defecto)</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-navy">
            <input
              type="radio"
              name="clientApplyAt"
              checked={applyAt === "next_rebalance"}
              onChange={() => setApplyAt("next_rebalance")}
            />
            <span>En el próximo rebalanceo programado</span>
          </label>
        </div>
      </div>

      {/* Motores Inteligentes Catalog */}
      {bundles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-subtle p-10 text-center text-sm text-slate-muted">
          Aún no hay Motores Inteligentes publicados disponibles. Vuelve pronto.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {bundles.map((b) => {
            const pct = weights[b.id] || 0;
            const risk = RISK_BADGE[b.risk_level] || RISK_BADGE.moderate;
            const estUsd = (equity * pct) / 100;
            return (
              <div
                key={b.id}
                className={`bg-white rounded-2xl border p-5 shadow-card-subtle transition-all flex flex-col justify-between gap-4 ${
                  pct > 0 ? "border-tech-blue ring-1 ring-tech-blue/30" : "border-slate-subtle"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-heading font-extrabold text-lg text-navy">{b.name}</h3>
                      <p className="text-xs text-slate-muted mt-1">{b.short_description || b.description}</p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 ${risk.cls}`}>
                      {risk.label} · {b.risk_score}/5
                    </span>
                  </div>

                  {b.description && b.short_description && (
                    <p className="text-xs text-slate-muted leading-relaxed">{b.description}</p>
                  )}

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="text-[10px] font-semibold text-slate-muted uppercase">CAGR 1 Año</div>
                      <div className="font-mono font-extrabold text-sm text-emerald-700 mt-0.5 flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>{fmtPct(b.cagr_1y)}</span>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="text-[10px] font-semibold text-slate-muted uppercase">CAGR 5 Años</div>
                      <div className="font-mono font-extrabold text-sm text-navy mt-0.5">{fmtPct(b.cagr_5y)}</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="text-[10px] font-semibold text-slate-muted uppercase">Riesgo (Max DD)</div>
                      <div className="font-mono font-extrabold text-sm text-red-600 mt-0.5 flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5" />
                        <span>{fmtDd(b.max_drawdown)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Weight Control */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-navy">Tu asignación en este Motor</span>
                    <span className="font-mono text-slate-muted">{fmtUsd(estUsd)}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={pct}
                      onChange={(e) => setWeight(b.id, Number(e.target.value))}
                      className="flex-1 accent-tech-blue"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        value={pct}
                        onChange={(e) => setWeight(b.id, Number(e.target.value))}
                        className="w-16 px-2 py-1.5 rounded-lg border border-slate-subtle font-mono text-right text-xs font-bold text-navy"
                      />
                      <span className="text-xs font-bold text-slate-muted">%</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-slate-muted text-center">
        * Las métricas mostradas corresponden a resultados históricos y/o simulados con fines informativos; rendimientos pasados no garantizan resultados futuros.
      </p>

      {/* Confirmation Modal */}
      {previewPlan && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-subtle shadow-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-heading font-extrabold text-lg text-navy">Confirmar distribución</h3>
                <p className="text-xs text-slate-muted">
                  Fecha estimada de ejecución:{" "}
                  <strong className="text-navy">{previewPlan.apply_date || "Próxima sesión"}</strong>
                </p>
              </div>
              <button onClick={() => setPreviewPlan(null)} className="text-slate-muted hover:text-navy">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              {(previewPlan.messages || []).map((m: string, idx: number) => (
                <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-navy">
                  {m}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setPreviewPlan(null)}
                className="px-4 py-2 rounded-xl border border-slate-subtle text-xs font-bold text-navy"
              >
                Volver
              </button>
              <button
                onClick={handleConfirmSave}
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-navy text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirmar y Guardar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
