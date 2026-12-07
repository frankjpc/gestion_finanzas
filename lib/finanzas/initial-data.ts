import {
  FinancialDataset,
  MovimientoPresupuesto,
  PagoTesoreria,
} from '@/lib/types';
import { clasificarCategoriaGasto, getMonthNameEs } from './formatters';

// [nro, integrante, cedula, fecha(YYYY-MM-DD), referencia, montoBs, tasaBcv]
const RAW_TESORERIA: [number, string, string, string, string, number, number][] = [
  [1, 'Brayan Machado', 'V 27.289.132', '2026-10-07', '007592390997', 5000.0, 873.86],
  [2, 'Valeria Ordoñez', 'V 32.019.086', '2026-10-07', '36419907', 4400.0, 873.86],
  [3, 'Jesús Fernandez', 'V 30.709.498', '2026-10-07', '007592454554', 5000.0, 873.86],
  [4, 'Karla Arallano', 'V 17.321.912', '2026-10-07', '000011078', 4400.0, 873.86],
  [5, 'Argenis Castillo', 'V 24.859.958', '2026-10-07', '36424998', 5000.0, 873.86],
  [6, 'Luis Silva', 'V 15.190.052', '2026-10-07', '131423029424', 4370.0, 873.86],
  [7, 'Maylin Figuera', 'V 28.249.969', '2026-10-07', '36496465', 4369.34, 873.86],
  [8, 'Leydis Flores', 'V 22.056.267', '2026-10-07', '062805430649', 4400.0, 873.86],
  [9, 'Edgar Delgado', 'V 12.856.201', '2026-10-07', '160042016811', 5000.0, 873.86],
  [10, 'Alexis Ceballo', 'V 14.752.475', '2026-10-07', '000011842', 4369.3, 873.86],
  [11, 'Maria Eugenia Gonzalez', 'V 20.443.865', '2026-10-07', '917591712', 4400.0, 873.86],
  [12, 'Carlos Alberto Landaeta', 'V 29.620.166', '2026-10-07', '06220862', 4369.34, 873.86],
  [13, 'Gabriela Pereira', 'V 26.390.967', '2026-10-07', '36742437', 4396.34, 873.86],
  [14, 'Estefany Parra', 'V 31.560.242', '2026-10-07', '007594852316', 4369.34, 873.86],
  [15, 'Daniela Chirinos', 'V 29.856.699', '2026-10-07', '1815004819', 4400.0, 873.86],
  [16, 'Marcos Materano', 'V 30.073.889', '2026-10-07', '007597087032', 5000.0, 873.86],
  [17, 'Rawin Martinez', 'V 20.362.960', '2026-10-08', '007601998831', 4373.66, 874.73],
  [18, 'Sharol Pérez', 'V 32.126.058', '2026-10-08', '37109918', 4373.66, 874.73],
  [19, 'Mariana Nieves', 'V 27.265.199', '2026-10-08', '38623238', 4400.0, 874.73],
  [20, 'Moises Hernandez', 'V 26.879.551', '2026-10-08', '0000918772839', 4400.0, 874.73],
  [21, 'Carlos Franco', 'V 21.240.938', '2026-10-08', '37380359', 4373.66, 874.73],
  [22, 'Luis Roso', 'V 23.802.244', '2026-10-08', '000014162', 4374.0, 874.73],
  [23, 'Camila Perez', 'V 27.687.354', '2026-10-08', '37379469', 4373.66, 874.73],
  [24, 'Danieska Camacho', 'V 32.669.334', '2026-10-08', '000918865945', 4373.66, 874.73],
  [25, 'José Rivero', 'V 30.391.352', '2026-10-09', '110731000069', 4379.0, 875.65],
  [26, 'Jesús Cegarra', 'V 31.199.894', '2026-10-09', '007613546788', 4378.25, 875.65],
  [27, 'Emily Gómez', 'V 30.532.522', '2026-10-09', '007617942898', 4379.0, 875.65],
  [28, 'Erick Cordero', 'V 30.778.022', '2026-10-10', '34195419', 4379.0, 875.65],
  [29, 'Yulisbel Dominguez', 'V 12.032.086', '2026-10-10', '34420142', 4379.0, 875.65],
  [30, 'Shakira Garcia', 'V 24.330.213', '2026-10-13', '653368723', 4389.5, 876.79],
  [31, 'Oriana Venecia', 'V 30.948.013', '2026-10-14', '41360410', 4389.51, 877.9],
  [32, 'David Sandoval', 'V 28.384.026', '2026-10-15', '010113443934', 5000.0, 879.12],
  [33, 'Neusmary Leonardez', 'V 30.336.492', '2026-10-15', '124019003496', 4395.6, 879.12],
  [34, 'Yojan Robles', 'V 31.361.949', '2026-10-16', '95485582', 4400.55, 880.11],
  [35, 'Anamir Vizcaya', 'V 22.510.498', '2026-10-16', '007687356871', 4400.55, 880.11],
  [36, 'Jean Colina', 'V 31.100.295', '2026-10-16', '007687524396', 4400.58, 880.11],
  [37, 'Rosmery Barros', 'V 27.249.150', '2026-10-16', '43210088', 4400.58, 880.11],
  [38, 'Gabriela Bracho', 'V 29.912.199', '2026-10-16', '007695651677', 4400.55, 880.11],
  [39, 'Deninson Guevara', 'V 31.487.073', '2026-10-16', '928935464707', 4400.58, 880.11],
  [40, 'Dubraska Quintero', 'V 31.756.906', '2026-10-17', '094033003291', 4400.58, 880.11],
  [41, 'Randy Godoy', 'V 32.047.511', '2026-10-17', '094946001047', 4405.35, 880.11],
  [42, 'Carlos Eduardo Landaeta', 'V 29.620.169', '2026-10-17', '095311009653', 4400.58, 880.11],
  [43, 'María Plaza', 'V 29.856.345', '2026-10-17', '007700441586', 4400.58, 880.11],
  [44, 'Carlos Luna', 'V 32.062.856', '2026-10-17', '007701237650', 4405.35, 880.11],
  [45, 'José Mora', 'V 32.985.242', '2026-10-17', '43952772', 4400.58, 880.11],
  [46, 'Ricardo Ortega', 'V 30.461.702', '2026-10-17', '112311001539', 4400.58, 880.11],
  [47, 'Kevin Montilla', 'V 31.363.029', '2026-10-17', '113349721823', 4405.35, 880.11],
  [48, 'María Gomez', 'V 27.852.114', '2026-10-17', '44438637', 4400.58, 880.11],
  [49, 'Yohann leal', 'V 31.678.593', '2026-10-19', '144020002805', 4406.0, 881.06],
  [50, 'Victor Aguilar', 'V 22.184.900', '2026-10-22', '007763860525', 4500.0, 884.74],
  [51, 'Shery Vegas', 'V 28.093.667', '2026-10-24', '48923106', 4431.14, 886.22],
  [52, 'Diego Márquez', 'V 32.562.220', '2026-10-24', '124259000730', 4431.14, 886.22],
  [53, 'Diego Valencic', 'V 29.911.652', '2026-10-27', '51032218', 4437.0, 887.3],
  [54, 'Grecia Da Pena', 'V 27.851.886', '2026-10-30', '007844420649', 4447.0, 889.25],
  [55, 'Ariannys Tigrera', 'V 31.819.867', '2026-10-31', '007857558033', 4500.0, 889.25],
  [56, 'Guillermo Pacheco', 'V 23.435.501', '2026-10-31', '007857679130', 4447.85, 889.25],
  [57, 'Nelson noguera', 'V 15.901.266', '2026-10-31', '47644983', 4447.85, 889.25],
  [58, 'Andres Pino', 'V 13.760.377', '2026-10-31', '095034014566', 5000.0, 889.25],
  [59, 'Franyer hurtado', 'V 18.884.890', '2026-10-31', '47662210', 4446.28, 889.25],
  [60, 'Mirko Stolfo', 'V 19.524.663', '2026-10-31', '000945452061', 4447.88, 889.25],
  [61, 'Marcos Materano', 'V 30.073.889', '2026-10-31', '007858061603', 4447.0, 889.25],
  [62, 'María garcez', 'V 22.424.885', '2026-10-31', '53715238', 4446.28, 889.25],
  [63, 'Angel Naveda', 'V 30.515.875', '2026-11-01', '007878724973', 4450.0, 889.25],
  [64, 'Jesus Bracho', 'V 19.589.823', '2026-11-01', '000947644875', 4447.88, 889.25],
  [65, 'Michelle Guillen', 'V 31.744.513', '2026-11-04', '57009775', 4466.09, 893.21],
  [66, 'Robert Mendoza', 'V 30.505.351', '2026-11-05', '113437003862', 4474.44, 894.88],
  [67, 'Maylin Castro', 'V 31.402.580', '2026-11-12', '092649001303', 4522.24, 904.04],
  [68, 'Jolimar Ruz', 'V 31.395.795', '2026-11-12', '62852649', 4522.24, 904.44],
  [69, 'Yanaisky Salinas', 'V 29.807.031', '2026-11-18', '67159817', 4583.24, 916.64],
  [70, 'Sara Quintana', 'V 22.207.206', '2026-11-18', '63225095796', 4583.25, 916.64],
  [71, 'Rosibel González', 'V 31.509.432', '2026-11-19', '85009133592', 4589.0, 917.77],
  [72, 'Adriene Pulido', 'V 25.682.274', '2026-11-19', '970106037', 4588.88, 917.77],
  [73, 'Eulalia Vera', 'V 32.592.877', '2026-11-20', '932439563193', 4593.83, 918.76],
  [74, 'Valentina Bracho', 'V 26.195.373', '2026-11-21', '54479615', 4594.0, 918.76],
  [75, 'José Daniel molina', 'V 19.469.137', '2026-11-21', '112317020658', 4600.0, 918.76],
  [76, 'Richel Henriquez', 'V 26.804.604', '2026-11-24', '008146500401', 4599.11, 919.82],
  [77, 'Jonathan Narine', 'V 24.848.272', '2026-11-28', '8182102341', 4650.0, 926.35],
];

// Construir las 79 filas exactas de Ingresos en "Presupuesto trimestral"
function buildSeedIngresos(): MovimientoPresupuesto[] {
  const list: MovimientoPresupuesto[] = [];
  let idx = 1;

  for (const [nro, nombre, , fecha, , montoTes, tasa] of RAW_TESORERIA) {
    // En Presupuesto fila 42 (nro 24 Danieska Camacho) figura Bs. 4,379.66
    const montoBs = nro === 24 ? 4379.66 : montoTes;
    list.push({
      id: `ing-${idx++}`,
      concepto: nombre,
      tipo: 'ingreso',
      mes: getMonthNameEs(fecha),
      fecha,
      montoBs,
      tasaBcv: tasa,
      montoUsd: montoBs / tasa,
    });

    // En Presupuesto fila 77 (justo después de Andres Pino, nro 58) está Andrés Antonio Pino González
    if (nro === 58) {
      list.push({
        id: `ing-${idx++}`,
        concepto: 'Andrés Antonio Pino González',
        tipo: 'ingreso',
        mes: 'Octubre',
        fecha: '2026-10-31',
        montoBs: 5000.0,
        tasaBcv: 889.25,
        montoUsd: 5000.0 / 889.25,
      });
    }
  }

  // Fila 97 de Presupuesto: PDG Franklin Peréz pago de lanyards (serial 46354 -> 2026-11-28)
  list.push({
    id: `ing-${idx++}`,
    concepto: 'PDG Franklin Peréz pago de lanyards',
    tipo: 'ingreso',
    mes: 'Noviembre',
    fecha: '2026-11-28',
    montoBs: 2779.08,
    tasaBcv: 926.35,
    montoUsd: 2779.08 / 926.35,
  });

  return list;
}

// [concepto, fecha, montoBs, tasaBcv] — 19 filas exactas de Gastos (B153:W171)
const RAW_GASTOS: [string, string, number, number][] = [
  ['Envase de refrigerio del ponente (Cultura sísmica)', '2026-10-09', 516.64, 875.65],
  ['Café para ponente (Cultura sísmica)', '2026-10-10', 250.0, 875.65],
  ['Desayuno para ponente (Cultura sísmica)', '2026-10-10', 10083.2, 875.65],
  ['Certificado de invitados', '2026-10-30', 3557.0, 889.25],
  ['Stikerts de innovart', '2026-10-30', 3112.41, 889.25],
  ['Desayuno para ponente (Fotografía)', '2026-10-31', 1778.52, 889.25],
  ['Transporte para ponente (Fotografía)', '2026-10-31', 8700.0, 889.25],
  ['Devolución de tesorería duplicada', '2026-11-02', 5000.0, 889.57],
  ['Copias de asistencia', '2026-11-07', 1200.0, 896.12],
  ['Pendón Roll Up', '2026-11-17', 39155.5, 915.74],
  ['Set de 4 microfonos inalámbricos', '2026-11-17', 52198.0, 915.74],
  ['Envio Mrw de los microfónos desde Ccs a Mcy', '2026-11-19', 7694.1, 917.77],
  ['Sensor dactilar', '2026-11-19', 17456.56, 917.77],
  ['Placa de arduino para sensor dactilar', '2026-11-19', 13772.31, 917.77],
  ['76 unds de lanyards', '2026-11-22', 209020.0, 918.76],
  ['50% de las 2 carcasas del sensor dactilar', '2026-11-24', 8089.44, 919.82],
  ['50% de las 2 carcasas del sensor dactilar', '2026-11-26', 8093.86, 924.35],
  ['Envio MRW Ccs a Mcy de carcasas del sensor', '2026-11-27', 3192.0, 926.35],
  ['3 unds de lanyards', '2026-11-28', 8330.0, 926.35],
];

export const INITIAL_FINANCIAL_DATASET: FinancialDataset = {
  metadata: {
    sourceFileName: 'Presupuesto & Tesorería Trimestral Q4 2026.xlsx',
    updatedAt: '2026-11-28T18:00:00.000Z',
    isDefaultSeed: true,
    fixesApplied: [
      'Corregido #VALUE! en Tesorería!I84 sumando las 77 filas reales ($390.41)',
      'Convertida fecha serial 46354 en Presupuesto!P97 a 28/11/2026',
      'Calculados subtotales trimestrales en Bolívares para Ingresos y Gastos',
    ],
  },
  fondoReserva: {
    divisasUsd: 55.0,
    usdt: 95.7,
    bolivares: 3946.0,
  },
  historicoMensual: [
    { mes: 'May', ingresosUsd: 185.19, gastosUsd: 0 },
    { mes: 'Jun', ingresosUsd: 30.0, gastosUsd: 34.71 },
    { mes: 'Jul', ingresosUsd: 0, gastosUsd: 0 },
    { mes: 'Ago', ingresosUsd: 0, gastosUsd: 0 },
    { mes: 'Sep', ingresosUsd: 0, gastosUsd: 0 },
    { mes: 'Oct', ingresosUsd: 321.0, gastosUsd: 31.67 },
    { mes: 'Nov', ingresosUsd: 78.04, gastosUsd: 406.62 },
    { mes: 'Dic', ingresosUsd: 0, gastosUsd: 0 },
  ],
  ingresos: buildSeedIngresos(),
  gastos: RAW_GASTOS.map(([concepto, fecha, montoBs, tasaBcv], i) => ({
    id: `gas-${i + 1}`,
    concepto,
    tipo: 'gasto',
    categoria: clasificarCategoriaGasto(concepto),
    mes: getMonthNameEs(fecha),
    fecha,
    montoBs,
    tasaBcv,
    montoUsd: montoBs / tasaBcv,
  })),
  tesoreria: RAW_TESORERIA.map(
    ([nro, integrante, cedula, fecha, referencia, montoBs, tasaBcv]): PagoTesoreria => ({
      nro,
      integrante,
      cedula,
      fecha,
      mes: getMonthNameEs(fecha),
      referencia,
      montoBs,
      tasaBcv,
      montoUsd: montoBs / tasaBcv,
    })
  ),
  conversiones: {
    comprasUsdt: [
      {
        id: 'buy-1',
        tipo: 'compra_usdt',
        fecha: '2026-10-08',
        montoBs: 100000.0,
        tasa: 1018.9,
        montoUsdt: 98.08,
        plataforma: 'Binance',
        comentario: 'De este total de bolívares se hizo la adquisición de USDT',
      },
      {
        id: 'buy-2',
        tipo: 'compra_usdt',
        fecha: '2026-10-18',
        montoBs: 100000.0,
        tasa: 1007.0,
        montoUsdt: 99.24,
        plataforma: 'Binance',
        comentario: 'De este total de bolívares se hizo la adquisición de USDT',
      },
    ],
    ventasUsdt: [
      {
        id: 'sell-1',
        tipo: 'venta_usdt',
        fecha: '2026-11-17',
        montoUsdt: 14.13,
        plataforma: 'Binance',
        tasa: 1065.5,
        montoBs: 15000.0,
        comentario: 'De este total de USDT se hizo la adquisición de bolívares',
      },
      {
        id: 'sell-2',
        tipo: 'venta_usdt',
        fecha: '2026-11-19',
        montoUsdt: 18.92,
        plataforma: 'Binance',
        tasa: 1060.0,
        montoBs: 20000.0,
        comentario: 'De este total de USDT se hizo la adquisición de bolívares',
      },
      {
        id: 'sell-3',
        tipo: 'venta_usdt',
        fecha: '2026-11-22',
        montoUsdt: 192.49,
        plataforma: 'Binance',
        tasa: 1086.2,
        montoBs: 209020.0,
        comentario: 'De este total de USDT se hizo la adquisición de bolívares',
      },
      {
        id: 'sell-4',
        tipo: 'venta_usdt',
        fecha: '2026-11-27',
        montoUsdt: 1.18,
        plataforma: 'Binance',
        tasa: 1063.45,
        montoBs: 1200.0,
        comentario: 'De este total de USDT se hizo la adquisición de bolívares',
      },
      {
        id: 'sell-5',
        tipo: 'venta_usdt',
        fecha: '2026-11-28',
        montoUsdt: 0.98,
        plataforma: 'Binance',
        tasa: 1080.0,
        montoBs: 1000.0,
        comentario: 'De este total de USDT se hizo la adquisición de bolívares',
      },
    ],
  },
};
