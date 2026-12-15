"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Cpu,
  DollarSign,
  Loader2,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  X,
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import EquityHistoryChart from "@/components/EquityHistoryChart";
import ClientBrokerModal from "@/components/ClientBrokerModal";

const fmtUsd = (v: number | string | null | undefined) =>
  `$${Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ClientDashboard() {
  const [portfolios, setPortfolios] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [positions, setPositions] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [contributions, setContributions] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"positions" | "orders" | "contributions">("positions");

  // Create Portfolio Modal (ONLY Paper or Live automatic broker)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPortName, setNewPortName] = useState("");
  const [newPortKind, setNewPortKind] = useState<"paper" | "live">("paper");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Automatic Broker Modal
  const [showBrokerModal, setShowBrokerModal] = useState(false);
  const [togglingTrade, setTogglingTrade] = useState(false);

  const loadPortfolios = async (preferId?: number | null) => {
    setLoading(true);
    setError(null);
    try {
      const list = (await fetchApi("/portfolios/")) || [];
      setPortfolios(list);
      if (list.length > 0) {
        const target = preferId ?? selectedId;
        const found = list.find((p: any) => p.id === target) || list[0];
        setSelectedId(found.id);
      } else {
        setSelectedId(null);
      }
    } catch (e: any) {
      setError(e.message || "Error al cargar tus portafolios.");
    } finally {
      setLoading(false);
    }
  };

  const loadPortfolioDetails = async (pid: number) => {
    try {
      const [posRes, ordRes, conRes] = await Promise.all([
        fetchApi(`/portfolios/${pid}/positions/`).catch(() => ({ positions: [] })),
        fetchApi(`/portfolios/${pid}/orders/?page=1&page_size=20`).catch(() => ({ results: [] })),
        fetchApi(`/portfolios/${pid}/contributions/`).catch(() => ({ contributions: [] })),
      ]);
      setPositions(posRes?.positions || []);
      setOrders(ordRes?.results || ordRes || []);
      setContributions(conRes?.contributions || []);
    } catch {
      // ignore secondary errors
    }
  };

  useEffect(() => {
    loadPortfolios();
  }, []);

  useEffect(() => {
    if (selectedId) {
      loadPortfolioDetails(selectedId);
    }
  }, [selectedId]);

  const currentPortfolio = portfolios.find((p) => p.id === selectedId) || null;

  const handleCreatePortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPortName.trim()) {
      setCreateError("Escribe un nombre para tu portafolio.");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const created = await fetchApi("/portfolios/", {
        method: "POST",
        body: JSON.stringify({
          name: newPortName.trim(),
          kind: newPortKind,
        }),
      });
      setShowCreateModal(false);
      setNewPortName("");
      await loadPortfolios(created.id);
    } catch (err: any) {
      setCreateError(err.message || "No se pudo crear el portafolio.");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleTrading = async () => {
    if (!currentPortfolio) return;
    setTogglingTrade(true);
    setError(null);
    try {
      await fetchApi(`/portfolios/${currentPortfolio.id}/trading-state/`, {
        method: "POST",
        body: JSON.stringify({ trading_enabled: !currentPortfolio.trading_enabled }),
      });
      await loadPortfolios(currentPortfolio.id);
    } catch (e: any) {
      setError(e.message || "No se pudo cambiar el estado de operación.");
    } finally {
      setTogglingTrade(false);
    }
  };

  const handleToggleCashSweep = async (nextVal: boolean) => {
    if (!currentPortfolio) return;
    try {
      await fetchApi(`/portfolios/${currentPortfolio.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ cash_sweep_enabled: nextVal }),
      });
      await loadPortfolios(currentPortfolio.id);
    } catch (e: any) {
      setError(e.message || "No se pudo actualizar Cash Sweep.");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 animate-spin text-tech-blue" />
      </div>
    );
  }

  const activeBundles = (currentPortfolio?.bundle_allocations || []).filter(
    (b: any) => b.enabled && parseFloat(b.target_weight) > 0
  );
  const totalAssignedPct = activeBundles.reduce((s: number, b: any) => s + parseFloat(b.target_weight) * 100, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header + Portfolio Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-extrabold text-2xl text-navy">Mi Portafolio</h1>
          <p className="text-sm text-slate-muted">
            Sigue la evolución de tu capital y gestiona tus Motores Inteligentes de forma automática.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {portfolios.length > 0 && (
            <select
              value={selectedId ?? ""}
              onChange={(e) => setSelectedId(Number(e.target.value))}
              className="px-3.5 py-2 rounded-xl border border-slate-subtle bg-white text-xs font-bold text-navy shadow-card-subtle"
            >
              {portfolios.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.kind === "live" ? "Real (Broker)" : "Paper (Simulado)"}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => {
              setCreateError(null);
              setShowCreateModal(true);
            }}
            className="px-4 py-2 rounded-xl bg-navy text-white text-xs font-bold hover:bg-navy/90 flex items-center gap-1.5 shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Portafolio</span>
          </button>
        </div>
      </div>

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

      {/* Empty State: Onboarding */}
      {!currentPortfolio ? (
        <div className="bg-white rounded-2xl border border-slate-subtle p-12 text-center shadow-card-subtle space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-tech-blue/10 text-tech-blue flex items-center justify-center mx-auto">
            <Cpu className="w-6 h-6" />
          </div>
          <h2 className="font-heading font-extrabold text-xl text-navy">Comienza en 2 pasos simples</h2>
          <p className="text-sm text-slate-muted max-w-md mx-auto">
            1. Crea tu portafolio en modo simulado (Paper) o conectado a tu broker automático.
            <br />
            2. Elige tus <strong>Motores Inteligentes</strong> y deja que el sistema opere por ti.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-5 py-2.5 rounded-xl bg-navy text-white text-xs font-bold inline-flex items-center gap-2 shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Crear mi primer portafolio</span>
          </button>
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle">
              <div className="text-xs font-semibold text-slate-muted flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-tech-blue" />
                <span>Valor Total</span>
              </div>
              <div className="font-mono font-extrabold text-2xl text-navy mt-1.5">
                {fmtUsd(currentPortfolio.current_value)}
              </div>
              <div className="text-[11px] text-slate-muted mt-1">
                Capital inicial: {fmtUsd(currentPortfolio.initial_value)}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle">
              <div className="text-xs font-semibold text-slate-muted flex items-center gap-1.5">
                {Number(currentPortfolio.total_pnl) >= 0 ? (
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-success" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5 text-red-500" />
                )}
                <span>Ganancia / Pérdida</span>
              </div>
              <div
                className={`font-mono font-extrabold text-2xl mt-1.5 ${
                  Number(currentPortfolio.total_pnl) >= 0 ? "text-emerald-600" : "text-red-600"
                }`}
              >
                {Number(currentPortfolio.total_pnl) >= 0 ? "+" : ""}
                {fmtUsd(currentPortfolio.total_pnl)}
              </div>
              <div className="text-[11px] text-slate-muted mt-1">
                Rendimiento: <strong className="font-mono text-navy">{currentPortfolio.total_return_pct}%</strong>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-muted">Broker Automático</span>
                {currentPortfolio.primary_broker ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Conectado
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                    {currentPortfolio.kind === "live" ? "Sin conectar" : "Simulador"}
                  </span>
                )}
              </div>
              <div className="mt-2">
                <div className="font-bold text-sm text-navy truncate">
                  {currentPortfolio.primary_broker?.display_name ||
                    (currentPortfolio.kind === "live" ? "Conecta tu cuenta Alpaca" : "Paper Simulado")}
                </div>
                <button
                  onClick={() => setShowBrokerModal(true)}
                  className="mt-2 text-xs font-bold text-tech-blue hover:underline inline-flex items-center gap-1"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{currentPortfolio.primary_broker ? "Gestionar broker" : "Conectar broker"}</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-muted">Operación Automática</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    currentPortfolio.trading_enabled
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {currentPortfolio.trading_enabled ? "Activa" : "Pausada"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={handleToggleTrading}
                  disabled={togglingTrade}
                  className="px-3 py-1.5 rounded-lg border border-slate-subtle bg-slate-50 hover:bg-slate-100 text-xs font-bold text-navy inline-flex items-center gap-1.5"
                >
                  {currentPortfolio.trading_enabled ? (
                    <>
                      <Pause className="w-3.5 h-3.5 text-amber-600" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Activar</span>
                    </>
                  )}
                </button>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-navy cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(currentPortfolio.cash_sweep_enabled)}
                    onChange={(e) => handleToggleCashSweep(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Cash Sweep</span>
                </label>
              </div>
            </div>
          </div>

          {/* Equity Chart */}
          <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle">
            <EquityHistoryChart portfolioId={currentPortfolio.id} />
          </div>

          {/* Assigned Motores Inteligentes */}
          <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-heading font-extrabold text-lg text-navy flex items-center gap-2">
                  <Cpu className="w-5 h-5 text-tech-blue" />
                  <span>Mis Motores Inteligentes</span>
                </h2>
                <p className="text-xs text-slate-muted">
                  Capital asignado: <strong className="font-mono text-navy">{totalAssignedPct.toFixed(1)}%</strong> · Efectivo libre:{" "}
                  <strong className="font-mono text-navy">{Math.max(0, 100 - totalAssignedPct).toFixed(1)}%</strong>
                </p>
              </div>
              <Link
                href={`/allocations?portfolio=${currentPortfolio.id}`}
                className="px-4 py-2 rounded-xl bg-navy text-white text-xs font-bold hover:bg-navy/90 inline-flex items-center gap-1.5 self-start sm:self-auto"
              >
                <span>{activeBundles.length > 0 ? "Ajustar Motores Inteligentes" : "Elegir Motores Inteligentes"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {activeBundles.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-muted">
                Aún no has asignado ningún Motor Inteligente a este portafolio. Haz clic en{" "}
                <strong>Elegir Motores Inteligentes</strong> para empezar.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activeBundles.map((b: any) => (
                  <div key={b.id} className="p-4 rounded-xl bg-slate-50 border border-slate-subtle space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-heading font-bold text-sm text-navy">{b.bundle_name}</div>
                      <span className="px-2 py-0.5 rounded-lg bg-tech-blue/10 text-tech-blue font-mono font-bold text-xs">
                        {Math.round(parseFloat(b.target_weight) * 10000) / 100}%
                      </span>
                    </div>
                    <div className="text-xs text-slate-muted line-clamp-2">
                      {b.bundle_detail?.short_description || b.bundle_detail?.description || ""}
                    </div>
                    <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs">
                      <span className="text-slate-muted">Capital estimado</span>
                      <span className="font-mono font-bold text-navy">{fmtUsd(b.estimated_value)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Positions / Orders / Contributions Tabs (Caja negra: sin columna de bots) */}
          <div className="bg-white rounded-2xl border border-slate-subtle p-5 shadow-card-subtle space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              {[
                { key: "positions", label: `Posiciones (${positions.length})` },
                { key: "orders", label: `Órdenes (${orders.length})` },
                { key: "contributions", label: `Aportes (${contributions.length})` },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setActiveTab(t.key as any)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    activeTab === t.key ? "bg-navy text-white" : "text-slate-muted hover:bg-slate-50 hover:text-navy"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === "positions" && (
              <div className="overflow-x-auto">
                {positions.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-muted">
                    No hay posiciones abiertas actualmente.
                  </div>
                ) : (
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-muted border-b border-slate-100">
                        <th className="py-2 pr-3 font-semibold">Activo</th>
                        <th className="py-2 px-3 font-semibold text-right">Cantidad</th>
                        <th className="py-2 px-3 font-semibold text-right">Precio Prom.</th>
                        <th className="py-2 px-3 font-semibold text-right">Precio Actual</th>
                        <th className="py-2 px-3 font-semibold text-right">Valor</th>
                        <th className="py-2 pl-3 font-semibold text-right">PnL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {positions.map((pos: any) => (
                        <tr key={pos.symbol}>
                          <td className="py-2.5 pr-3 font-bold text-navy">
                            {pos.symbol}
                            {pos.is_cash_sweep && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px]">
                                Cash Sweep
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">{pos.qty}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{fmtUsd(pos.avg_cost)}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{fmtUsd(pos.price)}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-navy">
                            {fmtUsd(pos.market_value)}
                          </td>
                          <td
                            className={`py-2.5 pl-3 text-right font-mono font-bold ${
                              Number(pos.unrealized_pnl) >= 0 ? "text-emerald-600" : "text-red-600"
                            }`}
                          >
                            {Number(pos.unrealized_pnl) >= 0 ? "+" : ""}
                            {fmtUsd(pos.unrealized_pnl)} ({pos.unrealized_pnl_pct}%)
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeTab === "orders" && (
              <div className="overflow-x-auto">
                {orders.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-muted">Aún no hay órdenes ejecutadas.</div>
                ) : (
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-muted border-b border-slate-100">
                        <th className="py-2 pr-3 font-semibold">Activo</th>
                        <th className="py-2 px-3 font-semibold">Lado</th>
                        <th className="py-2 px-3 font-semibold text-right">Cantidad</th>
                        <th className="py-2 px-3 font-semibold text-right">Precio</th>
                        <th className="py-2 pl-3 font-semibold text-right">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orders.map((o: any) => (
                        <tr key={o.id}>
                          <td className="py-2.5 pr-3 font-bold text-navy">{o.instrument}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                o.side === "buy" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                              }`}
                            >
                              {o.side === "buy" ? "Compra" : "Venta"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">{o.qty}</td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            {o.fill_price ? fmtUsd(o.fill_price) : "—"}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-semibold text-slate-muted uppercase text-[11px]">
                            {o.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeTab === "contributions" && (
              <div className="overflow-x-auto">
                {contributions.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-muted">Sin movimientos registrados.</div>
                ) : (
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-muted border-b border-slate-100">
                        <th className="py-2 pr-3 font-semibold">Fecha</th>
                        <th className="py-2 px-3 font-semibold">Concepto</th>
                        <th className="py-2 pl-3 font-semibold text-right">Monto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {contributions.map((c: any) => (
                        <tr key={c.id}>
                          <td className="py-2.5 pr-3 font-mono text-slate-muted">{c.date}</td>
                          <td className="py-2.5 px-3 font-medium text-navy">{c.reference || c.type}</td>
                          <td className="py-2.5 pl-3 text-right font-mono font-bold text-navy">{fmtUsd(c.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* Create Portfolio Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePortfolio}
            className="bg-white rounded-2xl border border-slate-subtle shadow-2xl w-full max-w-md p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-extrabold text-lg text-navy">Nuevo Portafolio</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="text-slate-muted hover:text-navy">
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
                {createError}
              </div>
            )}

            <div>
              <label className="block font-bold text-navy mb-1">Nombre del portafolio</label>
              <input
                type="text"
                placeholder="Ej. Mi Inversión Principal"
                value={newPortName}
                onChange={(e) => setNewPortName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-subtle text-navy"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="block font-bold text-navy">Tipo de cuenta</label>
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-subtle cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="clientPortKind"
                  checked={newPortKind === "paper"}
                  onChange={() => setNewPortKind("paper")}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-bold text-navy">Paper (Simulado sin riesgo)</div>
                  <div className="text-[11px] text-slate-muted">
                    Prueba los Motores Inteligentes con capital virtual o con cuenta Alpaca Paper.
                  </div>
                </div>
              </label>
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-subtle cursor-pointer hover:bg-slate-50">
                <input
                  type="radio"
                  name="clientPortKind"
                  checked={newPortKind === "live"}
                  onChange={() => setNewPortKind("live")}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-bold text-navy flex items-center gap-1.5">
                    <span>Live (Dinero Real · Broker Automático)</span>
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <div className="text-[11px] text-slate-muted">
                    Conecta tu cuenta Alpaca para operar automáticamente en el mercado real.
                  </div>
                </div>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-subtle font-bold text-navy"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-5 py-2 rounded-xl bg-navy text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Crear Portafolio</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Automatic Broker Modal */}
      {showBrokerModal && currentPortfolio && (
        <ClientBrokerModal
          portfolio={currentPortfolio}
          onClose={() => setShowBrokerModal(false)}
          onUpdated={() => loadPortfolios(currentPortfolio.id)}
        />
      )}
    </div>
  );
}
