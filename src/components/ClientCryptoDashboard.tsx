"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  KeyRound,
  LineChart as LineChartIcon,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fetchApi } from "@/lib/api";

const fmtUsdt = (v: number | string | null | undefined) =>
  `${Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;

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

const RISK_LABELS: Record<string, string> = {
  conservative: "Conservador",
  moderate: "Moderado",
  growth: "Crecimiento",
  aggressive: "Agresivo",
};

const EXIT_REASON_LABELS: Record<string, string> = {
  signal: "Señal del Motor",
  sl: "Stop Loss Protector",
  kill_switch: "Kill Switch",
  manual: "Rotación / Cierre",
};

export default function ClientCryptoDashboard() {
  const [bundles, setBundles] = useState<any[]>([]);
  const [exchanges, setExchanges] = useState<any[]>([]);
  const [credentials, setCredentials] = useState<any[]>([]);
  const [portfolios, setPortfolios] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"positions" | "trades">("positions");
  const [showShowcase, setShowShowcase] = useState(false);

  // 2-Step Guided Wizard Modal
  const [showWizard, setShowWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2>(1);
  const [wizMode, setWizMode] = useState<"paper_live_data" | "live">("paper_live_data");
  const [wizName, setWizName] = useState("");
  const [wizCapital, setWizCapital] = useState("1000");
  const [wizCredId, setWizCredId] = useState<number | null>(null);
  const [wizBundleId, setWizBundleId] = useState<number | null>(null);
  const [creatingPort, setCreatingPort] = useState(false);

  // Inline / Standalone Binance API Key Connection inside Wizard or Key Manager
  const [showKeyManager, setShowKeyManager] = useState(false);
  const [credLabel, setCredLabel] = useState("Mi Cuenta Binance Futures");
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [testingConn, setTestingConn] = useState(false);
  const [connTestedOk, setConnTestedOk] = useState(false);
  const [savingCred, setSavingCred] = useState(false);
  const [credError, setCredError] = useState<string | null>(null);

  // Portfolio Controls & Emergency Kill Switch Modal
  const [busyControl, setBusyControl] = useState<string | null>(null);
  const [showKillConfirm, setShowKillConfirm] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const loadInitial = useCallback(async (preferId?: number | null) => {
    setLoading(true);
    setError(null);
    try {
      const [bRes, exRes, credRes, portRes] = await Promise.all([
        fetchApi("/crypto/bundles/").catch(() => []),
        fetchApi("/crypto/exchanges/catalog/").catch(() => [
          {
            provider: "binance_futures",
            name: "Binance USD-M Futures",
            status: "available",
            description: "Ejecución automática 24/7 vía API sobre perpetuos USDT en tu propia cuenta Binance.",
          },
          {
            provider: "bybit",
            name: "Bybit Perpetuals",
            status: "coming_soon",
            description: "Conexión directa con futuros perpetuos USDT en Bybit (Próximamente).",
          },
          {
            provider: "okx",
            name: "OKX Futures",
            status: "coming_soon",
            description: "Ejecución automática sobre perpetuos USDT en OKX (Próximamente).",
          },
        ]),
        fetchApi("/crypto/client/credentials/").catch(() => []),
        fetchApi("/crypto/client/portfolios/").catch(() => []),
      ]);

      setBundles(bRes || []);
      setExchanges(exRes || []);
      setCredentials(credRes || []);
      const pList = portRes || [];
      setPortfolios(pList);

      if (pList.length > 0) {
        const target = preferId ?? selectedId;
        const match = pList.find((p: any) => p.id === target) || pList[0];
        setSelectedId(match.id);
      } else {
        setSelectedId(null);
        setDetail(null);
      }
    } catch (e: any) {
      setError(e.message || "Error cargando tu panel Crypto 24/7.");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  const loadPortfolioDetail = useCallback(async (pid: number) => {
    try {
      const d = await fetchApi(`/crypto/client/portfolios/${pid}/`);
      setDetail(d);
    } catch (e: any) {
      setError(e.message || "No se pudo cargar el detalle del portafolio Crypto.");
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, []);

  useEffect(() => {
    if (selectedId) {
      loadPortfolioDetail(selectedId);
    }
  }, [selectedId, loadPortfolioDetail]);

  const openWizardWithBundle = (preselectedBundleId?: number) => {
    setWizardStep(1);
    setWizMode("paper_live_data");
    setWizName("");
    setWizCapital("1000");
    setWizCredId(credentials[0]?.id ?? null);
    setWizBundleId(preselectedBundleId ?? bundles[0]?.id ?? null);
    setCredError(null);
    setConnTestedOk(false);
    setApiKey("");
    setApiSecret("");
    setShowWizard(true);
  };

  const handleTestBinanceKeys = async () => {
    if (!apiKey.trim() || !apiSecret.trim()) {
      setCredError("Pega tu API Key y API Secret de Binance Futures.");
      return;
    }
    setTestingConn(true);
    setCredError(null);
    setConnTestedOk(false);
    try {
      await fetchApi("/crypto/client/credentials/test/", {
        method: "POST",
        body: JSON.stringify({ api_key: apiKey.trim(), api_secret: apiSecret.trim() }),
      });
      setConnTestedOk(true);
    } catch (e: any) {
      setCredError(e.message || "No se pudo verificar la conexión con Binance Futures.");
    } finally {
      setTestingConn(false);
    }
  };

  const handleSaveBinanceKeys = async () => {
    if (!apiKey.trim() || !apiSecret.trim()) {
      setCredError("API Key y API Secret son obligatorios.");
      return;
    }
    setSavingCred(true);
    setCredError(null);
    try {
      const res = await fetchApi("/crypto/client/credentials/", {
        method: "POST",
        body: JSON.stringify({
          label: credLabel.trim() || "Mi Cuenta Binance Futures",
          api_key: apiKey.trim(),
          api_secret: apiSecret.trim(),
        }),
      });
      const updatedCreds = await fetchApi("/crypto/client/credentials/");
      setCredentials(updatedCreds || []);
      if (res.credential?.id) {
        setWizCredId(res.credential.id);
      }
      setApiKey("");
      setApiSecret("");
      setConnTestedOk(false);
      notify("Cuenta Binance USD-M Futures verificada y conectada con cifrado seguro.");
    } catch (e: any) {
      setCredError(e.message || "Error conectando tus credenciales de Binance.");
    } finally {
      setSavingCred(false);
    }
  };

  const handleDeleteCredential = async (credId: number) => {
    if (!confirm("¿Desconectar estas llaves de Binance? Cualquier portafolio asociado quedará en pausa.")) return;
    try {
      await fetchApi(`/crypto/client/credentials/${credId}/`, { method: "DELETE" });
      const updatedCreds = await fetchApi("/crypto/client/credentials/");
      setCredentials(updatedCreds || []);
      if (wizCredId === credId) {
        setWizCredId(updatedCreds?.[0]?.id ?? null);
      }
      notify("Credencial desconectada.");
      await loadInitial(selectedId);
    } catch (e: any) {
      setCredError(e.message || "No se pudo desconectar la credencial.");
    }
  };

  const handleAdvanceToStep2 = () => {
    setCredError(null);
    if (wizMode === "paper_live_data") {
      if (Number(wizCapital) < 100) {
        setCredError("Ingresa un capital virtual mínimo de 100 USDT para la simulación.");
        return;
      }
    } else {
      if (!wizCredId) {
        setCredError("Conecta y selecciona tu cuenta de Binance USD-M Futures antes de continuar.");
        return;
      }
    }
    setWizardStep(2);
  };

  const handleCreatePortfolio = async () => {
    if (!wizBundleId) {
      setCredError("Selecciona un Motor Inteligente Crypto.");
      return;
    }
    setCreatingPort(true);
    setCredError(null);
    try {
      const payload: any = {
        name: wizName.trim() || undefined,
        environment: wizMode,
        bundle_id: wizBundleId,
      };
      if (wizMode === "paper_live_data") {
        payload.initial_capital_usdt = wizCapital;
      } else {
        payload.credential_id = wizCredId;
      }
      const created = await fetchApi("/crypto/client/portfolios/", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setShowWizard(false);
      setShowShowcase(false);
      notify("Portafolio Crypto creado en modo Pausado. Pulsa 'Activar Motor' para iniciar operación 24/7.");
      await loadInitial(created.id);
    } catch (e: any) {
      setCredError(e.message || "No se pudo abrir el portafolio Crypto.");
    } finally {
      setCreatingPort(false);
    }
  };

  const handleToggleTrading = async () => {
    if (!detail) return;
    setBusyControl("toggle");
    setError(null);
    try {
      const next = !detail.trading_enabled;
      const updated = await fetchApi(`/crypto/client/portfolios/${detail.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ trading_enabled: next }),
      });
      setDetail(updated);
      setPortfolios((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
      notify(
        next
          ? "Motor Inteligente activado. Operará automáticamente 24/7 en cada ciclo."
          : "Motor en pausa. No abrirá nuevas señales y tus Stop Loss activos siguen protegiendo posiciones abiertas."
      );
    } catch (e: any) {
      setError(e.message || "No se pudo cambiar el estado del Motor.");
    } finally {
      setBusyControl(null);
    }
  };

  const handleSyncPortfolio = async () => {
    if (!detail) return;
    setBusyControl("sync");
    setError(null);
    try {
      const res = await fetchApi(`/crypto/client/portfolios/${detail.id}/sync/`, {
        method: "POST",
      });
      if (res.portfolio) {
        setDetail(res.portfolio);
        setPortfolios((prev) => prev.map((p) => (p.id === res.portfolio.id ? { ...p, ...res.portfolio } : p)));
      }
      notify("Saldo y posiciones sincronizados correctamente.");
    } catch (e: any) {
      setError(e.message || "Error al sincronizar el portafolio.");
    } finally {
      setBusyControl(null);
    }
  };

  const handleExecuteKillSwitch = async () => {
    if (!detail) return;
    setBusyControl("kill");
    setError(null);
    try {
      const res = await fetchApi(`/crypto/client/portfolios/${detail.id}/kill-switch/`, {
        method: "POST",
      });
      setShowKillConfirm(false);
      if (res.portfolio) {
        setDetail(res.portfolio);
        setPortfolios((prev) => prev.map((p) => (p.id === res.portfolio.id ? { ...p, ...res.portfolio } : p)));
      }
      notify("Kill Switch ejecutado: Motor pausado y todas las posiciones cerradas a mercado.");
    } catch (e: any) {
      setError(e.message || "Error ejecutando Kill Switch.");
    } finally {
      setBusyControl(null);
    }
  };

  const handleDeletePortfolio = async () => {
    if (!detail) return;
    if (!confirm(`¿Eliminar el portafolio '${detail.name}'? Esta acción requiere no tener posiciones abiertas.`)) return;
    setBusyControl("delete");
    setError(null);
    try {
      await fetchApi(`/crypto/client/portfolios/${detail.id}/`, { method: "DELETE" });
      notify(`Portafolio '${detail.name}' eliminado.`);
      await loadInitial(null);
    } catch (e: any) {
      setError(e.message || "No se pudo eliminar el portafolio.");
    } finally {
      setBusyControl(null);
    }
  };

  const chartData = useMemo(() => {
    const curve = detail?.equity_curve || [];
    return curve.map((pt: any) => ({
      time: new Date(pt.timestamp).toLocaleDateString("es-CO", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      equity: Number(pt.equity_usdt || 0),
      dd: Number(pt.drawdown_pct || 0) * 100,
    }));
  }, [detail?.equity_curve]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 animate-spin text-tech-blue" />
      </div>
    );
  }

  const netPnl = Number(detail?.net_pnl_usdt || 0);
  const retPct = Number(detail?.total_return_pct || 0);
  const openPositions = detail?.open_positions || [];
  const recentTrades = detail?.recent_trades || [];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">
            <Activity className="w-4 h-4 text-emerald-success" />
            <span>Operación Automática 24/7 · Futuros USDT</span>
          </div>
          <h1 className="font-heading font-extrabold text-2xl text-navy">Motores Inteligentes Crypto</h1>
          <p className="text-sm text-slate-muted">
             Ejecución cuantitativa 100% automática las 24 horas en simulación o conectada directo a tu cuenta Binance.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {portfolios.length > 0 && (
            <>
              <select
                value={selectedId ?? ""}
                onChange={(e) => setSelectedId(Number(e.target.value))}
                className="px-3.5 py-2 rounded-xl border border-slate-subtle bg-white text-xs font-bold text-navy shadow-card-subtle"
              >
                {portfolios.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.environment === "live" ? "BINANCE LIVE" : "PAPER"})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowShowcase((v) => !v)}
                className="px-3.5 py-2 rounded-xl border border-slate-subtle bg-white text-navy text-xs font-bold hover:bg-slate-50"
              >
                {showShowcase ? "Ocultar Escaparate" : "Ver Motores Disponibles"}
              </button>
              <button
                type="button"
                onClick={() => setShowKeyManager(true)}
                className="px-3.5 py-2 rounded-xl border border-slate-subtle bg-white text-navy text-xs font-bold hover:bg-slate-50 flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-tech-blue" />
                <span>Llaves Binance ({credentials.length})</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => openWizardWithBundle()}
            disabled={bundles.length === 0}
            className="px-4 py-2 rounded-xl bg-navy text-white text-xs font-bold hover:bg-navy/90 flex items-center gap-1.5 shadow-md disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
            <span>Abrir Portafolio Crypto</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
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

      {/* Showcase of Published CryptoBundles (always shown if client has 0 portfolios, or when toggled) */}
      {(portfolios.length === 0 || showShowcase) && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-bold text-lg text-navy">
                Escaparate de Motores Inteligentes Crypto 24/7
              </h2>
              <p className="text-xs text-slate-muted">
                Elige un Motor curado por nuestro equipo cuantitativo. Sin configurar parámetros técnicos: nosotros gestionamos entradas, salidas y protección Stop Loss.
              </p>
            </div>
          </div>

          {bundles.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-subtle p-10 text-center shadow-card-subtle">
              <Cpu className="w-10 h-10 text-tech-blue mx-auto mb-3 opacity-75" />
              <h3 className="font-heading font-bold text-base text-navy">
                Pronto publicaremos nuevos Motores Inteligentes Crypto
              </h3>
              <p className="text-xs text-slate-muted mt-1 max-w-md mx-auto">
                Nuestro equipo está calibrando el catálogo activo de Motores Crypto 24/7. Vuelve a revisar en breve.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {bundles.map((b) => (
                <div
                  key={b.id}
                  className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle flex flex-col justify-between gap-4 hover:border-tech-blue/40 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-1.5">
                          <ShieldCheck className="w-3 h-3" />
                          100% Automático · 24/7
                        </span>
                        <h3 className="font-heading font-extrabold text-lg text-navy">{b.name}</h3>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-navy/5 text-navy text-[11px] font-bold shrink-0">
                        {RISK_LABELS[b.risk_level] || b.risk_level} ({b.risk_score}/5)
                      </span>
                    </div>

                    <p className="text-xs text-slate-muted leading-relaxed">
                      {b.short_description || b.description || "Motor cuantitativo de seguimiento de tendencia 24/7."}
                    </p>

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-[10px] font-semibold text-slate-muted uppercase">CAGR 1A</div>
                        <div className="font-mono font-extrabold text-sm text-emerald-700 mt-0.5">
                          {fmtPct(b.cagr_1y)}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-[10px] font-semibold text-slate-muted uppercase">CAGR 5A</div>
                        <div className="font-mono font-extrabold text-sm text-navy mt-0.5">{fmtPct(b.cagr_5y)}</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-[10px] font-semibold text-slate-muted uppercase">Max DD</div>
                        <div className="font-mono font-extrabold text-sm text-red-600 mt-0.5">
                          {fmtDd(b.max_drawdown)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openWizardWithBundle(b.id)}
                    className="w-full py-2.5 px-4 rounded-xl bg-navy text-white text-xs font-bold hover:bg-navy/90 flex items-center justify-center gap-2"
                  >
                    <span>Elegir este Motor</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Active Client Portfolio Dashboard */}
      {detail && (
        <div className="space-y-6">
          {/* Paused Notice Banner */}
          {!detail.trading_enabled && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Pause className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-heading font-bold text-sm text-amber-900">Motor Inteligente en Pausa</h3>
                  <p className="text-xs text-amber-800/90">
                    Tu portafolio no abrirá nuevas operaciones hasta que lo actives. Si tienes posiciones abiertas, sus órdenes Stop Loss siguen activas protegiendo tu cuenta.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleTrading}
                disabled={busyControl === "toggle"}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 flex items-center gap-1.5 shrink-0 shadow-sm"
              >
                {busyControl === "toggle" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                <span>Activar Motor Ahora</span>
              </button>
            </div>
          )}

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-muted">Equity Total</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    detail.environment === "live"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  {detail.environment === "live" ? "BINANCE LIVE" : "PAPER SIMULADO"}
                </span>
              </div>
              <div className="font-mono font-extrabold text-2xl text-navy mt-2">{fmtUsdt(detail.equity_usdt)}</div>
              <div className="text-[11px] text-slate-muted mt-1">
                Disponible wallet: <span className="font-mono text-navy">{fmtUsdt(detail.cash_balance_usdt)}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-muted">PnL Neto Acumulado</span>
                {netPnl >= 0 ? (
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-red-600" />
                )}
              </div>
              <div
                className={`font-mono font-extrabold text-2xl mt-2 ${
                  netPnl >= 0 ? "text-emerald-700" : "text-red-600"
                }`}
              >
                {netPnl >= 0 ? "+" : ""}
                {fmtUsdt(netPnl)}
              </div>
              <div className="text-[11px] text-slate-muted mt-1">
                Retorno neto:{" "}
                <strong className={`font-mono ${retPct >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                  {fmtPct(retPct)}
                </strong>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-muted">Drawdown Actual</span>
                <ShieldCheck className="w-4 h-4 text-tech-blue" />
              </div>
              <div className="font-mono font-extrabold text-2xl text-navy mt-2">
                -{Number(detail.current_drawdown_pct || 0).toFixed(2)}%
              </div>
              <div className="text-[11px] text-slate-muted mt-1">
                Máximo equity alcanzado: <span className="font-mono text-navy">{fmtUsdt(detail.peak_equity_usdt)}</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-muted">Estado Operativo</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      detail.trading_enabled
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-amber-50 text-amber-800 border border-amber-200"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        detail.trading_enabled ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                      }`}
                    />
                    {detail.trading_enabled ? "ACTIVO 24/7" : "EN PAUSA"}
                  </span>
                </div>
                <div className="font-heading font-extrabold text-base text-navy mt-2 truncate">
                  {detail.bundle?.name || "Motor Inteligente Crypto"}
                </div>
                <div className="text-[11px] text-slate-muted">
                  Posiciones abiertas: <strong className="font-mono text-navy">{openPositions.length}</strong> · Trades cerrados:{" "}
                  <strong className="font-mono text-navy">{detail.stats?.total_trades ?? 0}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Action Controls + Assigned Motor Card */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Chart (2 cols) */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle space-y-4">
              <div className="flex items-center justify-between border-b border-slate-subtle pb-3">
                <div>
                  <h2 className="font-heading font-bold text-base text-navy flex items-center gap-2">
                    <LineChartIcon className="w-4 h-4 text-tech-blue" />
                    <span>Evolución de tu Capital (USDT)</span>
                  </h2>
                  <p className="text-xs text-slate-muted">
                    Registro mark-to-market actualizado automáticamente en cada ciclo 8h
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSyncPortfolio}
                  disabled={busyControl === "sync"}
                  className="px-3 py-1.5 rounded-xl border border-slate-subtle text-xs font-bold text-navy hover:bg-slate-50 flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busyControl === "sync" ? "animate-spin" : ""}`} />
                  <span>Sincronizar</span>
                </button>
              </div>

              {chartData.length <= 1 ? (
                <div className="h-56 flex flex-col items-center justify-center text-center px-4 bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
                  <Clock className="w-7 h-7 text-slate-400 mb-2" />
                  <p className="text-xs font-semibold text-navy">Construyendo historial de evolución</p>
                  <p className="text-[11px] text-slate-muted max-w-sm mt-0.5">
                    Equity actual: <strong className="font-mono text-navy">{fmtUsdt(detail.equity_usdt)}</strong>. A medida que transcurran los ciclos de 8 horas verás aquí la curva de rendimiento.
                  </p>
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="cryptoEqGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#64748B" }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#64748B" }}
                        domain={["auto", "auto"]}
                        tickFormatter={(v) => `$${Number(v).toLocaleString()}`}
                      />
                      <Tooltip
                        formatter={(val: any) => [fmtUsdt(val), "Equity"]}
                        contentStyle={{ borderRadius: "12px", borderColor: "#E2E8F0", fontSize: "12px" }}
                      />
                      <Area
                        type="monotone"
                        dataKey="equity"
                        stroke="#0A192F"
                        strokeWidth={2}
                        fill="url(#cryptoEqGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Assigned Engine Card & Controls (1 col) */}
            <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-tech-blue flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5" />
                    <span>Motor Asignado (100%)</span>
                  </span>
                  {detail.bundle && (
                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-navy text-[10px] font-bold">
                      Riesgo {detail.bundle.risk_score}/5
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-heading font-extrabold text-lg text-navy">
                    {detail.bundle?.name || "Motor Inteligente Crypto"}
                  </h3>
                  <p className="text-xs text-slate-muted mt-1">
                    {detail.bundle?.short_description ||
                      "Operación automática 24/7 con protección Stop Loss en cada posición."}
                  </p>
                </div>

                {detail.bundle && (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="text-[9px] font-bold uppercase text-slate-muted">CAGR 1A</div>
                      <div className="font-mono font-bold text-xs text-emerald-700 mt-0.5">
                        {fmtPct(detail.bundle.cagr_1y)}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="text-[9px] font-bold uppercase text-slate-muted">CAGR 5A</div>
                      <div className="font-mono font-bold text-xs text-navy mt-0.5">
                        {fmtPct(detail.bundle.cagr_5y)}
                      </div>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="text-[9px] font-bold uppercase text-slate-muted">Max DD</div>
                      <div className="font-mono font-bold text-xs text-red-600 mt-0.5">
                        {fmtDd(detail.bundle.max_drawdown)}
                      </div>
                    </div>
                  </div>
                )}

                {detail.credential_label && (
                  <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-[11px] flex items-center justify-between">
                    <span className="text-slate-muted">Conexión:</span>
                    <span className="font-mono font-bold text-navy">{detail.credential_label}</span>
                  </div>
                )}
              </div>

              {/* Controls */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleToggleTrading}
                  disabled={busyControl !== null}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    detail.trading_enabled
                      ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  {busyControl === "toggle" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : detail.trading_enabled ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  <span>{detail.trading_enabled ? "Pausar Nuevas Señales" : "Activar Motor 24/7"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowKillConfirm(true)}
                  disabled={busyControl !== null}
                  className="w-full py-2.5 px-4 rounded-xl bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 text-xs font-bold flex items-center justify-center gap-2"
                >
                  <ShieldAlert className="w-4 h-4" />
                  <span>Kill Switch (Pausar y Cerrar Todo)</span>
                </button>

                {openPositions.length === 0 && (
                  <button
                    type="button"
                    onClick={handleDeletePortfolio}
                    disabled={busyControl !== null}
                    className="w-full py-1.5 text-[11px] font-semibold text-slate-muted hover:text-red-600 flex items-center justify-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar este portafolio</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Open Positions & Closed Trades Tabs */}
          <div className="bg-white rounded-2xl border border-slate-subtle shadow-card-subtle overflow-hidden">
            <div className="px-5 pt-4 border-b border-slate-subtle flex items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveTab("positions")}
                className={`pb-3 text-xs font-bold border-b-2 transition-all ${
                  activeTab === "positions"
                    ? "border-navy text-navy"
                    : "border-transparent text-slate-muted hover:text-navy"
                }`}
              >
                Posiciones Abiertas ({openPositions.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("trades")}
                className={`pb-3 text-xs font-bold border-b-2 transition-all ${
                  activeTab === "trades"
                    ? "border-navy text-navy"
                    : "border-transparent text-slate-muted hover:text-navy"
                }`}
              >
                Trades Cerrados ({recentTrades.length})
              </button>
            </div>

            {activeTab === "positions" ? (
              openPositions.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-muted">
                  No hay posiciones abiertas en este momento. El Motor abrirá posiciones automáticamente cuando detecte una tendencia confirmada.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 text-slate-muted uppercase text-[10px]">
                      <tr>
                        <th className="px-4 py-3 text-left">Par</th>
                        <th className="px-4 py-3 text-left">Dirección</th>
                        <th className="px-4 py-3 text-right">Cantidad</th>
                        <th className="px-4 py-3 text-right">Entrada</th>
                        <th className="px-4 py-3 text-right">Mark Price</th>
                        <th className="px-4 py-3 text-right">Stop Loss</th>
                        <th className="px-4 py-3 text-right">PnL No Realizado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {openPositions.map((pos: any) => {
                        const upnl = Number(pos.unrealized_pnl_usdt || 0);
                        const upct = Number(pos.unrealized_pnl_pct || 0);
                        return (
                          <tr key={pos.id} className="hover:bg-slate-50/60">
                            <td className="px-4 py-3 font-mono font-bold text-navy">{pos.symbol}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  pos.side === "LONG"
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "bg-rose-50 text-rose-700 border border-rose-200"
                                }`}
                              >
                                {pos.side}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-navy">{Number(pos.qty)}</td>
                            <td className="px-4 py-3 text-right font-mono text-navy">
                              ${Number(pos.entry_price).toLocaleString("en-US", { maximumFractionDigits: 6 })}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-navy">
                              ${Number(pos.mark_price).toLocaleString("en-US", { maximumFractionDigits: 6 })}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-slate-muted">
                              {Number(pos.sl_price) > 0
                                ? `$${Number(pos.sl_price).toLocaleString("en-US", { maximumFractionDigits: 6 })}`
                                : "Activo"}
                            </td>
                            <td
                              className={`px-4 py-3 text-right font-mono font-bold ${
                                upnl >= 0 ? "text-emerald-700" : "text-red-600"
                              }`}
                            >
                              {upnl >= 0 ? "+" : ""}
                              {upnl.toFixed(2)} USDT ({fmtPct(upct)})
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : recentTrades.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-muted">
                Aún no hay operaciones cerradas registradas en este portafolio.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-muted uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-3 text-left">Fecha Cierre</th>
                      <th className="px-4 py-3 text-left">Par</th>
                      <th className="px-4 py-3 text-left">Lado</th>
                      <th className="px-4 py-3 text-right">Entrada → Salida</th>
                      <th className="px-4 py-3 text-left">Motivo</th>
                      <th className="px-4 py-3 text-right">PnL Neto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentTrades.map((t: any) => {
                      const pnl = Number(t.net_pnl_usdt || 0);
                      return (
                        <tr key={t.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3 text-slate-muted font-mono">
                            {new Date(t.exit_time).toLocaleString("es-CO", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-navy">{t.symbol}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                t.side_label === "LONG"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {t.side_label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-navy">
                            ${Number(t.entry_price).toLocaleString("en-US", { maximumFractionDigits: 5 })} → $
                            {Number(t.exit_price).toLocaleString("en-US", { maximumFractionDigits: 5 })}
                          </td>
                          <td className="px-4 py-3 text-slate-muted">
                            {EXIT_REASON_LABELS[t.exit_reason] || t.exit_reason}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-mono font-bold ${
                              pnl >= 0 ? "text-emerald-700" : "text-red-600"
                            }`}
                          >
                            {pnl >= 0 ? "+" : ""}
                            {pnl.toFixed(2)} USDT ({fmtPct(t.return_pct)})
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2-Step Guided Portfolio Creation Wizard */}
      {showWizard && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-subtle shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-subtle px-6 py-4 flex items-center justify-between z-10">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-tech-blue">
                  Paso {wizardStep} de 2
                </div>
                <h2 className="font-heading font-extrabold text-lg text-navy">
                  {wizardStep === 1
                    ? "Elige el modo de operación (Simulado o Binance Live)"
                    : "Elige tu Motor Inteligente Crypto (100% Asignado)"}
                </h2>
              </div>
              <button onClick={() => setShowWizard(false)} className="text-slate-muted hover:text-navy">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              {credError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{credError}</span>
                </div>
              )}

              {wizardStep === 1 ? (
                <div className="space-y-5">
                  {/* Mode Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setWizMode("paper_live_data")}
                      className={`p-4 rounded-2xl border text-left transition-all ${
                        wizMode === "paper_live_data"
                          ? "border-navy bg-navy/5 ring-2 ring-navy/10"
                          : "border-slate-subtle bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="font-heading font-extrabold text-sm text-navy">Paper (Simulado Real-Time)</div>
                      <p className="text-[11px] text-slate-muted mt-1">
                        Practica sin riesgo con capital virtual USDT operando 24/7 sobre precios y funding reales de Binance.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setWizMode("live")}
                      className={`p-4 rounded-2xl border text-left transition-all ${
                        wizMode === "live"
                          ? "border-emerald-600 bg-emerald-50/40 ring-2 ring-emerald-500/20"
                          : "border-slate-subtle bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="font-heading font-extrabold text-sm text-navy flex items-center gap-1.5">
                        <span>Binance Live (Dinero Real)</span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-100 text-emerald-800 font-bold">
                          API 24/7
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-muted mt-1">
                        Tu capital permanece siempre en tu cuenta Binance USD-M Futures. Ejecución 100% automática.
                      </p>
                    </button>
                  </div>

                  <div>
                    <label className="block font-bold text-navy mb-1">Nombre de tu portafolio (opcional)</label>
                    <input
                      type="text"
                      placeholder={wizMode === "live" ? "Ej. Mi Cuenta Crypto Live" : "Ej. Mi Simulación Crypto"}
                      value={wizName}
                      onChange={(e) => setWizName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-subtle text-navy"
                    />
                  </div>

                  {wizMode === "paper_live_data" ? (
                    <div>
                      <label className="block font-bold text-navy mb-1">Capital virtual inicial (USDT)</label>
                      <input
                        type="number"
                        min={100}
                        step={100}
                        value={wizCapital}
                        onChange={(e) => setWizCapital(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-subtle font-mono text-navy"
                      />
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Supported Exchanges List */}
                      <div>
                        <label className="block font-bold text-navy mb-2">Exchanges de Futuros Perpetuos</label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {exchanges.map((ex) => {
                            const available = ex.status === "available";
                            return (
                              <div
                                key={ex.provider}
                                className={`p-3 rounded-xl border ${
                                  available
                                    ? "border-emerald-500 bg-emerald-50/30"
                                    : "border-slate-200 bg-slate-50 opacity-70"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-bold text-navy">{ex.name}</span>
                                  <span
                                    className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                                      available
                                        ? "bg-emerald-100 text-emerald-800"
                                        : "bg-slate-200 text-slate-600"
                                    }`}
                                  >
                                    {available ? "Disponible" : "Próximamente"}
                                  </span>
                                </div>
                                <p className="text-[10px] text-slate-muted mt-1">{ex.description}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Existing Credentials or Connect New */}
                      {credentials.length > 0 && (
                        <div>
                          <label className="block font-bold text-navy mb-1">Cuenta Binance conectada</label>
                          <select
                            value={wizCredId ?? ""}
                            onChange={(e) => setWizCredId(Number(e.target.value))}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-subtle bg-white text-navy font-semibold"
                          >
                            {credentials.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label} (***{c.key_fingerprint})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-subtle space-y-3">
                        <div className="font-bold text-navy flex items-center gap-1.5">
                          <KeyRound className="w-4 h-4 text-tech-blue" />
                          <span>
                            {credentials.length > 0
                              ? "Conectar otra cuenta Binance USD-M Futures"
                              : "Conecta tus llaves API de Binance USD-M Futures"}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-muted">
                          Habilita únicamente el permiso <strong>Enable Futures</strong> en tu API Key de Binance (nunca habilites retiros). Tus llaves se guardan cifradas con AES-GCM.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="sm:col-span-2">
                            <input
                              type="text"
                              placeholder="Etiqueta (ej. Mi Binance Principal)"
                              value={credLabel}
                              onChange={(e) => setCredLabel(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-slate-subtle bg-white text-navy"
                            />
                          </div>
                          <div>
                            <input
                              type="text"
                              placeholder="API Key"
                              value={apiKey}
                              onChange={(e) => {
                                setApiKey(e.target.value);
                                setConnTestedOk(false);
                              }}
                              className="w-full px-3 py-2 rounded-xl border border-slate-subtle bg-white font-mono text-navy"
                            />
                          </div>
                          <div>
                            <input
                              type="password"
                              placeholder="API Secret"
                              value={apiSecret}
                              onChange={(e) => {
                                setApiSecret(e.target.value);
                                setConnTestedOk(false);
                              }}
                              className="w-full px-3 py-2 rounded-xl border border-slate-subtle bg-white font-mono text-navy"
                            />
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          {connTestedOk ? (
                            <span className="text-emerald-700 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" />
                              Conexión con Binance Futures verificada
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-muted">Prueba la conexión antes de guardar.</span>
                          )}
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleTestBinanceKeys}
                              disabled={testingConn || !apiKey.trim() || !apiSecret.trim()}
                              className="px-3 py-1.5 rounded-xl border border-slate-subtle bg-white font-bold text-navy hover:bg-slate-100 disabled:opacity-40 flex items-center gap-1"
                            >
                              {testingConn && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              <span>Probar Conexión</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveBinanceKeys}
                              disabled={savingCred || !apiKey.trim() || !apiSecret.trim()}
                              className="px-3.5 py-1.5 rounded-xl bg-tech-blue text-white font-bold hover:bg-tech-blue/90 disabled:opacity-40 flex items-center gap-1"
                            >
                              {savingCred && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              <span>Guardar y Vincular</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowWizard(false)}
                      className="px-4 py-2 rounded-xl border border-slate-subtle font-bold text-navy"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleAdvanceToStep2}
                      className="px-5 py-2 rounded-xl bg-navy text-white font-bold flex items-center gap-1.5"
                    >
                      <span>Continuar al Paso 2</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {bundles.map((b) => {
                      const selected = wizBundleId === b.id;
                      return (
                        <div
                          key={b.id}
                          onClick={() => setWizBundleId(b.id)}
                          className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                            selected
                              ? "border-navy bg-navy/5 ring-2 ring-navy/10"
                              : "border-slate-subtle bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-heading font-extrabold text-base text-navy">{b.name}</span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-tech-blue/10 text-tech-blue">
                                  100% Asignado
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-muted mt-0.5">{b.short_description}</p>
                            </div>
                            <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-subtle text-[11px] font-bold text-navy shrink-0">
                              Riesgo {b.risk_score}/5
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 mt-3">
                            <div className="p-2 rounded-xl bg-white border border-slate-100">
                              <span className="text-[10px] text-slate-muted block">CAGR 1A</span>
                              <strong className="font-mono text-emerald-700">{fmtPct(b.cagr_1y)}</strong>
                            </div>
                            <div className="p-2 rounded-xl bg-white border border-slate-100">
                              <span className="text-[10px] text-slate-muted block">CAGR 5A</span>
                              <strong className="font-mono text-navy">{fmtPct(b.cagr_5y)}</strong>
                            </div>
                            <div className="p-2 rounded-xl bg-white border border-slate-100">
                              <span className="text-[10px] text-slate-muted block">Max Drawdown</span>
                              <strong className="font-mono text-red-600">{fmtDd(b.max_drawdown)}</strong>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                    Por seguridad, tu portafolio se creará inicialmente <strong>En Pausa</strong>. Podrás revisarlo en tu panel y pulsar <strong>Activar Motor 24/7</strong> cuando desees iniciar.
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setWizardStep(1)}
                      className="px-4 py-2 rounded-xl border border-slate-subtle font-bold text-navy"
                    >
                      Volver al Paso 1
                    </button>
                    <button
                      type="button"
                      onClick={handleCreatePortfolio}
                      disabled={creatingPort || !wizBundleId}
                      className="px-5 py-2.5 rounded-xl bg-navy text-white font-bold flex items-center gap-1.5 disabled:opacity-40"
                    >
                      {creatingPort && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Crear Portafolio Crypto</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Standalone Binance Credentials Modal */}
      {showKeyManager && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-subtle shadow-2xl w-full max-w-lg p-6 space-y-4 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-heading font-extrabold text-lg text-navy flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-tech-blue" />
                  <span>Mis Llaves Binance USD-M Futures</span>
                </h3>
                <p className="text-slate-muted mt-0.5">
                  Gestiona tus conexiones cifradas para portafolios Live.
                </p>
              </div>
              <button onClick={() => setShowKeyManager(false)} className="text-slate-muted hover:text-navy">
                <X className="w-5 h-5" />
              </button>
            </div>

            {credError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
                {credError}
              </div>
            )}

            {credentials.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 text-slate-muted text-center">
                No tienes llaves de Binance conectadas actualmente.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-subtle rounded-xl">
                {credentials.map((c) => (
                  <div key={c.id} className="p-3 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-navy">{c.label}</div>
                      <div className="font-mono text-[11px] text-slate-muted">Binance Live · ***{c.key_fingerprint}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCredential(c.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 font-bold"
                    >
                      Desconectar
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-subtle space-y-2.5">
              <div className="font-bold text-navy">Añadir nueva credencial Binance Futures</div>
              <input
                type="text"
                placeholder="Etiqueta"
                value={credLabel}
                onChange={(e) => setCredLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-subtle bg-white text-navy"
              />
              <input
                type="text"
                placeholder="API Key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
              />
              <input
                type="password"
                placeholder="API Secret"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-subtle bg-white font-mono text-navy"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleTestBinanceKeys}
                  disabled={testingConn || !apiKey.trim() || !apiSecret.trim()}
                  className="px-3 py-1.5 rounded-lg border border-slate-subtle bg-white font-bold text-navy disabled:opacity-40"
                >
                  {testingConn ? "Probando..." : "Probar"}
                </button>
                <button
                  type="button"
                  onClick={handleSaveBinanceKeys}
                  disabled={savingCred || !apiKey.trim() || !apiSecret.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-navy text-white font-bold disabled:opacity-40"
                >
                  {savingCred ? "Guardando..." : "Guardar Llave"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Emergency Kill Switch Confirmation Modal */}
      {showKillConfirm && detail && (
        <div className="fixed inset-0 z-50 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-red-200 shadow-2xl w-full max-w-md p-6 space-y-4 text-xs">
            <div className="flex items-center gap-3 text-red-700">
              <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h3 className="font-heading font-extrabold text-base text-navy">
                  ¿Ejecutar Kill Switch de Emergencia?
                </h3>
                <p className="text-slate-muted">Portafolio: {detail.name}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-red-50 border border-red-100 text-red-800 space-y-1">
              <p className="font-bold">Esta acción se ejecutará de inmediato:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Pondrá el Motor Inteligente en estado <strong>Pausado</strong>.</li>
                <li>Cancelará todas las órdenes Stop Loss abiertas.</li>
                <li>
                  Cerrará a mercado inmediatamente las <strong>{openPositions.length}</strong> posición(es) abierta(s).
                </li>
              </ul>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowKillConfirm(false)}
                disabled={busyControl === "kill"}
                className="px-4 py-2 rounded-xl border border-slate-subtle font-bold text-navy"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleExecuteKillSwitch}
                disabled={busyControl === "kill"}
                className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 flex items-center gap-1.5"
              >
                {busyControl === "kill" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Sí, Pausar y Cerrar Todo Ahora</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
