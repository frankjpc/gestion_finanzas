import {
  CategoriaGasto,
  FinancialDataset,
  PagoTesoreria,
} from '@/lib/types';

export function formatBs(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `Bs. ${safe.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatUsd(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}$${Math.abs(safe).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatUsdt(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USDT`;
}

export function formatTasa(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [yyyy, mm, dd] = parts;
  const mesesCortos = [
    'Ene',
    'Feb',
    'Mar',
    'Abr',
    'May',
    'Jun',
    'Jul',
    'Ago',
    'Sep',
    'Oct',
    'Nov',
    'Dic',
  ];
  const mIdx = parseInt(mm, 10) - 1;
  const mesLabel = mesesCortos[mIdx] || mm;
  return `${dd} ${mesLabel} ${yyyy}`;
}

export function getMonthNameEs(isoDate: string): string {
  if (!isoDate) return 'Otro';
  const parts = isoDate.split('-');
  if (parts.length < 2) return 'Otro';
  const mIdx = parseInt(parts[1], 10) - 1;
  const meses = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
  ];
  return meses[mIdx] || 'Otro';
}

export function getInitials(name: string): string {
  const clean = (name || '').trim();
  if (!clean) return 'IN';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function clasificarCategoriaGasto(concepto: string): CategoriaGasto {
  const lower = concepto.toLowerCase();
  if (lower.includes('lanyard')) return 'Lanyards & Identificación';
  if (lower.includes('microf') || lower.includes('micróf')) return 'Audio & Equipos';
  if (lower.includes('sensor') || lower.includes('arduino') || lower.includes('carcasa')) {
    return 'Proyecto Sensor Dactilar';
  }
  if (lower.includes('mrw') || lower.includes('envio') || lower.includes('envío')) {
    return 'Envíos & Logística';
  }
  if (
    lower.includes('ponente') ||
    lower.includes('desayuno') ||
    lower.includes('café') ||
    lower.includes('cafe') ||
    lower.includes('refrigerio') ||
    lower.includes('transporte')
  ) {
    return 'Ponentes & Eventos';
  }
  if (lower.includes('devolución') || lower.includes('devolucion') || lower.includes('tesorer')) {
    return 'Ajustes de Tesorería';
  }
  return 'Publicidad & Papelería';
}

export function computeFinancialSummary(data: FinancialDataset) {
  const ingresos = Array.isArray(data?.ingresos) ? data.ingresos : [];
  const gastos = Array.isArray(data?.gastos) ? data.gastos : [];
  const tesoreria = Array.isArray(data?.tesoreria) ? data.tesoreria : [];
  const comprasUsdt = Array.isArray(data?.conversiones?.comprasUsdt)
    ? data.conversiones.comprasUsdt
    : [];
  const ventasUsdt = Array.isArray(data?.conversiones?.ventasUsdt)
    ? data.conversiones.ventasUsdt
    : [];
  const comprasDivisas = Array.isArray(data?.conversiones?.comprasDivisasEfectivo)
    ? data.conversiones.comprasDivisasEfectivo
    : [];
  const fondoReserva = data?.fondoReserva || {
    divisasUsd: 0,
    usdt: 0,
    bolivares: 0,
  };

  const totalIngresosBs = ingresos.reduce((acc, r) => acc + (r.montoBs || 0), 0);
  const totalIngresosUsd = ingresos.reduce((acc, r) => acc + (r.montoUsd || 0), 0);

  const totalGastosBs = gastos.reduce((acc, r) => acc + (r.montoBs || 0), 0);
  const totalGastosUsd = gastos.reduce((acc, r) => acc + (r.montoUsd || 0), 0);

  const saldoTrimestralUsd = totalIngresosUsd - totalGastosUsd;
  const saldoTrimestralBs = totalIngresosBs - totalGastosBs;
  const porcentajeGastado =
    totalIngresosUsd > 0 ? (totalGastosUsd / totalIngresosUsd) * 100 : 0;

  const totalTesoreriaBs = tesoreria.reduce((acc, r) => acc + (r.montoBs || 0), 0);
  const totalTesoreriaUsd = tesoreria.reduce((acc, r) => acc + (r.montoUsd || 0), 0);

  // Personas únicas por cédula normalizada (o nombre si falta cédula)
  const uniquePeople = new Set(
    tesoreria.map((t) =>
      (t.cedula || t.integrante || '').replace(/\s+/g, '').toUpperCase()
    )
  );

  // Balance USDT
  const usdtComprados = comprasUsdt.reduce(
    (acc, c) => acc + (c.montoUsdt || 0),
    0
  );
  const bsUsadosEnCompraUsdt = comprasUsdt.reduce(
    (acc, c) => acc + (c.montoBs || 0),
    0
  );
  const usdtVendidos = ventasUsdt.reduce(
    (acc, v) => acc + (v.montoUsdt || 0),
    0
  );
  const bsObtenidosDeUsdt = ventasUsdt.reduce(
    (acc, v) => acc + (v.montoBs || 0),
    0
  );

  const usdtCalculadoActual =
    (fondoReserva.usdt || 0) + usdtComprados - usdtVendidos;
  const usdtDisponibleActual =
    typeof data?.saldosReales?.usdtActual === 'number' &&
    Number.isFinite(data.saldosReales.usdtActual)
      ? data.saldosReales.usdtActual
      : usdtCalculadoActual;
  const comisionRedUsdt =
    typeof data?.saldosReales?.usdtActual === 'number' &&
    Number.isFinite(data.saldosReales.usdtActual) &&
    usdtCalculadoActual - data.saldosReales.usdtActual > 0.005
      ? Number((usdtCalculadoActual - data.saldosReales.usdtActual).toFixed(2))
      : 0;

  const divisasEfectivoCompradasUsd = comprasDivisas.reduce(
    (acc, d) => acc + (d.montoDivisaUsd || 0),
    0
  );
  const bsUsadosEnCompraDivisas = comprasDivisas.reduce(
    (acc, d) => acc + (d.montoBs || 0),
    0
  );
  // Pagos de Tesorería entregados directamente en divisa física (ej. "Entrega en divisa")
  const pagosTesoreriaEnDivisaUsd = tesoreria
    .filter((t) => {
      const ref = (t.referencia || '').toLowerCase();
      return ref.includes('divisa') || ref.includes('efectivo') || ref.includes('cash');
    })
    .reduce((acc, t) => acc + (t.montoUsd || 0), 0);

  // Priorizar el monto real de divisas del período declarado en el Excel si existe; si no, las compras de efectivo
  const divisasPeriodoRealUsd =
    typeof data?.saldosReales?.divisasPeriodoUsd === 'number' &&
    Number.isFinite(data.saldosReales.divisasPeriodoUsd)
      ? data.saldosReales.divisasPeriodoUsd
      : divisasEfectivoCompradasUsd;

  const divisasEfectivoActualUsd =
    (fondoReserva.divisasUsd || 0) + divisasPeriodoRealUsd;

  const disponibleTotalConReservaUsd =
    usdtDisponibleActual + divisasEfectivoActualUsd;
  const reservaInicialTotalUsd =
    (fondoReserva.divisasUsd || 0) + (fondoReserva.usdt || 0);
  const totalAcumuladoDivisasUsd =
    reservaInicialTotalUsd + usdtComprados + divisasEfectivoCompradasUsd;

  // Diferencial cambiario real vs. saldo teórico a tasa BCV del día (solo cuando hay saldo positivo y conversiones reales)
  const realObtenidoPeriodoUsd =
    (usdtDisponibleActual - (fondoReserva.usdt || 0)) +
    (divisasEfectivoActualUsd - (fondoReserva.divisasUsd || 0));
  const huboConversionesABsDivisa =
    usdtComprados > 0 || divisasEfectivoCompradasUsd > 0;
  const rawDiferencialCambiario = realObtenidoPeriodoUsd - saldoTrimestralUsd;
  const diferencialCambiarioUsd: number | null =
    saldoTrimestralUsd > 0 &&
    huboConversionesABsDivisa &&
    Math.abs(rawDiferencialCambiario) >= 1
      ? rawDiferencialCambiario
      : null;

  // Si la liquidez actual está por debajo del fondo inicial (consumo de reserva), mostrar % respecto al fondo anterior.
  // Si supera el 100% (trimestre de crecimiento de reserva), mostrar % retenido respecto al total acumulado del período.
  const rawPctReserva =
    reservaInicialTotalUsd > 0
      ? (disponibleTotalConReservaUsd / reservaInicialTotalUsd) * 100
      : 0;
  const isReserveGrowth = rawPctReserva > 100;
  const porcentajeReservaDisponible = isReserveGrowth
    ? totalAcumuladoDivisasUsd > 0
      ? (disponibleTotalConReservaUsd / totalAcumuladoDivisasUsd) * 100
      : 100
    : rawPctReserva;

  // Última tasa BCV registrada
  const allTasas = [
    ...ingresos.map((i) => i.tasaBcv),
    ...gastos.map((g) => g.tasaBcv),
    ...tesoreria.map((t) => t.tasaBcv),
  ].filter((t) => Number.isFinite(t) && t > 0);
  const ultimaTasaBcv = allTasas.length > 0 ? allTasas[allTasas.length - 1] : 935.48;

  return {
    totalIngresosBs,
    totalIngresosUsd,
    totalGastosBs,
    totalGastosUsd,
    saldoTrimestralUsd,
    saldoTrimestralBs,
    porcentajeGastado,
    totalTesoreriaBs,
    totalTesoreriaUsd,
    pagosTesoreriaCount: tesoreria.length,
    personasUnicasCount: uniquePeople.size,
    usdtComprados,
    bsUsadosEnCompraUsdt,
    usdtVendidos,
    bsObtenidosDeUsdt,
    usdtDisponibleActual,
    comisionRedUsdt,
    divisasEfectivoCompradasUsd,
    bsUsadosEnCompraDivisas,
    pagosTesoreriaEnDivisaUsd,
    divisasEfectivoActualUsd,
    disponibleTotalConReservaUsd,
    reservaInicialTotalUsd,
    porcentajeReservaDisponible,
    isReserveGrowth,
    realObtenidoPeriodoUsd,
    diferencialCambiarioUsd,
    ultimaTasaBcv,
  };
}

function sanitizeCsvText(val: string): string {
  const clean = (val || '').replace(/"/g, '""').trim();
  // Prevenir CSV Formula Injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(clean)) {
    return `"'${clean}"`;
  }
  return `"${clean}"`;
}

export function buildTesoreriaCsv(rows: PagoTesoreria[]): string {
  const headers = [
    'Nro',
    'Integrante',
    'Cedula',
    'Fecha de Pago',
    'Mes',
    'Referencia',
    'Monto (Bs)',
    'Tasa BCV',
    'Equivalencia ($)',
  ];
  const lines = rows.map((r) =>
    [
      r.nro,
      sanitizeCsvText(r.integrante),
      sanitizeCsvText(r.cedula),
      sanitizeCsvText(r.fecha),
      sanitizeCsvText(r.mes),
      sanitizeCsvText(r.referencia),
      r.montoBs.toFixed(2),
      r.tasaBcv.toFixed(2),
      r.montoUsd.toFixed(2),
    ].join(',')
  );
  return `\uFEFF${[headers.join(','), ...lines].join('\n')}`;
}
