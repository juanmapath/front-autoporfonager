"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

const CRYPTO_CATEGORY_OPTIONS = [
  { value: "trend", label: "Tendencia 24/7" },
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

const SIZING_OPTIONS = [
  { value: "vol_target_dd", label: "Vol Target + DD Scaling (Recomendado)" },
  { value: "vol_target", label: "Volatility Target" },
  { value: "equal_weight", label: "Equal Weight (1/N)" },
];

const CRYPTO_PRESETS = [
  {
    id: "conservative",
    label: "Conservador",
    hint: "35% Vol · 1.00x · 3x",
    values: {
      sizing_mode: "vol_target_dd",
      nominal_leverage: 3,
      target_annual_vol_pct: "35",
      max_gross_leverage: "1.00",
      max_asset_weight_pct: "25",
      dd_scale_1_pct: "15",
      dd_scale_2_pct: "25",
    },
  },
  {
    id: "standard",
    label: "Estándar Spec",
    hint: "45% Vol · 1.25x · 3x",
    values: {
      sizing_mode: "vol_target_dd",
      nominal_leverage: 3,
      target_annual_vol_pct: "45",
      max_gross_leverage: "1.25",
      max_asset_weight_pct: "30",
      dd_scale_1_pct: "15",
      dd_scale_2_pct: "25",
    },
  },
  {
    id: "growth_dd",
    label: "Turbo Controlado",
    hint: "70% Vol · 1.75x · 5x",
    values: {
      sizing_mode: "vol_target_dd",
      nominal_leverage: 5,
      target_annual_vol_pct: "70",
      max_gross_leverage: "1.75",
      max_asset_weight_pct: "35",
      dd_scale_1_pct: "15",
      dd_scale_2_pct: "25",
    },
  },
  {
    id: "aggr_2x",
    label: "Vol Target 2.0x",
    hint: "90% Vol · 2.00x · 5x",
    values: {
      sizing_mode: "vol_target",
      nominal_leverage: 5,
      target_annual_vol_pct: "90",
      max_gross_leverage: "2.00",
      max_asset_weight_pct: "40",
      dd_scale_1_pct: "15",
      dd_scale_2_pct: "25",
    },
  },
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

const emptyCryptoForm = () => ({
  id: null as number | null,
  name: "",
  slug: "",
  short_description: "",
  description: "",
  category: "trend",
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
  strategy_code: "tf_210_atrsl",
  sizing_mode: "vol_target_dd",
  nominal_leverage: 3,
  target_annual_vol_pct: "45",
  vol_lookback_bars: 90,
  max_asset_weight_pct: "30",
  max_gross_leverage: "1.25",
  dd_scale_1_pct: "15",
  dd_scale_2_pct: "25",
  cold_start_max_age_bars: 15,
  cold_start_max_ext_atr: "2.00",
  symbol_ids: [] as number[],
});

export default function AdminCryptoBundlesPanel() {
  const [bundles, setBundles] = useState<any[]>([]);
  const [exchangeSymbols, setExchangeSymbols] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Create / Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyCryptoForm());
  const [saving, setSaving] = useState(false);

  // Universe helpers
  const [seeding, setSeeding] = useState(false);
  const [newSymTicker, setNewSymTicker] = useState("");
  const [addingSym, setAddingSym] = useState(false);

  // Propagate & Rotation Modal
  const [propBundle, setPropBundle] = useState<any | null>(null);
  const [propPreview, setPropPreview] = useState<any | null>(null);
  const [removedAction, setRemovedAction] = useState<"closing_only" | "close_now">("closing_only");
  const [propLoading, setPropLoading] = useState(false);
  const [propRunning, setPropRunning] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const loadCryptoData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [bRes, sRes] = await Promise.all([
        fetchApi("/ops/crypto-bundles/"),
        fetchApi("/crypto/symbols/"),
      ]);
      setBundles(bRes || []);
      setExchangeSymbols(sRes?.symbols || []);
    } catch (e: any) {
      setError(e.message || "Error cargando Motores Inteligentes Crypto.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCryptoData();
  }, []);

  const handleSeedRecommended = async () => {
    setSeeding(true);
    setError(null);
    try {
      const res = await fetchApi("/crypto/symbols/seed/", {
        method: "POST",
        body: JSON.stringify({ sync_warmup: true }),
      });
      notify(`Universo recomendado sincronizado (${res.seeded_count} pares perpetuos USDT).`);
      await loadCryptoData();
    } catch (e: any) {
      setError(e.message || "Error sembrando universo recomendado desde Binance.");
    } finally {
      setSeeding(false);
    }
  };

  const handleAddExchangeSymbol = async () => {
    const clean = newSymTicker.trim().toUpperCase();
    if (!clean) return;
    setAddingSym(true);
    setError(null);
    try {
      const res = await fetchApi("/crypto/symbols/add/", {
        method: "POST",
        body: JSON.stringify({ symbol: clean, tier: "Custom", sync_warmup: true }),
      });
      setNewSymTicker("");
      await loadCryptoData();
      if (res.symbol?.id && showModal) {
        setForm((prev) => ({
          ...prev,
          symbol_ids: prev.symbol_ids.includes(res.symbol.id)
            ? prev.symbol_ids
            : [...prev.symbol_ids, res.symbol.id],
        }));
      }
      notify(`Par ${res.symbol?.symbol || clean} validado y sincronizado (${res.warmup_bars || 0} velas 8h).`);
    } catch (e: any) {
      setError(e.message || "No se pudo validar el símbolo en Binance Futures.");
    } finally {
      setAddingSym(false);
    }
  };

  const openCreate = () => {
    const recIds = exchangeSymbols.filter((s) => s.is_recommended).map((s) => s.id);
    setForm({
      ...emptyCryptoForm(),
      symbol_ids: recIds,
    });
    setShowModal(true);
  };

  const openEdit = (b: any) => {
    setForm({
      id: b.id,
      name: b.name || "",
      slug: b.slug || "",
      short_description: b.short_description || "",
      description: b.description || "",
      category: b.category || "trend",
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
      strategy_code: b.strategy_code || "tf_210_atrsl",
      sizing_mode: b.sizing_mode || "vol_target_dd",
      nominal_leverage: Number(b.nominal_leverage || 3),
      target_annual_vol_pct: String(Math.round(Number(b.target_annual_vol || 0.45) * 100)),
      vol_lookback_bars: Number(b.vol_lookback_bars || 90),
      max_asset_weight_pct: String(Math.round(Number(b.max_asset_weight || 0.3) * 100)),
      max_gross_leverage: Number(b.max_gross_leverage || 1.25).toFixed(2),
      dd_scale_1_pct: String(Math.round(Number(b.dd_scale_1 || 0.15) * 100)),
      dd_scale_2_pct: String(Math.round(Number(b.dd_scale_2 || 0.25) * 100)),
      cold_start_max_age_bars: Number(b.cold_start_max_age_bars || 15),
      cold_start_max_ext_atr: Number(b.cold_start_max_ext_atr || 2.0).toFixed(2),
      symbol_ids: (b.symbols_detail || []).map((s: any) => s.id),
    });
    setShowModal(true);
  };

  const toggleSymbolInForm = (symId: number) => {
    setForm((prev) => ({
      ...prev,
      symbol_ids: prev.symbol_ids.includes(symId)
        ? prev.symbol_ids.filter((id) => id !== symId)
        : [...prev.symbol_ids, symId],
    }));
  };

  const applyPreset = (vals: any) => {
    setForm((prev) => ({
      ...prev,
      ...vals,
    }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      setError("El nombre del Motor Inteligente Crypto es obligatorio.");
      return;
    }
    if (form.is_published && form.symbol_ids.length === 0) {
      setError("Selecciona al menos un par perpetuo USDT antes de publicar el Motor.");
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
        strategy_code: form.strategy_code,
        sizing_mode: form.sizing_mode,
        nominal_leverage: Number(form.nominal_leverage),
        target_annual_vol: (Number(form.target_annual_vol_pct) / 100).toFixed(4),
        vol_lookback_bars: Number(form.vol_lookback_bars),
        max_asset_weight: (Number(form.max_asset_weight_pct) / 100).toFixed(4),
        max_gross_leverage: Number(form.max_gross_leverage).toFixed(4),
        dd_scale_1: (Number(form.dd_scale_1_pct) / 100).toFixed(4),
        dd_scale_2: (Number(form.dd_scale_2_pct) / 100).toFixed(4),
        cold_start_max_age_bars: Number(form.cold_start_max_age_bars),
        cold_start_max_ext_atr: Number(form.cold_start_max_ext_atr).toFixed(2),
        symbol_ids: form.symbol_ids,
      };

      if (form.id) {
        await fetchApi(`/ops/crypto-bundles/${form.id}/`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        notify(`Motor Crypto '${form.name}' actualizado.`);
      } else {
        await fetchApi("/ops/crypto-bundles/", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        notify(`Motor Crypto '${form.name}' creado.`);
      }
      setShowModal(false);
      await loadCryptoData();
    } catch (e: any) {
      setError(e.message || "Error guardando Motor Inteligente Crypto.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (b: any) => {
    try {
      await fetchApi(`/ops/crypto-bundles/${b.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_published: !b.is_published }),
      });
      notify(b.is_published ? `'${b.name}' pasado a borrador.` : `'${b.name}' publicado para clientes.`);
      await loadCryptoData();
    } catch (e: any) {
      setError(e.message || "No se pudo cambiar el estado de publicación.");
    }
  };

  const handleDelete = async (b: any) => {
    if (!confirm(`¿Eliminar el Motor Inteligente Crypto '${b.name}'?`)) return;
    try {
      await fetchApi(`/ops/crypto-bundles/${b.id}/`, { method: "DELETE" });
      notify(`Motor Crypto '${b.name}' eliminado.`);
      await loadCryptoData();
    } catch (e: any) {
      setError(e.message || "No se pudo eliminar el Motor Crypto.");
    }
  };

  const fetchPropagationPreview = async (bundle: any, action: "closing_only" | "close_now") => {
    setPropLoading(true);
    setError(null);
    try {
      const preview = await fetchApi(`/ops/crypto-bundles/${bundle.id}/propagate/`, {
        method: "POST",
        body: JSON.stringify({ dry_run: true, removed_positions_action: action }),
      });
      setPropPreview(preview);
    } catch (e: any) {
      setError(e.message || "Error obteniendo vista previa dry_run de propagación.");
      setPropBundle(null);
    } finally {
      setPropLoading(false);
    }
  };

  const openPropagate = async (b: any) => {
    setPropBundle(b);
    setRemovedAction("closing_only");
    setPropPreview(null);
    await fetchPropagationPreview(b, "closing_only");
  };

  const handleChangeRemovedAction = async (nextAction: "closing_only" | "close_now") => {
    setRemovedAction(nextAction);
    if (propBundle) {
      await fetchPropagationPreview(propBundle, nextAction);
    }
  };

  const handleConfirmPropagate = async () => {
    if (!propBundle) return;
    setPropRunning(true);
    setError(null);
    try {
      const res = await fetchApi(`/ops/crypto-bundles/${propBundle.id}/propagate/`, {
        method: "POST",
        body: JSON.stringify({ dry_run: false, removed_positions_action: removedAction }),
      });
      notify(
        `Propagación completada: ${res.portfolios_affected} portafolio(s) sincronizados a v${res.bundle_version}.`
      );
      setPropBundle(null);
      await loadCryptoData();
    } catch (e: any) {
      setError(e.message || "Error ejecutando la propagación a clientes.");
    } finally {
      setPropRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-subtle p-4 shadow-card-subtle flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-success" />
            <span>Motores Inteligentes Crypto 24/7 (Binance USD-M Futures)</span>
          </h2>
          <p className="text-xs text-slate-muted mt-0.5">
            Universo disponible en plataforma: <strong className="text-navy">{exchangeSymbols.length}</strong> pares perpetuos USDT.
            Los clientes operan en caja negra sin ver apalancamiento, parámetros ni lista previa de pares.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleSeedRecommended}
            disabled={seeding}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-subtle bg-white text-navy hover:bg-slate-50 flex items-center gap-1.5"
          >
            {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-amber-500" />}
            <span>{seeding ? "Sincronizando..." : "Sembrar Universo Recomendado"}</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-navy text-white hover:bg-navy/90 flex items-center gap-1.5 shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Motor Crypto</span>
          </button>
        </div>
      </div>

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

      {/* Bundles List */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-7 h-7 animate-spin text-tech-blue" />
        </div>
      ) : bundles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-subtle p-12 text-center shadow-card-subtle">
          <Activity className="w-10 h-10 text-emerald-success mx-auto mb-3 opacity-80" />
          <h3 className="font-heading font-bold text-lg text-navy">Aún no hay Motores Crypto configurados</h3>
          <p className="text-sm text-slate-muted mt-1 max-w-md mx-auto">
            Crea tu primer Motor Inteligente Crypto definiendo sus parámetros de riesgo, universo de perpetuos USDT y métricas de referencia para clientes.
          </p>
          <button
            onClick={openCreate}
            className="mt-5 px-4 py-2.5 rounded-xl bg-navy text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Crear primer Motor Crypto</span>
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
                      {b.short_description || b.description || "Sin descripción comercial"}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    Riesgo {b.risk_score}/5
                  </span>
                </div>

                {/* Metrics Row */}
                <div className="grid grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-semibold text-slate-muted uppercase">CAGR 1A</div>
                    <div className="font-mono font-bold text-sm text-emerald-700 mt-0.5">{fmtPct(b.cagr_1y)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-semibold text-slate-muted uppercase">CAGR 5A</div>
                    <div className="font-mono font-bold text-sm text-navy mt-0.5">{fmtPct(b.cagr_5y)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-semibold text-slate-muted uppercase">Max DD</div>
                    <div className="font-mono font-bold text-sm text-red-600 mt-0.5">{fmtDd(b.max_drawdown)}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-[10px] font-semibold text-slate-muted uppercase">Sharpe</div>
                    <div className="font-mono font-bold text-sm text-navy mt-0.5">{b.sharpe_ratio ?? "—"}</div>
                  </div>
                </div>

                {/* Closed Technical Summary (Admin Only) */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-navy flex items-center gap-1">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-tech-blue" />
                      <span>Configuración cerrada (oculta al cliente)</span>
                    </span>
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-navy/5 text-navy uppercase">
                      {b.strategy_code}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-navy">
                      {b.sizing_mode}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-navy">
                      Cross {b.nominal_leverage}x
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-navy">
                      Vol {Math.round(Number(b.target_annual_vol || 0) * 100)}%
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-navy">
                      Gross Max {Number(b.max_gross_leverage || 0).toFixed(2)}x
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-navy">
                      Max Par {Math.round(Number(b.max_asset_weight || 0) * 100)}%
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-muted">
                      DD -{Math.round(Number(b.dd_scale_1 || 0) * 100)}% / -{Math.round(Number(b.dd_scale_2 || 0) * 100)}%
                    </span>
                  </div>
                </div>

                {/* Universe Symbols */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-muted">
                    <span>Universo de pares perpetuos USDT</span>
                    <span className="font-mono text-navy">{(b.symbols_detail || []).length} par(es)</span>
                  </div>
                  {(b.symbols_detail || []).length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {b.symbols_detail.map((s: any) => (
                        <span
                          key={s.id}
                          className="px-2 py-0.5 rounded-lg bg-navy/5 border border-navy/10 text-[11px] font-mono font-bold text-navy"
                        >
                          {s.symbol}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-amber-600 font-medium">Sin pares asignados.</div>
                  )}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs text-slate-muted">
                  <span className="inline-flex items-center gap-1 font-medium text-navy">
                    <Users className="w-3.5 h-3.5 text-tech-blue" />
                    {b.subscribed_portfolios_count || 0} portafolio(s)
                  </span>
                  {b.outdated_portfolios_count > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      {b.outdated_portfolios_count} por sincronizar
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
                    title="Vista previa y propagación controlada a portafolios suscritos"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Propagar</span>
                  </button>
                  <button
                    onClick={() => handleTogglePublish(b)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-navy hover:bg-slate-200 flex items-center gap-1"
                  >
                    {b.is_published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{b.is_published ? "Ocultar" : "Publicar"}</span>
                  </button>
                  <button
                    onClick={() => openEdit(b)}
                    className="p-1.5 rounded-lg bg-tech-blue/10 text-tech-blue hover:bg-tech-blue/20"
                    title="Editar Motor Crypto"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(b)}
                    className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                    title="Eliminar Motor Crypto"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit CryptoBundle Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-subtle shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-subtle px-6 py-4 flex items-center justify-between z-10">
              <div>
                <h2 className="font-heading font-extrabold text-lg text-navy">
                  {form.id ? "Editar Motor Inteligente Crypto" : "Nuevo Motor Inteligente Crypto"}
                </h2>
                <p className="text-xs text-slate-muted">
                  Cambiar parámetros técnicos o rotar pares incrementa automáticamente la versión para propagación controlada.
                </p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-muted hover:text-navy">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 text-xs">
              {/* Identidad Comercial */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-navy mb-1">Nombre comercial *</label>
                  <input
                    type="text"
                    placeholder="Ej. Motor Crypto Tendencia 24/7"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-subtle text-navy"
                  />
                </div>
                <div>
                  <label className="block font-bold text-navy mb-1">Slug (auto-generado si vacío)</label>
                  <input
                    type="text"
                    placeholder="motor-crypto-tendencia"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-subtle font-mono text-navy"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-bold text-navy mb-1">Descripción corta (escaparate clientes)</label>
                  <input
                    type="text"
                    maxLength={280}
                    placeholder="Opera tendencias en futuros cripto 24/7 con gestión automática de riesgo y Stop Loss..."
                    value={form.short_description}
                    onChange={(e) => setForm({ ...form, short_description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-subtle text-navy"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-bold text-navy mb-1">Descripción extendida</label>
                  <textarea
                    rows={2}
                    placeholder="Explicación clara para clientes sin exponer reglas internas ni parámetros..."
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
                    className="w-full px-3 py-2 rounded-xl border border-slate-subtle bg-white text-navy"
                  >
                    {CRYPTO_CATEGORY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-navy mb-1">Perfil riesgo</label>
                    <select
                      value={form.risk_level}
                      onChange={(e) => setForm({ ...form, risk_level: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-subtle bg-white text-navy"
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
                      onChange={(e) =>
                        setForm({ ...form, risk_score: Math.min(5, Math.max(1, Number(e.target.value) || 1)) })
                      }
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

              {/* Configuración Técnica Cerrada (Oculta al Cliente) */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-subtle space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-heading font-bold text-sm text-navy flex items-center gap-1.5">
                      <SlidersHorizontal className="w-4 h-4 text-tech-blue" />
                      <span>Parámetros Técnicos Cerrados (Ocultos al Cliente)</span>
                    </h3>
                    <p className="text-[11px] text-slate-muted">
                      Motor cuantitativo activo: <span className="font-mono font-bold text-navy">TF_210_ATRSL (8h)</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CRYPTO_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.values)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-subtle hover:border-tech-blue text-[11px] font-bold text-navy"
                        title={p.hint}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="col-span-2">
                    <label className="block font-semibold text-navy mb-1">Modo de Sizing</label>
                    <select
                      value={form.sizing_mode}
                      onChange={(e) => setForm({ ...form, sizing_mode: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-subtle bg-white text-navy"
                    >
                      {SIZING_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Leverage Binance (1-10x)</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={form.nominal_leverage}
                      onChange={(e) => setForm({ ...form, nominal_leverage: Number(e.target.value) || 3 })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Vol Anual Objetivo (%)</label>
                    <input
                      type="number"
                      min={10}
                      max={150}
                      value={form.target_annual_vol_pct}
                      onChange={(e) => setForm({ ...form, target_annual_vol_pct: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Max Gross Leverage (x)</label>
                    <input
                      type="number"
                      step="0.05"
                      min={0.25}
                      max={3.0}
                      value={form.max_gross_leverage}
                      onChange={(e) => setForm({ ...form, max_gross_leverage: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Peso Máx por Par (%)</label>
                    <input
                      type="number"
                      min={5}
                      max={100}
                      value={form.max_asset_weight_pct}
                      onChange={(e) => setForm({ ...form, max_asset_weight_pct: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">DD Escala 1 (%)</label>
                    <input
                      type="number"
                      min={5}
                      max={50}
                      value={form.dd_scale_1_pct}
                      onChange={(e) => setForm({ ...form, dd_scale_1_pct: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">DD Escala 2 (%)</label>
                    <input
                      type="number"
                      min={10}
                      max={70}
                      value={form.dd_scale_2_pct}
                      onChange={(e) => setForm({ ...form, dd_scale_2_pct: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Lookback Vol (velas 8h)</label>
                    <input
                      type="number"
                      min={20}
                      max={360}
                      value={form.vol_lookback_bars}
                      onChange={(e) => setForm({ ...form, vol_lookback_bars: Number(e.target.value) || 90 })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Cold-Start Edad Máx (barras)</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={form.cold_start_max_age_bars}
                      onChange={(e) => setForm({ ...form, cold_start_max_age_bars: Number(e.target.value) || 15 })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Cold-Start Ext Máx (ATR)</label>
                    <input
                      type="number"
                      step="0.1"
                      min={0.5}
                      max={10}
                      value={form.cold_start_max_ext_atr}
                      onChange={(e) => setForm({ ...form, cold_start_max_ext_atr: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                </div>
              </div>

              {/* Universo de Pares Perpetuos USDT */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-subtle space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-heading font-bold text-sm text-navy">
                      Universo de Pares Perpetuos USDT ({form.symbol_ids.length} seleccionados)
                    </h3>
                    <p className="text-[11px] text-slate-muted">
                      Al rotar pares, puedes propagar dejando posiciones salientes en <span className="font-mono">closing_only</span> o cerrándolas a mercado.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          symbol_ids: exchangeSymbols.filter((s) => s.is_recommended).map((s) => s.id),
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-subtle text-[11px] font-bold text-navy hover:bg-slate-100"
                    >
                      Recomendados
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, symbol_ids: exchangeSymbols.map((s) => s.id) }))}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-subtle text-[11px] font-bold text-navy hover:bg-slate-100"
                    >
                      Todos
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, symbol_ids: [] }))}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-subtle text-[11px] font-bold text-slate-muted hover:text-navy"
                    >
                      Limpiar
                    </button>
                  </div>
                </div>

                {/* Add custom ticker from Binance */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Validar y añadir nuevo par desde Binance (ej. NEARUSDT)..."
                    value={newSymTicker}
                    onChange={(e) => setNewSymTicker(e.target.value.toUpperCase())}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-subtle bg-white font-mono text-navy"
                  />
                  <button
                    type="button"
                    onClick={handleAddExchangeSymbol}
                    disabled={addingSym || !newSymTicker.trim()}
                    className="px-4 py-2 rounded-xl bg-navy text-white font-bold disabled:opacity-40 flex items-center gap-1.5"
                  >
                    {addingSym && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Añadir Par</span>
                  </button>
                </div>

                {exchangeSymbols.length === 0 ? (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                    Aún no hay símbolos en el catálogo global. Haz clic en <strong>Sembrar Universo Recomendado</strong> o añade un ticker arriba.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-52 overflow-y-auto p-1">
                    {exchangeSymbols.map((s) => {
                      const checked = form.symbol_ids.includes(s.id);
                      return (
                        <label
                          key={s.id}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-all ${
                            checked
                              ? "bg-navy text-white border-navy font-bold"
                              : "bg-white text-navy border-slate-subtle hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSymbolInForm(s.id)}
                              className="rounded border-slate-300"
                            />
                            <span className="font-mono text-xs truncate">{s.symbol}</span>
                          </div>
                          {s.is_recommended && (
                            <span
                              className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                                checked ? "bg-emerald-500/20 text-emerald-200" : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              REC
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Métricas Visibles al Cliente */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-subtle space-y-3">
                <div>
                  <h3 className="font-heading font-bold text-sm text-navy flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-success" />
                    <span>Métricas de Referencia Visibles al Cliente</span>
                  </h3>
                  <p className="text-[11px] text-slate-muted">
                    Estas métricas se presentan en la ficha comercial del escaparate Crypto 24/7.
                  </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div>
                    <label className="block font-semibold text-navy mb-1">CAGR 1 Año (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="64.50"
                      value={form.cagr_1y}
                      onChange={(e) => setForm({ ...form, cagr_1y: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">CAGR 5 Años (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="52.10"
                      value={form.cagr_5y}
                      onChange={(e) => setForm({ ...form, cagr_5y: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Max Drawdown (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="-22.40"
                      value={form.max_drawdown}
                      onChange={(e) => setForm({ ...form, max_drawdown: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-navy mb-1">Sharpe Ratio</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="1.80"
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
              </div>

              {/* Footer Modal */}
              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 font-bold text-navy cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_published}
                    onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  <span>Publicar en el escaparate Crypto 24/7 para clientes</span>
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
                    onClick={handleSave}
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-navy text-white font-bold hover:bg-navy/90 disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{form.id ? "Guardar Cambios" : "Crear Motor Crypto"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Propagation & Rotation Dry-Run Modal */}
      {propBundle && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-subtle shadow-2xl w-full max-w-2xl p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-heading font-extrabold text-lg text-navy">
                  Propagar {propBundle.name} (v{propBundle.version})
                </h3>
                <p className="text-xs text-slate-muted">
                  Vista previa <span className="font-mono">dry_run</span> de cambios de parámetros y rotación de pares perpetuos en clientes suscritos.
                </p>
              </div>
              <button onClick={() => setPropBundle(null)} className="text-slate-muted hover:text-navy">
                <X className="w-5 h-5" />
              </button>
            </div>

            {propLoading ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-tech-blue" />
              </div>
            ) : propPreview ? (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-subtle">
                    <div className="text-[10px] font-bold uppercase text-slate-muted">Suscritos</div>
                    <div className="font-mono font-extrabold text-lg text-navy mt-0.5">
                      {propPreview.portfolios_total}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <div className="text-[10px] font-bold uppercase text-amber-700">Por Actualizar</div>
                    <div className="font-mono font-extrabold text-lg text-amber-800 mt-0.5">
                      {propPreview.portfolios_affected}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-[10px] font-bold uppercase text-emerald-700">Pares a Activar</div>
                    <div className="font-mono font-extrabold text-lg text-emerald-800 mt-0.5">
                      {propPreview.symbols_activated}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-subtle">
                    <div className="text-[10px] font-bold uppercase text-slate-muted">Posiciones Salientes</div>
                    <div className="font-mono font-extrabold text-lg text-navy mt-0.5">
                      {propPreview.open_removed_positions_count}
                    </div>
                  </div>
                </div>

                {/* Admin decision on open positions in removed pairs */}
                <div className="space-y-2">
                  <label className="block font-bold text-navy">
                    ¿Qué hacer con posiciones abiertas en pares removidos del Motor?
                  </label>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-subtle cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="removedAction"
                      checked={removedAction === "closing_only"}
                      onChange={() => handleChangeRemovedAction("closing_only")}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-bold text-navy">
                        Transición limpia en <span className="font-mono">closing_only</span> (Recomendado)
                      </div>
                      <div className="text-[11px] text-slate-muted">
                        No abre nuevas entradas en el par saliente y deja que la posición abierta cierre naturalmente por señal 8h o por su Stop Loss activo.
                      </div>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-red-200 bg-red-50/40 cursor-pointer hover:bg-red-50/70">
                    <input
                      type="radio"
                      name="removedAction"
                      checked={removedAction === "close_now"}
                      onChange={() => handleChangeRemovedAction("close_now")}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-bold text-red-700">Cerrar posiciones salientes a mercado ahora</div>
                      <div className="text-[11px] text-red-700/80">
                        Cancela el Stop Loss y envía orden <span className="font-mono">MARKET reduceOnly</span> inmediata sobre las posiciones abiertas que ya no pertenecen al Motor.
                      </div>
                    </div>
                  </label>
                </div>

                {/* Per-portfolio dry_run detail */}
                {propPreview.portfolios?.length > 0 && (
                  <div className="max-h-52 overflow-y-auto border border-slate-subtle rounded-xl divide-y divide-slate-100">
                    {propPreview.portfolios.map((p: any) => (
                      <div key={p.portfolio_id} className="p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-bold text-navy">{p.portfolio_name}</span>{" "}
                            <span className="text-[10px] text-slate-muted">({p.user_email})</span>
                          </div>
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-navy">
                            v{p.old_synced_version} → v{p.new_synced_version}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                          {Object.keys(p.param_changes || {}).map((k) => (
                            <span key={k} className="px-2 py-0.5 rounded bg-blue-50 text-tech-blue border border-blue-200">
                              {k}: {String(p.param_changes[k].old)} → {String(p.param_changes[k].new)}
                            </span>
                          ))}
                          {(p.symbols_activated || []).map((s: string) => (
                            <span key={`act-${s}`} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              +{s} (active)
                            </span>
                          ))}
                          {(p.symbols_closing_only || []).map((s: string) => (
                            <span key={`co-${s}`} className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                              {s} → closing_only
                            </span>
                          ))}
                          {(p.symbols_closed_now || []).map((s: string) => (
                            <span key={`cn-${s}`} className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                              {s} → cerrar a mercado
                            </span>
                          ))}
                          {(p.symbols_disabled_flat || []).map((s: string) => (
                            <span key={`dis-${s}`} className="px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                              -{s} (flat → disabled)
                            </span>
                          ))}
                          {!p.affected && <span className="text-slate-muted">Ya sincronizado</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => setPropBundle(null)}
                    className="px-4 py-2 rounded-xl border border-slate-subtle font-bold text-navy"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleConfirmPropagate}
                    disabled={propRunning || propPreview.portfolios_affected === 0}
                    className="px-4 py-2 rounded-xl bg-navy text-white font-bold flex items-center gap-1.5 disabled:opacity-40"
                  >
                    {propRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    <span>Aplicar Propagación</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
