'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarRange,
  Coins,
  Flag,
  History,
  Info,
  LayoutGrid,
  LogOut,
  PieChart,
  ShieldCheck,
  TrendingDown,
  UploadCloud,
  Users,
  Wallet,
  Wifi,
} from 'lucide-react';
import { FinancialWorkspaceState } from '@/lib/types';
import {
  computeFinancialSummary,
  formatBs,
  formatUsd,
  formatUsdt,
} from '@/lib/finanzas/formatters';
import { logoutAdminAction } from '@/app/actions/auth';
import MonthlyFinanceChart from './finanzas/MonthlyFinanceChart';
import TesoreriaTableCard from './finanzas/TesoreriaTableCard';
import PresupuestoTabView from './finanzas/PresupuestoTabView';
import ConversionesUsdtTabView from './finanzas/ConversionesUsdtTabView';
import HistorialTabView from './finanzas/HistorialTabView';
import ExcelUploadModal from './finanzas/ExcelUploadModal';
import FinalizePeriodModal from './finanzas/FinalizePeriodModal';
import PeriodNotesCard from './finanzas/PeriodNotesCard';
import {
  FADE_UP_ITEM,
  PILL_SPRING,
  STAGGER_50_CONTAINER,
  STAGGER_60_CONTAINER,
  TAB_PANEL_VARIANTS,
} from './finanzas/motion-presets';

interface InnovartDashboardProps {
  initialWorkspace: FinancialWorkspaceState;
  adminNombre?: string;
}

type DashboardTab = 'resumen' | 'tesoreria' | 'presupuesto' | 'usdt' | 'historial';

export default function InnovartDashboard({
  initialWorkspace,
  adminNombre = 'Admin INNOVART',
}: InnovartDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('resumen');
  const [workspace, setWorkspace] = useState<FinancialWorkspaceState>(initialWorkspace);
  const [viewingPeriodId, setViewingPeriodId] = useState<string>(
    initialWorkspace.activePeriodId
  );
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [finalizeModalOpen, setFinalizeModalOpen] = useState(false);

  // Limpiar cualquier rastro sensible heredado en localStorage del navegador
  useEffect(() => {
    try {
      window.localStorage.removeItem('innovart_finanzas_dataset_v1');
      window.localStorage.removeItem('bingo_admin_tasa_usd');
    } catch {
      // Ignorar si almacenamiento está restringido
    }
  }, []);

  const activePeriod = useMemo(
    () =>
      workspace.periodos.find((p) => p.id === workspace.activePeriodId) ||
      workspace.periodos[0],
    [workspace]
  );

  const viewingPeriod = useMemo(
    () =>
      workspace.periodos.find((p) => p.id === viewingPeriodId) || activePeriod,
    [workspace, viewingPeriodId, activePeriod]
  );

  const isViewingArchived = viewingPeriod.id !== activePeriod.id;
  const archivedCount = Math.max(0, workspace.periodos.length - 1);
  const dataset = viewingPeriod.dataset;

  const handleWorkspaceUpdated = (
    next: FinancialWorkspaceState,
    options?: { inspectPeriodId?: string; openHistorial?: boolean }
  ) => {
    setWorkspace(next);
    if (options?.openHistorial) {
      setViewingPeriodId(next.activePeriodId);
      setActiveTab('historial');
      return;
    }
    setViewingPeriodId(options?.inspectPeriodId || next.activePeriodId);
  };

  const handleInspectPeriod = (periodId: string) => {
    setViewingPeriodId(periodId);
    setActiveTab('resumen');
  };

  const summary = useMemo(() => computeFinancialSummary(dataset), [dataset]);

  // Curva acumulada SVG de recaudación en Tesorería
  const sparklinePath = useMemo(() => {
    if (dataset.tesoreria.length < 2) {
      return {
        line: 'M 0 54 C 70 48, 160 40, 280 24',
        area: 'M 0 54 C 70 48, 160 40, 280 24 L 280 70 L 0 70 Z',
      };
    }

    let running = 0;
    const pts = dataset.tesoreria.map((t, idx) => {
      running += t.montoUsd;
      const x = (idx / Math.max(1, dataset.tesoreria.length - 1)) * 280;
      return { x, val: running };
    });

    const maxVal = Math.max(...pts.map((p) => p.val), 1);
    const coords = pts.map((p) => {
      const y = 60 - (p.val / maxVal) * 46;
      return `${p.x.toFixed(1)} ${y.toFixed(1)}`;
    });

    const line = `M ${coords.join(' L ')}`;
    const area = `${line} L 280 70 L 0 70 Z`;
    return { line, area };
  }, [dataset.tesoreria]);

  // Top 4 categorías de gasto para el panel derecho en Resumen
  const topExpenseCategories = useMemo(() => {
    const map = new Map<string, number>();
    for (const g of dataset.gastos) {
      const cat = g.categoria || 'Otros Gastos';
      map.set(cat, (map.get(cat) || 0) + g.montoUsd);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([nombre, montoUsd]) => ({
        nombre,
        montoUsd,
        pct:
          summary.totalGastosUsd > 0
            ? Math.round((montoUsd / summary.totalGastosUsd) * 100)
            : 0,
      }));
  }, [dataset.gastos, summary.totalGastosUsd]);

  const navItems: {
    id: DashboardTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
      { id: 'resumen', label: 'Resumen', icon: <LayoutGrid className="w-4 h-4" /> },
      { id: 'tesoreria', label: 'Tesorería', icon: <Users className="w-4 h-4" /> },
      { id: 'presupuesto', label: 'Presupuesto', icon: <PieChart className="w-4 h-4" /> },
      { id: 'usdt', label: 'Cambio de Divisas', icon: <Coins className="w-4 h-4" /> },
      {
        id: 'historial',
        label: 'Historial',
        icon: <History className="w-4 h-4" />,
        badge: archivedCount > 0 ? archivedCount : undefined,
      },
    ];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#f2f4f6] text-zinc-900 font-sans antialiased p-2 sm:p-4 lg:p-6">
        <div className="max-w-[1280px] mx-auto bg-[#fafafa] rounded-[24px] sm:rounded-[32px] border border-zinc-200/80 shadow-[0_12px_40px_-16px_rgba(0,0,0,0.08)] p-3.5 sm:p-6 space-y-5">
          {/* ===================================================================
            MENÚ ÚNICO SUPERIOR (TOP PILL NAV)
            =================================================================== */}
          <header className="bg-white rounded-full px-3 sm:px-5 py-2 border border-zinc-200/70 shadow-[0_2px_8px_-2px_rgba(0,0,0,0.03)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 pl-1">
              <img
                src="/image.png"
                alt="INNOVART"
                className="w-8 h-8 rounded-lg object-cover shadow-xs shrink-0 border border-purple-200/50"
              />
              <div className="leading-tight">
                <span className="font-semibold text-sm sm:text-base text-zinc-900 tracking-tight block">
                  INNOVART
                </span>
                <span className="text-[10px] text-zinc-400 hidden sm:block">
                  Gestión Financiera
                </span>
              </div>
            </div>

            {/* Pestañas centrales (Desktop / Tablet) con píldora deslizante */}
            <nav className="hidden md:flex items-center bg-zinc-100/85 p-1 rounded-full border border-zinc-200/50 gap-1">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`relative px-3.5 lg:px-4 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${isActive
                      ? 'text-zinc-900 font-semibold'
                      : 'text-zinc-500 hover:text-zinc-900'
                      }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="desktop-nav-active-pill"
                        transition={PILL_SPRING}
                        className="absolute inset-0 rounded-full bg-white shadow-2xs"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                    {item.badge !== undefined && (
                      <span className="relative z-10 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Acciones únicas derechas (sin duplicados) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setUploadModalOpen(true)}
                title="Cargar archivo Excel (.xlsx)"
                className="fintech-btn-hover h-9 px-3.5 rounded-full bg-[#6838a8] hover:bg-[#582d90] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cargar Excel</span>
              </button>

              <form action={logoutAdminAction}>
                <button
                  type="submit"
                  title="Cerrar sesión"
                  className="fintech-btn-hover h-9 px-3.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Salir</span>
                </button>
              </form>
            </div>
          </header>

          {/* Navegación Móvil con píldora deslizante */}
          <nav className="flex md:hidden items-center bg-white p-1 rounded-full border border-zinc-200/80 gap-1 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative shrink-0 py-1.5 px-3 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${isActive
                    ? 'text-white font-semibold'
                    : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-active-pill"
                      transition={PILL_SPRING}
                      className="absolute inset-0 rounded-full bg-[#6838a8] shadow-2xs"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Banner informativo cuando se está inspeccionando un período finalizado */}
          {isViewingArchived && activeTab !== 'historial' && (
            <div className="bg-purple-50 border border-purple-200/90 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-purple-950">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-purple-700 shrink-0" />
                <span>
                  Visualizando período archivado:{' '}
                  <strong>{viewingPeriod.etiqueta}</strong> (solo consulta).
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewingPeriodId(activePeriod.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#6838a8] hover:bg-[#582d90] text-white font-semibold text-[11px] transition cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Volver a {activePeriod.etiqueta}</span>
              </button>
            </div>
          )}

          {/* ===================================================================
            CONTENIDO PRINCIPAL (ANCHO COMPLETO SIN MENÚ LATERAL)
            =================================================================== */}
          <div className="space-y-5">
            {/* Encabezado de bienvenida + período activo */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-[28px] font-semibold text-zinc-900 tracking-tight leading-tight">
                  Bienvenido,{' '}
                  <span className="text-zinc-400 font-normal">{adminNombre}</span>
                </h1>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-zinc-500">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-200/70 text-purple-800 font-semibold">
                    <CalendarRange className="w-3.5 h-3.5 text-purple-700" />
                    <span>{viewingPeriod.etiqueta}</span>
                  </span>
                  <span className="text-zinc-300">•</span>
                  <span>
                    {summary.personasUnicasCount} personas • {summary.pagosTesoreriaCount}{' '}
                    pagos
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="h-9 px-3.5 rounded-full bg-white border border-zinc-200/90 text-xs font-medium text-zinc-700 inline-flex items-center gap-1.5 shadow-2xs font-mono">
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-700" />
                  <span>Últ. BCV: Bs. {summary.ultimaTasaBcv.toFixed(2)}</span>
                </span>

                {!isViewingArchived && (
                  <button
                    type="button"
                    onClick={() => setFinalizeModalOpen(true)}
                    className="fintech-btn-hover h-9 px-4 rounded-full bg-white hover:bg-purple-50 border border-purple-200/90 text-xs font-semibold text-purple-800 inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5 text-purple-700" />
                    <span>Finalizar período</span>
                  </button>
                )}
              </div>
            </div>

            <motion.div
              key={`${activeTab}-${viewingPeriod.id}`}
              variants={TAB_PANEL_VARIANTS}
              initial="initial"
              animate="animate"
              style={{ willChange: 'transform, opacity' }}
            >
              {/* ===============================================================
              PESTAÑA 1: RESUMEN GENERAL (BENTO GRID)
              =============================================================== */}
              {activeTab === 'resumen' && (
                <div className="space-y-4">
                  <PeriodNotesCard
                    periodId={viewingPeriod.id}
                    periodLabel={viewingPeriod.etiqueta}
                    initialNote={dataset.notas}
                    onWorkspaceUpdated={handleWorkspaceUpdated}
                  />

                  <motion.div
                    variants={STAGGER_50_CONTAINER}
                    initial="hidden"
                    animate="visible"
                    className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
                  >
                  {/* Columna Izquierda + Centro (8 cols) */}
                  <div className="lg:col-span-8 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* Sub-columna Izquierda: Tarjeta Púrpura Ingresos + Tarjeta Gastos */}
                      <div className="md:col-span-5 flex flex-col gap-4">
                        {/* 1. TARJETA PÚRPURA PRINCIPAL: INGRESOS TRIMESTRALES */}
                        <motion.div
                          variants={FADE_UP_ITEM}
                          className="fintech-card-hover bg-white rounded-[24px] p-4 border border-zinc-200/70 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.03)] space-y-3"
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <h2 className="text-sm font-semibold text-zinc-900 tracking-tight">
                                Ingresos del Período
                              </h2>
                              <p className="text-[11px] text-zinc-400">
                                {viewingPeriod.etiqueta} ({dataset.ingresos.length} reg.)
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveTab('tesoreria')}
                              title="Ir a Tesorería"
                              className="w-8 h-8 rounded-full border border-zinc-200/80 hover:bg-zinc-50 text-zinc-600 flex items-center justify-center transition cursor-pointer"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="bg-gradient-to-br from-[#7e22ce] via-[#6838a8] to-[#4c1d95] text-white rounded-2xl p-4 relative overflow-hidden shadow-[0_8px_20px_-6px_rgba(104,56,168,0.45)]">
                            <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/10 pointer-events-none" />
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold tracking-wider uppercase text-purple-100">
                                RECAUDACIÓN BCV
                              </span>
                              <Wifi className="w-4 h-4 text-purple-100 rotate-90" />
                            </div>

                            <div className="mt-3.5">
                              <span
                                className="text-[11px] text-purple-100/80 inline-flex items-center gap-1"
                                title="Equivalencia contable calculada a la tasa BCV del día en que ingresó cada monto"
                              >
                                <span>Total Equivalente · Ref. tasa del día</span>
                                <Info className="w-3 h-3 opacity-80" />
                              </span>
                              <div className="text-2xl sm:text-[28px] font-bold font-mono tracking-tight leading-tight mt-0.5">
                                {formatUsd(summary.totalIngresosUsd)}
                              </div>
                              <span className="text-xs font-mono text-purple-100/90 block mt-0.5">
                                {formatBs(summary.totalIngresosBs)}
                              </span>
                            </div>

                            <div className="mt-3.5 pt-2 border-t border-white/15 flex items-center justify-between text-[11px] text-purple-100/90 font-mono">
                              <span>Tesorería: {formatUsd(summary.totalTesoreriaUsd)}</span>
                              <span>{summary.personasUnicasCount} personas</span>
                            </div>
                          </div>
                        </motion.div>

                        {/* 2. TARJETA GASTOS TRIMESTRALES & SALDO */}
                        <motion.div
                          variants={FADE_UP_ITEM}
                          className="fintech-card-hover bg-white rounded-[22px] p-4 border border-zinc-200/70 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.03)] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-xs text-zinc-500 flex items-center gap-1">
                                <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
                                Gastos del Período ({dataset.gastos.length})
                              </span>
                              <div className="text-xl sm:text-2xl font-bold text-zinc-900 font-mono tracking-tight mt-0.5">
                                {formatUsd(summary.totalGastosUsd)}
                              </div>
                              <p className="text-[11px] text-zinc-400 font-mono">
                                {formatBs(summary.totalGastosBs)}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <span
                                title="Saldo contable teórico calculado a la tasa BCV del día de cada movimiento (no representa efectivo/USDT real)"
                                className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full border ${summary.saldoTrimestralUsd >= 0
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                                  }`}
                              >
                                <span>Saldo: {formatUsd(summary.saldoTrimestralUsd)}</span>
                                <Info className="w-3 h-3 opacity-75" />
                              </span>
                              <span className="block text-[10px] text-zinc-400 mt-1">
                                Ref. tasa del día • {summary.porcentajeGastado.toFixed(1)}% ejec.
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      </div>

                      {/* Sub-columna Derecha: Gráfico Mensual / Fechas */}
                      <motion.div variants={FADE_UP_ITEM} className="md:col-span-7">
                        <MonthlyFinanceChart
                          historicoMensual={dataset.historicoMensual}
                          tesoreria={dataset.tesoreria}
                          onInspectPresupuesto={() => setActiveTab('presupuesto')}
                        />
                      </motion.div>
                    </div>

                    {/* Tabla Inferior: Padrón de Personas que Pagaron */}
                    <motion.div variants={FADE_UP_ITEM}>
                      <TesoreriaTableCard
                        pagos={dataset.tesoreria}
                        scrollMaxHeightClass="max-h-[320px]"
                        onExpandAll={() => setActiveTab('tesoreria')}
                      />
                    </motion.div>
                  </div>

                  {/* Columna Derecha (4 cols): Posición USDT/Reserva + Rubros de Gasto */}
                  <div className="lg:col-span-4 space-y-4">
                    {/* 3. POSICIÓN CAMBIARIA USDT & RESERVA */}
                    <motion.div
                      variants={FADE_UP_ITEM}
                      className="fintech-card-hover bg-white rounded-[24px] p-5 border border-zinc-200/70 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.03)] flex flex-col justify-between space-y-4"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h2 className="text-sm font-semibold text-zinc-900 tracking-tight">
                            Liquidez Neta &amp; Reserva
                          </h2>
                          <p className="text-[11px] text-zinc-400">
                            Balance neto total + Fondo anterior
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('usdt')}
                          title="Ver Cambio de Divisas"
                          className="w-8 h-8 rounded-full border border-zinc-200/80 hover:bg-zinc-50 text-zinc-600 flex items-center justify-center transition cursor-pointer shrink-0"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-center pt-1 space-y-1.5">
                        <span className="text-[11px] text-zinc-400 block">
                          Disponible Total con Reserva
                        </span>
                        <div className="text-3xl sm:text-4xl font-bold text-zinc-900 font-mono tracking-tight">
                          {formatUsd(summary.disponibleTotalConReservaUsd)}
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <span className="inline-block text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-full font-mono">
                            {summary.porcentajeReservaDisponible.toFixed(2)}%{' '}
                            {summary.isReserveGrowth ? 'fondos disp.' : 'reserva disp.'}
                          </span>
                          <span className="inline-block text-[11px] font-medium text-purple-700 bg-purple-50 border border-purple-200/60 px-2.5 py-0.5 rounded-full font-mono">
                            {summary.usdtDisponibleActual.toFixed(2)} USDT + $
                            {summary.divisasEfectivoActualUsd.toFixed(2)} Divisas efec.
                          </span>
                        </div>

                        {summary.diferencialCambiarioUsd !== null && (
                          <div className="mt-2 rounded-xl bg-amber-50/80 border border-amber-200/80 px-3 py-2 text-left text-[11px] text-amber-950 leading-snug">
                            <span className="font-semibold font-mono text-amber-900">
                              Diferencial cambiario: {formatUsd(summary.diferencialCambiarioUsd)}
                            </span>
                            <span className="text-amber-800/90">
                              {' '}· Monto real tras conversión de {formatBs(summary.saldoTrimestralBs)} a tasa de mercado
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Sparkline de recaudación acumulada */}
                      <div className="w-full h-16 overflow-hidden">
                        <svg
                          viewBox="0 0 280 70"
                          preserveAspectRatio="none"
                          className="w-full h-full"
                        >
                          <defs>
                            <linearGradient
                              id="innovartSparkFill"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop offset="0%" stopColor="#9333ea" stopOpacity="0.28" />
                              <stop offset="100%" stopColor="#9333ea" stopOpacity="0.0" />
                            </linearGradient>
                          </defs>
                          <path d={sparklinePath.area} fill="url(#innovartSparkFill)" />
                          <path
                            d={sparklinePath.line}
                            fill="none"
                            stroke="#7e22ce"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                          />
                        </svg>
                      </div>

                      {/* Sub-resumen de conversiones */}
                      <div className="grid grid-cols-2 gap-2 bg-zinc-50 border border-zinc-200/60 rounded-2xl p-3 text-xs font-mono">
                        <div>
                          <span className="text-[10px] font-sans text-zinc-400 block">
                            Comprados
                          </span>
                          <span className="font-bold text-emerald-600">
                            +{formatUsdt(summary.usdtComprados)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-sans text-zinc-400 block">
                            Liquidados
                          </span>
                          <span className="font-bold text-purple-700">
                            -{formatUsdt(summary.usdtVendidos)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab('usdt')}
                        className="fintech-btn-hover w-full h-10 rounded-full bg-[#6838a8] hover:bg-[#582d90] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Ver detalle de Cambio de Divisas</span>
                      </button>
                    </motion.div>

                    {/* 4. PRINCIPALES RUBROS DE GASTO */}
                    <motion.div
                      variants={FADE_UP_ITEM}
                      className="fintech-card-hover bg-white rounded-[24px] p-5 border border-zinc-200/70 shadow-[0_2px_10px_-3px_rgba(0,0,0,0.03)] space-y-4"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-full bg-zinc-100 border border-zinc-200/70 flex items-center justify-center text-zinc-700 shrink-0">
                            <PieChart className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold text-zinc-900">
                              Principales Gastos
                            </h3>
                            <p className="text-[11px] text-zinc-400">
                              Desglose de los {dataset.gastos.length} egresos del período
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveTab('presupuesto')}
                          className="text-[11px] font-semibold text-purple-700 hover:underline cursor-pointer"
                        >
                          Ver todos
                        </button>
                      </div>

                      {topExpenseCategories.length === 0 ? (
                        <div className="bg-zinc-50/90 border border-dashed border-zinc-200 rounded-2xl p-4 text-center text-xs text-zinc-400">
                          Sin gastos registrados en este período aún.
                        </div>
                      ) : (
                        <div className="bg-zinc-50/90 border border-zinc-200/60 rounded-2xl p-3.5 space-y-3">
                          {topExpenseCategories.map((cat) => (
                            <div key={cat.nombre} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-zinc-800 truncate pr-2">
                                  {cat.nombre}
                                </span>
                                <span className="font-mono font-semibold text-zinc-900 shrink-0">
                                  {formatUsd(cat.montoUsd)}
                                </span>
                              </div>
                              <div className="w-full h-1.5 bg-zinc-200/70 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#6838a8] rounded-full"
                                  style={{ width: `${Math.max(5, cat.pct)}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  </div>
                </motion.div>
                </div>
              )}

              {/* ===============================================================
              PESTAÑA 2: TESORERÍA COMPLETA (PERSONAS Y FECHAS)
              =============================================================== */}
              {activeTab === 'tesoreria' && (
                <div className="space-y-4">
                  <motion.div
                    variants={STAGGER_60_CONTAINER}
                    initial="hidden"
                    animate="visible"
                    className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                  >
                    <motion.div
                      variants={FADE_UP_ITEM}
                      className="fintech-card-hover bg-white rounded-2xl p-4 border border-zinc-200/70"
                    >
                      <span className="text-[11px] text-zinc-400 uppercase font-medium">
                        Total Recaudado en Tesorería (Bs.)
                      </span>
                      <div className="text-xl font-bold text-purple-700 font-mono mt-1">
                        {formatBs(summary.totalTesoreriaBs)}
                      </div>
                    </motion.div>
                    <motion.div
                      variants={FADE_UP_ITEM}
                      className="fintech-card-hover bg-white rounded-2xl p-4 border border-zinc-200/70"
                    >
                      <span className="text-[11px] text-zinc-400 uppercase font-medium">
                        Equivalencia Total ($ BCV)
                      </span>
                      <div className="text-xl font-bold text-zinc-900 font-mono mt-1">
                        {formatUsd(summary.totalTesoreriaUsd)}
                      </div>
                    </motion.div>
                    <motion.div
                      variants={FADE_UP_ITEM}
                      className="fintech-card-hover bg-white rounded-2xl p-4 border border-zinc-200/70"
                    >
                      <span className="text-[11px] text-zinc-400 uppercase font-medium">
                        Personas / Pagos Registrados
                      </span>
                      <div className="text-xl font-bold text-zinc-900 font-mono mt-1">
                        {summary.personasUnicasCount} personas • {summary.pagosTesoreriaCount}{' '}
                        pagos
                      </div>
                    </motion.div>
                  </motion.div>

                  <TesoreriaTableCard
                    pagos={dataset.tesoreria}
                    scrollMaxHeightClass="max-h-[560px]"
                  />
                </div>
              )}

              {/* ===============================================================
              PESTAÑA 3: PRESUPUESTO TRIMESTRAL (INGRESOS Y GASTOS)
              =============================================================== */}
              {activeTab === 'presupuesto' && (
                <PresupuestoTabView
                  ingresos={dataset.ingresos}
                  gastos={dataset.gastos}
                />
              )}

              {/* ===============================================================
              PESTAÑA 4: CAMBIO DE DIVISAS (USDT Y EFECTIVO)
              =============================================================== */}
              {activeTab === 'usdt' && (
                <ConversionesUsdtTabView
                  fondoReserva={dataset.fondoReserva}
                  saldosReales={dataset.saldosReales}
                  comprasUsdt={dataset.conversiones.comprasUsdt}
                  ventasUsdt={dataset.conversiones.ventasUsdt}
                  comprasDivisasEfectivo={dataset.conversiones.comprasDivisasEfectivo || []}
                  diferencialCambiarioUsd={summary.diferencialCambiarioUsd}
                  saldoTrimestralBs={summary.saldoTrimestralBs}
                  saldoTrimestralUsd={summary.saldoTrimestralUsd}
                  realObtenidoPeriodoUsd={summary.realObtenidoPeriodoUsd}
                />
              )}

              {/* ===============================================================
              PESTAÑA 5: HISTORIAL DE PERÍODOS TRIMESTRALES
              =============================================================== */}
              {activeTab === 'historial' && (
                <HistorialTabView
                  workspace={workspace}
                  viewingPeriodId={viewingPeriod.id}
                  onInspectPeriod={handleInspectPeriod}
                  onOpenFinalizeModal={() => setFinalizeModalOpen(true)}
                  onOpenUploadModal={() => setUploadModalOpen(true)}
                  onWorkspaceUpdated={handleWorkspaceUpdated}
                />
              )}
            </motion.div>
          </div>
        </div>

        {/* Modal de carga / actualización de archivo Excel */}
        <ExcelUploadModal
          open={uploadModalOpen}
          activePeriod={activePeriod}
          onClose={() => setUploadModalOpen(false)}
          onWorkspaceUpdated={handleWorkspaceUpdated}
        />

        {/* Modal para dar por finalizado el período actual */}
        <FinalizePeriodModal
          open={finalizeModalOpen}
          activePeriod={activePeriod}
          onClose={() => setFinalizeModalOpen(false)}
          onFinalized={handleWorkspaceUpdated}
        />
      </div>
    </MotionConfig>
  );
}
