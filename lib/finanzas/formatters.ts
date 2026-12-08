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
  const totalIngresosBs = data.ingresos.reduce((acc, r) => acc + r.montoBs, 0);
  const totalIngresosUsd = data.ingresos.reduce((acc, r) => acc + r.montoUsd, 0);

  const totalGastosBs = data.gastos.reduce((acc, r) => acc + r.montoBs, 0);
  const totalGastosUsd = data.gastos.reduce((acc, r) => acc + r.montoUsd, 0);

  const saldoTrimestralUsd = totalIngresosUsd - totalGastosUsd;
  const saldoTrimestralBs = totalIngresosBs - totalGastosBs;
  const porcentajeGastado =
    totalIngresosUsd > 0 ? (totalGastosUsd / totalIngresosUsd) * 100 : 0;

  const totalTesoreriaBs = data.tesoreria.reduce((acc, r) => acc + r.montoBs, 0);
  const totalTesoreriaUsd = data.tesoreria.reduce((acc, r) => acc + r.montoUsd, 0);

  // Personas únicas por cédula normalizada (o nombre si falta cédula)
  const uniquePeople = new Set(
    data.tesoreria.map((t) =>
      (t.cedula || t.integrante).replace(/\s+/g, '').toUpperCase()
    )
  );

  // Balance USDT
  const usdtComprados = data.conversiones.comprasUsdt.reduce(
    (acc, c) => acc + c.montoUsdt,
    0
  );
  const bsUsadosEnCompraUsdt = data.conversiones.comprasUsdt.reduce(
    (acc, c) => acc + c.montoBs,
    0
  );
  const usdtVendidos = data.conversiones.ventasUsdt.reduce(
    (acc, v) => acc + v.montoUsdt,
    0
  );
  const bsObtenidosDeUsdt = data.conversiones.ventasUsdt.reduce(
    (acc, v) => acc + v.montoBs,
    0
  );

  const usdtDisponibleActual =
    data.fondoReserva.usdt + usdtComprados - usdtVendidos;

  const comprasDivisas = data.conversiones.comprasDivisasEfectivo || [];
  const divisasEfectivoCompradasUsd = comprasDivisas.reduce(
    (acc, d) => acc + d.montoDivisaUsd,
    0
  );
  const bsUsadosEnCompraDivisas = comprasDivisas.reduce(
    (acc, d) => acc + d.montoBs,
    0
  );
  // Pagos de Tesorería entregados directamente en divisa física (ej. "Entrega en divisa")
  const pagosTesoreriaEnDivisaUsd = data.tesoreria
    .filter((t) => {
      const ref = (t.referencia || '').toLowerCase();
      return ref.includes('divisa') || ref.includes('efectivo') || ref.includes('cash');
    })
    .reduce((acc, t) => acc + t.montoUsd, 0);

  const divisasEfectivoActualUsd =
    data.fondoReserva.divisasUsd +
    divisasEfectivoCompradasUsd +
    pagosTesoreriaEnDivisaUsd;

  const disponibleTotalConReservaUsd =
    usdtDisponibleActual + divisasEfectivoActualUsd;
  const reservaInicialTotalUsd =
    data.fondoReserva.divisasUsd + data.fondoReserva.usdt;
  const totalAcumuladoDivisasUsd =
    reservaInicialTotalUsd +
    usdtComprados +
    divisasEfectivoCompradasUsd +
    pagosTesoreriaEnDivisaUsd;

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
    ...data.ingresos.map((i) => i.tasaBcv),
    ...data.gastos.map((g) => g.tasaBcv),
    ...data.tesoreria.map((t) => t.tasaBcv),
  ].filter((t) => t > 0);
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
    pagosTesoreriaCount: data.tesoreria.length,
    personasUnicasCount: uniquePeople.size,
    usdtComprados,
    bsUsadosEnCompraUsdt,
    usdtVendidos,
    bsObtenidosDeUsdt,
    usdtDisponibleActual,
    divisasEfectivoCompradasUsd,
    bsUsadosEnCompraDivisas,
    pagosTesoreriaEnDivisaUsd,
    divisasEfectivoActualUsd,
    disponibleTotalConReservaUsd,
    reservaInicialTotalUsd,
    porcentajeReservaDisponible,
    isReserveGrowth,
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
