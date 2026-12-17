"use client";

import { useEffect, useState } from "react";
import {
  Cpu,
  Plus,
  Edit3,
  Trash2,
  Send,
  FlaskConical,
  Settings2,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
  Loader2,
  X,
  RefreshCw,
  Users,
  TrendingUp,
  ShieldAlert,
  Activity,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import AdminCryptoBundlesPanel from "@/components/AdminCryptoBundlesPanel";

const CATEGORY_OPTIONS = [
  { value: "growth", label: "Crecimiento" },
  { value: "balanced", label: "Balanceado" },
  { value: "defensive", label: "Defensivo" },
  { value: "tactical", label: "Táctico / Dinámico" },
];

const RISK_OPTIONS = [
  { value: "conservative", label: "Conservador" },
  { value: "moderate", label: "Moderado" },
  { value: "growth", label: "Crecimiento" },
  { value: "aggressive", label: "Agresivo" },
];

const FREQ_OPTIONS = [
  { value: "daily", label: "Diario" },
  { value: "weekly", label: "Semanal (Último día hábil)" },
  { value: "monthly", label: "Mensual (Último día hábil)" },
  { value: "quarterly", label: "Trimestral" },
  { value: "quarterly_earnings", label: "Trimestral post-earnings" },
  { value: "never", label: "Nunca (solo señales)" },
];

const fmtPct = (v: number | string | null | undefined) => {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (Number.isNaN(n)) return "—";
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
};

const fmtDd = (v: number | string | null | undefined) => {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (Number.isNaN(n)) return "—";
  return `${n.toFixed(2)}%`;
};

interface BotRow {
  strategy: number;
  weight_pct: number;
}

const emptyForm = () => ({
  id: null as number | null,
  name: "",
  slug: "",
  short_description: "",
  description: "",
  category: "growth",
  risk_level: "moderate",
  risk_score: 3,
  display_order: 0,
  is_active: true,
  is_published: false,
  cagr_1y: "",
  cagr_5y: "",
  max_drawdown: "",
  sharpe_ratio: "",
  metrics_as_of: "",
  metrics_source: "manual",
  allocations: [] as BotRow[],
});

export default function AdminBundlesPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [marketTab, setMarketTab] = useState<"stocks" | "crypto">("stocks");
  const [bundles, setBundles] = useState<any[]>([]);
  const [strategies, setStrategies] = useState<any[]>([]);
  const [clientCfg, setClientCfg] = useState<any | null>(null);
  const [showCfgPanel, setShowCfgPanel] = useState(false);
  const [savingCfg, setSavingCfg] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Editor modal
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [saving, setSaving] = useState(false);
  const [backtesting, setBacktesting] = useState(false);
  const [backtestReport, setBacktestReport] = useState<any | null>(null);
  const [botToAdd, setBotToAdd] = useState<string>("");

  // Propagate modal
  const [propBundle, setPropBundle] = useState<any | null>(null);
  const [propPreview, setPropPreview] = useState<any | null>(null);
  const [propApplyAt, setPropApplyAt] = useState<"next_rebalance" | "next_session">("next_rebalance");
  const [propLoading, setPropLoading] = useState(false);
  const [propRunning, setPropRunning] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [bData, sData, cfgData] = await Promise.all([
        fetchApi("/ops/bundles/"),
        fetchApi("/ops/strategies/"),
        fetchApi("/ops/client-config/"),
      ]);
      setBundles(bData || []);
      setStrategies(sData?.strategies || []);
      setClientCfg(cfgData || null);
    } catch (e: any) {
      setError(e.message || "Error al cargar Motores Inteligentes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && user?.is_staff) {
      loadAll();
    }
  }, [isAuthenticated, user?.is_staff]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 animate-spin text-tech-blue" />
      </div>
    );
  }

  if (!isAuthenticated || !user?.is_staff) {
    return (
      <div className="max-w-xl mx-auto mt-16 p-8 bg-white rounded-2xl border border-slate-subtle text-center shadow-card-subtle">
        <ShieldAlert className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h1 className="font-heading font-bold text-lg text-navy">Acceso restringido</h1>
        <p className="text-sm text-slate-muted mt-1">
          Esta sección es exclusiva para administradores de la plataforma.
        </p>
      </div>
    );
  }

  const openCreate = () => {
    setForm(emptyForm());
    setBotToAdd("");
    setBacktestReport(null);
    setShowModal(true);
  };

  const openEdit = (b: any) => {
    setBacktestReport(b.backtest_summary && Object.keys(b.backtest_summary).length > 0 ? b.backtest_summary : null);
    setForm({
      id: b.id,
      name: b.name || "",
      slug: b.slug || "",
      short_description: b.short_description || "",
      description: b.description || "",
      category: b.category || "growth",
      risk_level: b.risk_level || "moderate",
      risk_score: Number(b.risk_score || 3),
      display_order: Number(b.display_order || 0),
      is_active: Boolean(b.is_active),
      is_published: Boolean(b.is_published),
      cagr_1y: b.cagr_1y ?? "",
      cagr_5y: b.cagr_5y ?? "",
      max_drawdown: b.max_drawdown ?? "",
      sharpe_ratio: b.sharpe_ratio ?? "",
      metrics_as_of: b.metrics_as_of ?? "",
      metrics_source: b.metrics_source || "manual",
      allocations: (b.allocations || []).map((a: any) => ({
        strategy: Number(a.strategy),
        weight_pct: Math.round(parseFloat(a.target_weight) * 10000) / 100,
      })),
    });
    setBotToAdd("");
    setShowModal(true);
  };

  const totalPct = form.allocations.reduce((acc, r) => acc + (Number(r.weight_pct) || 0), 0);

  const handleAddBot = () => {
    const sid = parseInt(botToAdd, 10);
    if (!sid || form.allocations.some((a) => a.strategy === sid)) return;
    const remaining = Math.max(0, Math.round((100 - totalPct) * 100) / 100);
    setForm({
      ...form,
      allocations: [...form.allocations, { strategy: sid, weight_pct: remaining > 0 ? remaining : 10 }],
    });
    setBotToAdd("");
  };

  const handleRemoveBot = (sid: number) => {
    setForm({
      ...form,
      allocations: form.allocations.filter((a) => a.strategy !== sid),
    });
  };

  const handleWeightChange = (sid: number, val: number) => {
    setForm({
      ...form,
      allocations: form.allocations.map((a) =>
        a.strategy === sid ? { ...a, weight_pct: Math.max(0, Math.min(100, val)) } : a
      ),
    });
  };

  const handleComputeBacktest = async () => {
    if (form.allocations.length === 0) {
      setError("Agrega al menos un bot antes de calcular el backtest.");
      return;
    }
    setBacktesting(true);
    setError(null);
    try {
      const res = await fetchApi("/ops/bundles/backtest-preview/", {
        method: "POST",
        body: JSON.stringify({
          years: 5,
          allocations: form.allocations.map((a) => ({
            strategy: a.strategy,
            target_weight: (a.weight_pct / 100).toFixed(4),
          })),
        }),
      });
      setForm((prev) => ({
        ...prev,
        cagr_1y: res.cagr_1y ?? "",
        cagr_5y: res.cagr_5y ?? "",
        max_drawdown: res.max_drawdown ?? "",
        sharpe_ratio: res.sharpe_ratio ?? "",
        metrics_as_of: res.metrics_as_of || "",
        metrics_source: res.proxy_weight_pct > 0 ? "hybrid" : "backtest",
      }));
      setBacktestReport(res);
      notify(
        `Métricas calculadas (${res.start_date} a ${res.end_date}) · ${res.real_weight_pct}% real / ${res.proxy_weight_pct}% Proxy SPY.`
      );
    } catch (e: any) {
      setError(e.message || "Error calculando métricas desde backtest.");
    } finally {
      setBacktesting(false);
    }
  };

  const handleSaveBundle = async () => {
    if (!form.name.trim()) {
      setError("El nombre del Motor Inteligente es obligatorio.");
      return;
    }
    if (totalPct > 100.01) {
      setError(`La suma de pesos internos (${totalPct.toFixed(2)}%) no puede superar 100%.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload: any = {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        short_description: form.short_description.trim(),
        description: form.description.trim(),
        category: form.category,
        risk_level: form.risk_level,
        risk_score: form.risk_score,
        display_order: form.display_order,
        is_active: form.is_active,
        is_published: form.is_published,
        cagr_1y: form.cagr_1y === "" ? null : form.cagr_1y,
        cagr_5y: form.cagr_5y === "" ? null : form.cagr_5y,
        max_drawdown: form.max_drawdown === "" ? null : form.max_drawdown,
        sharpe_ratio: form.sharpe_ratio === "" ? null : form.sharpe_ratio,
        metrics_as_of: form.metrics_as_of || null,
        metrics_source: form.metrics_source,
        backtest_summary: backtestReport
          ? {
              start_date: backtestReport.start_date,
              end_date: backtestReport.end_date,
              real_weight_pct: backtestReport.real_weight_pct,
              proxy_weight_pct: backtestReport.proxy_weight_pct,
              proxy_vol_mult: backtestReport.proxy_vol_mult,
              strategies: backtestReport.strategies || [],
            }
          : undefined,
        allocations: form.allocations.map((a) => ({
          strategy: a.strategy,
          target_weight: (a.weight_pct / 100).toFixed(4),
        })),
      };

      if (form.id) {
        await fetchApi(`/ops/bundles/${form.id}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        notify(`Motor '${form.name}' actualizado.`);
      } else {
        await fetchApi("/ops/bundles/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        notify(`Motor '${form.name}' creado.`);
      }
      setShowModal(false);
      await loadAll();
    } catch (e: any) {
      setError(e.message || "Error guardando el Motor Inteligente.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (b: any) => {
    try {
      await fetchApi(`/ops/bundles/${b.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_published: !b.is_published }),
      });
      notify(b.is_published ? `'${b.name}' pasado a borrador.` : `'${b.name}' publicado para clientes.`);
      await loadAll();
    } catch (e: any) {
      setError(e.message || "No se pudo cambiar el estado de publicación.");
    }
  };

  const handleDeleteBundle = async (b: any) => {
    if (!confirm(`¿Eliminar el Motor Inteligente '${b.name}'?`)) return;
    try {
      await fetchApi(`/ops/bundles/${b.id}/`, { method: "DELETE" });
      notify(`Motor '${b.name}' eliminado.`);
      await loadAll();
    } catch (e: any) {
      setError(e.message || "No se pudo eliminar el Motor.");
    }
  };

  const openPropagate = async (b: any) => {
    setPropBundle(b);
    setPropApplyAt("next_rebalance");
    setPropPreview(null);
    setPropLoading(true);
    try {
      const preview = await fetchApi(`/ops/bundles/${b.id}/propagate/`, {
        method: "POST",
        body: JSON.stringify({ apply_at: "next_rebalance", dry_run: true }),
      });
      setPropPreview(preview);
    } catch (e: any) {
      setError(e.message || "Error obteniendo vista previa de propagación.");
      setPropBundle(null);
    } finally {
      setPropLoading(false);
    }
  };

  const handleConfirmPropagate = async () => {
    if (!propBundle) return;
    setPropRunning(true);
    try {
      const res = await fetchApi(`/ops/bundles/${propBundle.id}/propagate/`, {
        method: "POST",
        body: JSON.stringify({ apply_at: propApplyAt, dry_run: false }),
      });
      notify(`Propagación completada: ${res.updated_count} portafolio(s) actualizados.`);
      setPropBundle(null);
      await loadAll();
    } catch (e: any) {
      setError(e.message || "Error propagando cambios.");
    } finally {
      setPropRunning(false);
    }
  };

  const handleSaveClientConfig = async () => {
    if (!clientCfg) return;
    setSavingCfg(true);
    setError(null);
    try {
      const updated = await fetchApi("/ops/client-config/", {
        method: "PATCH",
        body: JSON.stringify({
          default_rebalance_frequency: clientCfg.default_rebalance_frequency,
          default_rebalance_tolerance: clientCfg.default_rebalance_tolerance,
          default_rebalance_tolerance_mode: clientCfg.default_rebalance_tolerance_mode,
          default_cash_sweep_enabled: clientCfg.default_cash_sweep_enabled,
          default_cash_sweep_symbol: clientCfg.default_cash_sweep_symbol,
        }),
      });
      setClientCfg(updated);
      notify("Política por defecto de clientes guardada.");
    } catch (e: any) {
      setError(e.message || "Error guardando configuración de clientes.");
    } finally {
      setSavingCfg(false);
    }
  };

  const availableBotsToAdd = strategies.filter(
    (s) => s.is_active && !form.allocations.some((a) => a.strategy === s.id)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-tech-blue mb-1">
            <Cpu className="w-4 h-4" />
            <span>Administración · Catálogo Clientes</span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl text-navy">Motores Inteligentes</h1>
          <p className="text-sm text-slate-muted mt-0.5">
            Configura bolsas curadas de estrategias, calcula sus métricas históricas y publícalas para clientes en modo caja negra.
          </p>
        </div>

        {marketTab === "stocks" && (
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowCfgPanel((v) => !v)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-subtle bg-white text-navy hover:bg-slate-50 flex items-center gap-1.5 shadow-card-subtle"
            >
              <Settings2 className="w-4 h-4 text-tech-blue" />
              <span>Defaults Clientes</span>
            </button>
            <button
              onClick={openCreate}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-navy text-white hover:bg-navy/90 flex items-center gap-1.5 shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Motor Inteligente</span>
            </button>
          </div>
        )}
      </div>

      {/* Market Selector Tabs: Stocks & ETFs vs Crypto 24/7 */}
      <div className="inline-flex items-center p-1 rounded-2xl bg-slate-100 border border-slate-subtle gap-1">
        <button
          type="button"
          onClick={() => setMarketTab("stocks")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
            marketTab === "stocks"
              ? "bg-white text-navy shadow-sm"
              : "text-slate-muted hover:text-navy"
          }`}
        >
          <Cpu className="w-4 h-4 text-tech-blue" />
          <span>Stocks & ETFs</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 text-navy">
            {bundles.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMarketTab("crypto")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
            marketTab === "crypto"
              ? "bg-white text-navy shadow-sm"
              : "text-slate-muted hover:text-navy"
          }`}
        >
          <Activity className="w-4 h-4 text-emerald-success" />
          <span>Crypto 24/7</span>
        </button>
      </div>

      {marketTab === "crypto" ? (
        <AdminCryptoBundlesPanel />
      ) : (
        <>

      {/* Alerts */}
      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Client Defaults Panel */}
      {showCfgPanel && clientCfg && (
        <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-bold text-sm text-navy">
                Política operativa por defecto (nuevos portafolios de clientes)
              </h2>
              <p className="text-xs text-slate-muted">
                Los clientes no ven ni editan estos parámetros técnicos; solo disponen de un switch simple para Cash Sweep.
              </p>
            </div>
            <button onClick={() => setShowCfgPanel(false)} className="text-slate-muted hover:text-navy">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-navy mb-1">Frecuencia rebalanceo</label>
              <select
                value={clientCfg.default_rebalance_frequency}
                onChange={(e) => setClientCfg({ ...clientCfg, default_rebalance_frequency: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-subtle bg-white text-navy"
              >
                {FREQ_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-navy mb-1">Tolerancia drift (decimal)</label>
              <input
                type="number"
                step="0.01"
                value={clientCfg.default_rebalance_tolerance}
                onChange={(e) => setClientCfg({ ...clientCfg, default_rebalance_tolerance: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-subtle bg-white text-navy"
              />
            </div>
            <div>
              <label className="block font-semibold text-navy mb-1">Modo tolerancia</label>
              <select
                value={clientCfg.default_rebalance_tolerance_mode}
                onChange={(e) => setClientCfg({ ...clientCfg, default_rebalance_tolerance_mode: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-subtle bg-white text-navy"
              >
                <option value="relative">Relativa</option>
                <option value="absolute">Absoluta</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-navy mb-1">Instrumento Cash Sweep</label>
              <select
                value={clientCfg.default_cash_sweep_symbol}
                onChange={(e) => setClientCfg({ ...clientCfg, default_cash_sweep_symbol: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-subtle bg-white text-navy"
              >
                <option value="SGOV">SGOV</option>
                <option value="BIL">BIL</option>
                <option value="USFR">USFR</option>
              </select>
            </div>
            <div className="flex flex-col justify-end">
              <label className="flex items-center gap-2 font-semibold text-navy mb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(clientCfg.default_cash_sweep_enabled)}
                  onChange={(e) => setClientCfg({ ...clientCfg, default_cash_sweep_enabled: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span>Cash Sweep activo por defecto</span>
              </label>
              <button
                onClick={handleSaveClientConfig}
                disabled={savingCfg}
                className="px-3 py-2 rounded-lg bg-tech-blue text-white font-bold hover:bg-tech-blue/90 disabled:opacity-50"
              >
                {savingCfg ? "Guardando..." : "Guardar Defaults"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bundles List */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-7 h-7 animate-spin text-tech-blue" />
        </div>
      ) : bundles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-subtle p-12 text-center shadow-card-subtle">
          <Cpu className="w-10 h-10 text-tech-blue mx-auto mb-3 opacity-70" />
          <h3 className="font-heading font-bold text-lg text-navy">Aún no has creado Motores Inteligentes</h3>
          <p className="text-sm text-slate-muted mt-1 max-w-md mx-auto">
            Crea tu primer Motor combinando uno o más bots activos con sus pesos internos y publícalo para tus clientes.
          </p>
          <button
            onClick={openCreate}
            className="mt-5 px-4 py-2.5 rounded-xl bg-navy text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Crear primer Motor Inteligente</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {bundles.map((b) => (
            <div
              key={b.id}
              className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                {/* Top Row */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-heading font-extrabold text-lg text-navy">{b.name}</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-muted">
                        v{b.version}
                      </span>
                      {b.is_published ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Publicado
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          Borrador
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-muted mt-1">
                      {b.short_description || b.description || "Sin descripción"}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg bg-tech-blue/10 text-tech-blue">
                      Riesgo {b.risk_score}/5
                    </span>
                  </div>
                </div>

                {/* Metrics Row */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-semibold text-slate-muted uppercase">CAGR 1 Año</div>
                    <div className="font-mono font-bold text-sm text-emerald-700 mt-0.5">{fmtPct(b.cagr_1y)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-semibold text-slate-muted uppercase">CAGR 5 Años</div>
                    <div className="font-mono font-bold text-sm text-navy mt-0.5">{fmtPct(b.cagr_5y)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-semibold text-slate-muted uppercase">Max Drawdown</div>
                    <div className="font-mono font-bold text-sm text-red-600 mt-0.5">{fmtDd(b.max_drawdown)}</div>
                  </div>
                </div>

                {/* Live Track Record & Simulation Coverage */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-3 py-2 rounded-xl bg-slate-50/80 border border-slate-100">
                  {b.live_track_record ? (
                    <span className="text-navy font-medium">
                      <strong className="text-emerald-700">Track Record Real:</strong>{" "}
                      <span className="font-mono">{fmtPct(b.live_track_record.total_return_pct)}</span>
                      {" · DD "}
                      <span className="font-mono text-red-600">{fmtDd(b.live_track_record.max_drawdown_pct)}</span>
                      {" · "}
                      <span className="text-slate-muted">
                        {b.live_track_record.observations} día(s) desde {b.live_track_record.since}
                      </span>
                    </span>
                  ) : (
                    <span className="text-slate-muted">
                      Track record real: <strong className="text-navy">registrando al cierre diario</strong>
                    </span>
                  )}
                  {b.backtest_summary?.strategies?.length > 0 && (
                    <span className="font-mono text-[10px] font-bold text-slate-muted">
                      Simulación: <span className="text-emerald-700">{b.backtest_summary.real_weight_pct}% Real</span>
                      {b.backtest_summary.proxy_weight_pct > 0 ? (
                        <> / <span className="text-amber-700">{b.backtest_summary.proxy_weight_pct}% Proxy</span></>
                      ) : null}
                    </span>
                  )}
                </div>

                {/* Internal Bots Composition (Admin Only) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-muted">
                    <span>Composición interna (oculta al cliente)</span>
                    <span className="font-mono text-navy">Total: {Math.round((b.total_weight || 0) * 10000) / 100}%</span>
                  </div>
                  {b.allocations && b.allocations.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {b.allocations.map((a: any) => (
                        <span
                          key={a.id}
                          className="px-2.5 py-1 rounded-lg bg-navy/5 border border-navy/10 text-[11px] font-medium text-navy"
                        >
                          {a.strategy_name}{" "}
                          <strong className="font-mono text-tech-blue">
                            {Math.round(parseFloat(a.target_weight) * 10000) / 100}%
                          </strong>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-amber-600 font-medium">Sin bots asignados aún.</div>
                  )}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-3 text-xs text-slate-muted">
                  <span className="inline-flex items-center gap-1 font-medium text-navy">
                    <Users className="w-3.5 h-3.5 text-tech-blue" />
                    {b.subscribed_portfolios_count || 0} cliente(s)
                  </span>
                  {b.outdated_portfolios_count > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      {b.outdated_portfolios_count} desactualizado(s)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openPropagate(b)}
                    disabled={!b.subscribed_portfolios_count}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${
                      b.outdated_portfolios_count > 0
                        ? "bg-amber-500 text-white hover:bg-amber-600"
                        : "bg-slate-100 text-navy hover:bg-slate-200 disabled:opacity-40"
                    }`}
                    title="Propagar versión actual a portafolios suscritos"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Propagar</span>
                  </button>
                  <button
                    onClick={() => handleTogglePublish(b)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-navy hover:bg-slate-200 flex items-center gap-1"
                    title={b.is_published ? "Pasar a borrador" : "Publicar para clientes"}
                  >
                    {b.is_published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{b.is_published ? "Ocultar" : "Publicar"}</span>
                  </button>
                  <button
                    onClick={() => openEdit(b)}
                    className="p-1.5 rounded-lg bg-tech-blue/10 text-tech-blue hover:bg-tech-blue/20"
                    title="Editar Motor"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteBundle(b)}
                    className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                    title="Eliminar Motor"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-subtle shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-subtle px-6 py-4 flex items-center justify-between z-10">
              <div>
                <h2 className="font-heading font-extrabold text-lg text-navy">
                  {form.id ? "Editar Motor Inteligente" : "Nuevo Motor Inteligente"}
                </h2>
                <p className="text-xs text-slate-muted">
                  Al cambiar los bots o pesos internos, se incrementará la versión del Motor para propagación controlada.
                </p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-muted hover:text-navy">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 text-xs">
              {/* Identidad */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-navy mb-1">Nombre del Motor *</label>
                  <input
                    type="text"
                    placeholder="Ej. Motor Crecimiento Puro"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-subtle text-navy"
                  />
                </div>
                <div>
                  <label className="block font-bold text-navy mb-1">Slug (opcional, auto-generado)</label>
                  <input
                    type="text"
                    placeholder="motor-crecimiento-puro"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-subtle font-mono text-navy"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-bold text-navy mb-1">Descripción corta (tarjeta cliente)</label>
                  <input
                    type="text"
                    maxLength={280}
                    placeholder="Resumen en una línea de qué busca este Motor..."
                    value={form.short_description}
                    onChange={(e) => setForm({ ...form, short_description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-subtle text-navy"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-bold text-navy mb-1">Descripción detallada</label>
                  <textarea
                    rows={2}
                    placeholder="Explicación amigable para clientes sin jerga técnica..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-subtle text-navy"
                  />
                </div>
                <div>
                  <label className="block font-bold text-navy mb-1">Categoría</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-subtle text-navy bg-white"
                  >
                    {CATEGORY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-navy mb-1">Nivel riesgo</label>
                    <select
                      value={form.risk_level}
                      onChange={(e) => setForm({ ...form, risk_level: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-subtle text-navy bg-white"
                    >
                      {RISK_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-navy mb-1">Score (1-5)</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={form.risk_score}
                      onChange={(e) => setForm({ ...form, risk_score: Math.min(5, Math.max(1, Number(e.target.value) || 1)) })}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-subtle text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-navy mb-1">Orden UI</label>
                    <input
                      type="number"
                      min={0}
                      value={form.display_order}
                      onChange={(e) => setForm({ ...form, display_order: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-subtle text-navy"
                    />
                  </div>
                </div>
              </div>

              {/* Composición de Bots */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-subtle space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-heading font-bold text-sm text-navy">Bots internos y pesos</h3>
                    <p className="text-[11px] text-slate-muted">
                      Esta composición es privada (caja negra). Suma ideal: 100%.
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-mono font-bold text-xs ${
                      Math.abs(totalPct - 100) < 0.01
                        ? "bg-emerald-100 text-emerald-800"
                        : totalPct > 100.01
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    Suma: {totalPct.toFixed(2)}%
                  </span>
                </div>

                <div className="flex gap-2">
                  <select
                    value={botToAdd}
                    onChange={(e) => setBotToAdd(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-subtle bg-white text-navy"
                  >
                    <option value="">Selecciona un bot activo para añadir...</option>
                    {availableBotsToAdd.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.slug})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddBot}
                    disabled={!botToAdd}
                    className="px-4 py-2 rounded-xl bg-navy text-white font-bold disabled:opacity-40"
                  >
                    Añadir
                  </button>
                </div>

                {form.allocations.length > 0 && (
                  <div className="space-y-2">
                    {form.allocations.map((row) => {
                      const strat = strategies.find((s) => s.id === row.strategy);
                      return (
                        <div
                          key={row.strategy}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-slate-subtle"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-navy truncate">{strat?.name || `Bot #${row.strategy}`}</div>
                            <div className="text-[10px] font-mono text-slate-muted">{strat?.slug}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={1}
                              value={row.weight_pct}
                              onChange={(e) => handleWeightChange(row.strategy, Number(e.target.value))}
                              className="w-28 accent-tech-blue"
                            />
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={0.5}
                              value={row.weight_pct}
                              onChange={(e) => handleWeightChange(row.strategy, Number(e.target.value))}
                              className="w-20 px-2 py-1 rounded-lg border border-slate-subtle font-mono text-right text-navy"
                            />
                            <span className="font-bold text-slate-muted">%</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveBot(row.strategy)}
                              className="p-1 text-slate-muted hover:text-red-600"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Métricas Híbridas */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-subtle space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-heading font-bold text-sm text-navy flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-emerald-success" />
                      <span>Métricas visibles para clientes</span>
                    </h3>
                    <p className="text-[11px] text-slate-muted">
                      Calcula automáticamente desde el backtest combinado de 5 años o edítalas manualmente antes de publicar.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleComputeBacktest}
                    disabled={backtesting || form.allocations.length === 0}
                    className="px-3.5 py-2 rounded-xl bg-tech-blue text-white font-bold flex items-center gap-1.5 hover:bg-tech-blue/90 disabled:opacity-40 shrink-0"
                  >
                    {backtesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FlaskConical className="w-3.5 h-3.5" />}
                    <span>{backtesting ? "Calculando..." : "Calcular desde Backtest (5a)"}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div>
                    <label className="block font-semibold text-navy mb-1">CAGR 1 Año (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="24.50"
                      value={form.cagr_1y}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          cagr_1y: e.target.value,
                          metrics_source: form.metrics_source === "backtest" ? "hybrid" : form.metrics_source,
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">CAGR 5 Años (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="19.80"
                      value={form.cagr_5y}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          cagr_5y: e.target.value,
                          metrics_source: form.metrics_source === "backtest" ? "hybrid" : form.metrics_source,
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Max Drawdown (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="-18.40"
                      value={form.max_drawdown}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          max_drawdown: e.target.value,
                          metrics_source: form.metrics_source === "backtest" ? "hybrid" : form.metrics_source,
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Sharpe</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="1.35"
                      value={form.sharpe_ratio}
                      onChange={(e) => setForm({ ...form, sharpe_ratio: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Fecha corte</label>
                    <input
                      type="date"
                      value={form.metrics_as_of}
                      onChange={(e) => setForm({ ...form, metrics_as_of: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white text-navy"
                    />
                  </div>
                </div>

                {/* Desglose transparente por bot del último cálculo */}
                {backtestReport?.strategies?.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/70 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-navy">
                        Desglose de simulación ({backtestReport.start_date} → {backtestReport.end_date})
                      </span>
                      <span className="font-mono text-slate-muted">
                        <strong className="text-emerald-700">{backtestReport.real_weight_pct}% Real</strong>
                        {backtestReport.proxy_weight_pct > 0 ? (
                          <>
                            {" · "}
                            <strong className="text-amber-700">
                              {backtestReport.proxy_weight_pct}% Proxy SPY (1x CAGR · {backtestReport.proxy_vol_mult}x Vol)
                            </strong>
                          </>
                        ) : null}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {backtestReport.strategies.map((st: any) => {
                        const isProxy = st.simulation_mode === "proxy_spy_mode_b";
                        return (
                          <div
                            key={st.strategy_id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-subtle text-[11px]"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-navy">{st.strategy_name}</span>
                              <span className="font-mono text-slate-muted">({Math.round(st.weight * 100)}%)</span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  isProxy
                                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                }`}
                              >
                                {st.simulation_label || (isProxy ? "Proxy SPY" : "Backtest Real")}
                              </span>
                            </div>
                            <div className="font-mono text-slate-muted flex items-center gap-3 shrink-0">
                              <span>
                                CAGR: <strong className="text-navy">{fmtPct(st.cagr_pct)}</strong>
                              </span>
                              <span>
                                DD: <strong className="text-red-600">{fmtDd(st.max_drawdown_pct)}</strong>
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Publicación */}
              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 font-bold text-navy cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_published}
                    onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  <span>Publicar inmediatamente en el catálogo de clientes</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-subtle text-navy font-bold hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveBundle}
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-navy text-white font-bold hover:bg-navy/90 disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{form.id ? "Guardar Cambios" : "Crear Motor"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Propagate Modal */}
      {propBundle && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-subtle shadow-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-heading font-extrabold text-lg text-navy">
                  Propagar {propBundle.name} (v{propBundle.version})
                </h3>
                <p className="text-xs text-slate-muted">
                  Sincroniza la nueva composición interna con los portafolios de clientes suscritos.
                </p>
              </div>
              <button onClick={() => setPropBundle(null)} className="text-slate-muted hover:text-navy">
                <X className="w-5 h-5" />
              </button>
            </div>

            {propLoading ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-tech-blue" />
              </div>
            ) : propPreview ? (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-subtle">
                    <div className="text-[10px] font-bold uppercase text-slate-muted">Portafolios suscritos</div>
                    <div className="font-mono font-extrabold text-xl text-navy mt-0.5">
                      {propPreview.total_subscribed}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="text-[10px] font-bold uppercase text-amber-700">Desactualizados</div>
                    <div className="font-mono font-extrabold text-xl text-amber-800 mt-0.5">
                      {propPreview.outdated_count}
                    </div>
                  </div>
                </div>

                {propPreview.affected_portfolios?.length > 0 && (
                  <div className="max-h-40 overflow-y-auto border border-slate-subtle rounded-xl divide-y divide-slate-100">
                    {propPreview.affected_portfolios.map((p: any) => (
                      <div key={p.portfolio_id} className="px-3 py-2 flex items-center justify-between">
                        <div>
                          <div className="font-bold text-navy">{p.portfolio_name}</div>
                          <div className="text-[10px] text-slate-muted">{p.user_email}</div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="font-bold text-navy">{Math.round(p.weight * 100)}%</div>
                          <div className="text-[10px] text-slate-muted">v{p.current_version}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="block font-bold text-navy">¿Cuándo aplicar a los clientes?</label>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-subtle cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="propApplyAt"
                      checked={propApplyAt === "next_rebalance"}
                      onChange={() => setPropApplyAt("next_rebalance")}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-bold text-navy">En el próximo rebalanceo programado (Recomendado)</div>
                      <div className="text-[11px] text-slate-muted">
                        Minimiza rotación innecesaria y ejecuta el ajuste en la fecha de rebalanceo del portafolio.
                      </div>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-subtle cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="propApplyAt"
                      checked={propApplyAt === "next_session"}
                      onChange={() => setPropApplyAt("next_session")}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-bold text-navy">En la próxima sesión de mercado</div>
                      <div className="text-[11px] text-slate-muted">
                        Aplica el nuevo peso de forma inmediata para el próximo cierre de mercado NY.
                      </div>
                    </div>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => setPropBundle(null)}
                    className="px-4 py-2 rounded-xl border border-slate-subtle font-bold text-navy"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleConfirmPropagate}
                    disabled={propRunning || propPreview.total_subscribed === 0}
                    className="px-4 py-2 rounded-xl bg-navy text-white font-bold flex items-center gap-1.5 disabled:opacity-40"
                  >
                    {propRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    <span>Confirmar Propagación</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
