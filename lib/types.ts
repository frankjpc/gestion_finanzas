export interface PagoTesoreria {
  nro: number;
  integrante: string;
  cedula: string;
  fecha: string; // YYYY-MM-DD
  mes: string; // 'Octubre' | 'Noviembre' | 'Diciembre' | ...
  referencia: string;
  montoBs: number;
  tasaBcv: number;
  montoUsd: number;
}

export type CategoriaGasto =
  | 'Lanyards & Identificación'
  | 'Audio & Equipos'
  | 'Proyecto Sensor Dactilar'
  | 'Ponentes & Eventos'
  | 'Publicidad & Papelería'
  | 'Envíos & Logística'
  | 'Ajustes de Tesorería';

export interface MovimientoPresupuesto {
  id: string;
  concepto: string;
  tipo: 'ingreso' | 'gasto';
  categoria?: CategoriaGasto;
  mes: string;
  fecha: string; // YYYY-MM-DD
  montoBs: number;
  tasaBcv: number;
  montoUsd: number;
}

export interface OperacionUsdt {
  id: string;
  tipo: 'compra_usdt' | 'venta_usdt';
  fecha: string; // YYYY-MM-DD
  montoBs: number;
  tasa: number;
  montoUsdt: number;
  plataforma: string;
  comentario: string;
}

export interface OperacionDivisaEfectivo {
  id: string;
  fecha: string; // YYYY-MM-DD
  concepto: string;
  montoBs: number;
  tasa: number;
  montoDivisaUsd: number;
  comentario: string;
}

export interface ResumenMensual {
  mes: string;
  ingresosUsd: number;
  gastosUsd: number;
}

export interface FondoReserva {
  divisasUsd: number;
  usdt: number;
  bolivares: number;
}

export interface SaldosRealesCierre {
  usdtActual?: number;
  divisasPeriodoUsd?: number;
  bolivaresActual?: number;
}

export interface FinancialDataset {
  metadata: {
    sourceFileName: string;
    updatedAt: string;
    isDefaultSeed: boolean;
    fixesApplied: string[];
  };
  notas?: string;
  saldosReales?: SaldosRealesCierre;
  fondoReserva: FondoReserva;
  historicoMensual: ResumenMensual[];
  ingresos: MovimientoPresupuesto[];
  gastos: MovimientoPresupuesto[];
  tesoreria: PagoTesoreria[];
  conversiones: {
    comprasUsdt: OperacionUsdt[];
    ventasUsdt: OperacionUsdt[];
    comprasDivisasEfectivo?: OperacionDivisaEfectivo[];
  };
}

export type PeriodoCicloId = 'ene-abr' | 'abr-jul' | 'sep-dic';

export interface PeriodoFinanciero {
  id: string;
  ciclo: PeriodoCicloId;
  etiqueta: string;
  anio: number;
  estado: 'activo' | 'finalizado';
  createdAt: string;
  finalizadoAt?: string | null;
  finalizadoPor?: string | null;
  dataset: FinancialDataset;
}

export interface FinancialWorkspaceState {
  activePeriodId: string;
  periodos: PeriodoFinanciero[];
}
