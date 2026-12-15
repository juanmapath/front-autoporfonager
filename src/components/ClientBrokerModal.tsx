"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Key,
  Loader2,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  X,
  Unplug,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

interface ClientBrokerModalProps {
  portfolio: any;
  onClose: () => void;
  onUpdated: () => Promise<void> | void;
}

export default function ClientBrokerModal({ portfolio, onClose, onUpdated }: ClientBrokerModalProps) {
  const [catalog, setCatalog] = useState<any[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [selectedProvider, setSelectedProvider] = useState<string>("alpaca");

  const [apiKey, setApiKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [testing, setTesting] = useState(false);
  const [testOk, setTestOk] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const primaryBroker = portfolio?.primary_broker || null;
  const env = portfolio?.kind === "live" ? "live" : "paper";

  useEffect(() => {
    let active = true;
    fetchApi("/brokers/catalog/")
      .then((res) => {
        if (active) setCatalog(res || []);
      })
      .catch(() => {
        if (active) {
          setCatalog([
            {
              provider: "alpaca",
              name: "Alpaca Markets",
              status: "available",
              description: "Ejecución automática 100% vía API para acciones y ETFs de EE.UU.",
            },
            {
              provider: "ibkr",
              name: "Interactive Brokers",
              status: "coming_soon",
              description: "Conexión automática para cuentas globales IBKR (Próximamente).",
            },
            {
              provider: "schwab",
              name: "Charles Schwab",
              status: "coming_soon",
              description: "Integración directa con cuentas Schwab (Próximamente).",
            },
          ]);
        }
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleTest = async () => {
    setTesting(true);
    setError(null);
    setTestOk(null);
    try {
      const res = await fetchApi("/portfolios/test-broker-connection/", {
        method: "POST",
        body: JSON.stringify({
          provider: selectedProvider,
          environment: env,
          api_key: apiKey.trim(),
          secret_key: secretKey.trim(),
        }),
      });
      setTestOk(res.account || { status: "ACTIVE" });
    } catch (e: any) {
      setError(e.message || "No se pudo verificar la conexión con el broker.");
    } finally {
      setTesting(false);
    }
  };

  const handleConnect = async () => {
    setSaving(true);
    setError(null);
    try {
      await fetchApi(`/portfolios/${portfolio.id}/broker-accounts/`, {
        method: "POST",
        body: JSON.stringify({
          display_name: `Alpaca (${env === "live" ? "Real" : "Paper"})`,
          provider: "alpaca",
          environment: env,
          broker_label: "Alpaca",
          execution_mode: "auto",
          api_key: apiKey.trim(),
          secret_key: secretKey.trim(),
        }),
      });
      setSuccessMsg("Broker automático conectado exitosamente.");
      await onUpdated();
      setTimeout(() => onClose(), 800);
    } catch (e: any) {
      setError(e.message || "Error vinculando la cuenta del broker.");
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    setError(null);
    try {
      await fetchApi(`/portfolios/${portfolio.id}/sync-broker/`, { method: "POST" });
      setSuccessMsg("Saldo sincronizado con tu broker.");
      await onUpdated();
    } catch (e: any) {
      setError(e.message || "Error al sincronizar el broker.");
    } finally {
      setSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm("¿Desvincular tu cuenta de broker? El portafolio quedará pausado pero tu historial se conserva.")) {
      return;
    }
    setDisconnecting(true);
    setError(null);
    try {
      await fetchApi(`/portfolios/${portfolio.id}/disconnect-broker/`, {
        method: "POST",
        body: JSON.stringify({ confirm: true }),
      });
      setSuccessMsg("Broker desvinculado.");
      await onUpdated();
      setTimeout(() => onClose(), 800);
    } catch (e: any) {
      setError(e.message || "Error al desvincular el broker.");
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-subtle shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-subtle flex items-center justify-between">
          <div>
            <h3 className="font-heading font-extrabold text-lg text-navy flex items-center gap-2">
              <Building2 className="w-5 h-5 text-tech-blue" />
              <span>Conexión a Broker Automático</span>
            </h3>
            <p className="text-xs text-slate-muted">
              Tu dinero siempre permanece en tu propia cuenta. La plataforma solo ejecuta órdenes automáticamente.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-muted hover:text-navy">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Connected Broker State */}
          {primaryBroker ? (
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <div>
                    <div className="font-bold text-sm text-navy">{primaryBroker.display_name}</div>
                    <div className="text-[11px] text-slate-muted">
                      Ejecución 100% automática · Entorno {primaryBroker.environment?.toUpperCase()}
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                  CONECTADO
                </span>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={handleSync}
                  disabled={syncing}
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-subtle text-navy font-bold hover:bg-slate-50 flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
                  <span>Sincronizar saldo</span>
                </button>
                <button
                  onClick={handleDisconnect}
                  disabled={disconnecting}
                  className="px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold hover:bg-red-100 flex items-center gap-1.5"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  <span>{disconnecting ? "Desvinculando..." : "Desvincular"}</span>
                </button>
              </div>
            </div>
          ) : null}

          {/* Brokers Catalog */}
          <div className="space-y-2.5">
            <div className="font-bold text-navy">Brokers automáticos soportados</div>
            {loadingCatalog ? (
              <div className="py-4 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-tech-blue" />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5">
                {catalog.map((b) => {
                  const isAvailable = b.status === "available";
                  const isSelected = selectedProvider === b.provider;
                  return (
                    <button
                      key={b.provider}
                      type="button"
                      disabled={!isAvailable}
                      onClick={() => isAvailable && setSelectedProvider(b.provider)}
                      className={`text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        !isAvailable
                          ? "bg-slate-50 border-slate-200 opacity-65 cursor-not-allowed"
                          : isSelected
                          ? "bg-tech-blue/5 border-tech-blue ring-1 ring-tech-blue"
                          : "bg-white border-slate-subtle hover:bg-slate-50"
                      }`}
                    >
                      <div>
                        <div className="font-bold text-sm text-navy">{b.name}</div>
                        <div className="text-[11px] text-slate-muted mt-0.5">{b.description}</div>
                      </div>
                      {isAvailable ? (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 shrink-0">
                          Disponible
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600 inline-flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3" />
                          Próximamente
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Credentials Form for Alpaca */}
          {!primaryBroker && selectedProvider === "alpaca" && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-subtle space-y-3">
              <div className="flex items-center justify-between">
                <div className="font-bold text-navy flex items-center gap-1.5">
                  <Key className="w-4 h-4 text-tech-blue" />
                  <span>Credenciales API de Alpaca ({env === "live" ? "Dinero Real" : "Paper"})</span>
                </div>
              </div>
              <div className="space-y-2.5">
                <div>
                  <label className="block font-semibold text-navy mb-1">API Key ID</label>
                  <input
                    type="text"
                    placeholder="PK..."
                    value={apiKey}
                    onChange={(e) => {
                      setApiKey(e.target.value);
                      setTestOk(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-subtle bg-white font-mono text-navy"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-navy mb-1">Secret Key</label>
                  <input
                    type="password"
                    placeholder="••••••••••••••••"
                    value={secretKey}
                    onChange={(e) => {
                      setSecretKey(e.target.value);
                      setTestOk(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-subtle bg-white font-mono text-navy"
                  />
                </div>
              </div>

              {testOk && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Conexión verificada · Saldo detectado:{" "}
                    {testOk.portfolio_value ? `$${Number(testOk.portfolio_value).toLocaleString("en-US")}` : "OK"}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleTest}
                  disabled={testing || !apiKey.trim() || !secretKey.trim()}
                  className="px-3.5 py-2 rounded-xl border border-slate-subtle bg-white text-navy font-bold hover:bg-slate-100 disabled:opacity-40"
                >
                  {testing ? "Probando..." : "Probar Conexión"}
                </button>
                <button
                  type="button"
                  onClick={handleConnect}
                  disabled={saving || !apiKey.trim() || !secretKey.trim()}
                  className="px-4 py-2 rounded-xl bg-navy text-white font-bold hover:bg-navy/90 disabled:opacity-40 flex items-center gap-1.5"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Conectar Alpaca</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
