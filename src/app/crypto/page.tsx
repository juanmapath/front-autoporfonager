"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { fetchApi } from "@/lib/api";
import ClientCryptoDashboard from "@/components/ClientCryptoDashboard";
import {
  Activity,
  AlertTriangle,
  Bell,
  BellOff,
  KeyRound,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

interface CryptoCredential {
  id: number;
  label: string;
  environment: "testnet" | "live";
  key_fingerprint: string;
  is_archived: boolean;
}

interface CryptoPortfolioSummary {
  id: number;
  name: string;
  environment: "paper_live_data" | "testnet" | "live";
  credential: number | null;
  credential_label: string | null;
  trading_enabled: boolean;
  sizing_mode: "equal_weight" | "vol_target" | "vol_target_dd";
  initial_capital_usdt: string;
  cash_balance_usdt: string;
  equity_usdt: string;
  peak_equity_usdt: string;
  current_drawdown_pct: number;
  nominal_leverage: number;
  target_annual_vol: string;
  max_asset_weight: string;
  max_gross_leverage: string;
  dd_scale_1?: string;
  dd_scale_2?: string;
  cold_start_max_age_bars: number;
  cold_start_max_ext_atr: string;
  telegram_enabled: boolean;
  telegram_chat_id: string;
  open_positions_count: number;
  active_symbols_count: number;
  last_synced_at: string | null;
}

interface CryptoPortfolioSymbol {
  id: number;
  symbol: string;
  tier: string;
  status: "active" | "closing_only" | "disabled";
  position: number;
  qty: string;
  entry_price: string;
  sl_price: string;
  sl_order_id: string;
  blocked_long_until_reset: boolean;
  blocked_short_until_reset: boolean;
  cold_start_checked: boolean;
  accumulated_funding_usdt: string;
  mark_price: string;
  min_notional: string;
  warmup_bars: number;
  unrealized_pnl_usdt: number;
  unrealized_pnl_pct: number;
  sl_distance_pct: number | null;
  last_diagnostics: Record<string, any>;
}

interface CryptoPortfolioDetail extends CryptoPortfolioSummary {
  symbols: CryptoPortfolioSymbol[];
  recent_trades: any[];
  recent_orders: any[];
  recent_cycles: any[];
  recent_cash_flows: any[];
  planned_weights?: Record<string, { weight_pct: number; notional_usdt: number; ann_vol_pct: number | null }>;
  stats: {
    total_return_pct: number;
    gross_notional_usdt?: number;
    current_gross_leverage?: number;
    total_trades: number;
    win_rate_pct: number;
    realized_net_pnl_usdt: number;
    total_fees_usdt: number;
    total_funding_usdt: number;
    avg_slippage_bps: number;
  };
}

const RISK_PRESETS = [
  {
    id: "conservative",
    label: "Conservador",
    subtitle: "vol_target_dd · 35% Vol · 1.00x",
    highlight: false,
    values: {
      sizing_mode: "vol_target_dd",
      target_annual_vol: "35",
      max_gross_leverage: "1.00",
      max_asset_weight: "25",
      nominal_leverage: "3",
      dd_scale_1: "15",
      dd_scale_2: "25",
    },
  },
  {
    id: "spec_standard",
    label: "Spec Estándar",
    subtitle: "vol_target_dd · 45% Vol · 1.25x",
    highlight: false,
    values: {
      sizing_mode: "vol_target_dd",
      target_annual_vol: "45",
      max_gross_leverage: "1.25",
      max_asset_weight: "30",
      nominal_leverage: "3",
      dd_scale_1: "15",
      dd_scale_2: "25",
    },
  },
  {
    id: "turbo_dd",
    label: "Turbo Controlado",
    subtitle: "vol_target_dd · 70% Vol · 1.75x",
    highlight: false,
    values: {
      sizing_mode: "vol_target_dd",
      target_annual_vol: "70",
      max_gross_leverage: "1.75",
      max_asset_weight: "35",
      nominal_leverage: "5",
      dd_scale_1: "15",
      dd_scale_2: "25",
    },
  },
  {
    id: "vol_target_2x_90",
    label: "Vol Target 2.00x (90% Vol)",
    subtitle: "vol_target · 90% Vol · 2.00x · Cross 5x",
    highlight: true,
    values: {
      sizing_mode: "vol_target",
      target_annual_vol: "90",
      max_gross_leverage: "2.00",
      max_asset_weight: "40",
      nominal_leverage: "5",
      dd_scale_1: "15",
      dd_scale_2: "25",
    },
  },
  {
    id: "equal_lev_15",
    label: "Equal Leveraged 1.50x",
    subtitle: "equal_weight · 1.50x / N · Cross 5x",
    highlight: false,
    values: {
      sizing_mode: "equal_weight",
      target_annual_vol: "45",
      max_gross_leverage: "1.50",
      max_asset_weight: "30",
      nominal_leverage: "5",
      dd_scale_1: "15",
      dd_scale_2: "25",
    },
  },
];

const ENV_BADGE: Record<string, string> = {
  paper_live_data: "bg-slate-100 text-slate-700 border-slate-200",
  testnet: "bg-amber-50 text-amber-700 border-amber-200",
  live: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const ENV_LABEL: Record<string, string> = {
  paper_live_data: "PAPER (fapi Real)",
  testnet: "BINANCE TESTNET",
  live: "BINANCE LIVE",
};

export default function CryptoPerpsPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  if (!authLoading && isAuthenticated && !user?.is_staff) {
    return <ClientCryptoDashboard />;
  }
  return <StaffCryptoPerpsPage />;
}

function StaffCryptoPerpsPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();

  const [portfolios, setPortfolios] = useState<CryptoPortfolioSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<CryptoPortfolioDetail | null>(null);
  const [credentials, setCredentials] = useState<CryptoCredential[]>([]);
  const [engineEnabled, setEngineEnabled] = useState<boolean>(false);
  const [catalogCount, setCatalogCount] = useState<number>(0);

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "ok" | "err" | "warn"; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState<"universe" | "trades" | "orders" | "cycles" | "flows">("universe");

  // Forms / Modals
  const [showNewPortfolio, setShowNewPortfolio] = useState(false);
  const [newPortForm, setNewPortForm] = useState({
    name: "TF_210 Paper Equal",
    environment: "paper_live_data",
    sizing_mode: "equal_weight",
    initial_capital_usdt: "1000",
    nominal_leverage: "3",
    credential: "",
    telegram_enabled: true,
    telegram_chat_id: "",
  });

  const [showNewCred, setShowNewCred] = useState(false);
  const [newCredForm, setNewCredForm] = useState({
    label: "Binance Futures Testnet",
    environment: "testnet",
    api_key: "",
    api_secret: "",
  });

  const [customSymbolInput, setCustomSymbolInput] = useState("");
  const [telegramChatDraft, setTelegramChatDraft] = useState("");
  const [showRiskTuning, setShowRiskTuning] = useState(false);
  const [riskForm, setRiskForm] = useState({
    sizing_mode: "equal_weight",
    target_annual_vol: "45",
    max_gross_leverage: "1.25",
    max_asset_weight: "30",
    nominal_leverage: "3",
    dd_scale_1: "15",
    dd_scale_2: "25",
  });

  const loadOverview = useCallback(async () => {
    try {
      const [ports, creds, syms] = await Promise.all([
        fetchApi("/crypto/portfolios/"),
        fetchApi("/crypto/credentials/"),
        fetchApi("/crypto/symbols/"),
      ]);
      setPortfolios(ports);
      setCredentials(creds);
      setEngineEnabled(Boolean(syms.crypto_engine_enabled));
      setCatalogCount((syms.symbols || []).length);
      if (ports.length > 0 && (selectedId === null || !ports.some((p: any) => p.id === selectedId))) {
        setSelectedId(ports[0].id);
      } else if (ports.length === 0) {
        setDetail(null);
      }
    } catch (err: any) {
      setBanner({ type: "err", text: err.message || "Error cargando módulo Crypto 24/7" });
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  const loadDetail = useCallback(async (id: number) => {
    try {
      const data: CryptoPortfolioDetail = await fetchApi(`/crypto/portfolios/${id}/`);
      setDetail(data);
      setTelegramChatDraft(data.telegram_chat_id || "");
      setRiskForm({
        sizing_mode: data.sizing_mode,
        target_annual_vol: String(Math.round(Number(data.target_annual_vol || 0.45) * 100)),
        max_gross_leverage: Number(data.max_gross_leverage || 1.25).toFixed(2),
        max_asset_weight: String(Math.round(Number(data.max_asset_weight || 0.30) * 100)),
        nominal_leverage: String(data.nominal_leverage || 3),
        dd_scale_1: String(Math.round(Number(data.dd_scale_1 || 0.15) * 100)),
        dd_scale_2: String(Math.round(Number(data.dd_scale_2 || 0.25) * 100)),
      });
    } catch (err: any) {
      setBanner({ type: "err", text: err.message });
    }
  }, []);

  useEffect(() => {
    if (!authLoading && isAuthenticated && user?.is_staff) {
      loadOverview();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, user, loadOverview]);

  useEffect(() => {
    if (selectedId !== null) {
      loadDetail(selectedId);
    }
  }, [selectedId, loadDetail]);

  if (authLoading || loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 flex items-center justify-center gap-3 text-slate-muted">
        <Loader2 className="w-5 h-5 animate-spin text-tech-blue" />
        <span className="text-sm font-medium">Cargando consola Crypto 24/7 (TF_210_ATRSL)...</span>
      </div>
    );
  }

  if (!isAuthenticated || !user?.is_staff) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <ShieldAlert className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h1 className="text-xl font-bold text-navy">Acceso restringido a Staff</h1>
        <p className="text-sm text-slate-muted mt-2">
          El módulo Crypto 24/7 Perpetual Futures está habilitado inicialmente solo para cuentas administrativas.
        </p>
      </div>
    );
  }

  const handleSeedUniverse = async () => {
    setBusyAction("seed");
    setBanner(null);
    try {
      const res = await fetchApi("/crypto/symbols/seed/", {
        method: "POST",
        body: JSON.stringify({ sync_warmup: true }),
      });
      setBanner({ type: "ok", text: `Sembrados ${res.seeded_count} pares recomendados con 450 velas 8h de warmup.` });
      await loadOverview();
    } catch (err: any) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction("cred");
    setBanner(null);
    try {
      const res = await fetchApi("/crypto/credentials/", {
        method: "POST",
        body: JSON.stringify(newCredForm),
      });
      setShowNewCred(false);
      setNewCredForm({ label: "Binance Futures", environment: "testnet", api_key: "", api_secret: "" });
      setBanner({
        type: "ok",
        text: `Credencial vinculada (***${res.credential.key_fingerprint}). Balance: ${res.connection_check?.total_margin_balance?.toFixed(2) ?? 0} USDT.`,
      });
      await loadOverview();
    } catch (err: any) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreatePortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction("create_port");
    setBanner(null);
    try {
      const payload: Record<string, any> = {
        name: newPortForm.name,
        environment: newPortForm.environment,
        sizing_mode: newPortForm.sizing_mode,
        initial_capital_usdt: newPortForm.initial_capital_usdt,
        nominal_leverage: Number(newPortForm.nominal_leverage),
        telegram_enabled: newPortForm.telegram_enabled,
        telegram_chat_id: newPortForm.telegram_chat_id,
        attach_recommended: true,
      };
      if (newPortForm.environment !== "paper_live_data" && newPortForm.credential) {
        payload.credential = Number(newPortForm.credential);
      }
      const created = await fetchApi("/crypto/portfolios/", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setShowNewPortfolio(false);
      setSelectedId(created.id);
      setDetail(created);
      setBanner({ type: "ok", text: `Portafolio "${created.name}" creado en estado PAUSADO.` });
      await loadOverview();
    } catch (err: any) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePatchPortfolio = async (patch: Record<string, any>, label: string) => {
    if (!detail) return;
    setBusyAction(label);
    setBanner(null);
    try {
      const updated = await fetchApi(`/crypto/portfolios/${detail.id}/`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setDetail(updated);
      await loadOverview();
      setBanner({ type: "ok", text: "Configuración actualizada." });
    } catch (err: any) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddCustomSymbol = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !customSymbolInput.trim()) return;
    setBusyAction("add_sym");
    setBanner(null);
    try {
      const res = await fetchApi(`/crypto/portfolios/${detail.id}/symbols/`, {
        method: "POST",
        body: JSON.stringify({ symbol: customSymbolInput.trim().toUpperCase(), status: "active" }),
      });
      setCustomSymbolInput("");
      const warns: string[] = res.warnings || [];
      setBanner({
        type: warns.length > 0 ? "warn" : "ok",
        text:
          warns.length > 0
            ? `${res.portfolio_symbol.symbol} añadido con advertencias: ${warns.join(" | ")}`
            : `${res.portfolio_symbol.symbol} validado en Binance fapi y añadido al universo (450 velas 8h cargadas).`,
      });
      await loadDetail(detail.id);
    } catch (err: any) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateSymbolStatus = async (symbol: string, statusVal: string) => {
    if (!detail) return;
    setBusyAction(`sym_${symbol}`);
    try {
      await fetchApi(`/crypto/portfolios/${detail.id}/symbols/`, {
        method: "POST",
        body: JSON.stringify({ symbol, status: statusVal }),
      });
      await loadDetail(detail.id);
    } catch (err: any) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteSymbol = async (symbolId: number) => {
    if (!detail) return;
    setBusyAction(`del_${symbolId}`);
    setBanner(null);
    try {
      await fetchApi(`/crypto/portfolios/${detail.id}/symbols/${symbolId}/`, { method: "DELETE" });
      await Promise.all([loadDetail(detail.id), loadOverview()]);
    } catch (err: any) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncOrCycle = async (endpoint: "sync" | "run-cycle") => {
    if (!detail) return;
    setBusyAction(endpoint);
    setBanner(null);
    try {
      const res = await fetchApi(`/crypto/portfolios/${detail.id}/${endpoint}/`, {
        method: "POST",
        body: JSON.stringify({ force: true, sync_market: true }),
      });
      setDetail(res.portfolio);
      await loadOverview();
      setBanner({
        type: "ok",
        text:
          endpoint === "sync"
            ? `Sincronizado. Equity MTM: ${Number(res.portfolio.equity_usdt).toFixed(2)} USDT.`
            : `Ciclo 8h ejecutado (${res.cycle_status}). Entradas: ${res.actions?.entries?.length || 0}, Salidas: ${res.actions?.exits?.length || 0}.`,
      });
    } catch (err: any) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleKillSwitch = async () => {
    if (!detail) return;
    const confirmed = window.confirm(
      `¿EJECUTAR KILL-SWITCH en "${detail.name}"?\n\nEsto pausará el trading, cancelará todos los STOP_MARKET y cerrará TODAS las posiciones abiertas a mercado (reduceOnly).`
    );
    if (!confirmed) return;
    setBusyAction("kill");
    setBanner(null);
    try {
      const res = await fetchApi(`/crypto/portfolios/${detail.id}/kill-switch/`, { method: "POST" });
      setDetail(res.portfolio);
      await loadOverview();
      setBanner({
        type: "warn",
        text: `Kill-Switch ejecutado: ${res.kill_switch.closed.length} posiciones cerradas. Trading PAUSADO.`,
      });
    } catch (err: any) {
      setBanner({ type: "err", text: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Activity className="w-6 h-6 text-emerald-success" />
            <h1 className="text-2xl font-extrabold text-navy tracking-tight">Crypto 24/7 Perpetual Futures</h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-navy text-white">
              TF_210_ATRSL · 8h Pre-Cierre
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                engineEnabled
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              Worker: {engineEnabled ? "ON" : "OFF (CRYPTO_ENGINE_ENABLED=False)"}
            </span>
          </div>
          <p className="text-xs text-slate-muted mt-1">
            Subsistema 100% aislado de Stocks NYSE. Cierres UTC 07:57 / 15:57 / 23:57 + Watchdog SL, Funding y Transferencias cada 10 min.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSeedUniverse}
            disabled={busyAction !== null}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-subtle text-navy hover:bg-slate-50 flex items-center gap-1.5"
          >
            {busyAction === "seed" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-tech-blue" />}
            <span>Sembrar 12 Pares Spec ({catalogCount})</span>
          </button>
          <button
            onClick={() => setShowNewCred((v) => !v)}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-subtle text-navy hover:bg-slate-50 flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5 text-tech-blue" />
            <span>API Keys Binance ({credentials.length})</span>
          </button>
          <button
            onClick={() => setShowNewPortfolio((v) => !v)}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-navy text-white hover:bg-navy/90 flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo Portafolio Crypto</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : banner.type === "warn"
              ? "bg-amber-50 border-amber-200 text-amber-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner(null)} className="text-[11px] font-bold opacity-70 hover:opacity-100">
            Cerrar
          </button>
        </div>
      )}

      {/* New Binance Credential Drawer */}
      {showNewCred && (
        <form onSubmit={handleCreateCredential} className="bg-white border border-slate-subtle rounded-2xl p-5 shadow-card-subtle space-y-4">
          <h2 className="text-sm font-bold text-navy">Vincular API Key de Binance USD-M Futures</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Etiqueta (ej. Binance Live Principal)"
              value={newCredForm.label}
              onChange={(e) => setNewCredForm({ ...newCredForm, label: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-subtle rounded-xl"
              required
            />
            <select
              value={newCredForm.environment}
              onChange={(e) => setNewCredForm({ ...newCredForm, environment: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-subtle rounded-xl"
            >
              <option value="testnet">Binance Futures Testnet</option>
              <option value="live">Binance Futures Live</option>
            </select>
            <input
              type="text"
              placeholder="API Key"
              value={newCredForm.api_key}
              onChange={(e) => setNewCredForm({ ...newCredForm, api_key: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-subtle rounded-xl font-mono"
              required
            />
            <input
              type="password"
              placeholder="API Secret"
              value={newCredForm.api_secret}
              onChange={(e) => setNewCredForm({ ...newCredForm, api_secret: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-subtle rounded-xl font-mono"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewCred(false)} className="px-3 py-1.5 text-xs text-slate-muted">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busyAction === "cred"}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-tech-blue text-white hover:opacity-90 flex items-center gap-1.5"
            >
              {busyAction === "cred" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Probar y Guardar Cifrada</span>
            </button>
          </div>
        </form>
      )}

      {/* New Portfolio Drawer */}
      {showNewPortfolio && (
        <form onSubmit={handleCreatePortfolio} className="bg-white border border-slate-subtle rounded-2xl p-5 shadow-card-subtle space-y-4">
          <h2 className="text-sm font-bold text-navy">Crear Instancia de Portafolio Crypto 24/7</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Nombre del portafolio"
              value={newPortForm.name}
              onChange={(e) => setNewPortForm({ ...newPortForm, name: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-subtle rounded-xl"
              required
            />
            <select
              value={newPortForm.environment}
              onChange={(e) => setNewPortForm({ ...newPortForm, environment: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-subtle rounded-xl"
            >
              <option value="paper_live_data">Paper (Datos Reales fapi)</option>
              <option value="testnet">Binance Futures Testnet</option>
              <option value="live">Binance Futures Live</option>
            </select>
            <select
              value={newPortForm.sizing_mode}
              onChange={(e) => setNewPortForm({ ...newPortForm, sizing_mode: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-subtle rounded-xl"
            >
              <option value="equal_weight">equal_weight (1/N - Default)</option>
              <option value="vol_target">vol_target (Target Vol 45%)</option>
              <option value="vol_target_dd">vol_target_dd (Vol + DD Scaling)</option>
            </select>
            <input
              type="number"
              step="10"
              placeholder="Capital inicial USDT"
              value={newPortForm.initial_capital_usdt}
              onChange={(e) => setNewPortForm({ ...newPortForm, initial_capital_usdt: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-subtle rounded-xl"
              required
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {newPortForm.environment !== "paper_live_data" && (
              <select
                value={newPortForm.credential}
                onChange={(e) => setNewPortForm({ ...newPortForm, credential: e.target.value })}
                className="px-3 py-2 text-xs border border-slate-subtle rounded-xl"
                required
              >
                <option value="">Selecciona Credencial Binance...</option>
                {credentials
                  .filter((c) => c.environment === newPortForm.environment)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label} (***{c.key_fingerprint})
                    </option>
                  ))}
              </select>
            )}
            <input
              type="text"
              placeholder="Telegram Chat ID opcional (vacío = global)"
              value={newPortForm.telegram_chat_id}
              onChange={(e) => setNewPortForm({ ...newPortForm, telegram_chat_id: e.target.value })}
              className="px-3 py-2 text-xs border border-slate-subtle rounded-xl"
            />
            <label className="flex items-center gap-2 text-xs text-navy font-medium px-2">
              <input
                type="checkbox"
                checked={newPortForm.telegram_enabled}
                onChange={(e) => setNewPortForm({ ...newPortForm, telegram_enabled: e.target.checked })}
              />
              Alertas Telegram activas
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewPortfolio(false)} className="px-3 py-1.5 text-xs text-slate-muted">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busyAction === "create_port"}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-navy text-white flex items-center gap-1.5"
            >
              {busyAction === "create_port" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Crear Portafolio</span>
            </button>
          </div>
        </form>
      )}

      {/* Portfolio Switcher Strip */}
      {portfolios.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center">
          <p className="text-sm font-bold text-navy">Aún no tienes portafolios Crypto 24/7 configurados.</p>
          <p className="text-xs text-slate-muted mt-1">
            1) Haz clic en <strong>Sembrar 12 Pares Spec</strong> para cargar el universo recomendado y sus 450 velas 8h.
            2) Crea un portafolio <strong>Paper (Datos Reales)</strong>, <strong>Testnet</strong> o <strong>Live</strong>.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {portfolios.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelectedId(p.id)}
              className={`text-left p-4 rounded-2xl border transition-all ${
                selectedId === p.id
                  ? "bg-navy text-white border-navy shadow-md"
                  : "bg-white text-navy border-slate-subtle hover:border-tech-blue/40"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold truncate">{p.name}</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                    selectedId === p.id ? "bg-white/10 text-white border-white/20" : ENV_BADGE[p.environment]
                  }`}
                >
                  {ENV_LABEL[p.environment]}
                </span>
              </div>
              <div className="mt-2.5 flex items-baseline justify-between">
                <span className="text-lg font-black">${Number(p.equity_usdt).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                <span className={`text-[11px] font-bold ${p.trading_enabled ? "text-emerald-400" : "text-amber-400"}`}>
                  {p.trading_enabled ? "● ACTIVO" : "⏸ PAUSADO"}
                </span>
              </div>
              <div className={`mt-1 text-[11px] flex justify-between ${selectedId === p.id ? "text-slate-300" : "text-slate-muted"}`}>
                <span>{p.sizing_mode}</span>
                <span>DD: -{p.current_drawdown_pct}% · {p.open_positions_count} pos</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Selected Portfolio Full Dashboard */}
      {detail && (
        <div className="space-y-5">
          {/* KPIs + Control Bar */}
          <div className="bg-white border border-slate-subtle rounded-2xl p-5 shadow-card-subtle space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-extrabold text-navy">{detail.name}</h2>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${ENV_BADGE[detail.environment]}`}>
                    {ENV_LABEL[detail.environment]}
                  </span>
                </div>
                <p className="text-xs text-slate-muted mt-0.5">
                  Cross Margin {detail.nominal_leverage}x · Tope Bruto {Number(detail.max_gross_leverage).toFixed(2)}x · Target Vol {Math.round(Number(detail.target_annual_vol) * 100)}% · Max/Par {Math.round(Number(detail.max_asset_weight) * 100)}%
                  {detail.credential_label ? ` · Key: ${detail.credential_label}` : ""}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setShowRiskTuning((v) => !v)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 ${
                    showRiskTuning
                      ? "bg-navy text-white border-navy"
                      : "bg-slate-50 text-navy border-slate-subtle hover:bg-slate-100"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Tuning Riesgo / Leverage</span>
                </button>

                <button
                  onClick={() => handlePatchPortfolio({ trading_enabled: !detail.trading_enabled }, "toggle")}
                  disabled={busyAction !== null}
                  className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                    detail.trading_enabled
                      ? "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  {detail.trading_enabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{detail.trading_enabled ? "Pausar Trading" : "Activar Trading"}</span>
                </button>

                <button
                  onClick={() => handleSyncOrCycle("sync")}
                  disabled={busyAction !== null}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-subtle text-navy hover:bg-slate-50 flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busyAction === "sync" ? "animate-spin" : ""}`} />
                  <span>Sync</span>
                </button>

                <button
                  onClick={() => handleSyncOrCycle("run-cycle")}
                  disabled={busyAction !== null}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-tech-blue text-white hover:opacity-90 flex items-center gap-1.5"
                >
                  {busyAction === "run-cycle" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
                  <span>Ejecutar Ciclo 8h</span>
                </button>

                <button
                  onClick={handleKillSwitch}
                  disabled={busyAction !== null}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-red-600 text-white hover:bg-red-700 flex items-center gap-1.5"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Kill-Switch</span>
                </button>
              </div>
            </div>

            {/* Risk & Leverage Tuning Drawer */}
            {showRiskTuning && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold text-navy uppercase tracking-wide">
                      Tuning de Apalancamiento y Volatilidad Objetivo
                    </h3>
                    <p className="text-[11px] text-slate-muted">
                      Aplica a las próximas entradas (no altera posiciones abiertas). Al guardar Cross Margin (x), Binance actualiza el leverage nominal antes de la siguiente orden.
                    </p>
                  </div>
                </div>

                {/* 1-Click Presets */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  {RISK_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setRiskForm({ ...preset.values })}
                      className={`text-left p-2.5 rounded-xl border transition-all ${
                        preset.highlight
                          ? "bg-navy text-white border-navy hover:opacity-95 shadow-sm"
                          : "bg-white text-navy border-slate-subtle hover:border-tech-blue"
                      }`}
                    >
                      <div className="text-xs font-extrabold">{preset.label}</div>
                      <div className={`text-[10px] mt-0.5 ${preset.highlight ? "text-emerald-300" : "text-slate-muted"}`}>
                        {preset.subtitle}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Editable Numeric Controls */}
                <div className="grid grid-cols-2 md:grid-cols-7 gap-2.5 items-end">
                  <div className="col-span-2 md:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-muted uppercase mb-1">Modo de Sizing</label>
                    <select
                      value={riskForm.sizing_mode}
                      onChange={(e) => setRiskForm({ ...riskForm, sizing_mode: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs font-semibold border border-slate-subtle rounded-xl bg-white text-navy"
                    >
                      <option value="equal_weight">equal_weight (Gross / N)</option>
                      <option value="vol_target">vol_target (Target Vol)</option>
                      <option value="vol_target_dd">vol_target_dd (Vol + Freno DD)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-muted uppercase mb-1">Target Vol (%)</label>
                    <input
                      type="number"
                      min={10}
                      max={150}
                      step={5}
                      disabled={riskForm.sizing_mode === "equal_weight"}
                      value={riskForm.target_annual_vol}
                      onChange={(e) => setRiskForm({ ...riskForm, target_annual_vol: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs font-mono border border-slate-subtle rounded-xl bg-white disabled:opacity-40"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-muted uppercase mb-1">Max Bruto (x)</label>
                    <input
                      type="number"
                      min={0.25}
                      max={3.0}
                      step={0.05}
                      value={riskForm.max_gross_leverage}
                      onChange={(e) => setRiskForm({ ...riskForm, max_gross_leverage: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs font-mono border border-slate-subtle rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-muted uppercase mb-1">Max / Par (%)</label>
                    <input
                      type="number"
                      min={5}
                      max={100}
                      step={5}
                      value={riskForm.max_asset_weight}
                      onChange={(e) => setRiskForm({ ...riskForm, max_asset_weight: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs font-mono border border-slate-subtle rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-muted uppercase mb-1">Cross Binance (x)</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      step={1}
                      value={riskForm.nominal_leverage}
                      onChange={(e) => setRiskForm({ ...riskForm, nominal_leverage: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs font-mono border border-slate-subtle rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={async () => {
                        await handlePatchPortfolio(
                          {
                            sizing_mode: riskForm.sizing_mode,
                            target_annual_vol: (Number(riskForm.target_annual_vol) / 100).toFixed(4),
                            max_gross_leverage: Number(riskForm.max_gross_leverage).toFixed(4),
                            max_asset_weight: (Number(riskForm.max_asset_weight) / 100).toFixed(4),
                            nominal_leverage: Number(riskForm.nominal_leverage),
                            dd_scale_1: (Number(riskForm.dd_scale_1) / 100).toFixed(4),
                            dd_scale_2: (Number(riskForm.dd_scale_2) / 100).toFixed(4),
                          },
                          "risk_tuning"
                        );
                        setShowRiskTuning(false);
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      {busyAction === "risk_tuning" ? "Guardando..." : "Guardar"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* KPIs */}
            <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-muted uppercase">Equity MTM</div>
                <div className="text-base font-black text-navy mt-0.5">${Number(detail.equity_usdt).toFixed(2)}</div>
                <div className={`text-[11px] font-bold ${detail.stats.total_return_pct >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                  {detail.stats.total_return_pct >= 0 ? "+" : ""}{detail.stats.total_return_pct}%
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-muted uppercase">Apalancamiento</div>
                <div className="text-base font-black text-navy mt-0.5">{(detail.stats.current_gross_leverage ?? 0).toFixed(2)}x</div>
                <div className="text-[11px] text-slate-muted">Máx {Number(detail.max_gross_leverage).toFixed(2)}x · Cross {detail.nominal_leverage}x</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-muted uppercase">Drawdown</div>
                <div className="text-base font-black text-navy mt-0.5">-{detail.current_drawdown_pct}%</div>
                <div className="text-[11px] text-slate-muted">Peak ${Number(detail.peak_equity_usdt).toFixed(0)}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-muted uppercase">Posiciones</div>
                <div className="text-base font-black text-navy mt-0.5">{detail.open_positions_count} / {detail.active_symbols_count}</div>
                <div className="text-[11px] text-slate-muted">Activas / Universo</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-muted uppercase">Trades / WR</div>
                <div className="text-base font-black text-navy mt-0.5">{detail.stats.total_trades}</div>
                <div className="text-[11px] text-slate-muted">WR {detail.stats.win_rate_pct}%</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-muted uppercase">Fees / Funding</div>
                <div className="text-base font-black text-navy mt-0.5">-${detail.stats.total_fees_usdt.toFixed(2)}</div>
                <div className={`text-[11px] font-semibold ${detail.stats.total_funding_usdt >= 0 ? "text-emerald-600" : "text-amber-600"}`}>
                  Fund: {detail.stats.total_funding_usdt >= 0 ? "+" : ""}${detail.stats.total_funding_usdt.toFixed(2)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-muted uppercase">Slippage Medio</div>
                <div className={`text-base font-black mt-0.5 ${detail.stats.avg_slippage_bps > 15 ? "text-red-600" : "text-navy"}`}>
                  {detail.stats.avg_slippage_bps.toFixed(1)} bps
                </div>
                <div className="text-[11px] text-slate-muted">Umbral Limit-Chase: 15</div>
              </div>
            </div>

            {/* Telegram Settings Strip */}
            <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
              <button
                onClick={() => handlePatchPortfolio({ telegram_enabled: !detail.telegram_enabled }, "tg_toggle")}
                className={`px-2.5 py-1.5 rounded-lg font-bold flex items-center gap-1.5 border ${
                  detail.telegram_enabled
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-slate-50 text-slate-500 border-slate-200"
                }`}
              >
                {detail.telegram_enabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                <span>Telegram: {detail.telegram_enabled ? "ON" : "Silenciado"}</span>
              </button>
              <input
                type="text"
                placeholder="Chat ID dedicado opcional (vacío = global)"
                value={telegramChatDraft}
                onChange={(e) => setTelegramChatDraft(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-subtle rounded-lg text-xs w-64"
              />
              {telegramChatDraft !== (detail.telegram_chat_id || "") && (
                <button
                  onClick={() => handlePatchPortfolio({ telegram_chat_id: telegramChatDraft }, "tg_chat")}
                  className="px-2.5 py-1.5 rounded-lg bg-navy text-white font-bold"
                >
                  Guardar Chat ID
                </button>
              )}
            </div>
          </div>

          {/* Sub-tabs */}
          <div className="flex items-center gap-2 border-b border-slate-subtle">
            {[
              { id: "universe", label: `Universo & Señales (${detail.symbols.length})` },
              { id: "trades", label: `Trades Cerrados (${detail.recent_trades.length})` },
              { id: "orders", label: `Órdenes & Slippage (${detail.recent_orders.length})` },
              { id: "cycles", label: `Ciclos 8h (${detail.recent_cycles.length})` },
              { id: "flows", label: `Transferencias & Funding (${detail.recent_cash_flows?.length || 0})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors ${
                  activeTab === t.id
                    ? "border-navy text-navy"
                    : "border-transparent text-slate-muted hover:text-navy"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* TAB 1: Universe & Live Signal Matrix */}
          {activeTab === "universe" && (
            <div className="bg-white border border-slate-subtle rounded-2xl p-5 shadow-card-subtle space-y-4">
              <form onSubmit={handleAddCustomSymbol} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Añadir cualquier par perpetuo Binance (ej. NEARUSDT, RENDERUSDT, AAVEUSDT)..."
                  value={customSymbolInput}
                  onChange={(e) => setCustomSymbolInput(e.target.value)}
                  className="flex-1 min-w-[260px] px-3.5 py-2 text-xs border border-slate-subtle rounded-xl font-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={busyAction === "add_sym" || !customSymbolInput.trim()}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-navy text-white hover:bg-navy/90 flex items-center gap-1.5"
                >
                  {busyAction === "add_sym" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>Validar y Añadir Par</span>
                </button>
              </form>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-muted text-left">
                      <th className="py-2 pr-3">Par</th>
                      <th className="py-2 px-2">Estado</th>
                      <th className="py-2 px-2">Posición</th>
                      <th className="py-2 px-2">Entry / Mark</th>
                      <th className="py-2 px-2">PnL No Realiz.</th>
                      <th className="py-2 px-2">Stop Loss (3.5 ATR)</th>
                      <th className="py-2 px-2">Señal TF_210</th>
                      <th className="py-2 px-2">Edad / Ext</th>
                      <th className="py-2 pl-2 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.symbols.map((s) => {
                      const d = s.last_diagnostics || {};
                      const sigLabel = d.cond_signal_long ? "LONG" : d.cond_signal_short ? "SHORT" : "FLAT";
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/60">
                          <td className="py-2.5 pr-3">
                            <div className="font-bold text-navy font-mono">{s.symbol}</div>
                            <div className="text-[10px] text-slate-muted">
                              {s.tier} · {s.warmup_bars}v
                              {detail.planned_weights?.[s.symbol] && (
                                <span className="text-tech-blue font-semibold">
                                  {" "}· Próx: ${detail.planned_weights[s.symbol].notional_usdt.toFixed(0)} ({detail.planned_weights[s.symbol].weight_pct}%)
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-2">
                            <select
                              value={s.status}
                              onChange={(e) => handleUpdateSymbolStatus(s.symbol, e.target.value)}
                              className="px-2 py-1 rounded-lg border border-slate-subtle text-[11px] font-semibold bg-white"
                            >
                              <option value="active">active</option>
                              <option value="closing_only">closing_only</option>
                              <option value="disabled">disabled</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-2">
                            {s.position === 1 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                                <TrendingUp className="w-3 h-3" /> LONG {Number(s.qty)}
                              </span>
                            ) : s.position === -1 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 text-red-700 font-bold">
                                <TrendingDown className="w-3 h-3" /> SHORT {Number(s.qty)}
                              </span>
                            ) : (
                              <span className="text-slate-muted">FLAT</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 font-mono text-[11px]">
                            <div>{s.position !== 0 ? Number(s.entry_price).toFixed(4) : "—"}</div>
                            <div className="text-slate-muted">{Number(s.mark_price) > 0 ? Number(s.mark_price).toFixed(4) : "—"}</div>
                          </td>
                          <td className="py-2.5 px-2 font-mono font-bold">
                            {s.position !== 0 ? (
                              <div className={s.unrealized_pnl_usdt >= 0 ? "text-emerald-600" : "text-red-600"}>
                                {s.unrealized_pnl_usdt >= 0 ? "+" : ""}${s.unrealized_pnl_usdt.toFixed(2)} ({s.unrealized_pnl_pct}%)
                              </div>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-2.5 px-2 font-mono text-[11px]">
                            {s.position !== 0 && Number(s.sl_price) > 0 ? (
                              <div>
                                <div className="font-semibold text-navy">{Number(s.sl_price).toFixed(4)}</div>
                                <div className="text-[10px] text-slate-muted">
                                  {s.sl_distance_pct !== null ? `Dist: ${s.sl_distance_pct}%` : ""}
                                </div>
                              </div>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="py-2.5 px-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                sigLabel === "LONG"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : sigLabel === "SHORT"
                                  ? "bg-red-50 text-red-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {sigLabel}
                            </span>
                            {(s.blocked_long_until_reset || s.blocked_short_until_reset) && (
                              <div className="text-[10px] text-amber-600 font-bold mt-0.5">Bloqueado hasta reset</div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 font-mono text-[11px] text-slate-muted">
                            {d.signal_age_bars ? `${d.signal_age_bars}v / ${Number(d.extension_atr || 0).toFixed(1)} ATR` : "—"}
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            {s.position === 0 && (
                              <button
                                onClick={() => handleDeleteSymbol(s.id)}
                                title="Quitar del portafolio"
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: Closed Trades */}
          {activeTab === "trades" && (
            <div className="bg-white border border-slate-subtle rounded-2xl p-5 shadow-card-subtle overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-muted text-left">
                    <th className="py-2">Par</th>
                    <th className="py-2">Lado</th>
                    <th className="py-2">Entry &rarr; Exit</th>
                    <th className="py-2">PnL Neto</th>
                    <th className="py-2">Retorno %</th>
                    <th className="py-2">Fees / Funding</th>
                    <th className="py-2">Motivo</th>
                    <th className="py-2">Cierre</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.recent_trades.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 font-bold font-mono text-navy">{t.symbol}</td>
                      <td className="py-2">{t.side === 1 ? "LONG" : "SHORT"}</td>
                      <td className="py-2 font-mono">{Number(t.entry_price).toFixed(4)} &rarr; {Number(t.exit_price).toFixed(4)}</td>
                      <td className={`py-2 font-mono font-bold ${Number(t.net_pnl_usdt) >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                        {Number(t.net_pnl_usdt) >= 0 ? "+" : ""}${Number(t.net_pnl_usdt).toFixed(2)}
                      </td>
                      <td className="py-2 font-mono">{Number(t.return_pct).toFixed(2)}%</td>
                      <td className="py-2 font-mono text-slate-muted">-${Number(t.fees_usdt).toFixed(2)} / {Number(t.funding_usdt).toFixed(2)}</td>
                      <td className="py-2 uppercase text-[10px] font-bold">{t.exit_reason}</td>
                      <td className="py-2 text-slate-muted">{new Date(t.exit_time).toLocaleString()}</td>
                    </tr>
                  ))}
                  {detail.recent_trades.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-muted">Sin trades cerrados aún.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: Orders & Slippage */}
          {activeTab === "orders" && (
            <div className="bg-white border border-slate-subtle rounded-2xl p-5 shadow-card-subtle overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-muted text-left">
                    <th className="py-2">Par</th>
                    <th className="py-2">Propósito</th>
                    <th className="py-2">Tipo / Lado</th>
                    <th className="py-2">Qty</th>
                    <th className="py-2">Decisión / Fill</th>
                    <th className="py-2">Slippage</th>
                    <th className="py-2">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.recent_orders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2 font-bold font-mono text-navy">{o.symbol}</td>
                      <td className="py-2">{o.purpose}</td>
                      <td className="py-2 font-mono">{o.order_type} {o.side}</td>
                      <td className="py-2 font-mono">{Number(o.qty)}</td>
                      <td className="py-2 font-mono">
                        {o.decision_price ? Number(o.decision_price).toFixed(4) : "—"} / {o.fill_price ? Number(o.fill_price).toFixed(4) : o.stop_price ? `SL ${Number(o.stop_price).toFixed(4)}` : "—"}
                      </td>
                      <td className="py-2 font-mono">{o.slippage_bps !== null ? `${Number(o.slippage_bps).toFixed(1)} bps` : "—"}</td>
                      <td className="py-2 uppercase text-[10px] font-bold">{o.status}</td>
                    </tr>
                  ))}
                  {detail.recent_orders.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-slate-muted">Sin órdenes registradas aún.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 4: 8h Cycles */}
          {activeTab === "cycles" && (
            <div className="bg-white border border-slate-subtle rounded-2xl p-5 shadow-card-subtle overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-muted text-left">
                    <th className="py-2">Vela 8h (UTC)</th>
                    <th className="py-2">Estado</th>
                    <th className="py-2">Equity</th>
                    <th className="py-2">DD Scale</th>
                    <th className="py-2">Resumen</th>
                    <th className="py-2">Duración</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.recent_cycles.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2 font-mono">{new Date(c.bar_open_time).toISOString().slice(0, 16)}Z</td>
                      <td className="py-2 font-bold uppercase text-[10px]">{c.status}</td>
                      <td className="py-2 font-mono">${Number(c.equity_usdt).toFixed(2)}</td>
                      <td className="py-2 font-mono">{Number(c.dd_scale).toFixed(2)}x</td>
                      <td className="py-2 text-[11px] text-slate-muted">
                        Entradas: {c.actions_summary?.entries?.length || 0} · Salidas: {c.actions_summary?.exits?.length || 0} · SL: {c.actions_summary?.sl_hits?.length || 0} · Cold-Start Bloq: {c.actions_summary?.cold_start_blocked?.length || 0}
                      </td>
                      <td className="py-2 font-mono">{c.duration_seconds}s</td>
                    </tr>
                  ))}
                  {detail.recent_cycles.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-muted">Aún no se han ejecutado ciclos de 8h.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 5: Binance Futures Transfers & Funding */}
          {activeTab === "flows" && (
            <div className="bg-white border border-slate-subtle rounded-2xl p-5 shadow-card-subtle overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-muted text-left">
                    <th className="py-2">Tipo</th>
                    <th className="py-2">Símbolo / Wallet</th>
                    <th className="py-2">Monto</th>
                    <th className="py-2">Tran ID</th>
                    <th className="py-2">Fecha UTC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(detail.recent_cash_flows || []).map((f) => (
                    <tr key={f.id}>
                      <td className="py-2 font-bold uppercase text-[10px] text-navy">{f.flow_type}</td>
                      <td className="py-2 font-mono">{f.symbol || "FUTURES WALLET"}</td>
                      <td className={`py-2 font-mono font-bold ${Number(f.amount_usdt) >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                        {Number(f.amount_usdt) >= 0 ? "+" : ""}{Number(f.amount_usdt).toFixed(4)} {f.asset}
                      </td>
                      <td className="py-2 font-mono text-slate-muted">{f.tran_id}</td>
                      <td className="py-2 text-slate-muted">{new Date(f.occurred_at).toLocaleString()}</td>
                    </tr>
                  ))}
                  {(!detail.recent_cash_flows || detail.recent_cash_flows.length === 0) && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-muted">Sin transferencias ni cobros de funding registrados aún.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
