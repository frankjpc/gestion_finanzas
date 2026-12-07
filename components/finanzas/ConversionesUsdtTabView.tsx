'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDownLeft, ArrowUpRight, Coins, Wallet } from 'lucide-react';
import { FondoReserva, OperacionUsdt } from '@/lib/types';
import {
  formatBs,
  formatShortDate,
  formatTasa,
  formatUsdt,
} from '@/lib/finanzas/formatters';
import {
  FINTECH_EASE,
  SCALE_FADE_ITEM,
  STAGGER_60_CONTAINER,
} from './motion-presets';

interface ConversionesUsdtTabViewProps {
  fondoReserva: FondoReserva;
  comprasUsdt: OperacionUsdt[];
  ventasUsdt: OperacionUsdt[];
}

export default function ConversionesUsdtTabView({
  fondoReserva,
  comprasUsdt,
  ventasUsdt,
}: ConversionesUsdtTabViewProps) {
  const totalCompradoUsdt = comprasUsdt.reduce((s, c) => s + c.montoUsdt, 0);
  const totalBsInvertidos = comprasUsdt.reduce((s, c) => s + c.montoBs, 0);

  const totalVendidoUsdt = ventasUsdt.reduce((s, v) => s + v.montoUsdt, 0);
  const totalBsRecibidos = ventasUsdt.reduce((s, v) => s + v.montoBs, 0);

  const saldoActualUsdt =
    fondoReserva.usdt + totalCompradoUsdt - totalVendidoUsdt;
  const disponibleConReserva = saldoActualUsdt + fondoReserva.divisasUsd;
  const reservaBaseTotal = fondoReserva.usdt + fondoReserva.divisasUsd;
  const pctReservaDisp =
    reservaBaseTotal > 0 ? (disponibleConReserva / reservaBaseTotal) * 100 : 0;

  return (
    <div className="space-y-4">
      {/* KPIs de posición USDT con scale-in sutil (0.98 -> 1) */}
      <motion.div
        variants={STAGGER_60_CONTAINER}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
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
            + ${fondoReserva.divisasUsd.toFixed(2)} divisas • {formatBs(fondoReserva.bolivares)}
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
          className="fintech-card-hover bg-gradient-to-br from-[#6838a8] to-[#4c1d95] text-white rounded-2xl p-4 shadow-sm"
        >
          <span className="text-[11px] text-purple-200 uppercase font-medium flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5" />
            Saldo Binance • Total Reserva
          </span>
          <div className="text-xl font-bold font-mono mt-1">
            {formatUsdt(saldoActualUsdt)}
          </div>
          <p className="text-[11px] text-purple-200/95 font-mono mt-0.5">
            Con divisas: ${disponibleConReserva.toFixed(2)} ({pctReservaDisp.toFixed(2)}%)
          </p>
        </motion.div>
      </motion.div>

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
                {comprasUsdt.map((op) => (
                  <tr key={op.id} className="hover:bg-zinc-50/70">
                    <td className="py-3 pr-2 whitespace-nowrap font-medium text-zinc-700">
                      {formatShortDate(op.fecha)}
                    </td>
                    <td className="py-3 pr-2">
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70 text-[10px] font-semibold">
                        {op.plataforma}
                      </span>
                    </td>
                    <td className="py-3 pr-2 text-right font-mono text-zinc-800">
                      {formatBs(op.montoBs)}
                    </td>
                    <td className="py-3 pr-2 text-right font-mono text-zinc-500">
                      {formatTasa(op.tasa)}
                    </td>
                    <td className="py-3 text-right font-mono font-bold text-emerald-600">
                      +{formatUsdt(op.montoUsdt)}
                    </td>
                  </tr>
                ))}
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
                {ventasUsdt.map((op) => (
                  <tr key={op.id} className="hover:bg-zinc-50/70">
                    <td className="py-3 pr-2 whitespace-nowrap font-medium text-zinc-700">
                      {formatShortDate(op.fecha)}
                    </td>
                    <td className="py-3 pr-2">
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70 text-[10px] font-semibold">
                        {op.plataforma}
                      </span>
                    </td>
                    <td className="py-3 pr-2 text-right font-mono font-semibold text-purple-700">
                      -{formatUsdt(op.montoUsdt)}
                    </td>
                    <td className="py-3 pr-2 text-right font-mono text-zinc-500">
                      {formatTasa(op.tasa)}
                    </td>
                    <td className="py-3 text-right font-mono font-bold text-zinc-900">
                      {formatBs(op.montoBs)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
