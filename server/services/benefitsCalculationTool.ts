import { calcularBeneficios, normalizeBenefitsMotivo, type BenefitsCalculationInput, type BenefitsCalculationOutput } from './benefitsCalculationService.js';

export const BENEFITS_CALCULATION_TOOL = {
  type: 'function',
  function: {
    name: 'calculate_bolivian_benefits',
    description:
      'Calcula beneficios sociales y líquido pagable en Bolivianos (Bs) según la legislación laboral boliviana usando únicamente: 1) Datos Generales y fechas de ingreso/retiro, 2) Liquidación Promedio Indemnizable (tres últimos salarios), 3) Beneficios Sociales (indemnización >90 días en despido o renuncia voluntaria, desahucio de 3 salarios en despido injustificado sin previo aviso, aguinaldo proporcional, vacaciones no utilizadas según días pendientes y antigüedad, prima legal y sueldos devengados), y 4) Deducciones (anticipos o aportes) e Importe Líquido.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        datos_generales: {
          type: 'object',
          additionalProperties: false,
          description: '1. Datos Generales de la empresa, del trabajador y fechas exactas de ingreso y retiro.',
          properties: {
            razon_social: { type: 'string', description: 'Nombre o razón social de la empresa' },
            actividad_economica: { type: 'string', description: 'Actividad económica de la empresa' },
            domicilio_empresa: { type: 'string', description: 'Domicilio de la empresa' },
            nombre_trabajador: { type: 'string', description: 'Nombre completo del trabajador' },
            ci: { type: 'string', description: 'Carnet de identidad (CI)' },
            edad: { type: 'integer', minimum: 0, description: 'Edad del trabajador' },
            estado_civil: { type: 'string', description: 'Estado civil del trabajador' },
            profesion_ocupacion: { type: 'string', description: 'Profesión u ocupación del trabajador' },
            fecha_ingreso: { type: 'string', description: 'Fecha exacta de ingreso (YYYY-MM-DD o DD/MM/YYYY)' },
            fecha_retiro: { type: 'string', description: 'Fecha exacta de retiro (YYYY-MM-DD o DD/MM/YYYY)' },
            motivo_retiro: {
              type: 'string',
              enum: [
                'Despido Injustificado',
                'Renuncia Voluntaria',
                'Despido Justificado',
                'Fin de contrato a plazo fijo',
                'RETIRO_FORZOSO',
                'RENUNCIA_VOLUNTARIA',
                'DESPIDO_JUSTIFICADO',
                'FIN_CONTRATO',
              ],
              description: 'Causal de retiro (Despido Injustificado aplica desahucio de 3 salarios promedio; Renuncia Voluntaria e injustificado aplican indemnización si supera 90 días).',
            },
          },
          required: ['fecha_ingreso', 'fecha_retiro', 'motivo_retiro'],
        },
        liquidacion_promedio_indemnizable: {
          type: 'object',
          additionalProperties: false,
          description: '2. Registro de los tres últimos salarios ganados por el trabajador para calcular el promedio indemnizable (SPI).',
          properties: {
            salario_mes_1: { type: 'number', minimum: 0.01, description: 'Último salario mensual ganado (Bs)' },
            salario_mes_2: { type: 'number', minimum: 0.01, description: 'Penúltimo salario mensual ganado (Bs)' },
            salario_mes_3: { type: 'number', minimum: 0.01, description: 'Antepenúltimo salario mensual ganado (Bs)' },
          },
          required: ['salario_mes_1', 'salario_mes_2', 'salario_mes_3'],
        },
        beneficios_sociales: {
          type: 'object',
          additionalProperties: false,
          description: '3. Beneficios Sociales adicionales a los calculados automáticamente por tiempo de servicio (indemnización, desahucio y aguinaldo proporcional).',
          properties: {
            dias_vacaciones_pendientes: {
              type: 'number',
              minimum: 0,
              description: 'Días de vacaciones no utilizadas pendientes de pago (adicionales a la proporción por antigüedad)',
            },
            sueldos_devengados_dias: {
              type: 'number',
              minimum: 0,
              description: 'Días trabajados pendientes de pago (sueldos devengados)',
            },
            prima_legal_monto: {
              type: 'number',
              minimum: 0,
              description: 'Prima legal en Bs, si corresponde por utilidades anuales',
            },
          },
          required: ['dias_vacaciones_pendientes'],
        },
        deducciones: {
          type: 'object',
          additionalProperties: false,
          description: '4. Deducciones por anticipos o aportes correspondientes para obtener el líquido pagable en Bolivianos (Bs).',
          properties: {
            deducciones_monto: {
              type: 'number',
              minimum: 0,
              description: 'Monto total de anticipos o aportes a descontar en Bolivianos (Bs)',
            },
          },
          required: ['deducciones_monto'],
        },
      },
      required: [
        'datos_generales',
        'liquidacion_promedio_indemnizable',
        'beneficios_sociales',
        'deducciones',
      ],
    },
  },
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const normalizeToBolivianDate = (value: string): string => {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      throw new Error('La herramienta recibió una fecha calendario inválida.');
    }
    return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
  }
  if (/^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/.test(trimmed)) {
    const [day, month, year] = trimmed.split('/').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      throw new Error('La herramienta recibió una fecha calendario inválida.');
    }
    return trimmed;
  }
  throw new Error('Las fechas deben tener formato YYYY-MM-DD o DD/MM/YYYY.');
};

const normalizeMotive = (rawMotive: unknown): BenefitsCalculationInput['motivo'] => {
  const value = String(rawMotive ?? '').trim();
  const motiveMap: Record<string, BenefitsCalculationInput['motivo']> = {
    RETIRO_FORZOSO: 'Despido Injustificado',
    DESPIDO_INJUSTIFICADO: 'Despido Injustificado',
    'Despido Injustificado': 'Despido Injustificado',
    RENUNCIA_VOLUNTARIA: 'Renuncia Voluntaria',
    'Renuncia Voluntaria': 'Renuncia Voluntaria',
    DESPIDO_JUSTIFICADO: 'Despido Justificado',
    'Despido Justificado': 'Despido Justificado',
    FIN_CONTRATO: 'Fin de contrato a plazo fijo',
    'Fin de contrato a plazo fijo': 'Fin de contrato a plazo fijo',
  };
  const mapped = motiveMap[value] ?? normalizeBenefitsMotivo(value);
  if (!mapped) {
    throw new Error('Faltan datos válidos para calcular. Solicita fechas, causal, tres remuneraciones y datos de vacaciones y aguinaldo.');
  }
  return mapped;
};

const buildToolResponse = (result: BenefitsCalculationOutput): Record<string, unknown> => ({
  estado: result.estado,
  datos_generales: {
    razon_social: result.datosGenerales.razonSocial || '',
    actividad_economica: result.datosGenerales.actividadEconomica || '',
    domicilio_empresa: result.datosGenerales.domicilioEmpresa || '',
    nombre_trabajador: result.datosGenerales.nombreTrabajador || '',
    ci: result.datosGenerales.ci || '',
    edad: result.datosGenerales.edad ?? null,
    estado_civil: result.datosGenerales.estadoCivil || '',
    profesion: result.datosGenerales.profesion || '',
    fecha_ingreso: result.fechaIngreso,
    fecha_retiro: result.fechaRetiro,
    motivo_retiro: result.motivo,
    tiempo_servicio: result.tiempoServicio,
  },
  liquidacion_promedio_indemnizable: {
    salario_mes_1: result.remuneraciones.mes1,
    salario_mes_2: result.remuneraciones.mes2,
    salario_mes_3: result.remuneraciones.mes3,
    sumatoria_tres_meses: result.remuneraciones.sumatoria,
    sueldo_promedio_indemnizable_spi: result.spi,
  },
  beneficios_sociales: {
    indemnizacion_tiempo_servicio: result.indemnizacion,
    desahucio: result.desahucio,
    aguinaldo_proporcional: result.aguinaldo,
    vacaciones_no_utilizadas: result.vacaciones,
    otros_conceptos: {
      sueldos_devengados: result.sueldosDevengados,
      prima_legal: result.primaAnual,
      otros: result.otrosConceptos,
    },
    subtotal_beneficios: result.subtotalBeneficios,
  },
  deducciones_importe_liquido: {
    subtotal_beneficios: result.subtotalBeneficios,
    deducciones: result.deducciones,
    liquido_pagable_bs: result.totalLiquidoPagable,
    liquido_pagable_letras: result.totalEnLetras,
  },
  bases_salariales: result.basesSalariales,
  calculo_antiguedad: result.calculoAntiguedad,
  desglose_beneficios: result.desgloseBeneficios,
  subtotal_beneficios: result.subtotalBeneficios,
  deducciones: result.deducciones,
  actualizacion_mora: {
    aplica: result.actualizacionUfv.aplica,
    ufv_fecha_retiro: result.actualizacionUfv.ufvRetiro,
    ufv_fecha_pago: result.actualizacionUfv.ufvPago,
    monto_actualizado: result.actualizacionUfv.montoActualizado,
    multa_treinta_porciento: result.multaTreintaPorciento,
  },
  total_liquido_pagable: result.totalLiquidoPagable,
  observaciones_legales: result.observacionesLegales,
  resultado: result,
});

export const executeBenefitsCalculationTool = (payload: unknown): Record<string, unknown> => {
  if (!isRecord(payload)) {
    throw new Error('Faltan datos válidos para calcular. Solicita fechas, causal, tres remuneraciones y datos de vacaciones.');
  }

  // Formato 1: Esquema estructurado de 4 secciones (Datos Generales, Liquidación Promedio Indemnizable, Beneficios Sociales, Deducciones)
  if (isRecord(payload.datos_generales) && isRecord(payload.liquidacion_promedio_indemnizable)) {
    const general = payload.datos_generales;
    const lpi = payload.liquidacion_promedio_indemnizable;
    const beneficios = isRecord(payload.beneficios_sociales) ? payload.beneficios_sociales : {};
    const deduccionesObj = isRecord(payload.deducciones) ? payload.deducciones : {};

    if (typeof general.fecha_ingreso !== 'string' || typeof general.fecha_retiro !== 'string') {
      throw new Error('Faltan las fechas exactas de ingreso y retiro en datos_generales.');
    }
    const s1 = Number(lpi.salario_mes_1);
    const s2 = Number(lpi.salario_mes_2);
    const s3 = Number(lpi.salario_mes_3);
    if (![s1, s2, s3].every((val) => Number.isFinite(val) && val > 0)) {
      throw new Error('Se requieren los tres últimos salarios mayores a cero para calcular la Liquidación Promedio Indemnizable.');
    }

    const result = calcularBeneficios({
      datosGenerales: {
        razonSocial: typeof general.razon_social === 'string' ? general.razon_social : '',
        actividadEconomica: typeof general.actividad_economica === 'string' ? general.actividad_economica : '',
        domicilioEmpresa: typeof general.domicilio_empresa === 'string' ? general.domicilio_empresa : '',
        nombreTrabajador: typeof general.nombre_trabajador === 'string' ? general.nombre_trabajador : '',
        ci: typeof general.ci === 'string' ? general.ci : '',
        edad: typeof general.edad === 'number' && Number.isFinite(general.edad) ? general.edad : undefined,
        estadoCivil: typeof general.estado_civil === 'string' ? general.estado_civil : '',
        profesion: typeof general.profesion_ocupacion === 'string' ? general.profesion_ocupacion : '',
      },
      fechaIngreso: normalizeToBolivianDate(general.fecha_ingreso),
      fechaRetiro: normalizeToBolivianDate(general.fecha_retiro),
      motivo: normalizeMotive(general.motivo_retiro),
      salarioMes1: s1,
      salarioMes2: s2,
      salarioMes3: s3,
      diasVacacionesPendientes: Number(beneficios.dias_vacaciones_pendientes ?? 0),
      diasSueldoPendientePago: Number(beneficios.sueldos_devengados_dias ?? 0),
      primaLegal: Number(beneficios.prima_legal_monto ?? 0),
      deducciones: Number(deduccionesObj.deducciones_monto ?? 0),
    });

    return buildToolResponse(result);
  }

  // Formato 2: Esquema previo compatible (periodo_laboral + remuneraciones_ultimos_tres_meses + detalles_beneficios)
  if (
    isRecord(payload.periodo_laboral) &&
    Array.isArray(payload.remuneraciones_ultimos_tres_meses) &&
    payload.remuneraciones_ultimos_tres_meses.length === 3 &&
    isRecord(payload.detalles_beneficios)
  ) {
    const period = payload.periodo_laboral;
    const wages = payload.remuneraciones_ultimos_tres_meses;
    const details = payload.detalles_beneficios;
    const update = isRecord(payload.actualizacion_mora)
      ? payload.actualizacion_mora
      : { aplica_actualizacion: false, ufv_fecha_retiro: 0, ufv_fecha_pago: 0 };
    const general = isRecord(payload.datos_generales) ? payload.datos_generales : {};

    const remunerationIsValid = wages.every(
      (item) =>
        isRecord(item) &&
        typeof item.remuneracion_basica === 'number' &&
        typeof item.bono_antiguedad === 'number' &&
        typeof item.otros_bonos === 'number' &&
        typeof item.mes === 'string'
    );
    const vacations = details.vacaciones_gestion_completas;
    if (
      typeof period.fecha_ingreso !== 'string' ||
      typeof period.fecha_retiro !== 'string' ||
      !remunerationIsValid ||
      !isRecord(vacations) ||
      typeof vacations.dias_pendientes !== 'number'
    ) {
      throw new Error('Faltan datos válidos para calcular. Solicita fechas, causal, tres remuneraciones y datos de vacaciones y aguinaldo.');
    }

    const aplicaActualizacion = Boolean(update.aplica_actualizacion);
    const ufvRetiro = Number(update.ufv_fecha_retiro ?? 0);
    const ufvPago = Number(update.ufv_fecha_pago ?? 0);
    if (aplicaActualizacion && (ufvRetiro <= 0 || ufvPago <= 0)) {
      throw new Error('Para aplicar la actualización por mora se necesitan ambos valores UFV, mayores que cero.');
    }

    const salaries = wages.map(
      (month) => Number(month.remuneracion_basica) + Number(month.bono_antiguedad) + Number(month.otros_bonos)
    );
    const vacationDuodecimas = isRecord(details.vacaciones_duodecimas) ? details.vacaciones_duodecimas : undefined;
    const aguinaldoDuodecimas = isRecord(details.aguinaldo_duodecimas) ? details.aguinaldo_duodecimas : undefined;

    const result = calcularBeneficios({
      datosGenerales: {
        razonSocial: typeof general.razon_social === 'string' ? general.razon_social : '',
        actividadEconomica: typeof general.actividad_economica === 'string' ? general.actividad_economica : '',
        domicilioEmpresa: typeof general.domicilio_empresa === 'string' ? general.domicilio_empresa : '',
        nombreTrabajador: typeof general.nombre_trabajador === 'string' ? general.nombre_trabajador : '',
        ci: typeof general.ci === 'string' ? general.ci : '',
        edad: typeof general.edad === 'number' ? general.edad : undefined,
        estadoCivil: typeof general.estado_civil === 'string' ? general.estado_civil : '',
        profesion: typeof general.profesion_ocupacion === 'string' ? general.profesion_ocupacion : '',
      },
      fechaIngreso: normalizeToBolivianDate(period.fecha_ingreso),
      fechaRetiro: normalizeToBolivianDate(period.fecha_retiro),
      motivo: normalizeMotive(period.motivo_retiro),
      salarioMes1: salaries[0],
      salarioMes2: salaries[1],
      salarioMes3: salaries[2],
      diasVacacionesPendientes: vacations.dias_pendientes,
      ...(vacationDuodecimas && typeof vacationDuodecimas.meses === 'number' && typeof vacationDuodecimas.dias === 'number'
        ? { mesesVacacionesDuodecimas: vacationDuodecimas.meses, diasVacacionesDuodecimas: vacationDuodecimas.dias }
        : {}),
      ...(aguinaldoDuodecimas && typeof aguinaldoDuodecimas.meses === 'number' && typeof aguinaldoDuodecimas.dias === 'number'
        ? { mesesAguinaldoDuodecimas: aguinaldoDuodecimas.meses, diasAguinaldoDuodecimas: aguinaldoDuodecimas.dias }
        : {}),
      diasSueldoPendientePago: Number(details.sueldos_devengados_dias ?? 0),
      primaLegal: Number(details.prima_legal_monto ?? 0),
      deducciones: Number(details.deducciones_monto ?? 0),
      otrosConceptos: Number(details.otros_conceptos_monto ?? 0),
      plazoCumplido: !aplicaActualizacion,
      ...(aplicaActualizacion ? { ufvRetiro, ufvPago } : {}),
    });

    return buildToolResponse(result);
  }

  throw new Error('Faltan datos válidos para calcular. Solicita fechas, causal, tres remuneraciones y datos de vacaciones y aguinaldo.');
};
