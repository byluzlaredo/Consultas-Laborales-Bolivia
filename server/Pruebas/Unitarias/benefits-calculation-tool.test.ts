import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BENEFITS_CALCULATION_TOOL,
  executeBenefitsCalculationTool,
} from '../../services/benefitsCalculationTool.js';

const calculatorPayload = {
  datos_generales: {
    razon_social: 'Empresa Boliviana S.R.L.',
    actividad_economica: 'Comercio y Servicios',
    domicilio_empresa: 'Av. Mariscal Santa Cruz N° 1234, La Paz',
    nombre_trabajador: 'Juan Pérez Mamani',
    ci: '4829104 LP',
    edad: 34,
    estado_civil: 'Casado',
    profesion_ocupacion: 'Contador General',
    fecha_ingreso: '2021-01-15',
    fecha_retiro: '2024-01-15',
    motivo_retiro: 'Despido Injustificado',
  },
  liquidacion_promedio_indemnizable: {
    salario_mes_1: 3500,
    salario_mes_2: 3500,
    salario_mes_3: 3500,
  },
  beneficios_sociales: {
    dias_vacaciones_pendientes: 15,
    sueldos_devengados_dias: 0,
    prima_legal_monto: 0,
  },
  deducciones: {
    deducciones_monto: 500,
  },
};

const legacyPayload = {
  datos_generales: { nombre_trabajador: 'María' },
  periodo_laboral: {
    fecha_ingreso: '2020-01-01',
    fecha_retiro: '2026-01-01',
    motivo_retiro: 'RETIRO_FORZOSO',
  },
  remuneraciones_ultimos_tres_meses: [
    { mes: 'octubre', remuneracion_basica: 1000, bono_antiguedad: 100, otros_bonos: 50 },
    { mes: 'noviembre', remuneracion_basica: 1000, bono_antiguedad: 100, otros_bonos: 50 },
    { mes: 'diciembre', remuneracion_basica: 1000, bono_antiguedad: 100, otros_bonos: 50 },
  ],
  detalles_beneficios: {
    vacaciones_gestion_completas: { periodo: '2025-2026', dias_pendientes: 5 },
    vacaciones_duodecimas: { meses: 0, dias: 0 },
    aguinaldo_duodecimas: { meses: 0, dias: 0 },
    sueldos_devengados_dias: 2,
    otros_conceptos_monto: 75,
  },
  actualizacion_mora: {
    aplica_actualizacion: false,
    ufv_fecha_retiro: 0,
    ufv_fecha_pago: 0,
  },
};

test('registra la herramienta calculate_bolivian_benefits con los 4 bloques de la calculadora', () => {
  assert.equal(BENEFITS_CALCULATION_TOOL.type, 'function');
  assert.equal(BENEFITS_CALCULATION_TOOL.function.name, 'calculate_bolivian_benefits');
  assert.deepEqual(BENEFITS_CALCULATION_TOOL.function.parameters.required, [
    'datos_generales',
    'liquidacion_promedio_indemnizable',
    'beneficios_sociales',
    'deducciones',
  ]);
});

test('calcula los 4 bloques conforme a la legislación boliviana (Datos Generales, SPI, Beneficios Sociales y Deducciones)', () => {
  const result = executeBenefitsCalculationTool(calculatorPayload);

  assert.equal(result.estado, 'exitoso');
  const lpi = result.liquidacion_promedio_indemnizable as Record<string, number>;
  assert.equal(lpi.sueldo_promedio_indemnizable_spi, 3500);

  const desglose = result.desglose_beneficios as Record<string, number>;
  assert.equal(desglose.indemnizacion, 10509.72);
  assert.equal(desglose.desahucio, 10500);
  assert.equal(desglose.aguinaldoProporcional, 145.83);
  assert.equal(desglose.vacacionesPendientes, 1754.86);
  assert.equal(result.subtotal_beneficios, 22910.41);
  assert.equal(result.deducciones, 500);
  assert.equal(result.total_liquido_pagable, 22410.41);
});

test('mantiene compatibilidad con el payload desglosado por componentes remunerativos', () => {
  const result = executeBenefitsCalculationTool(legacyPayload);

  assert.equal(result.estado, 'exitoso');
  assert.deepEqual(result.bases_salariales, { spi: 1150, baseAguinaldo: 1150, baseVacacion: 1150 });
  assert.equal((result.desglose_beneficios as Record<string, number>).desahucio, 3450);
  assert.equal((result.desglose_beneficios as Record<string, number>).sueldosDevengados, 76.67);
  assert.equal((result.desglose_beneficios as Record<string, number>).otrosConceptos, 75);
  assert.equal(result.total_liquido_pagable, 10696.53);
});

test('no ejecuta actualización UFV si faltan valores positivos', () => {
  assert.throws(() => executeBenefitsCalculationTool({
    ...legacyPayload,
    actualizacion_mora: {
      aplica_actualizacion: true,
      ufv_fecha_retiro: 0,
      ufv_fecha_pago: 0,
    },
  }), /ambos valores UFV/);
});

test('rechaza fechas calendario inválidas en los argumentos de herramienta', () => {
  assert.throws(() => executeBenefitsCalculationTool({
    ...calculatorPayload,
    datos_generales: { ...calculatorPayload.datos_generales, fecha_retiro: '2026-02-30' },
  }), /fecha calendario inválida/);
});

test('calcula aguinaldo de 2 meses y 20 días como Bs 3,423.05 cuando SPI es 15,384.46', () => {
  const result = executeBenefitsCalculationTool({
    ...calculatorPayload,
    datos_generales: {
      ...calculatorPayload.datos_generales,
      fecha_ingreso: '2023-01-01',
      fecha_retiro: '2024-03-20',
    },
    liquidacion_promedio_indemnizable: {
      salario_mes_1: 15384.46,
      salario_mes_2: 15384.46,
      salario_mes_3: 15384.46,
    },
  });

  const desglose = result.desglose_beneficios as Record<string, number>;
  assert.equal(desglose.aguinaldoProporcional, 3423.05);
});

test('reproduce exactamente el Finiquito de referencia (Bs 93,806.87 con duodécimas de vacación y Bs 92,396.63 sin duodécimas)', () => {
  const result = executeBenefitsCalculationTool({
    datos_generales: {
      fecha_ingreso: '2024-01-15',
      fecha_retiro: '2026-03-20',
      motivo_retiro: 'Despido Injustificado',
    },
    liquidacion_promedio_indemnizable: {
      salario_mes_1: 15054.48,
      salario_mes_2: 15549.48,
      salario_mes_3: 15549.48,
    },
    beneficios_sociales: {
      dias_vacaciones_pendientes: 18,
    },
    deducciones: {
      deducciones_monto: 0,
    },
  });

  const fullResult = result.resultado as {
    spi: number;
    desahucio: { subtotal: number };
    indemnizacion: { porAnos: number; porMeses: number; porDias: number; subtotal: number };
    aguinaldo: { subtotal: number };
    vacaciones: { diasProporcionales: number; montoProporcional: number; montoCompleto: number; subtotal: number };
    totalFiniquito: number;
  };
  assert.equal(fullResult.spi, 15384.48);
  assert.equal(fullResult.desahucio.subtotal, 46153.44);
  assert.equal(fullResult.indemnizacion.porAnos, 30768.96);
  assert.equal(fullResult.indemnizacion.porMeses, 2564.08);
  assert.equal(fullResult.indemnizacion.porDias, 256.41);
  assert.equal(fullResult.aguinaldo.subtotal, 3423.05);
  assert.equal(fullResult.vacaciones.diasProporcionales, 2.75);
  assert.equal(fullResult.vacaciones.montoProporcional, 1410.24);
  assert.equal(fullResult.vacaciones.montoCompleto, 9230.69);
  assert.equal(fullResult.totalFiniquito, 93806.87);
  assert.equal(Math.round((fullResult.totalFiniquito - fullResult.vacaciones.montoProporcional) * 100) / 100, 92396.63);
});
