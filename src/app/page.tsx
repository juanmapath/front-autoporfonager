"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  DollarSign,
  Layers,
  Sliders,
  ShieldCheck,
  Plus,
  ArrowRight,
  LogIn,
  CheckCircle2,
  Activity,
  Zap,
  Building2,
  RefreshCw,
  History,
  AlertCircle,
  ExternalLink,
  Settings,
  Key,
  Trash2,
  TrendingUp,
  TrendingDown,
  Play,
  Pause,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import EquityHistoryChart from "@/components/EquityHistoryChart";
import ClientDashboard from "@/components/ClientDashboard";

const PAGE_SIZE = 10;

function Pager({ page, total, onChange }: { page: number; total: number; onChange: (p: number) => void }) {
  const pages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
  if (total <= PAGE_SIZE) return null;
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  const btn = "px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-subtle bg-slate-canvas text-navy hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed";
  return (
    <div className="flex items-center justify-between pt-3 text-xs text-slate-muted">
      <span className="font-mono">
        {from}–{to} de {total}
      </span>
      <div className="flex items-center gap-2">
        <button className={btn} disabled={page <= 1} onClick={() => onChange(page - 1)}>
          Anterior
        </button>
        <span className="font-mono">
          {page} / {pages}
        </span>
        <button className={btn} disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Siguiente
        </button>
      </div>
    </div>
  );
}

const fmtUsd = (v: number | string | null | undefined) =>
  `$${Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const POLICY_LABELS: Record<string, string> = {
  fixed: "Fijo", regime_pf: "PF por régimen", layered: "Capas combinables",
};
const POLICY_HINTS: Record<string, string> = {
  fixed: "Apalancamiento fijo",
  regime_pf: "Según el PF de los trades pasados que entraron en el régimen de hoy",
  layered: "Escaladores × etiquetas, limitados por topes; se recalcula a diario",
};

export default function DashboardPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  if (!authLoading && isAuthenticated && !user?.is_staff) {
    return <ClientDashboard />;
  }
  return <StaffDashboardPage />;
}

function StaffDashboardPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [portfolios, setPortfolios] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [positions, setPositions] = useState<any[]>([]);
  const [positionsSummary, setPositionsSummary] = useState<any | null>(null);
  const [cashSweep, setCashSweep] = useState<any | null>(null);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [contributions, setContributions] = useState<any[]>([]);
  const [contribTotal, setContribTotal] = useState(0);
  const [contribSum, setContribSum] = useState(0);
  const [contribPage, setContribPage] = useState(1);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersPage, setOrdersPage] = useState(1);
  const [activeTab, setActiveTab] = useState<"positions" | "orders" | "contributions">("positions");
  const [selectedAlloc, setSelectedAlloc] = useState<any | null>(null);
  const [strategyCatalog, setStrategyCatalog] = useState<{ strategies: Record<string, any>; botTypes: Record<string, any> }>({ strategies: {}, botTypes: {} });

  // Create Portfolio Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPortName, setNewPortName] = useState("");
  const [newPortKind, setNewPortKind] = useState("paper");
  const [createError, setCreateError] = useState<string | null>(null);

  // Broker Modal & Connection Management State
  const [activeModalPort, setActiveModalPort] = useState<any | null>(null);
  const [isEditingCredentials, setIsEditingCredentials] = useState(false);
  const [syncingBroker, setSyncingBroker] = useState(false);
  const [disconnectingBroker, setDisconnectingBroker] = useState(false);
  const [disconnectPreview, setDisconnectPreview] = useState<any>(null);
  const [modalSuccessMsg, setModalSuccessMsg] = useState<string | null>(null);
  const [togglingTrading, setTogglingTrading] = useState(false);
  const [tradingStatusError, setTradingStatusError] = useState<string | null>(null);

  const [brokerLabel, setBrokerLabel] = useState("Alpaca");
  const [displayName, setDisplayName] = useState("");
  const [executionMode, setExecutionMode] = useState("auto");
  const [provider, setProvider] = useState("alpaca");
  const [brokerEnv, setBrokerEnv] = useState<string>("paper");
  const [apiKey, setApiKey] = useState("");
  const [secretKey, setSecretKey] = useState("");

  const [testingPing, setTestingPing] = useState(false);
  const [pingResult, setPingResult] = useState<any | null>(null);
  const [brokerError, setBrokerError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated) {
      loadPortfolios();
      fetchApi("/strategies/")
        .then((data) => setStrategyCatalog({ strategies: data?.strategies_catalog || {}, botTypes: data?.bot_types || {} }))
        .catch(() => {});
    } else {
      setLoading(false);
    }
  }, [isAuthenticated]);

  const loadPortfolios = async () => {
    setLoading(true);
    try {
      const data = await fetchApi("/portfolios/");
      setPortfolios(data || []);
      if (data && data.length > 0) {
        const initialId = selectedId || data[0].id;
        setSelectedId(initialId);
        loadPortfolioDetails(initialId);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadOrders = async (portId: number, page = 1) => {
    const res = await fetchApi(`/portfolios/${portId}/orders/?page=${page}&page_size=${PAGE_SIZE}`).catch(() => null);
    setRecentOrders(res?.results || []);
    setOrdersTotal(res?.count || 0);
    setOrdersPage(page);
  };

  const loadContributions = async (portId: number, page = 1) => {
    const res = await fetchApi(`/portfolios/${portId}/contributions/?page=${page}&page_size=${PAGE_SIZE}`).catch(() => null);
    setContributions(res?.contributions || []);
    setContribTotal(res?.count || 0);
    setContribSum(res?.total || 0);
    setContribPage(page);
  };

  const loadPortfolioDetails = async (portId: number) => {
    try {
      const posData = await fetchApi(`/portfolios/${portId}/positions/`).catch(() => null);
      setPositions(posData?.positions || []);
      setPositionsSummary(posData?.summary || null);
      const sweepData = await fetchApi(`/portfolios/${portId}/cash-sweep/`).catch(() => null);
      setCashSweep(sweepData);
      await Promise.all([loadOrders(portId, 1), loadContributions(portId, 1)]);
    } catch (e) {
      setPositions([]);
      setPositionsSummary(null);
      setCashSweep(null);
      setRecentOrders([]);
      setContributions([]);
    }
  };

  const handleSelectPortfolio = (portId: number) => {
    setSelectedId(portId);
    loadPortfolioDetails(portId);
  };

  const handleCreatePortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    try {
      const res = await fetchApi("/portfolios/", {
        method: "POST",
        body: JSON.stringify({
          name: newPortName || "Mi Portafolio",
          kind: newPortKind,
          base_currency: "USD",
          paper_initial_capital: 100000.0,
          trading_enabled: true,
        }),
      });
      setShowCreateModal(false);
      setNewPortName("");
      if (res && res.id) {
        setSelectedId(res.id);
      }
      loadPortfolios();
    } catch (err: any) {
      setCreateError(err.message || "Error al crear portafolio.");
    }
  };

  const handleOpenBrokerModal = (port: any) => {
    setActiveModalPort(port);
    setDisconnectPreview(null);
    const existingBroker = port.primary_broker || (port.broker_accounts && port.broker_accounts[0]);

    if (existingBroker) {
      setIsEditingCredentials(false);
      setBrokerLabel(existingBroker.broker_label || "Alpaca");
      setProvider(existingBroker.provider || "alpaca");
      setExecutionMode(existingBroker.execution_mode || "auto");
      setBrokerEnv(existingBroker.environment || (port.kind === "paper" ? "paper" : "live"));
      setDisplayName(existingBroker.display_name || `Alpaca ${port.kind === "paper" ? "Paper" : "Live"}`);
    } else {
      setIsEditingCredentials(true);
      setBrokerLabel("Alpaca");
      setProvider("alpaca");
      setExecutionMode("auto");
      setBrokerEnv(port.kind === "paper" ? "paper" : "live");
      setDisplayName(`Alpaca ${port.kind === "paper" ? "Paper" : "Live"}`);
    }

    setApiKey("");
    setSecretKey("");
    setPingResult(null);
    setBrokerError(null);
    setModalSuccessMsg(null);
  };

  const handleTestPing = async () => {
    if (provider !== "alpaca") return;
    if (!apiKey || !secretKey) {
      setBrokerError("Por favor ingresa tanto el API Key ID como el Secret Key para probar la conexión.");
      return;
    }
    setTestingPing(true);
    setBrokerError(null);
    setPingResult(null);

    try {
      const res = await fetchApi("/portfolios/test-broker-connection/", {
        method: "POST",
        body: JSON.stringify({
          provider: "alpaca",
          environment: brokerEnv,
          api_key: apiKey,
          secret_key: secretKey,
        }),
      });
      if (res && res.success) {
        setPingResult(res.account);
      }
    } catch (err: any) {
      setBrokerError(err.message || "Error al probar la conexión con Alpaca.");
    } finally {
      setTestingPing(false);
    }
  };

  const handleAddOrUpdateBroker = async (e: React.FormEvent, portfolioId: number) => {
    e.preventDefault();
    setBrokerError(null);
    try {
      // Cuenta ya vinculada: rotar la key (debe ser de la misma cuenta Alpaca; si no, el backend responde 409).
      if (isEditingCredentials && activeModalPort?.broker_accounts?.length > 0 && provider === "alpaca") {
        await fetchApi(`/portfolios/${portfolioId}/rotate-broker-key/`, {
          method: "POST",
          body: JSON.stringify({ api_key: apiKey, secret_key: secretKey }),
        });
        setModalSuccessMsg("API key rotada y capital sincronizado.");
        await loadPortfolios();
        setTimeout(() => {
          setActiveModalPort(null);
        }, 1500);
        return;
      }
      await fetchApi(`/portfolios/${portfolioId}/broker-accounts/`, {
        method: "POST",
        body: JSON.stringify({
          portfolio: portfolioId,
          display_name: displayName || `${brokerLabel} Account`,
          broker_label: brokerLabel,
          provider: provider,
          environment: brokerEnv,
          execution_mode: executionMode,
          api_key: apiKey,
          secret_key: secretKey,
        }),
      });

      setModalSuccessMsg("Broker conectado y capital sincronizado exitosamente.");
      await loadPortfolios();
      setTimeout(() => {
        setActiveModalPort(null);
      }, 1500);
    } catch (err: any) {
      setBrokerError(err.message || "Error al vincular cuenta de broker.");
    }
  };

  const handleSyncBroker = async (portfolioId: number) => {
    setSyncingBroker(true);
    setBrokerError(null);
    try {
      const res = await fetchApi(`/portfolios/${portfolioId}/sync-broker/`, {
        method: "POST",
      });
      if (res && res.success) {
        setModalSuccessMsg("Capital sincronizado exitosamente con Alpaca.");
        await loadPortfolios();
        if (activeModalPort && res.portfolio) {
          setActiveModalPort(res.portfolio);
        }
      }
    } catch (err: any) {
      setBrokerError(err.message || "Error al sincronizar con el broker.");
    } finally {
      setSyncingBroker(false);
    }
  };

  // Paso 1: consulta posiciones abiertas y si el mercado permite cerrarlas ahora.
  const handleDisconnectBroker = async (portfolioId: number) => {
    setBrokerError(null);
    setDisconnectingBroker(true);
    try {
      const preview = await fetchApi(`/portfolios/${portfolioId}/disconnect-broker/`, { method: "GET" });
      if (preview?.open_positions?.length > 0) {
        setDisconnectPreview(preview); // el modal muestra las opciones
        return;
      }
      if (!confirm(
        "¿Desvincular la cuenta de broker de este portafolio?\n\n" +
        "El portafolio quedará pausado (no operará) hasta que vuelvas a vincular la cuenta. El historial se conserva."
      )) {
        return;
      }
      await confirmDisconnectBroker(portfolioId, false);
    } catch (err: any) {
      setBrokerError(err.message || "Error al desvincular el broker.");
    } finally {
      setDisconnectingBroker(false);
    }
  };

  // Paso 2: desvincula, cerrando o no las posiciones abiertas.
  const confirmDisconnectBroker = async (portfolioId: number, closePositions: boolean) => {
    setDisconnectingBroker(true);
    setBrokerError(null);
    try {
      const res = await fetchApi(`/portfolios/${portfolioId}/disconnect-broker/`, {
        method: "POST",
        body: JSON.stringify({ confirm: true, close_positions: closePositions }),
      });
      setDisconnectPreview(null);
      setModalSuccessMsg(res?.warning || "Broker desvinculado. El portafolio quedó pausado.");
      await loadPortfolios();
      setTimeout(() => {
        setActiveModalPort(null);
      }, 4000);
    } catch (err: any) {
      setBrokerError(err.message || "Error al desvincular el broker.");
    } finally {
      setDisconnectingBroker(false);
    }
  };

  const handleSetTradingState = async (portfolio: any, nextEnabled: boolean, useLocalSimulator = false) => {
    setTradingStatusError(null);
    const needsLocalConfirm =
      nextEnabled && portfolio.kind === "paper" && !portfolio.primary_broker && portfolio.has_disconnected_broker;

    if (needsLocalConfirm) {
      const ok = window.confirm(
        "Este portafolio tenía un broker desvinculado. ¿Deseas reanudarlo para operar en el simulador contable local usando precios de mercado? Se conservará el historial previo."
      );
      if (!ok) return;
    }

    setTogglingTrading(true);
    try {
      await fetchApi(`/portfolios/${portfolio.id}/trading-state/`, {
        method: "POST",
        body: JSON.stringify({
          trading_enabled: nextEnabled,
          use_local_simulator: useLocalSimulator || needsLocalConfirm,
        }),
      });
      await loadPortfolios();
    } catch (err: any) {
      setTradingStatusError(err.message || "No se pudo actualizar el estado de trading.");
    } finally {
      setTogglingTrading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-9 w-9 border-2 border-slate-subtle border-t-tech-blue"></div>
      </div>
    );
  }

  // If unauthenticated, show clean landing with only login CTA
  if (!isAuthenticated) {
    return (
      <div className="max-w-5xl mx-auto my-8 space-y-12">
        {/* Hero Section */}
        <div className="bg-white border border-slate-subtle rounded-3xl p-8 sm:p-14 shadow-card-subtle text-center space-y-6 relative overflow-hidden">
          {/* Subtle top decoration */}
          <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-navy via-tech-blue to-emerald-success" />

          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wide">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-success" />
            <span>Control total · Cero fricción · Tranquilidad visible</span>
          </div>

          <h1 className="font-heading font-extrabold text-3xl sm:text-5xl text-navy tracking-tight max-w-3xl mx-auto leading-tight">
            Trading Cuantitativo con Validación Institucional en Tiempo Real
          </h1>

          <p className="text-sm sm:text-base text-slate-muted max-w-2xl mx-auto leading-relaxed">
            Administra portafolios multi-estrategia, optimiza tus asignaciones algorítmicas y ejecuta rebalanceos automáticos en la ventana de cierre de mercado (MOC) con auditoría inmutable.
          </p>

          <div className="flex justify-center items-center pt-4">
            <Link
              href="/login"
              className="flex items-center justify-center gap-2 px-8 py-3.5 bg-navy hover:bg-navy-hover text-white text-sm font-bold rounded-xl shadow-navy-glow transition-all"
            >
              <LogIn className="w-4 h-4 text-emerald-success" />
              <span>Iniciar Sesión / Acceso a la Plataforma</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* 3 Pillars of Authority */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-subtle p-7 rounded-2xl shadow-card-subtle space-y-3">
            <div className="w-10 h-10 rounded-xl bg-navy flex items-center justify-center text-white">
              <ShieldCheck className="w-5 h-5 text-emerald-success" />
            </div>
            <h2 className="font-heading font-bold text-lg text-navy">Solidez Bancaria</h2>
            <p className="text-xs text-slate-muted leading-relaxed">
              Base Deep Navy que garantiza auditoría rigurosa, reconciliación matemática y seguridad institucional de nivel corporativo.
            </p>
          </div>

          <div className="bg-white border border-slate-subtle p-7 rounded-2xl shadow-card-subtle space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="w-5 h-5 text-emerald-success" />
            </div>
            <h2 className="font-heading font-bold text-lg text-navy">Validación en Vivo</h2>
            <p className="text-xs text-slate-muted leading-relaxed">
              Confirmación de fondos reales y conciliación instantánea para que cada manga opere con paz mental y transparencia.
            </p>
          </div>

          <div className="bg-white border border-slate-subtle p-7 rounded-2xl shadow-card-subtle space-y-3">
            <div className="w-10 h-10 rounded-xl bg-tech-blue-light border border-tech-blue/20 flex items-center justify-center text-tech-blue">
              <Zap className="w-5 h-5 text-tech-blue" />
            </div>
            <h2 className="font-heading font-bold text-lg text-navy">Ejecución MOC Eficiente</h2>
            <p className="text-xs text-slate-muted leading-relaxed">
              Enrutamiento inteligente de órdenes automáticas hacia Alpaca y alertas instantáneas a Telegram para cuentas manuales.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const activePort = portfolios.find((p) => p.id === selectedId) || portfolios[0];
  const initialCap = activePort ? parseFloat(activePort.paper_initial_capital || "100000") : 100000;
  const activeAllocs = (activePort?.allocations || []).filter((a: any) => parseFloat(a.target_weight) > 0);
  const brokerAccounts = activePort?.broker_accounts || [];
  const hasBroker = brokerAccounts.length > 0;
  const primaryBroker = activePort?.primary_broker || (hasBroker ? brokerAccounts[0] : null);

  // Detalle de la estrategia seleccionada en el modal
  const detailStrat = selectedAlloc?.strategy_detail;
  const detailLive = detailStrat?.live_version;
  const detailParams: any = detailLive?.params || {};
  const detailBotType = detailStrat ? strategyCatalog.botTypes[detailStrat.kind] : null;
  const detailTraded = (detailLive?.instruments || []).filter((i: any) => i.role === "traded");
  const detailSignalSource = (detailLive?.instruments || []).filter((i: any) => i.role === "signal_source");
  const detailCurrentSignals: any[] = detailStrat?.current_signals || [];
  const detailPolicy: any = detailStrat?.leverage_policy;
  const detailRegime: any = detailStrat?.current_regime;
  // Diagnostico de la politica layered (solo con posicion abierta)
  const detailLayerInfo: any = (() => {
    for (const sig of detailCurrentSignals) {
      const lev = sig?.diagnostics?.leverage;
      if (lev?.leverage_policy === "layered") return lev;
    }
    return null;
  })();
  // Diagnostico del apalancamiento fijado en la entrada (solo con posicion abierta)
  const detailRegimeInfo: any = (() => {
    for (const sig of detailCurrentSignals) {
      const lev = sig?.diagnostics?.leverage;
      const direct = lev?.providers?.macro;
      if (direct) return direct;
      if (lev && typeof lev === "object") {
        for (const v of Object.values<any>(lev)) {
          if (v?.providers?.macro) return v.providers.macro;
        }
      }
    }
    return null;
  })();
  const detailRawConfigs: any[] = detailParams.strategies?.length
    ? detailParams.strategies
    : detailParams.execution?.mode === "strategy"
      ? [{ strategy_name: detailParams.execution.strategy_name, params: detailParams.execution.params }]
      : [];
  const detailConfigs = detailRawConfigs.map((cs: any) => {
    const def = strategyCatalog.strategies[cs.strategy_name];
    const values: any[] = Array.isArray(cs.params) ? cs.params : [];
    return {
      key: cs.strategy_name,
      title: def?.name || cs.strategy_name,
      category: def?.category,
      description: def?.description,
      rows: (def?.parameters || []).map((p: any, idx: number) => ({
        label: p.label,
        value: Array.isArray(cs.params) ? values[idx] : cs.params?.[p.name],
      })),
    };
  });
  const isPositiveReturn = (activePort?.total_return_pct || 0) >= 0;

  return (
    <div className="space-y-6">
      {/* Initial Loading Skeleton */}
      {loading && portfolios.length === 0 && (
        <div className="space-y-6 animate-pulse">
          <div className="flex items-center justify-end">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-subtle text-xs font-semibold text-slate-muted shadow-card-subtle">
              <span className="w-3 h-3 rounded-full border-2 border-tech-blue/30 border-t-tech-blue animate-spin" />
              <span>Cargando portafolios...</span>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white border border-slate-subtle p-5 rounded-2xl shadow-card-subtle space-y-4">
              <div className="flex items-center justify-between">
                <div className="h-4 w-48 bg-slate-200 rounded" />
                <div className="h-8 w-32 bg-slate-200 rounded-xl" />
              </div>
              <div className="flex gap-2">
                <div className="h-9 w-28 bg-slate-100 rounded-xl" />
                <div className="h-9 w-28 bg-slate-100 rounded-xl" />
                <div className="h-9 w-28 bg-slate-100 rounded-xl" />
              </div>
            </div>
            <div className="bg-white border border-slate-subtle p-5 rounded-2xl shadow-card-subtle space-y-3">
              <div className="h-4 w-32 bg-slate-200 rounded" />
              <div className="h-8 w-40 bg-slate-200 rounded-lg" />
              <div className="h-3 w-28 bg-slate-100 rounded" />
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="h-72 bg-white border border-slate-subtle rounded-2xl p-6 shadow-card-subtle space-y-4">
              <div className="h-5 w-40 bg-slate-200 rounded" />
              <div className="h-12 w-full bg-slate-100 rounded-xl" />
              <div className="h-12 w-full bg-slate-100 rounded-xl" />
            </div>
            <div className="lg:col-span-2 h-72 bg-white border border-slate-subtle rounded-2xl p-6 shadow-card-subtle space-y-4">
              <div className="h-5 w-48 bg-slate-200 rounded" />
              <div className="h-10 w-full bg-slate-100 rounded-xl" />
              <div className="h-10 w-full bg-slate-100 rounded-xl" />
              <div className="h-10 w-full bg-slate-100 rounded-xl" />
            </div>
          </div>
        </div>
      )}

      {/* Empty State when no portfolios exist */}
      {portfolios.length === 0 && !loading && (
        <div className="p-12 text-center bg-white border border-slate-subtle rounded-2xl shadow-card-subtle space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-tech-blue-light flex items-center justify-center mx-auto text-tech-blue">
            <Layers className="w-6 h-6" />
          </div>
          <h2 className="font-heading font-bold text-lg text-navy">No tienes portafolios creados aún</h2>
          <p className="text-xs text-slate-muted max-w-sm mx-auto">
            Crea tu primer portafolio Paper con capital simulado para comenzar a probar estrategias algorítmicas.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy hover:bg-navy-hover text-white text-xs font-bold rounded-xl shadow-navy-glow transition-all"
          >
            <Plus className="w-4 h-4 text-emerald-success" />
            <span>Crear Mi Primer Portafolio</span>
          </button>
        </div>
      )}

      {/* Active Portfolio Comprehensive View */}
      {activePort && (
        <>
          {/* Main Top Cards: Portfolio Selector + Capital */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Card 1: Portfolio Selector & Quick Creation (Spans 2 columns on lg) */}
            <div className="lg:col-span-2 bg-white border border-slate-subtle p-5 rounded-2xl shadow-card-subtle flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] uppercase tracking-wider font-bold text-slate-muted">
                    Portafolio Activo
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      activePort.trading_enabled
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-amber-100 text-amber-800 border border-amber-200"
                    }`}
                    title="Estado de trading · Ventana MOC: 15:35 - 15:48 ET"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${activePort.trading_enabled ? "bg-emerald-success animate-pulse" : "bg-amber-500"}`} />
                    {activePort.trading_enabled ? "Trading activo" : "Trading pausado"}
                  </span>
                  {(activePort.trading_enabled || activePort.kind === "paper" || primaryBroker) && (
                    <button
                      onClick={() =>
                        handleSetTradingState(
                          activePort,
                          !activePort.trading_enabled,
                          Boolean(!activePort.trading_enabled && activePort.has_disconnected_broker)
                        )
                      }
                      disabled={togglingTrading}
                      className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold transition-all disabled:opacity-50 ${
                        activePort.trading_enabled
                          ? "bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-800 border border-slate-200"
                          : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                      }`}
                    >
                      {activePort.trading_enabled ? (
                        <>
                          <Pause className="w-2.5 h-2.5" />
                          <span>{togglingTrading ? "Pausando..." : "Pausar"}</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-2.5 h-2.5" />
                          <span>{togglingTrading ? "Reanudando..." : "Reanudar"}</span>
                        </>
                      )}
                    </button>
                  )}
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      activePort.kind === "live"
                        ? "bg-amber-100 text-amber-800 border border-amber-200"
                        : "bg-tech-blue-light text-tech-blue border border-tech-blue/20"
                    }`}
                  >
                    {activePort.kind === "live" ? "Broker Real" : "Simulado Paper"}
                  </span>
                </div>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-navy hover:bg-navy-hover text-white rounded-xl text-xs font-bold shadow-navy-glow transition-all"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-success" />
                  <span>Nuevo Portafolio</span>
                </button>
              </div>
              {tradingStatusError && (
                <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">
                  {tradingStatusError}
                </div>
              )}

              {/* Portfolio Switcher Pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5">
                {portfolios.map((p) => {
                  const isSelected = activePort?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => handleSelectPortfolio(p.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 flex-shrink-0 ${
                        isSelected
                          ? "bg-navy text-white shadow-sm"
                          : "bg-slate-canvas border border-slate-subtle text-navy hover:bg-slate-100"
                      }`}
                    >
                      <span>{p.name}</span>
                      <span
                        className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-black ${
                          p.kind === "live"
                            ? isSelected
                              ? "bg-amber-400 text-navy"
                              : "bg-amber-100 text-amber-800"
                            : isSelected
                            ? "bg-tech-blue text-white"
                            : "bg-tech-blue-light text-tech-blue"
                        }`}
                      >
                        {p.kind}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Card 2: Capital del Portafolio */}
            <div className="bg-white border border-slate-subtle p-5 rounded-2xl shadow-card-subtle space-y-2 flex flex-col justify-between">
              <div className="flex justify-between items-center text-slate-muted">
                <span className="text-[11px] uppercase tracking-wider font-bold">Capital Actual</span>
                <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-success">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold font-mono text-navy">
                {fmtUsd(activePort.current_value ?? initialCap)}
              </div>
              <div className="text-xs text-slate-muted space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className={`font-mono font-bold ${activePort.total_pnl >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                    {activePort.total_pnl >= 0 ? "+" : ""}
                    {fmtUsd(activePort.total_pnl)}
                  </span>
                  <span
                    className={`font-mono font-bold ${activePort.total_return_pct >= 0 ? "text-emerald-700" : "text-red-700"}`}
                    title="Rendimiento ponderado en el tiempo (sin efecto de depósitos y retiros)"
                  >
                    ({activePort.total_return_pct >= 0 ? "+" : ""}
                    {Number(activePort.total_return_pct || 0).toFixed(2)}% TWR)
                  </span>
                </div>
                <div title="Capital inicial + depósitos − retiros">
                  Aportes netos:{" "}
                  <span className="font-mono font-bold text-navy">
                    {fmtUsd(initialCap + Number(activePort.net_contributions || 0))}
                  </span>
                </div>
                <div>
                  {activePort.equity_source === "broker" ? (
                    <>
                      Saldo del broker
                      {activePort.equity_synced_at && <> · act. {new Date(activePort.equity_synced_at).toLocaleString("es-ES")}</>}
                    </>
                  ) : (
                    "Calculado desde la contabilidad interna"
                  )}
                </div>
              </div>
            </div>

          </div>

          <EquityHistoryChart portfolioId={activePort.id} />

          {/* Grid with 2 Core Columns: Left Column (Strategy Allocations & Broker), Right Column (Positions & Orders Tabs) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Strategy Distribution & Broker Accounts */}
            <div className="lg:col-span-1 space-y-6">
              {/* Strategy Allocations Card (Top) */}
              <div className="bg-white border border-slate-subtle rounded-2xl p-6 shadow-card-subtle space-y-4">
                <div className="flex items-center justify-between border-b border-slate-subtle pb-3">
                  <div>
                    <h2 className="font-heading font-bold text-base text-navy">Estrategias Asignadas</h2>
                    <p className="text-xs text-slate-muted">Distribución de capital ({activeAllocs.length} mangas)</p>
                  </div>
                  <Link href={`/allocations?portfolio=${activePort.id}`} className="text-xs font-bold text-tech-blue hover:underline flex items-center gap-1">
                    <span>Editar %</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>

                {activeAllocs.length > 0 ? (
                  <div className="space-y-3">
                    {activeAllocs.map((alloc: any) => {
                      const pct = (parseFloat(alloc.target_weight) * 100).toFixed(0);
                      return (
                        <button
                          type="button"
                          key={alloc.id}
                          onClick={() => setSelectedAlloc(alloc)}
                          className="w-full text-left bg-slate-canvas hover:bg-slate-100 p-3.5 rounded-xl border border-slate-subtle hover:border-tech-blue/40 space-y-2 transition-all"
                        >
                          <div className="flex justify-between text-xs">
                            <span className="font-bold text-navy">{alloc.strategy_name || `Estrategia #${alloc.strategy}`}</span>
                            <span className="font-bold font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              {pct}%
                            </span>
                          </div>
                          <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                            <div className="bg-emerald-success h-2 rounded-full transition-all" style={{ width: `${pct}%` }}></div>
                          </div>
                        </button>
                      );
                    })}
                    <div className="pt-1">
                      <Link
                        href={`/allocations?portfolio=${activePort.id}`}
                        className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 bg-navy hover:bg-navy-hover text-white text-xs font-bold rounded-xl shadow-navy-glow transition-all"
                      >
                        <Sliders className="w-3.5 h-3.5 text-tech-blue" />
                        <span>Ajustar Distribución de Capital (%)</span>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-slate-muted bg-slate-canvas rounded-xl space-y-3">
                    <p>No tienes estrategias asignadas a este portafolio.</p>
                    <Link
                      href={`/allocations?portfolio=${activePort.id}`}
                      className="inline-block px-4 py-2 bg-navy hover:bg-navy-hover text-white rounded-xl text-xs font-bold shadow-navy-glow transition-all"
                    >
                      Asignar Estrategias
                    </Link>
                  </div>
                )}
              </div>

              {/* Broker Accounts Management Card (Bottom) */}
              <div className="bg-white border border-slate-subtle rounded-2xl p-6 shadow-card-subtle space-y-4">
                <div className="flex items-center justify-between border-b border-slate-subtle pb-3">
                  <div>
                    <h2 className="font-heading font-bold text-base text-navy">Conexión a Broker</h2>
                    <p className="text-xs text-slate-muted">Cuentas vinculadas ({brokerAccounts.length}/5)</p>
                  </div>
                  <button
                    onClick={() => handleOpenBrokerModal(activePort)}
                    className="flex items-center gap-1.5 text-xs font-bold text-navy hover:text-tech-blue bg-slate-100 hover:bg-slate-200 px-3 py-1 rounded-lg transition-all"
                  >
                    {hasBroker ? <Settings className="w-3.5 h-3.5 text-tech-blue" /> : <Plus className="w-3.5 h-3.5 text-tech-blue" />}
                    <span>{hasBroker ? "Gestionar" : "+ Vincular"}</span>
                  </button>
                </div>

                {hasBroker && primaryBroker ? (
                  <div className="p-4 bg-slate-canvas rounded-xl text-xs border border-slate-subtle space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-bold text-navy flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-tech-blue" />
                          <span>{primaryBroker.display_name}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-white text-navy border border-slate-200">
                            {primaryBroker.environment?.toUpperCase()}
                          </span>
                        </div>
                        <div className="text-slate-muted text-[11px] mt-1 font-mono">
                          {primaryBroker.broker_label} · Modo:{" "}
                          <span className="font-bold text-navy uppercase">{primaryBroker.execution_mode}</span>
                          {primaryBroker.external_account_id && ` · ID: ${primaryBroker.external_account_id}`}
                        </div>
                      </div>

                      {primaryBroker.order_policy?.health?.ok === false ? (
                        <div className="flex items-center gap-1.5 text-red-700 font-bold bg-red-50 px-2.5 py-1 rounded-lg border border-red-200 text-[11px]">
                          <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                          <span>No operable</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 text-[11px]">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-success animate-pulse" />
                          <span>Conectada</span>
                        </div>
                      )}
                    </div>

                    {primaryBroker.order_policy?.health?.ok === false && (
                      <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg space-y-1">
                        <div className="font-bold">El broker no deja operar este portafolio</div>
                        <div>{primaryBroker.order_policy.health.action}</div>
                        <div className="text-[10px] font-mono opacity-80">{primaryBroker.order_policy.health.error}</div>
                      </div>
                    )}

                    {/* Broker Balance Details */}
                    {primaryBroker.order_policy && (
                      <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-700">
                        <div>
                          <span className="text-slate-muted block text-[10px]">BUYING POWER</span>
                          <span className="font-bold text-navy">
                            ${Number(primaryBroker.order_policy.buying_power || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-muted block text-[10px]">CASH DISPONIBLE</span>
                          <span className="font-bold text-navy">
                            ${Number(primaryBroker.order_policy.cash || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-4 bg-slate-canvas rounded-xl text-xs text-slate-muted border border-dashed border-slate-subtle space-y-2">
                    <span className="font-bold text-navy block">
                      {activePort.kind === "paper"
                        ? !activePort.trading_enabled && activePort.has_disconnected_broker
                          ? "Broker desvinculado · Portafolio pausado"
                          : !activePort.trading_enabled
                          ? "Simulador contable local pausado"
                          : "Sin broker externo vinculado"
                        : "Sin broker externo vinculado"}
                    </span>
                    <p className="text-[11px] text-slate-muted">
                      {activePort.kind === "paper"
                        ? !activePort.trading_enabled && activePort.has_disconnected_broker
                          ? "El portafolio está pausado porque se desvinculó su broker anterior. Puedes volver a vincular Alpaca o reanudarlo en el simulador contable local con precios de mercado."
                          : !activePort.trading_enabled
                          ? "El trading está pausado. Reanúdalo para ejecutar las estrategias con precios de mercado locales, o vincula Alpaca Paper Trading."
                          : "Simulador contable local activo: las estrategias se ejecutan automáticamente con precios de mercado. Puedes vincular Alpaca Paper Trading para operar en sandbox real."
                        : "Vincula tu cuenta API de Alpaca Live para ejecutar órdenes con dinero real."}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      {activePort.kind === "paper" && !activePort.trading_enabled && (
                        <button
                          onClick={() =>
                            handleSetTradingState(activePort, true, Boolean(activePort.has_disconnected_broker))
                          }
                          disabled={togglingTrading}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm disabled:opacity-50"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>
                            {togglingTrading
                              ? "Reanudando..."
                              : activePort.has_disconnected_broker
                              ? "Reanudar en Simulador Local"
                              : "Reanudar Simulador Local"}
                          </span>
                        </button>
                      )}
                      <button
                        onClick={() => handleOpenBrokerModal(activePort)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-navy text-white text-xs font-bold rounded-lg shadow-sm"
                      >
                        <Plus className="w-3.5 h-3.5 text-emerald-success" />
                        <span>Vincular Broker</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Tabbed View for Positions and Recent Orders */}
            <div className="lg:col-span-2 bg-white border border-slate-subtle rounded-2xl p-6 shadow-card-subtle space-y-5 flex flex-col">
              {/* Tabs Switcher Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-subtle pb-4">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveTab("positions")}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                      activeTab === "positions"
                        ? "bg-navy text-white shadow-navy-glow"
                        : "bg-slate-canvas text-navy hover:bg-slate-100 border border-slate-subtle"
                    }`}
                  >
                    <span>Posiciones Abiertas</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-mono">
                      {positions.length}
                    </span>
                  </button>

                  <button
                    onClick={() => setActiveTab("orders")}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                      activeTab === "orders"
                        ? "bg-navy text-white shadow-navy-glow"
                        : "bg-slate-canvas text-navy hover:bg-slate-100 border border-slate-subtle"
                    }`}
                  >
                    <span>Órdenes & Fills Recientes</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-mono">
                      {ordersTotal}
                    </span>
                  </button>

                  <button
                    onClick={() => setActiveTab("contributions")}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                      activeTab === "contributions"
                        ? "bg-navy text-white shadow-navy-glow"
                        : "bg-slate-canvas text-navy hover:bg-slate-100 border border-slate-subtle"
                    }`}
                  >
                    <span>Aportes</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-mono">
                      {contribTotal}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => loadPortfolioDetails(activePort.id)}
                    className="p-2 bg-slate-canvas hover:bg-slate-100 rounded-xl border border-slate-subtle text-slate-muted hover:text-navy transition-all"
                    title="Actualizar datos"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <Link
                    href="/orders"
                    className="text-xs font-bold text-tech-blue hover:underline flex items-center gap-1"
                  >
                    <span>Auditoría Completa</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* Tab 1: Positions Table */}
              {activeTab === "positions" && (
                <div className="flex-1 flex flex-col space-y-4">
                  {positionsSummary && positions.length > 0 && (
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
                      {[
                        { label: "Exposición bruta", value: fmtUsd(positionsSummary.gross_exposure) },
                        { label: "Capital propio", value: fmtUsd(positionsSummary.own_capital_invested) },
                        {
                          label: "Financiado (margen)",
                          value: fmtUsd(positionsSummary.financed),
                          tone: positionsSummary.financed > 0 ? "text-amber-700" : undefined,
                        },
                        {
                          label: "Apalancamiento",
                          value: positionsSummary.leverage != null ? `${Number(positionsSummary.leverage).toFixed(2)}x` : "—",
                          tone: positionsSummary.leverage > 1 ? "text-amber-700" : undefined,
                        },
                        {
                          label: "PnL no realizado",
                          value: fmtUsd(positionsSummary.unrealized_pnl),
                          tone: positionsSummary.unrealized_pnl >= 0 ? "text-emerald-700" : "text-red-700",
                        },
                      ].map((k) => (
                        <div key={k.label} className="bg-slate-canvas rounded-xl p-3 border border-slate-subtle">
                          <div className="text-[10px] uppercase tracking-wider font-bold text-slate-muted">{k.label}</div>
                          <div className={`font-bold font-mono mt-0.5 ${k.tone || "text-navy"}`}>{k.value}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {positions.length > 0 ? (
                    <div className="overflow-auto flex-1 basis-0 min-h-[360px] rounded-lg border border-slate-subtle">
                      <table className="w-full text-left text-xs text-navy">
                        <thead className="sticky top-0 z-10 bg-slate-canvas text-slate-muted uppercase font-bold text-[10px] tracking-wider shadow-[0_1px_0_0_#EAECF0]">
                          <tr>
                            <th className="p-3 rounded-l-lg">Activo</th>
                            <th className="p-3">Estrategia</th>
                            <th className="p-3 text-right">Cantidad</th>
                            <th className="p-3 text-right">Precio Medio</th>
                            <th className="p-3 text-right">Precio Actual</th>
                            <th className="p-3 text-right">Valor</th>
                            <th className="p-3 text-right" title="Valor de la posición / capital actual del portafolio">% Port.</th>
                            <th className="p-3 text-right">PnL No Realizado</th>
                            <th className="p-3 text-right rounded-r-lg" title="Exposición de la manga / capital asignado a la manga">
                              Apalanc.
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-subtle">
                          {[...positions]
                            .sort((a, b) => Number(b.market_value || 0) - Number(a.market_value || 0))
                            .map((p, idx) => {
                            const up = p.unrealized_pnl >= 0;
                            const equity = Number(activePort.current_value ?? 0);
                            const weight = equity > 0 ? (Number(p.market_value || 0) / equity) * 100 : null;
                            return (
                              <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                <td className="p-3 font-bold text-navy">{p.instrument}</td>
                                <td className="p-3 text-slate-muted">
                                  {p.is_cash_sweep ? <span className="font-bold text-sky-700">Cash sweep ({p.instrument})</span> : p.strategy}
                                </td>
                                <td className="p-3 font-mono font-semibold text-right">{Number(p.qty).toLocaleString("en-US", { maximumFractionDigits: 4 })}</td>
                                <td className="p-3 font-mono text-slate-muted text-right">{fmtUsd(p.avg_cost)}</td>
                                <td
                                  className="p-3 font-mono text-right"
                                  title={p.price_as_of ? `Precio a ${new Date(p.price_as_of).toLocaleString("es-ES")}` : undefined}
                                >
                                  {fmtUsd(p.last_price)}
                                </td>
                                <td className="p-3 font-mono text-right">{fmtUsd(p.market_value)}</td>
                                <td className="p-3 font-mono font-semibold text-right">{weight != null ? `${weight.toFixed(1)}%` : "—"}</td>
                                <td className={`p-3 font-mono font-bold text-right ${up ? "text-emerald-700" : "text-red-700"}`}>
                                  <div>{fmtUsd(p.unrealized_pnl)}</div>
                                  <div className="text-[10px] font-semibold">
                                    {up ? "+" : ""}
                                    {Number(p.unrealized_pnl_pct).toFixed(2)}%
                                  </div>
                                </td>
                                <td
                                  className="p-3 font-mono text-right"
                                  title={`Propio: ${fmtUsd(p.own_capital)} · Financiado: ${fmtUsd(p.financed)}`}
                                >
                                  <div className={p.sleeve_leverage > 1 ? "font-bold text-amber-700" : "text-navy"}>
                                    {p.sleeve_leverage != null ? `${Number(p.sleeve_leverage).toFixed(2)}x` : "—"}
                                  </div>
                                  {p.financed > 0 && <div className="text-[10px] text-slate-muted">{fmtUsd(p.financed)} fin.</div>}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-10 text-center text-xs text-slate-muted bg-slate-canvas rounded-xl border border-dashed border-slate-subtle space-y-2">
                      <p className="font-semibold text-navy">No hay posiciones abiertas actualmente</p>
                      <p>Se generarán automáticamente cuando las estrategias emitan señales de compra en la ventana de mercado (15:35 - 15:48 ET).</p>
                    </div>
                  )}
                  {cashSweep?.enabled && (
                    <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-navy">Cash sweep ({cashSweep.symbol})</span>
                        <span className="text-[10px] text-slate-muted">
                          Efectivo libre invertido en letras del Tesoro{cashSweep.since ? ` · desde ${cashSweep.since}` : ""}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                        {[
                          { label: "Saldo actual", value: fmtUsd(cashSweep.current_balance) },
                          { label: "Saldo promedio", value: fmtUsd(cashSweep.average_balance) },
                          {
                            label: "Rendimiento acumulado",
                            value: fmtUsd(cashSweep.cumulative_pnl_usd),
                            tone: cashSweep.cumulative_pnl_usd >= 0 ? "text-emerald-700" : "text-red-700",
                          },
                          {
                            label: "Rendimiento anualizado",
                            value: cashSweep.annualized_return_pct != null ? `${Number(cashSweep.annualized_return_pct).toFixed(2)}%` : "—",
                          },
                          {
                            label: "Contribución al portafolio",
                            value: cashSweep.contribution_bps != null ? `${Number(cashSweep.contribution_bps).toFixed(1)} pb` : "—",
                          },
                        ].map((k: any) => (
                          <div key={k.label} className="bg-white rounded-lg p-2.5 border border-sky-100">
                            <div className="text-[10px] uppercase tracking-wider font-bold text-slate-muted">{k.label}</div>
                            <div className={`font-bold font-mono mt-0.5 ${k.tone || "text-navy"}`}>{k.value}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Aportes a la cuenta (capital inicial + depósitos y retiros) */}
              {activeTab === "contributions" && (
                <div className="flex-1 flex flex-col">
                  {contributions.length > 0 ? (
                    <div className="overflow-auto flex-1 basis-0 min-h-[360px] rounded-lg border border-slate-subtle">
                      <table className="w-full text-left text-xs text-navy">
                        <thead className="sticky top-0 z-10 bg-slate-canvas text-slate-muted uppercase font-bold text-[10px] tracking-wider shadow-[0_1px_0_0_#EAECF0]">
                          <tr>
                            <th className="p-3 rounded-l-lg">Fecha</th>
                            <th className="p-3">Tipo</th>
                            <th className="p-3">Referencia</th>
                            <th className="p-3 text-right rounded-r-lg">Monto</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-subtle">
                          {contributions.map((c) => (
                            <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                              <td className="p-3 font-mono text-slate-muted text-[11px] whitespace-nowrap">
                                {new Date(`${c.date}T12:00:00`).toLocaleDateString("es-ES", {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                })}
                              </td>
                              <td className="p-3 font-bold">
                                <span
                                  className={
                                    c.type === "withdrawal" ? "text-amber-700" : c.type === "initial" ? "text-tech-blue" : "text-emerald-700"
                                  }
                                >
                                  {c.type === "initial" ? "Capital inicial" : c.type === "withdrawal" ? "Retiro" : "Depósito"}
                                </span>
                              </td>
                              <td className="p-3 text-slate-muted font-mono text-[11px]">{c.type === "initial" ? "—" : c.reference || "—"}</td>
                              <td className={`p-3 font-mono font-bold text-right ${c.amount >= 0 ? "text-emerald-700" : "text-amber-700"}`}>
                                {c.amount >= 0 ? "+" : ""}
                                {fmtUsd(c.amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="sticky bottom-0 bg-white border-t-2 border-slate-subtle shadow-[0_-1px_0_0_#EAECF0]">
                            <td colSpan={3} className="p-3 font-bold uppercase text-[10px] tracking-wider text-slate-muted">
                              Total aportado
                            </td>
                            <td className="p-3 font-mono font-bold text-right text-navy">{fmtUsd(contribSum)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  ) : (
                    <div className="p-10 text-center text-xs text-slate-muted bg-slate-canvas rounded-xl border border-dashed border-slate-subtle">
                      <p className="font-semibold text-navy">No hay aportes registrados</p>
                    </div>
                  )}
                  <Pager page={contribPage} total={contribTotal} onChange={(pg) => loadContributions(activePort.id, pg)} />
                </div>
              )}

              {/* Tab 2: Recent Orders Table (Live Data from API) */}
              {activeTab === "orders" && (
                <div className="flex-1 flex flex-col">
                  {recentOrders.length > 0 ? (
                    <div className="overflow-auto flex-1 basis-0 min-h-[360px] rounded-lg border border-slate-subtle">
                      <table className="w-full text-left text-xs text-navy">
                        <thead className="sticky top-0 z-10 bg-slate-canvas text-slate-muted uppercase font-bold text-[10px] tracking-wider shadow-[0_1px_0_0_#EAECF0]">
                          <tr>
                            <th className="p-3 rounded-l-lg">Fecha</th>
                            <th className="p-3">Activo</th>
                            <th className="p-3">Lado</th>
                            <th className="p-3 text-right">Cantidad</th>
                            <th className="p-3 text-right">Precio Ejec.</th>
                            <th className="p-3">Fuente</th>
                            <th className="p-3 rounded-r-lg">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-subtle">
                          {recentOrders.map((o) => (
                            <tr key={o.id} className="hover:bg-slate-50 transition-colors">
                              <td className="p-3 font-mono text-slate-muted text-[11px] whitespace-nowrap">
                                {new Date(o.filled_at || o.created_at).toLocaleString("es-ES", {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "2-digit",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </td>
                              <td className="p-3 font-bold text-navy">{o.instrument}</td>
                              <td className="p-3 font-bold uppercase">
                                <span className={o.side?.toLowerCase() === "buy" ? "text-emerald-700" : "text-amber-700"}>
                                  {o.side}
                                </span>
                              </td>
                              <td className="p-3 font-mono text-right">{Number(o.qty).toLocaleString("en-US", { maximumFractionDigits: 4 })}</td>
                              <td className="p-3 font-mono text-right">{o.fill_price ? fmtUsd(o.fill_price) : "—"}</td>
                              <td className="p-3 text-slate-muted capitalize">{o.source || "MOC"}</td>
                              <td className="p-3">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  {o.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-10 text-center text-xs text-slate-muted bg-slate-canvas rounded-xl border border-dashed border-slate-subtle space-y-2">
                      <p className="font-semibold text-navy">No hay órdenes recientes registradas</p>
                      <p>Las órdenes enviadas a brokers o notificadas a Telegram se auditarán aquí en tiempo real.</p>
                      <div className="pt-2">
                        <Link
                          href="/orders"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-navy text-white text-xs font-bold rounded-xl shadow-sm"
                        >
                          <History className="w-3.5 h-3.5 text-tech-blue" />
                          <span>Ir al Historial Completo</span>
                        </Link>
                      </div>
                    </div>
                  )}
                  <Pager page={ordersPage} total={ordersTotal} onChange={(pg) => loadOrders(activePort.id, pg)} />
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Create Portfolio Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-navy/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white border border-slate-subtle p-6 rounded-2xl max-w-md w-full shadow-card-hover space-y-4">
            <h2 className="font-heading font-bold text-lg text-navy">Crear Nuevo Portafolio</h2>

            {createError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreatePortfolio} className="space-y-4">
              <div>
                <label className="text-xs text-navy font-bold block mb-1">Nombre del Portafolio</label>
                <input
                  type="text"
                  required
                  value={newPortName}
                  onChange={(e) => setNewPortName(e.target.value)}
                  placeholder="ej. Portafolio Alpha Tech"
                  className="w-full bg-slate-canvas border border-slate-subtle text-navy rounded-xl p-3 text-xs font-medium focus:outline-none focus:border-tech-blue focus:ring-2 focus:ring-tech-blue/10"
                />
              </div>

              <div>
                <label className="text-xs text-navy font-bold block mb-1">Tipo de Portafolio</label>
                <select
                  value={newPortKind}
                  onChange={(e) => setNewPortKind(e.target.value)}
                  className="w-full bg-slate-canvas border border-slate-subtle text-navy rounded-xl p-3 text-xs font-medium focus:outline-none focus:border-tech-blue focus:ring-2 focus:ring-tech-blue/10"
                >
                  <option value="paper">Paper (Simulado sin broker - Máx 3)</option>
                  <option value="live">Live (Dinero real / Brokers - Máx 1)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-muted rounded-xl text-xs font-bold border border-slate-subtle transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-navy hover:bg-navy-hover text-white font-bold rounded-xl text-xs shadow-navy-glow transition-all"
                >
                  Crear Portafolio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Gestionar / Vincular Conexión a Broker (Full-featured with Ping & Sync) */}
      {activeModalPort && (
        <div className="fixed inset-0 bg-navy/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 z-[100] animate-fade-in">
          <div className="bg-white border border-slate-subtle rounded-2xl max-w-lg w-full max-h-[88vh] shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-subtle flex justify-between items-start flex-shrink-0 bg-white">
              <div>
                <h2 className="font-heading font-extrabold text-lg text-navy flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-tech-blue" />
                  <span>
                    {activeModalPort.broker_accounts?.length > 0 && !isEditingCredentials
                      ? "Gestión de Conexión a Broker"
                      : "Vincular Cuenta de Broker"}
                  </span>
                </h2>
                <p className="text-xs text-slate-muted mt-0.5">
                  Portafolio: <strong>{activeModalPort.name}</strong> ({activeModalPort.kind.toUpperCase()})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalPort(null)}
                className="text-slate-muted hover:text-navy text-sm font-bold p-1 rounded-lg hover:bg-slate-100 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain">
              {brokerError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2 animate-fade-in">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <span>{brokerError}</span>
                </div>
              )}

              {modalSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl flex items-center gap-2 animate-fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-success flex-shrink-0" />
                  <span>{modalSuccessMsg}</span>
                </div>
              )}

            {/* If broker is connected and NOT in edit mode -> Show current status & sync & options */}
            {activeModalPort.broker_accounts?.length > 0 && !isEditingCredentials ? (
              <div className="space-y-4">
                {activeModalPort.broker_accounts.map((acc: any) => (
                  <div key={acc.id} className="p-4 bg-slate-canvas rounded-xl border border-slate-subtle space-y-3">
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-bold text-navy text-sm flex items-center gap-2">
                          <span>{acc.display_name}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-white text-navy border border-slate-200">
                            {acc.environment?.toUpperCase()}
                          </span>
                        </div>
                        <span className="text-xs text-slate-muted font-mono">
                          {acc.broker_label} · ID: {acc.external_account_id || "N/A"}
                        </span>
                      </div>

                      {acc.order_policy?.health?.ok === false ? (
                        <div className="flex items-center gap-1.5 text-red-700 font-bold bg-red-50 px-2.5 py-1 rounded-lg border border-red-200 text-xs">
                          <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                          <span>No operable</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-success" />
                          <span>Activo</span>
                        </div>
                      )}
                    </div>

                    {acc.order_policy?.health?.ok === false && (
                      <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl space-y-2">
                        <div className="font-bold">El broker no deja operar este portafolio (hoy no se rebalancea)</div>
                        <div>{acc.order_policy.health.action}</div>
                        <div className="text-[10px] font-mono opacity-80">{acc.order_policy.health.error}</div>
                        {["invalid_key", "wrong_account", "no_credentials"].includes(acc.order_policy.health.problem) && (
                          <button
                            type="button"
                            onClick={() => setIsEditingCredentials(true)}
                            className="py-1.5 px-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg"
                          >
                            Rotar API key
                          </button>
                        )}
                      </div>
                    )}

                    {/* Capital Overview */}
                    <div className="p-3 bg-white rounded-xl border border-slate-200 grid grid-cols-2 gap-2 text-xs font-mono">
                      <div>
                        <span className="text-[10px] text-slate-muted uppercase block">Capital Gestionado</span>
                        <span className="font-bold text-base text-navy">
                          ${Number(acc.managed_capital || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-muted uppercase block">Buying Power</span>
                        <span className="font-bold text-base text-tech-blue">
                          ${Number(acc.order_policy?.buying_power || acc.managed_capital || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-muted uppercase block">Cash Disponible</span>
                        <span className="font-bold text-slate-700">
                          ${Number(acc.order_policy?.cash || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-muted uppercase block">Moneda</span>
                        <span className="font-bold text-slate-700">{acc.order_policy?.currency || "USD"}</span>
                      </div>
                    </div>
                  </div>
                ))}

                {/* Desvincular con posiciones abiertas: cerrar ahora (en horario) o mantenerlas */}
                {disconnectPreview && (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-3">
                    <div className="font-bold text-sm">Hay posiciones abiertas en esta cuenta</div>
                    <ul className="font-mono space-y-0.5">
                      {disconnectPreview.open_positions.map((p: any) => (
                        <li key={p.instrument}>• {p.instrument}: {Number(p.qty)}</li>
                      ))}
                    </ul>
                    {disconnectPreview.can_close_now ? (
                      <p>
                        El mercado está abierto. ¿Quieres que la app envíe ahora las órdenes para cerrar todas estas
                        posiciones antes de desvincular? Si las mantienes, seguirán abiertas en el broker y la app
                        dejará de gestionarlas.
                      </p>
                    ) : (
                      <p>
                        {disconnectPreview.close_unavailable_reason} No se pueden cerrar desde la app ahora. Si
                        desvinculas, estas posiciones seguirán abiertas: ciérralas directamente en tu broker si no
                        deseas mantenerlas.
                      </p>
                    )}
                    <div className="flex flex-col gap-2">
                      {disconnectPreview.can_close_now && (
                        <button
                          type="button"
                          disabled={disconnectingBroker}
                          onClick={() => confirmDisconnectBroker(activeModalPort.id, true)}
                          className="py-2 px-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg disabled:opacity-50"
                        >
                          Cerrar todas las posiciones y desvincular
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={disconnectingBroker}
                        onClick={() => confirmDisconnectBroker(activeModalPort.id, false)}
                        className="py-2 px-3 bg-white hover:bg-amber-100 text-amber-900 font-bold rounded-lg border border-amber-300 disabled:opacity-50"
                      >
                        {disconnectPreview.can_close_now ? "Desvincular y mantener las posiciones" : "Desvincular de todos modos"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDisconnectPreview(null)}
                        className="py-1.5 text-slate-muted hover:text-navy font-bold"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                {/* Action Buttons in Connected State */}
                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleSyncBroker(activeModalPort.id)}
                    disabled={syncingBroker}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-navy hover:bg-navy-hover text-white text-xs font-bold rounded-xl shadow-navy-glow transition-all disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingBroker ? "animate-spin" : ""}`} />
                    <span>{syncingBroker ? "Sincronizando con Alpaca..." : "Sincronizar Capital y Balance Ahora"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsEditingCredentials(true)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-navy text-xs font-bold rounded-xl border border-slate-subtle transition-all"
                  >
                    <Key className="w-3.5 h-3.5 text-tech-blue" />
                    <span>Actualizar / Cambiar Credenciales API</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDisconnectBroker(activeModalPort.id)}
                    disabled={disconnectingBroker}
                    className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold rounded-xl border border-red-200 transition-all disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-600" />
                    <span>{disconnectingBroker ? "Desvinculando..." : "Desvincular Broker (pausa el portafolio)"}</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Add or Edit Credentials Form */
              <form onSubmit={(e) => handleAddOrUpdateBroker(e, activeModalPort.id)} className="space-y-4">
                {activeModalPort.broker_accounts?.length > 0 && (
                  <div className="flex justify-between items-center pb-2 border-b border-slate-subtle">
                    <span className="text-xs text-slate-muted">Modo edición de credenciales</span>
                    <button
                      type="button"
                      onClick={() => setIsEditingCredentials(false)}
                      className="text-xs font-bold text-tech-blue hover:underline"
                    >
                      ← Volver a Estado de Cuenta
                    </button>
                  </div>
                )}

                {/* Broker Provider Selection */}
                <div>
                  <label className="text-xs text-navy font-bold block mb-1">1. Broker / Plataforma</label>
                  <select
                    value={brokerLabel}
                    onChange={(e) => {
                      setBrokerLabel(e.target.value);
                      if (e.target.value === "Alpaca") {
                        setProvider("alpaca");
                        setExecutionMode("auto");
                      } else {
                        setProvider("manual");
                        setExecutionMode("manual");
                      }
                    }}
                    className="w-full bg-slate-canvas border border-slate-subtle text-navy rounded-xl p-3 text-xs font-semibold focus:outline-none focus:border-tech-blue"
                  >
                    <option value="Alpaca">Alpaca Markets (API Automatizada)</option>
                    <option value="eToro">eToro (Manual / Alertas Telegram)</option>
                    <option value="Interactive Brokers">Interactive Brokers (Manual / Fase 1)</option>
                  </select>
                </div>

                {/* Environment & Descriptive Name */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-navy font-bold block mb-1">Nombre Descriptivo</label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="ej. Alpaca Paper Principal"
                      className="w-full bg-slate-canvas border border-slate-subtle text-navy rounded-xl p-2.5 text-xs font-medium focus:outline-none focus:border-tech-blue"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-navy font-bold block mb-1">Entorno</label>
                    <select
                      value={brokerEnv}
                      onChange={(e) => setBrokerEnv(e.target.value)}
                      className="w-full bg-slate-canvas border border-slate-subtle text-navy rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:border-tech-blue"
                    >
                      {activeModalPort.kind === "paper" ? (
                        <option value="paper">Paper / Sandbox (paper-api.alpaca.markets)</option>
                      ) : (
                        <option value="live">Live Trading (Dinero Real)</option>
                      )}
                    </select>
                  </div>
                </div>

                {/* Alpaca API Credentials Input Section */}
                {provider === "alpaca" && (
                  <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-subtle">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-navy flex items-center gap-1.5">
                        <Key className="w-3.5 h-3.5 text-tech-blue" />
                        Credenciales API de Alpaca
                      </span>
                      <a
                        href="https://app.alpaca.markets"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-tech-blue hover:underline font-bold flex items-center gap-1"
                      >
                        <span>Dashboard Alpaca</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <div>
                      <label className="text-[11px] text-navy font-bold block mb-0.5">
                        API Key ID (ej. PK...)
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="PK..."
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        className="w-full bg-white border border-slate-subtle text-navy rounded-lg p-2 text-xs font-mono font-bold focus:outline-none focus:border-tech-blue"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-navy font-bold block mb-0.5">
                        Secret Key
                      </label>
                      <input
                        type="password"
                        required
                        placeholder="••••••••••••••••••••••••••••••••"
                        value={secretKey}
                        onChange={(e) => setSecretKey(e.target.value)}
                        className="w-full bg-white border border-slate-subtle text-navy rounded-lg p-2 text-xs font-mono focus:outline-none focus:border-tech-blue"
                      />
                    </div>

                    {/* Ping Test Button */}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={handleTestPing}
                        disabled={testingPing || !apiKey || !secretKey}
                        className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-white hover:bg-slate-100 text-navy font-bold text-xs rounded-lg border border-slate-300 transition-all disabled:opacity-50"
                      >
                        {testingPing ? (
                          <>
                            <div className="w-3 h-3 border-2 border-slate-400 border-t-tech-blue rounded-full animate-spin" />
                            <span>Verificando conexión con Alpaca...</span>
                          </>
                        ) : (
                          <>
                            <Zap className="w-3.5 h-3.5 text-amber-500" />
                            <span>Probar Conexión (Ping Alpaca)</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Ping Success Banner with Available Capital Notice */}
                    {pingResult && (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 space-y-1.5 animate-fade-in">
                        <div className="font-bold flex items-center gap-1.5 text-emerald-700">
                          <CheckCircle2 className="w-4 h-4 text-emerald-success" />
                          <span>¡Conexión exitosa! Cuenta Alpaca ({pingResult.status?.toUpperCase()})</span>
                        </div>
                        <p className="text-[11px] text-emerald-900 font-semibold">
                          Esta cuenta tiene disponible{" "}
                          <span className="font-black text-navy font-mono">
                            ${Number(pingResult.portfolio_value || pingResult.cash || 0).toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                            })}{" "}
                            {pingResult.currency}
                          </span>{" "}
                          de capital (Buying Power: ${Number(pingResult.buying_power || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}).
                        </p>
                        <div className="text-[10px] font-mono text-slate-600 pt-1 border-t border-emerald-200/60 flex justify-between">
                          <span>Cuenta #{pingResult.account_number || pingResult.account_id?.slice(0, 8)}</span>
                          <span>Cash: ${Number(pingResult.cash || 0).toLocaleString("en-US")}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-subtle">
                  <button
                    type="button"
                    onClick={() => setActiveModalPort(null)}
                    className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-muted rounded-xl text-xs font-bold border border-slate-subtle transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-navy hover:bg-navy-hover text-white font-bold rounded-xl text-xs shadow-navy-glow transition-all"
                  >
                    Guardar y Conectar Broker
                  </button>
                </div>
              </form>
            )}
            </div>
          </div>
        </div>
      )}

      {selectedAlloc && detailStrat && (
        <div
          className="fixed inset-0 bg-navy/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 z-[100] animate-fade-in"
          onClick={() => setSelectedAlloc(null)}
        >
          <div
            className="bg-white border border-slate-subtle rounded-2xl max-w-2xl w-full max-h-[88vh] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-subtle flex justify-between items-start flex-shrink-0 bg-white">
              <div>
                <h2 className="font-heading font-extrabold text-lg text-navy flex items-center gap-2">
                  <Layers className="w-5 h-5 text-tech-blue" />
                  <span>{detailStrat.name}</span>
                  {detailLive && (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-tech-blue/10 text-tech-blue border border-tech-blue/20">
                      v{detailLive.version}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-muted font-mono mt-0.5">{detailStrat.slug}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAlloc(null)}
                className="text-slate-muted hover:text-navy text-sm font-bold p-1 rounded-lg hover:bg-slate-100 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 overscroll-contain">
              {/* Resumen */}
              <section className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-canvas rounded-xl p-3 border border-slate-subtle">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-slate-muted">Tipo</div>
                  <div className="font-bold text-navy mt-0.5">{detailBotType?.name || detailStrat.kind}</div>
                  {detailBotType?.category && <div className="text-slate-muted mt-0.5">{detailBotType.category}</div>}
                </div>
                <div className="bg-slate-canvas rounded-xl p-3 border border-slate-subtle">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-slate-muted">Peso asignado</div>
                  <div className="font-bold font-mono text-emerald-700 mt-0.5">
                    {(parseFloat(selectedAlloc.target_weight) * 100).toFixed(0)}%
                  </div>
                </div>
                <div className="bg-slate-canvas rounded-xl p-3 border border-slate-subtle">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-slate-muted">Familia / Timeframe</div>
                  <div className="font-bold text-navy mt-0.5">
                    {detailStrat.family} · <span className="font-mono">{detailStrat.timeframe}</span>
                  </div>
                </div>
                <div className="bg-slate-canvas rounded-xl p-3 border border-slate-subtle">
                  <div className="text-[10px] uppercase tracking-wider font-bold text-slate-muted">Estado</div>
                  <div className={`font-bold mt-0.5 ${detailStrat.is_active ? "text-emerald-700" : "text-red-700"}`}>
                    {detailStrat.is_active ? "ACTIVA" : "PAUSADA"}
                  </div>
                </div>
              </section>

              {/* Señal actual */}
              <section className="space-y-2">
                <h3 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
                  <Activity className="w-4 h-4 text-tech-blue" />
                  Señal actual
                </h3>
                {detailCurrentSignals.length > 0 ? (
                  <div className="space-y-2">
                    {detailCurrentSignals.map((sig: any, idx: number) => {
                      const isLong = sig.direction === "LONG";
                      const isShort = sig.direction === "SHORT";
                      return (
                        <div key={idx} className="flex items-center justify-between gap-2 bg-slate-canvas rounded-xl p-3 border border-slate-subtle text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-navy">{sig.symbol}</span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold border ${
                                isLong
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : isShort
                                    ? "bg-red-50 text-red-700 border-red-200"
                                    : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              {isLong ? <TrendingUp className="w-3 h-3" /> : isShort ? <TrendingDown className="w-3 h-3" /> : null}
                              {sig.direction}
                            </span>
                          </div>
                          <div className="text-right text-slate-muted">
                            <div className="font-mono font-bold text-navy">{(sig.target_exposure * 100).toFixed(0)}% exposición</div>
                            {sig.as_of && <div>{new Date(sig.as_of).toLocaleString("es-ES")}</div>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-muted bg-slate-canvas rounded-xl p-3 border border-slate-subtle">Sin señal calculada todavía.</p>
                )}
              </section>

              {/* Activos */}
              <section className="space-y-2">
                <h3 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-tech-blue" />
                  Activos operados
                </h3>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-mono font-bold">
                  {detailTraded.length > 0 ? (
                    detailTraded.map((i: any, idx: number) => (
                      <span key={idx} className="bg-tech-blue/10 text-tech-blue px-2 py-0.5 rounded border border-tech-blue/20">
                        {i.symbol}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs italic text-slate-400 font-sans">Sin activos operados</span>
                  )}
                  {detailSignalSource.map((i: any, idx: number) => (
                    <span key={`sig-${idx}`} className="bg-amber-50 text-amber-800 px-2 py-0.5 rounded border border-amber-200">
                      Señal: {i.symbol}
                    </span>
                  ))}
                </div>
              </section>

              {/* Apalancamiento y regímenes */}
              <section className="space-y-2">
                <h3 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
                  <Zap className="w-4 h-4 text-tech-blue" />
                  Apalancamiento y régimen
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-canvas rounded-xl p-3 border border-slate-subtle">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-slate-muted">Apalancamiento máximo</div>
                    <div className="font-bold font-mono text-navy mt-0.5">
                      {detailParams.max_leverage ?? detailParams.leverage ?? 1}x
                    </div>
                    <div className="text-slate-muted mt-0.5">Base: {detailParams.leverage ?? 1}x</div>
                  </div>
                  <div className="bg-slate-canvas rounded-xl p-3 border border-slate-subtle">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-slate-muted">Política de apalancamiento</div>
                    <div className={`font-bold mt-0.5 ${detailPolicy?.type && detailPolicy.type !== "fixed" ? "text-emerald-700" : "text-slate-600"}`}>
                      {POLICY_LABELS[detailPolicy?.type || "fixed"] || detailPolicy?.type}
                    </div>
                    <div className="text-slate-muted mt-0.5">{POLICY_HINTS[detailPolicy?.type || "fixed"] || ""}</div>
                  </div>
                  {detailPolicy?.type === "layered" && (
                    <div className="bg-slate-canvas rounded-xl p-3 border border-slate-subtle col-span-2">
                      <div className="text-[10px] uppercase tracking-wider font-bold text-slate-muted">Capas activas</div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {[...(detailPolicy.scalers || []), ...(detailPolicy.caps || []), ...(detailPolicy.label_policies || [])].map((l: any, i: number) => (
                          <span key={i} className="text-[10px] font-mono px-1.5 py-0.5 bg-white border border-slate-subtle rounded text-slate-700">
                            {l.key}
                          </span>
                        ))}
                      </div>
                      {detailLayerInfo ? (
                        <div className="text-slate-muted mt-1.5 space-y-0.5">
                          <div>
                            Apalancamiento hoy: <span className="font-mono font-bold text-navy">{Number(detailLayerInfo.applied_leverage ?? detailLayerInfo.L ?? 1).toFixed(2)}x</span>
                            {" · "}objetivo sin topes: <span className="font-mono font-bold text-navy">{Number(detailLayerInfo.L_raw ?? 0).toFixed(2)}x</span>
                            {" · "}capa que limita: <span className="font-mono font-bold text-navy">{detailLayerInfo.active_layer}</span>
                          </div>
                          {Object.entries({ ...(detailLayerInfo.scalers || {}), ...(detailLayerInfo.caps || {}) }).map(([k, v]: any) => (
                            <div key={k} className="font-mono text-[11px]">{k}: {Number(v).toFixed(2)}</div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-slate-muted mt-1">El detalle de capas se muestra cuando el bot tiene una posición abierta.</div>
                      )}
                    </div>
                  )}
                  {(detailPolicy?.type === "regime_pf" || detailRegime) && (
                    <div className="bg-slate-canvas rounded-xl p-3 border border-slate-subtle col-span-2">
                      <div className="text-[10px] uppercase tracking-wider font-bold text-slate-muted">Régimen actual (macro)</div>
                      <div className="font-bold font-mono text-navy mt-0.5">
                        {detailRegime?.macro?.label || "Sin datos todavía"}
                        {detailRegime?.macro?.date && (
                          <span className="font-sans font-normal text-slate-muted"> · {detailRegime.macro.date}</span>
                        )}
                      </div>
                      {detailRegimeInfo ? (
                        <div className="text-slate-muted mt-0.5">
                          PF del régimen: <span className="font-mono font-bold text-navy">{detailRegimeInfo.pf_regime != null ? Number(detailRegimeInfo.pf_regime).toFixed(2) : "–"}</span>
                          {" · "}trades en este régimen: <span className="font-mono font-bold text-navy">{detailRegimeInfo.n_trades_regime ?? 0}</span>
                          {detailRegimeInfo.source && detailRegimeInfo.source !== "regime_pf" && (
                            <span className="block">Pocos trades en este régimen (o sin régimen): se usa el apalancamiento base.</span>
                          )}
                        </div>
                      ) : (
                        <div className="text-slate-muted mt-0.5">El PF del régimen se muestra cuando el bot tiene una posición abierta.</div>
                      )}
                    </div>
                  )}
                </div>
              </section>

              {/* Configuración */}
              <section className="space-y-2">
                <h3 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
                  <Settings className="w-4 h-4 text-tech-blue" />
                  Configuración
                </h3>

                {detailParams.rebalance_frequency && (
                  <div className="text-xs text-slate-muted">
                    Rebalanceo: <span className="font-bold text-navy">{detailParams.rebalance_frequency}</span>
                  </div>
                )}

                {detailParams.metrics?.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-xs text-slate-muted">Métricas de ranking</div>
                    <div className="flex flex-wrap gap-1">
                      {detailParams.metrics.map((m: any, idx: number) => (
                        <span key={idx} className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-100 rounded text-slate-700">
                          {String(m.key || "").toUpperCase()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {detailParams.bot_type === "hold" && (
                  <div className="text-xs text-slate-muted">
                    {detailParams.is_cash ? "Reserva de cash" : "Posición fija"} ·{" "}
                    {detailParams.participates_in_rebalance === false ? "No participa en rebalanceo" : "Participa en rebalanceo"}
                  </div>
                )}

                {detailConfigs.map((cfg: any) => (
                  <div key={cfg.key} className="bg-slate-canvas rounded-xl p-3 border border-slate-subtle space-y-2">
                    <div>
                      <div className="text-xs font-bold text-navy">{cfg.title}</div>
                      {cfg.category && <div className="text-[10px] text-slate-muted">{cfg.category}</div>}
                      {cfg.description && <p className="text-[11px] text-slate-muted mt-1">{cfg.description}</p>}
                    </div>
                    {cfg.rows.length > 0 && (
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                        {cfg.rows.map((row: any, idx: number) => (
                          <div key={idx} className="contents">
                            <span className="text-slate-muted">{row.label}</span>
                            <span className="font-mono font-bold text-navy text-right">{row.value ?? "—"}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {detailConfigs.length === 0 && !detailParams.metrics?.length && detailParams.bot_type !== "hold" && (
                  <p className="text-xs text-slate-muted bg-slate-canvas rounded-xl p-3 border border-slate-subtle">Sin parámetros de estrategia configurados.</p>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
