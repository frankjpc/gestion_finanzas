'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDownLeft, ArrowUpRight, Banknote, Coins, Info, Wallet } from 'lucide-react';
import {
  FondoReserva,
  OperacionDivisaEfectivo,
  OperacionUsdt,
  SaldosRealesCierre,
} from '@/lib/types';
import {
  formatBs,
  formatShortDate,
  formatTasa,
  formatUsd,
  formatUsdt,
} from '@/lib/finanzas/formatters';
import {
  FINTECH_EASE,
  SCALE_FADE_ITEM,
  STAGGER_60_CONTAINER,
} from './motion-presets';

interface ConversionesUsdtTabViewProps {
  fondoReserva: FondoReserva;
  saldosReales?: SaldosRealesCierre;
  comprasUsdt: OperacionUsdt[];
  ventasUsdt: OperacionUsdt[];
  comprasDivisasEfectivo?: OperacionDivisaEfectivo[];
  diferencialCambiarioUsd?: number | null;
  saldoTrimestralBs?: number;
  saldoTrimestralUsd?: number;
  realObtenidoPeriodoUsd?: number;
}

export default function ConversionesUsdtTabView({
  fondoReserva,
  saldosReales,
  comprasUsdt,
  ventasUsdt,
  comprasDivisasEfectivo = [],
  diferencialCambiarioUsd = null,
  saldoTrimestralBs = 0,
  saldoTrimestralUsd = 0,
  realObtenidoPeriodoUsd = 0,
}: ConversionesUsdtTabViewProps) {
  const totalCompradoUsdt = comprasUsdt.reduce((s, c) => s + c.montoUsdt, 0);
  const totalBsInvertidos = comprasUsdt.reduce((s, c) => s + c.montoBs, 0);

  const totalVendidoUsdt = ventasUsdt.reduce((s, v) => s + v.montoUsdt, 0);
  const totalBsRecibidos = ventasUsdt.reduce((s, v) => s + v.montoBs, 0);

  const totalDivisasEfectivoCompradas = comprasDivisasEfectivo.reduce(
    (s, c) => s + c.montoDivisaUsd,
    0
  );
  const totalBsDivisasEfectivo = comprasDivisasEfectivo.reduce(
    (s, c) => s + c.montoBs,
    0
  );

  const saldoCalculadoUsdt =
    fondoReserva.usdt + totalCompradoUsdt - totalVendidoUsdt;
  const saldoActualUsdt =
    typeof saldosReales?.usdtActual === 'number' &&
    Number.isFinite(saldosReales.usdtActual)
      ? saldosReales.usdtActual
      : saldoCalculadoUsdt;
  const comisionRedUsdt =
    typeof saldosReales?.usdtActual === 'number' &&
    Number.isFinite(saldosReales.usdtActual) &&
    saldoCalculadoUsdt - saldosReales.usdtActual > 0.005
      ? Number((saldoCalculadoUsdt - saldosReales.usdtActual).toFixed(2))
      : 0;
  const divisasPeriodoReal =
    typeof saldosReales?.divisasPeriodoUsd === 'number' &&
    Number.isFinite(saldosReales.divisasPeriodoUsd)
      ? saldosReales.divisasPeriodoUsd
      : totalDivisasEfectivoCompradas;
  const saldoActualDivisasEfectivo =
    fondoReserva.divisasUsd + divisasPeriodoReal;
  const disponibleConReserva = saldoActualUsdt + saldoActualDivisasEfectivo;
  const reservaBaseTotal = fondoReserva.usdt + fondoReserva.divisasUsd;
  const totalAcumulado =
    reservaBaseTotal + totalCompradoUsdt + totalDivisasEfectivoCompradas;
  const rawPctReserva =
    reservaBaseTotal > 0 ? (disponibleConReserva / reservaBaseTotal) * 100 : 0;
  const pctReservaDisp =
    rawPctReserva > 100
      ? totalAcumulado > 0
        ? (disponibleConReserva / totalAcumulado) * 100
        : 100
      : rawPctReserva;

  return (
    <div className="space-y-4">
      {/* KPIs de posición cambiaria (USDT + Divisas en efectivo) con scale-in sutil */}
      <motion.div
        variants={STAGGER_60_CONTAINER}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
      >
        <motion.div
          variants={SCALE_FADE_ITEM}
          className="fintech-card-hover bg-white rounded-2xl p-4 border border-zinc-200/70"
        >
          <span className="text-[11px] text-zinc-400 uppercase font-medium">
            Reserva Trimestre Anterior
          </span>
          <div className="text-xl font-bold text-zinc-900 font-mono mt-1">
            {formatUsdt(fondoReserva.usdt)}
          </div>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            + ${fondoReserva.divisasUsd.toFixed(2)} efec. • {formatBs(fondoReserva.bolivares)}
          </p>
        </motion.div>

        <motion.div
          variants={SCALE_FADE_ITEM}
          className="fintech-card-hover bg-white rounded-2xl p-4 border border-zinc-200/70"
        >
          <span className="text-[11px] text-zinc-400 uppercase font-medium flex items-center gap-1">
            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
            Compras (Bs. → USDT)
          </span>
          <div className="text-xl font-bold text-emerald-600 font-mono mt-1">
            +{formatUsdt(totalCompradoUsdt)}
          </div>
          <p className="text-[11px] text-zinc-500 font-mono mt-0.5">
            {formatBs(totalBsInvertidos)} ({comprasUsdt.length} op.)
          </p>
        </motion.div>

        <motion.div
          variants={SCALE_FADE_ITEM}
          className="fintech-card-hover bg-white rounded-2xl p-4 border border-zinc-200/70"
        >
          <span className="text-[11px] text-zinc-400 uppercase font-medium flex items-center gap-1">
            <ArrowDownLeft className="w-3.5 h-3.5 text-purple-600" />
            Liquidaciones (USDT → Bs.)
          </span>
          <div className="text-xl font-bold text-purple-700 font-mono mt-1">
            -{formatUsdt(totalVendidoUsdt)}
          </div>
          <p className="text-[11px] text-zinc-500 font-mono mt-0.5">
            {formatBs(totalBsRecibidos)} ({ventasUsdt.length} op.)
          </p>
        </motion.div>

        <motion.div
          variants={SCALE_FADE_ITEM}
          className="fintech-card-hover bg-white rounded-2xl p-4 border border-emerald-200/80"
        >
          <span className="text-[11px] text-emerald-700 uppercase font-medium flex items-center gap-1">
            <Banknote className="w-3.5 h-3.5 text-emerald-600" />
            Divisas en Efectivo
          </span>
          <div className="text-xl font-bold text-zinc-900 font-mono mt-1">
            {formatUsd(saldoActualDivisasEfectivo)}
          </div>
          <p className="text-[11px] text-zinc-500 font-mono mt-0.5">
            {comprasDivisasEfectivo.length > 0
              ? `+${formatUsd(totalDivisasEfectivoCompradas)} compradas (${comprasDivisasEfectivo.length} op.)`
              : `Reserva base • 0 compras`}
          </p>
        </motion.div>

        <motion.div
          variants={SCALE_FADE_ITEM}
          className="fintech-card-hover sm:col-span-2 lg:col-span-1 bg-gradient-to-br from-[#6838a8] to-[#4c1d95] text-white rounded-2xl p-4 shadow-sm"
        >
          <span className="text-[11px] text-purple-200 uppercase font-medium flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5" />
            Liquidez Neta Total
          </span>
          <div className="text-xl font-bold font-mono mt-1">
            {formatUsd(disponibleConReserva)}
          </div>
          <p className="text-[11px] text-purple-200/95 font-mono mt-0.5">
            {saldoActualUsdt.toFixed(2)} USDT + ${saldoActualDivisasEfectivo.toFixed(2)} efec. ({pctReservaDisp.toFixed(1)}%)
          </p>
        </motion.div>
      </motion.div>

      {/* Nota informativa automática de Diferencial Cambiario / Comisiones de red */}
      {(diferencialCambiarioUsd !== null || comisionRedUsdt > 0) && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50/75 border border-amber-200/80 px-4 py-3 text-xs text-amber-950">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="leading-relaxed space-y-1">
            {diferencialCambiarioUsd !== null && (
              <p>
                <strong className="font-mono text-amber-900">
                  Diferencial cambiario: {formatUsd(diferencialCambiarioUsd)}
                </strong>{' '}
                · Monto real obtenido en el período (
                <strong className="font-mono">{formatUsd(realObtenidoPeriodoUsd)}</strong>) tras
                convertir{' '}
                <strong className="font-mono">{formatBs(saldoTrimestralBs)}</strong> (
                <span className="font-mono">{formatUsd(saldoTrimestralUsd)}</span> ref. tasa BCV del
                día) a tasa de mercado en Binance/Airtm y efectivo.
              </p>
            )}
            {comisionRedUsdt > 0 && (
              <p className="text-[11px] text-amber-900/90">
                <strong className="font-mono">
                  Comisiones de red / transferencia: -{formatUsdt(comisionRedUsdt)}
                </strong>{' '}
                (diferencia entre el neto de conversiones{' '}
                <span className="font-mono">{formatUsdt(saldoCalculadoUsdt)}</span> y el saldo real
                en billetera <span className="font-mono">{formatUsdt(saldoActualUsdt)}</span>).
              </p>
            )}
          </div>
        </div>
      )}

      {/* Dos tablas lado a lado con entrada paralela suave */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.12, ease: FINTECH_EASE }}
        className="grid grid-cols-1 lg:grid-cols-2 gap-4"
      >
        {/* Tabla 1: Bs -> USDT */}
        <div className="bg-white rounded-[24px] p-5 border border-zinc-200/70 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Coins className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">
                  Conversión de Bolívares a USDT
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Resguardo de fondos recaudados en Octubre
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="text-[11px] text-zinc-400 border-b border-zinc-100">
                  <th className="pb-2 font-medium">Fecha</th>
                  <th className="pb-2 font-medium">Plataforma</th>
                  <th className="pb-2 font-medium text-right">Bolívares</th>
                  <th className="pb-2 font-medium text-right">Tasa</th>
                  <th className="pb-2 font-medium text-right">USDT Adq.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {comprasUsdt.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-zinc-400">
                      No se registraron compras de USDT en este período.
                    </td>
                  </tr>
                ) : (
                  comprasUsdt.map((op) => (
                    <tr key={op.id} className="hover:bg-zinc-50/70">
                      <td className="py-3 pr-2 whitespace-nowrap font-medium text-zinc-700">
                        {formatShortDate(op.fecha)}
                      </td>
                      <td className="py-3 pr-2">
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70 text-[10px] font-semibold">
                          {op.plataforma}
                        </span>
                      </td>
                      <td className="py-3 pr-2 text-right font-mono text-zinc-800 whitespace-nowrap">
                        {formatBs(op.montoBs)}
                      </td>
                      <td className="py-3 pr-2 text-right font-mono text-zinc-500 whitespace-nowrap">
                        {formatTasa(op.tasa)}
                      </td>
                      <td className="py-3 text-right font-mono font-bold text-emerald-600 whitespace-nowrap">
                        +{formatUsdt(op.montoUsdt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tabla 2: USDT -> Bs */}
        <div className="bg-white rounded-[24px] p-5 border border-zinc-200/70 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-purple-50 text-purple-700 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">
                  Conversión de USDT a Bolívares
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Liquidación en Binance para pagos operativos de Noviembre
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="text-[11px] text-zinc-400 border-b border-zinc-100">
                  <th className="pb-2 font-medium">Fecha</th>
                  <th className="pb-2 font-medium">Plataforma</th>
                  <th className="pb-2 font-medium text-right">USDT Vend.</th>
                  <th className="pb-2 font-medium text-right">Tasa</th>
                  <th className="pb-2 font-medium text-right">Bolívares Recibidos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {ventasUsdt.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-zinc-400">
                      No se registraron liquidaciones de USDT en este período.
                    </td>
                  </tr>
                ) : (
                  ventasUsdt.map((op) => (
                    <tr key={op.id} className="hover:bg-zinc-50/70">
                      <td className="py-3 pr-2 whitespace-nowrap font-medium text-zinc-700">
                        {formatShortDate(op.fecha)}
                      </td>
                      <td className="py-3 pr-2">
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70 text-[10px] font-semibold">
                          {op.plataforma}
                        </span>
                      </td>
                      <td className="py-3 pr-2 text-right font-mono font-semibold text-purple-700 whitespace-nowrap">
                        -{formatUsdt(op.montoUsdt)}
                      </td>
                      <td className="py-3 pr-2 text-right font-mono text-zinc-500 whitespace-nowrap">
                        {formatTasa(op.tasa)}
                      </td>
                      <td className="py-3 text-right font-mono font-bold text-zinc-900 whitespace-nowrap">
                        {formatBs(op.montoBs)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </motion.div>

      {/* Sección dedicada: Compra de Divisas en Efectivo (separada de Binance / USDT) */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.16, ease: FINTECH_EASE }}
        className="bg-white rounded-[24px] p-5 border border-emerald-200/80 shadow-[0_2px_10px_-3px_rgba(16,185,129,0.08)] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-semibold text-zinc-900">
                  Compra de Divisas en Efectivo
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                  Caja / Efectivo USD
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Operaciones de adquisición de dólares físicos separadas de las conversiones en Binance
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="px-3 py-1 rounded-full bg-zinc-50 border border-zinc-200 text-zinc-700">
              Saldo actual: <strong className="text-zinc-900">{formatUsd(saldoActualDivisasEfectivo)}</strong>
            </span>
            {comprasDivisasEfectivo.length > 0 && (
              <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                +{formatUsd(totalDivisasEfectivoCompradas)} ({formatBs(totalBsDivisasEfectivo)})
              </span>
            )}
          </div>
        </div>

        {comprasDivisasEfectivo.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/70 px-4 py-8 text-center space-y-1.5">
            <Banknote className="w-7 h-7 text-zinc-300 mx-auto" />
            <p className="text-xs font-semibold text-zinc-600">
              No se registraron compras de divisas en efectivo en este período
            </p>
            <p className="text-[11px] text-zinc-400 max-w-md mx-auto">
              El fondo de divisas físicas actual se mantiene en{' '}
              <span className="font-mono font-semibold text-zinc-600">
                {formatUsd(saldoActualDivisasEfectivo)}
              </span>
              . Cuando cargues un Excel con compras de efectivo/divisas, aparecerán clasificadas automáticamente aquí.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="text-[11px] text-zinc-400 border-b border-zinc-100">
                  <th className="pb-2 pr-2 font-medium">Fecha</th>
                  <th className="pb-2 pr-2 font-medium">Concepto / Método</th>
                  <th className="pb-2 pr-2 font-medium text-right">Monto Bs.</th>
                  <th className="pb-2 pr-2 font-medium text-right">Tasa</th>
                  <th className="pb-2 font-medium text-right">Divisas Adquiridas ($)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {comprasDivisasEfectivo.map((op) => (
                  <tr key={op.id} className="hover:bg-emerald-50/40">
                    <td className="py-3 pr-2 whitespace-nowrap font-medium text-zinc-700">
                      {formatShortDate(op.fecha)}
                    </td>
                    <td className="py-3 pr-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-zinc-800">{op.concepto}</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 text-[10px] font-semibold">
                          Efectivo USD
                        </span>
                      </div>
                      {op.comentario && (
                        <p className="text-[10px] text-zinc-400 mt-0.5">{op.comentario}</p>
                      )}
                    </td>
                    <td className="py-3 pr-2 text-right font-mono text-zinc-800 whitespace-nowrap">
                      {formatBs(op.montoBs)}
                    </td>
                    <td className="py-3 pr-2 text-right font-mono text-zinc-500 whitespace-nowrap">
                      {formatTasa(op.tasa)}
                    </td>
                    <td className="py-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                      +{formatUsd(op.montoDivisaUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  );
}
