/**
 * Motor matemático orientativo. Las reglas requieren validación jurídica externa.
 */

export interface BenefitsGeneralData {
  razonSocial?: string;
  actividadEconomica?: string;
  domicilioEmpresa?: string;
  nombreTrabajador?: string;
  ci?: string;
  edad?: number;
  estadoCivil?: string;
  profesion?: string;
}

export interface BenefitsCalculationInput {
  datosGenerales?: BenefitsGeneralData;
  razonSocial?: string;
  actividadEconomica?: string;
  domicilioEmpresa?: string;
  nombreTrabajador?: string;
  ci?: string;
  edad?: number;
  estadoCivil?: string;
  profesion?: string;
  fechaIngreso: string; // DD/MM/YYYY
  fechaRetiro: string; // DD/MM/YYYY
  motivo: 'Despido Injustificado' | 'Renuncia Voluntaria' | 'Despido Justificado' | 'Fin de contrato a plazo fijo';
  salarioMes1: number; // Último mes
  salarioMes2: number; // Penúltimo mes
  salarioMes3: number; // Antepenúltimo mes
  diasVacacionesPendientes: number;
  diasVacacionesDuodecimasTomadas?: number;
  diasSueldoPendientePago?: number;
  quinqueniosPagados?: number;
  otrosConceptos?: number;
  primaLegal?: number;
  deducciones?: number;
  mesesVacacionesDuodecimas?: number;
  diasVacacionesDuodecimas?: number;
  mesesAguinaldoDuodecimas?: number;
  diasAguinaldoDuodecimas?: number;
  mesesPrima?: number;
  diasPrima?: number;
  plazoCumplido?: boolean;
  fechaPago?: string;
  ufvRetiro?: number;
  ufvPago?: number;
}

function isValidDate(value: string): boolean {
  if (!/^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\/\d{4}$/.test(value)) return false;
  const date = parseFecha(value);
  const [day, month, year] = value.split('/').map(Number);
  return date.getDate() === day && date.getMonth() + 1 === month && date.getFullYear() === year;
}

export interface BenefitsCalculationOutput {
  estado: 'exitoso';
  datosGenerales: BenefitsGeneralData & {
    fechaIngreso: string;
    fechaRetiro: string;
    motivo: string;
  };
  liquidacionPromedioIndemnizable: {
    salarioMes1: number;
    salarioMes2: number;
    salarioMes3: number;
    sumatoria: number;
    promedioIndemnizable: number;
  };
  calculoAntiguedad: { anios: number; meses: number; dias: number };
  basesSalariales: { spi: number; baseAguinaldo: number; baseVacacion: number };
  desgloseBeneficios: {
    indemnizacion: number;
    desahucio: number;
    aguinaldoProporcional: number;
    vacacionesPendientes: number;
    sueldosDevengados: number;
    primaAnual: number;
    otrosConceptos: number;
    deducciones: number;
  };
  totalLiquidoPagable: number;
  observacionesLegales: string[];
  // Parámetros de entrada
  trabajador?: string;
  motivo: string;
  fechaIngreso: string;
  fechaRetiro: string;
  tiempoServicio: {
    anos: number;
    meses: number;
    dias: number;
    totalDiasComerciales: number;
  };
  remuneraciones: {
    mes1: number;
    mes2: number;
    mes3: number;
    sumatoria: number;
  };
  
  // Base de cálculo
  spi: number; // Sueldo Promedio Indemnizable
  salarioDiario: number; // SPI / 30
  salarioDiarioComercial: number; // SPI / 360

  // Detalles de cálculo
  indemnizacion: {
    porAnos: number;
    porMeses: number;
    porDias: number;
    quinqueniosDescontados: number;
    subtotal: number;
  };
  desahucio: {
    aplica: boolean;
    razon: string;
    subtotal: number;
  };
  aguinaldo: {
    mesesEnGestion: number;
    diasEnGestion: number;
    porMeses: number;
    porDias: number;
    subtotal: number;
  };
  vacaciones: {
    diasPendientes: number;
    diasProporcionales: number;
    escalaAnual: number;
    montoCompleto: number;
    montoProporcional: number;
    subtotal: number;
  };
  sueldosDevengados: { diasPendientes: number; subtotal: number };
  primaAnual: { meses: number; dias: number; montoDeclarado: number; subtotal: number };
  otrosConceptos: number;
  subtotalBeneficios: number;
  deducciones: number;
  actualizacionUfv: { aplica: boolean; ufvRetiro: number | null; ufvPago: number | null; montoActualizado: number };
  multaTreintaPorciento: number;

  // Totales
  totalFiniquito: number;
  totalEnLetras: string;
  
  // Validaciones
  requiereValidacion: boolean;
  avisos: string[];
}

export const INVALID_BENEFITS_INPUT_MESSAGE = 'Ingrese fechas y montos válidos para realizar el cálculo';

export function normalizeBenefitsMotivo(
  rawMotivo: unknown
): BenefitsCalculationInput['motivo'] | null {
  const normalized = String(rawMotivo ?? '').trim().toLowerCase();
  if (normalized === 'despido injustificado' || normalized === 'retiro forzoso') {
    return 'Despido Injustificado';
  }
  if (normalized === 'renuncia voluntaria') {
    return 'Renuncia Voluntaria';
  }
  if (normalized === 'despido justificado') {
    return 'Despido Justificado';
  }
  if (normalized === 'fin de contrato a plazo fijo' || normalized === 'otra causa') {
    return 'Fin de contrato a plazo fijo';
  }
  return null;
}

export function validateBenefitsInput(input: BenefitsCalculationInput): { valid: boolean; message?: string } {
  const datesAreValid = [input.fechaIngreso, input.fechaRetiro].every(isValidDate);
  const salariesAreValid = [input.salarioMes1, input.salarioMes2, input.salarioMes3]
    .every((value) => Number.isFinite(value) && value > 0);
  const vacationDaysAreValid = Number.isFinite(input.diasVacacionesPendientes) && input.diasVacacionesPendientes >= 0;
  const optionalAmounts = [
    input.diasSueldoPendientePago ?? 0,
    input.quinqueniosPagados ?? 0,
    input.otrosConceptos ?? 0,
    input.mesesPrima ?? 0,
    input.diasPrima ?? 0,
    input.mesesVacacionesDuodecimas ?? 0,
    input.diasVacacionesDuodecimas ?? 0,
    input.mesesAguinaldoDuodecimas ?? 0,
    input.diasAguinaldoDuodecimas ?? 0,
    input.primaLegal ?? 0,
    input.deducciones ?? 0,
    input.ufvRetiro ?? 0,
    input.ufvPago ?? 0,
  ];
  const optionalAmountsAreValid = optionalAmounts.every((value) => Number.isFinite(value) && value >= 0)
    && Number.isInteger(input.quinqueniosPagados ?? 0)
    && Number.isInteger(input.mesesPrima ?? 0)
    && Number.isInteger(input.diasSueldoPendientePago ?? 0)
    && (input.mesesPrima ?? 0) <= 12
    && (input.diasPrima ?? 0) < 30
    && (input.mesesVacacionesDuodecimas ?? 0) <= 12
    && (input.diasVacacionesDuodecimas ?? 0) < 30
    && (input.mesesAguinaldoDuodecimas ?? 0) <= 12
    && (input.diasAguinaldoDuodecimas ?? 0) < 30
    && (input.ufvRetiro === undefined || input.ufvRetiro > 0)
    && (input.ufvPago === undefined || input.ufvPago > 0)
    && Boolean(input.ufvRetiro) === Boolean(input.ufvPago);
  const paymentDateIsValid = input.fechaPago === undefined || isValidDate(input.fechaPago);
  const reasonIsValid = normalizeBenefitsMotivo(input.motivo) !== null;

  if (!datesAreValid || !salariesAreValid || !vacationDaysAreValid || !optionalAmountsAreValid || !paymentDateIsValid || !reasonIsValid) {
    return { valid: false, message: INVALID_BENEFITS_INPUT_MESSAGE };
  }

  const ingreso = parseFecha(input.fechaIngreso);
  const retiro = parseFecha(input.fechaRetiro);
  const [ingresoDia, ingresoMes, ingresoAno] = input.fechaIngreso.split('/').map(Number);
  const [retiroDia, retiroMes, retiroAno] = input.fechaRetiro.split('/').map(Number);
  const datesWereNormalized = ingreso.getDate() !== ingresoDia
    || ingreso.getMonth() + 1 !== ingresoMes
    || ingreso.getFullYear() !== ingresoAno
    || retiro.getDate() !== retiroDia
    || retiro.getMonth() + 1 !== retiroMes
    || retiro.getFullYear() !== retiroAno;
  if (datesWereNormalized) return { valid: false, message: INVALID_BENEFITS_INPUT_MESSAGE };
  if (retiro < ingreso) return { valid: false, message: INVALID_BENEFITS_INPUT_MESSAGE };

  return { valid: true };
}

/**
 * Convierte una fecha DD/MM/YYYY a objeto Date
 */
function parseFecha(fecha: string): Date {
  const [dia, mes, ano] = fecha.split('/').map(Number);
  return new Date(ano, mes - 1, dia);
}

/**
 * Convierte una fecha en formato ISO a DD/MM/YYYY
 */
function formatFecha(date: Date): string {
  const dia = String(date.getDate()).padStart(2, '0');
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const ano = date.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

/**
 * Calcula el tiempo de servicio usando año comercial (360 días)
 */
function calcularTiempoServicio(
  fechaIngreso: Date,
  fechaRetiro: Date
): { anos: number; meses: number; dias: number; totalDiasComerciales: number } {
  const commercialDay = (date: Date): number =>
    date.getFullYear() * 360 + date.getMonth() * 30 + date.getDate() - 1;
  const totalDiasComerciales = commercialDay(fechaRetiro) - commercialDay(fechaIngreso) + 1;
  const anosDiff = Math.floor(totalDiasComerciales / 360);
  const remainingAfterYears = totalDiasComerciales - anosDiff * 360;
  const mesesDiff = Math.floor(remainingAfterYears / 30);
  const diasDiff = remainingAfterYears - mesesDiff * 30;

  return {
    anos: anosDiff,
    meses: mesesDiff,
    dias: diasDiff,
    totalDiasComerciales,
  };
}

/**
 * Calcula el Sueldo Promedio Indemnizable (SPI)
 */
function calcularSPI(salario1: number, salario2: number, salario3: number): number {
  return (salario1 + salario2 + salario3) / 3;
}

/**
 * Calcula la Indemnización por Tiempo de Servicios (Art. 13 LGT, D.S. 110)
 */
function calcularIndemnizacion(
  spi: number,
  anos: number,
  meses: number,
  dias: number,
  totalDiasComerciales: number,
  motivo: BenefitsCalculationInput['motivo'],
  quinqueniosPagados: number
): { porAnos: number; porMeses: number; porDias: number; quinqueniosDescontados: number; subtotal: number; avisos: string[] } {
  const avisos: string[] = [];

  if (motivo === 'Despido Justificado') {
    avisos.push('La indemnización no se incluyó para despido justificado; la causal y los antecedentes requieren revisión legal.');
    return { porAnos: 0, porMeses: 0, porDias: 0, quinqueniosDescontados: 0, subtotal: 0, avisos };
  }

  // Validar mínimo de 90 días
  if (totalDiasComerciales <= 90) {
    avisos.push('⚠️ Advertencia: Se requieren más de 90 días computables para la indemnización por tiempo de servicios.');
    return {
      porAnos: 0,
      porMeses: 0,
      porDias: 0,
      quinqueniosDescontados: 0,
      subtotal: 0,
      avisos,
    };
  }

  const porAnos = spi * anos;
  const porMeses = (spi / 12) * meses;
  const porDias = (spi / 360) * dias;
  const indemnizacionBruta = porAnos + porMeses + porDias;
  const quinqueniosDescontados = Math.min(indemnizacionBruta, spi * 5 * quinqueniosPagados);
  const subtotal = indemnizacionBruta - quinqueniosDescontados;

  return {
    porAnos: Math.round(porAnos * 100) / 100,
    porMeses: Math.round(porMeses * 100) / 100,
    porDias: Math.round(porDias * 100) / 100,
    quinqueniosDescontados: Math.round(quinqueniosDescontados * 100) / 100,
    subtotal: Math.round(subtotal * 100) / 100,
    avisos,
  };
}

/**
 * Calcula el desahucio según la causal de desvinculación seleccionada.
 */
function calcularDesahucio(
  spi: number,
  motivo: string
): { aplica: boolean; razon: string; subtotal: number } {
  if (motivo === 'Despido Injustificado') {
    return {
      aplica: true,
      razon: 'Aplicado exclusivamente por despido injustificado.',
      subtotal: Math.round(spi * 3 * 100) / 100,
    };
  }

  return {
    aplica: false,
    razon:
      motivo === 'Renuncia Voluntaria'
        ? 'No aplica desahucio en renuncia voluntaria.'
        : motivo === 'Despido Justificado'
          ? 'No aplica desahucio en despido justificado (Art. 16 LGT).'
          : 'No aplica desahucio por conclusión de contrato a plazo fijo.',
    subtotal: 0,
  };
}

export interface DeclaredDurationBenefitsEstimateInput {
  salaryMonthly: number;
  months: number;
  days: number;
  motive: BenefitsCalculationInput['motivo'];
}

export const estimateBenefitsByDeclaredDuration = (
  input: DeclaredDurationBenefitsEstimateInput
): {
  indemnizacion: number;
  desahucio: number;
  aguinaldoSiMismaGestion: number | null;
  totalSiAguinaldoPendiente: number | null;
} => {
  if (
    !Number.isFinite(input.salaryMonthly) || input.salaryMonthly <= 0
    || !Number.isInteger(input.months) || input.months < 0
    || !Number.isInteger(input.days) || input.days < 0 || input.days >= 30
  ) {
    throw new Error('La duración y el salario deben ser válidos para estimar beneficios.');
  }

  const totalDiasComerciales = input.months * 30 + input.days;
  const years = Math.floor(totalDiasComerciales / 360);
  const remainingDaysAfterYears = totalDiasComerciales - years * 360;
  const months = Math.floor(remainingDaysAfterYears / 30);
  const days = remainingDaysAfterYears - months * 30;
  const indemnizacion = calcularIndemnizacion(
    input.salaryMonthly,
    years,
    months,
    days,
    totalDiasComerciales,
    input.motive,
    0
  ).subtotal;
  const desahucio = calcularDesahucio(input.salaryMonthly, input.motive).subtotal;
  const aguinaldoSiMismaGestion = totalDiasComerciales <= 360
    ? Math.round((input.salaryMonthly / 12 * input.months + input.salaryMonthly / 360 * input.days) * 100) / 100
    : null;

  return {
    indemnizacion,
    desahucio,
    aguinaldoSiMismaGestion,
    totalSiAguinaldoPendiente: aguinaldoSiMismaGestion === null
      ? null
      : Math.round((indemnizacion + desahucio + aguinaldoSiMismaGestion) * 100) / 100,
  };
};

/**
 * Calcula el Aguinaldo proporcional de Navidad (Ley 18/12/1944)
 */
function calcularAguinaldo(
  spi: number,
  fechaIngreso: Date,
  fechaRetiro: Date,
  mesesDeclarados?: number,
  diasDeclarados?: number
): {
  mesesEnGestion: number;
  diasEnGestion: number;
  porMeses: number;
  porDias: number;
  subtotal: number;
  avisos: string[];
} {
  const avisos: string[] = [];

  const anoGestion = fechaRetiro.getFullYear();
  const inicioGestion = new Date(anoGestion, 0, 1);
  const fechaInicio = fechaIngreso > inicioGestion ? fechaIngreso : inicioGestion;

  const tiempoEnGestion = calcularTiempoServicio(fechaInicio, fechaRetiro);
  const mesesEnGestion = mesesDeclarados ?? tiempoEnGestion.anos * 12 + tiempoEnGestion.meses;
  const diasEnGestion = diasDeclarados ?? tiempoEnGestion.dias;

  const totalDiasEnGestion = tiempoEnGestion.totalDiasComerciales;
  if (totalDiasEnGestion < 90) {
    avisos.push('⚠️ Advertencia: Menos de 3 meses trabajados en la gestión. Aguinaldo puede no aplicar completamente.');
  }

  const porMeses = Math.round(((spi / 12) * mesesEnGestion) * 100) / 100;
  const fraccionMesDias = mesesEnGestion > 0
    ? Math.round((diasEnGestion / 30) * 100) / 100
    : diasEnGestion / 30;
  const porDias = Math.round(((spi / 12) * fraccionMesDias) * 100) / 100;
  const subtotal = Math.round((porMeses + porDias) * 100) / 100;

  return {
    mesesEnGestion,
    diasEnGestion,
    porMeses,
    porDias,
    subtotal,
    avisos,
  };
}

/**
 * Calcula las Vacaciones No Gozadas (Art. 44 LGT)
 */
function calcularVacaciones(
  spi: number,
  totalDiasComerciales: number,
  diasPendientes: number,
  mesesDeclarados?: number,
  diasDeclarados?: number,
  diasDuodecimasTomadas = 0
): {
  diasPendientes: number;
  diasProporcionalesGenerados: number;
  diasDuodecimasTomadas: number;
  diasProporcionales: number;
  escalaAnual: number;
  montoCompleto: number;
  montoProporcional: number;
  subtotal: number;
} {
  const escalaAnual = totalDiasComerciales > 10 * 360 ? 30 : totalDiasComerciales > 5 * 360 ? 20 : 15;
  const diasCicloActual = totalDiasComerciales % 360;
  const diasProporcionalesBase = mesesDeclarados !== undefined || diasDeclarados !== undefined
    ? escalaAnual * (mesesDeclarados ?? 0) / 12 + escalaAnual * (diasDeclarados ?? 0) / 360
    : totalDiasComerciales <= 360 ? 0 : escalaAnual * diasCicloActual / 360;
  const diasProporcionalesGenerados = Math.round(diasProporcionalesBase * 100) / 100;
  const tomados = Math.max(0, Math.min(diasDuodecimasTomadas, diasProporcionalesGenerados));
  const diasProporcionales = Math.max(0, diasProporcionalesBase - tomados);
  const montoCompleto = Math.round(((spi / 30) * diasPendientes) * 100) / 100;
  const montoProporcional = Math.round(((spi / 30) * diasProporcionales) * 100) / 100;
  const subtotal = Math.round((montoCompleto + montoProporcional) * 100) / 100;

  return {
    diasPendientes,
    diasProporcionalesGenerados,
    diasDuodecimasTomadas: Math.round(tomados * 100) / 100,
    diasProporcionales: Math.round(diasProporcionales * 100) / 100,
    escalaAnual,
    montoCompleto,
    montoProporcional,
    subtotal,
  };
}

/**
 * Convierte un número a letras en español
 */
function numberToWords(num: number): string {
  const unidades = ['', 'Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve'];
  const decenas = ['', '', 'Veinte', 'Treinta', 'Cuarenta', 'Cincuenta', 'Sesenta', 'Setenta', 'Ochenta', 'Noventa'];
  const centenas = ['', 'Ciento', 'Doscientos', 'Trescientos', 'Cuatrocientos', 'Quinientos', 'Seiscientos', 'Setecientos', 'Ochocientos', 'Novecientos'];

  const entero = Math.floor(num);
  const decimales = Math.round((num - entero) * 100);

  function convertirGrupo(n: number): string {
    if (n === 0) return '';

    let resultado = '';

    const c = Math.floor(n / 100);
    if (c > 0) {
      resultado += centenas[c];
    }

    const resto = n % 100;
    const d = Math.floor(resto / 10);
    const u = resto % 10;

    if (d === 1) {
      const speciales = ['Diez', 'Once', 'Doce', 'Trece', 'Catorce', 'Quince', 'Dieciséis', 'Diecisiete', 'Dieciocho', 'Diecinueve'];
      if (resultado) resultado += ' ';
      resultado += speciales[u];
    } else {
      if (d > 0) {
        if (resultado) resultado += ' ';
        resultado += decenas[d];
        if (u > 0) resultado += ' y ' + unidades[u];
      } else if (u > 0) {
        if (resultado) resultado += ' ';
        resultado += unidades[u];
      }
    }

    return resultado;
  }

  let palabras = '';
  if (entero >= 1000000) {
    const millones = Math.floor(entero / 1000000);
    const resto = entero % 1000000;
    palabras = millones === 1 ? 'Un Millón' : `${convertirGrupo(millones)} Millones`;
    if (resto > 0) palabras += ` ${resto >= 1000 ? `${convertirGrupo(Math.floor(resto / 1000))} Mil` : convertirGrupo(resto)}`;
    if (resto >= 1000 && resto % 1000 > 0) palabras += ` ${convertirGrupo(resto % 1000)}`;
  } else if (entero >= 1000) {
    const miles = Math.floor(entero / 1000);
    const resto = entero % 1000;
    palabras = miles === 1 ? 'Mil' : `${convertirGrupo(miles)} Mil`;
    if (resto > 0) palabras += ` ${convertirGrupo(resto)}`;
  } else {
    palabras = convertirGrupo(entero);
  }
  if (!palabras) palabras = 'Cero';

  // Pluralizar si es necesario
  if (entero === 1) {
    palabras = palabras.replace('Uno', 'Un');
  }

  return `${palabras} Bolivianos ${decimales.toString().padStart(2, '0')}/100`;
}

/**
 * Función principal de cálculo
 */
export function calcularBeneficios(input: BenefitsCalculationInput): BenefitsCalculationOutput {
  const avisos: string[] = [];

  const validation = validateBenefitsInput(input);
  if (!validation.valid) throw new Error(validation.message || INVALID_BENEFITS_INPUT_MESSAGE);

  const canonicalMotivo = normalizeBenefitsMotivo(input.motivo) ?? input.motivo;

  // Parsear fechas
  const fechaIngreso = parseFecha(input.fechaIngreso);
  const fechaRetiro = parseFecha(input.fechaRetiro);

  // Calcular tiempo de servicio
  const tiempoServicio = calcularTiempoServicio(fechaIngreso, fechaRetiro);

  // Calcular SPI
  const spi = calcularSPI(input.salarioMes1, input.salarioMes2, input.salarioMes3);

  // Calcular remuneraciones
  const remuneraciones = {
    mes1: input.salarioMes1,
    mes2: input.salarioMes2,
    mes3: input.salarioMes3,
    sumatoria: input.salarioMes1 + input.salarioMes2 + input.salarioMes3,
  };

  // Calcular componentes
  const indemnizacionData = calcularIndemnizacion(
    spi,
    tiempoServicio.anos,
    tiempoServicio.meses,
    tiempoServicio.dias,
    tiempoServicio.totalDiasComerciales,
    canonicalMotivo,
    input.quinqueniosPagados ?? 0
  );
  avisos.push(...indemnizacionData.avisos);

  const desahucioData = calcularDesahucio(spi, canonicalMotivo);

  const aguinaldoData = calcularAguinaldo(
    spi,
    fechaIngreso,
    fechaRetiro,
    input.mesesAguinaldoDuodecimas,
    input.diasAguinaldoDuodecimas
  );
  avisos.push(...aguinaldoData.avisos);

  const vacacionesData = calcularVacaciones(
    spi,
    tiempoServicio.totalDiasComerciales,
    input.diasVacacionesPendientes,
    input.mesesVacacionesDuodecimas,
    input.diasVacacionesDuodecimas,
    input.diasVacacionesDuodecimasTomadas ?? 0
  );
  const diasSueldoPendientePago = input.diasSueldoPendientePago ?? 0;
  const sueldosDevengados = {
    diasPendientes: diasSueldoPendientePago,
    subtotal: Math.round((spi / 30 * diasSueldoPendientePago) * 100) / 100,
  };
  const mesesPrima = input.mesesPrima ?? 0;
  const diasPrima = input.diasPrima ?? 0;
  const primaAnual = {
    meses: mesesPrima,
    dias: diasPrima,
    montoDeclarado: Math.round((input.primaLegal ?? 0) * 100) / 100,
    subtotal: Math.round((spi * mesesPrima / 12 + spi * diasPrima / 360 + (input.primaLegal ?? 0)) * 100) / 100,
  };
  const otrosConceptos = Math.round((input.otrosConceptos ?? 0) * 100) / 100;
  const deducciones = Math.round((input.deducciones ?? 0) * 100) / 100;

  const subtotalBeneficios = Math.round((
    indemnizacionData.subtotal
    + desahucioData.subtotal
    + aguinaldoData.subtotal
    + vacacionesData.subtotal
    + sueldosDevengados.subtotal
    + primaAnual.subtotal
    + otrosConceptos
  ) * 100) / 100;
  const subtotalNeto = Math.round((subtotalBeneficios - deducciones) * 100) / 100;
  const fechaPago = input.fechaPago ? parseFecha(input.fechaPago) : null;
  const diasHastaPago = fechaPago
    ? Math.floor((Date.UTC(fechaPago.getFullYear(), fechaPago.getMonth(), fechaPago.getDate())
      - Date.UTC(fechaRetiro.getFullYear(), fechaRetiro.getMonth(), fechaRetiro.getDate())) / 86_400_000)
    : null;
  const hayMora = input.plazoCumplido === false || (diasHastaPago !== null && diasHastaPago > 15);
  const tieneUfv = Boolean(input.ufvRetiro && input.ufvPago);
  const factorUfv = hayMora && tieneUfv ? (input.ufvPago as number) / (input.ufvRetiro as number) : 1;
  const montoActualizado = Math.round(subtotalNeto * factorUfv * 100) / 100;
  const multaTreintaPorciento = hayMora ? Math.round(montoActualizado * 0.3 * 100) / 100 : 0;
  const totalFiniquito = Math.round((montoActualizado + multaTreintaPorciento) * 100) / 100;
  if (hayMora && !tieneUfv) {
    avisos.push('Se detectó mora superior a 15 días, pero no se actualizó por UFV porque faltan los valores UFV de retiro y pago.');
  }

  const datosGenerales = {
    razonSocial: input.datosGenerales?.razonSocial ?? input.razonSocial ?? '',
    actividadEconomica: input.datosGenerales?.actividadEconomica ?? input.actividadEconomica ?? '',
    domicilioEmpresa: input.datosGenerales?.domicilioEmpresa ?? input.domicilioEmpresa ?? '',
    nombreTrabajador: input.datosGenerales?.nombreTrabajador ?? input.nombreTrabajador ?? '',
    ci: input.datosGenerales?.ci ?? input.ci ?? '',
    edad: input.datosGenerales?.edad ?? input.edad,
    estadoCivil: input.datosGenerales?.estadoCivil ?? input.estadoCivil ?? '',
    profesion: input.datosGenerales?.profesion ?? input.profesion ?? '',
    fechaIngreso: input.fechaIngreso,
    fechaRetiro: input.fechaRetiro,
    motivo: canonicalMotivo,
  };
  const spiRedondeado = Math.round(spi * 100) / 100;

  return {
    estado: 'exitoso',
    datosGenerales,
    liquidacionPromedioIndemnizable: {
      salarioMes1: input.salarioMes1,
      salarioMes2: input.salarioMes2,
      salarioMes3: input.salarioMes3,
      sumatoria: Math.round(remuneraciones.sumatoria * 100) / 100,
      promedioIndemnizable: spiRedondeado,
    },
    calculoAntiguedad: {
      anios: tiempoServicio.anos,
      meses: tiempoServicio.meses,
      dias: tiempoServicio.dias,
    },
    basesSalariales: {
      spi: spiRedondeado,
      baseAguinaldo: spiRedondeado,
      baseVacacion: spiRedondeado,
    },
    desgloseBeneficios: {
      indemnizacion: indemnizacionData.subtotal,
      desahucio: desahucioData.subtotal,
      aguinaldoProporcional: aguinaldoData.subtotal,
      vacacionesPendientes: vacacionesData.subtotal,
      sueldosDevengados: sueldosDevengados.subtotal,
      primaAnual: primaAnual.subtotal,
      otrosConceptos,
      deducciones,
    },
    totalLiquidoPagable: totalFiniquito,
    observacionesLegales: [
      'Estimación orientativa, no sustituye la revisión de antecedentes y normativa aplicable.',
      'Se excluye el preaviso como condición o atenuante para el desahucio, conforme al criterio indicado de la SC 0009/2017.',
      ...avisos,
    ],
    trabajador: datosGenerales.nombreTrabajador || undefined,
    motivo: input.motivo,
    fechaIngreso: input.fechaIngreso,
    fechaRetiro: input.fechaRetiro,
    tiempoServicio,
    remuneraciones,
    spi: spiRedondeado,
    salarioDiario: Math.round((spi / 30) * 100) / 100,
    salarioDiarioComercial: Math.round((spi / 360) * 100) / 100,
    indemnizacion: indemnizacionData,
    desahucio: desahucioData,
    aguinaldo: aguinaldoData,
    vacaciones: vacacionesData,
    sueldosDevengados,
    primaAnual,
    otrosConceptos,
    subtotalBeneficios,
    deducciones,
    actualizacionUfv: {
      aplica: hayMora && tieneUfv,
      ufvRetiro: tieneUfv ? input.ufvRetiro as number : null,
      ufvPago: tieneUfv ? input.ufvPago as number : null,
      montoActualizado,
    },
    multaTreintaPorciento,
    totalFiniquito,
    totalEnLetras: numberToWords(totalFiniquito),
    requiereValidacion: avisos.length > 0,
    avisos,
  };
}

/**
 * Genera el informe formateado como tabla de resultados directos para documentos
 */
export function generarInforme(output: BenefitsCalculationOutput): string {
  const linea = '+--------------------------------------------------+-----------------------+';
  const fila = (concepto: string, monto: number): string =>
    `| ${concepto.padEnd(48)} | ${monto.toFixed(2).padStart(21)} |`;

  return [
    linea,
    '| CONCEPTO / RUBRO ESTIMADO                        | IMPORTE ESTIMADO (BS) |',
    linea,
    fila('1. Indemnización por Tiempo de Servicios', output.indemnizacion.subtotal),
    fila('2. Desahucio (Tres sueldos por despido)', output.desahucio.subtotal),
    fila('3. Aguinaldo Proporcional de Navidad', output.aguinaldo.subtotal),
    fila('4. Compensación de Vacaciones No Gozadas', output.vacaciones.subtotal),
    fila('5. Sueldos devengados pendientes', output.sueldosDevengados.subtotal),
    fila('6. Prima legal declarada', output.primaAnual.montoDeclarado),
    linea,
    fila('Subtotal de beneficios', output.subtotalBeneficios),
    fila('Deducciones', output.deducciones),
    fila('TOTAL LÍQUIDO ESTIMADO (No oficial)', output.totalFiniquito),
    linea,
    '',
    `Son: ${output.totalEnLetras}.`,
    '',
    'Nota: Estimación orientativa no vinculante según datos declarados.',
  ].join('\n');
}

export function generarInformeDetallado(output: BenefitsCalculationOutput): string {
  const linea = '='.repeat(80);

  let informe = `
${linea}
           ESTIMACIÓN ORIENTATIVA DE BENEFICIOS LABORALES (BOLIVIA)
${linea}

1. RESUMEN EJECUTIVO Y PARAMÉTRICO
${'-'.repeat(80)}
• Motivo del Retiro: ${output.motivo}
• Fecha de Ingreso: ${output.fechaIngreso} | Fecha de Retiro: ${output.fechaRetiro}
• Tiempo de Servicio Computado: ${output.tiempoServicio.anos} Años, ${output.tiempoServicio.meses} Meses y ${output.tiempoServicio.dias} Días (${output.tiempoServicio.totalDiasComerciales} días comerciales)
• Remuneraciones tomadas en cuenta:
  - Mes 1: ${output.remuneraciones.mes1.toFixed(2)} BS | Mes 2: ${output.remuneraciones.mes2.toFixed(2)} BS | Mes 3: ${output.remuneraciones.mes3.toFixed(2)} BS
  - Sumatorio 3 Últimos Meses: ${output.remuneraciones.sumatoria.toFixed(2)} BS
• Base Calculada (Sueldo Promedio Indemnizable - SPI): ${output.spi.toFixed(2)} BS
• Factor Salario Diario (SPI / 30): ${output.salarioDiario.toFixed(2)} BS/día

2. DETALLE DE LAS REGLAS MATEMÁTICAS IMPLEMENTADAS
${'-'.repeat(80)}

A. DETERMINACIÓN DEL SUELDO PROMEDIO INDEMNIZABLE (SPI)
   Fórmula: (S1 + S2 + S3) / 3
   Desarrollo: (${output.remuneraciones.mes1.toFixed(2)} + ${output.remuneraciones.mes2.toFixed(2)} + ${output.remuneraciones.mes3.toFixed(2)}) / 3
   Resultado: ${output.spi.toFixed(2)} BS.

B. INDEMNIZACIÓN POR TIEMPO DE SERVICIOS (según el motor implementado)
   - Cómputo por Años (${output.tiempoServicio.anos} años): ${output.spi.toFixed(2)} × ${output.tiempoServicio.anos} = ${output.indemnizacion.porAnos.toFixed(2)} BS.
   - Cómputo por Meses (${output.tiempoServicio.meses} meses): (${output.spi.toFixed(2)} / 12) × ${output.tiempoServicio.meses} = ${output.indemnizacion.porMeses.toFixed(2)} BS.
   - Cómputo por Días (${output.tiempoServicio.dias} días): (${output.spi.toFixed(2)} / 360) × ${output.tiempoServicio.dias} = ${output.indemnizacion.porDias.toFixed(2)} BS.
   SUBTOTAL INDEMNIZACIÓN: ${output.indemnizacion.subtotal.toFixed(2)} BS.

C. DESAHUCIO (según el motor implementado)
   - Causal Evaluada: ${output.desahucio.razon}
   - Cálculo: ${output.desahucio.aplica ? `${output.spi.toFixed(2)} × 3 = ${output.desahucio.subtotal.toFixed(2)}` : 'No aplica (0.00)'} BS.
   SUBTOTAL DESAHUCIO: ${output.desahucio.subtotal.toFixed(2)} BS.

D. AGUINALDO PROPORCIONAL DE NAVIDAD (según el motor implementado)
   - Período computado en la gestión: ${output.aguinaldo.mesesEnGestion} meses y ${output.aguinaldo.diasEnGestion} días.
   - Proporcional Meses: (${output.spi.toFixed(2)} / 12) × ${output.aguinaldo.mesesEnGestion} = ${output.aguinaldo.porMeses.toFixed(2)} BS.
   - Proporcional Días: (${output.spi.toFixed(2)} / 360) × ${output.aguinaldo.diasEnGestion} = ${output.aguinaldo.porDias.toFixed(2)} BS.
   SUBTOTAL AGUINALDO: ${output.aguinaldo.subtotal.toFixed(2)} BS.

E. VACACIONES PENDIENTES NO GOZADAS (según los días declarados y el motor implementado)
   - Días completos adicionales declarados: ${output.vacaciones.diasPendientes}.
   - Días proporcionales de vacación del ciclo actual, descontados los días ya usados: ${output.vacaciones.diasProporcionales.toFixed(2)} (escala de ${output.vacaciones.escalaAnual} días/año).
   - Cálculo: (${output.spi.toFixed(2)} / 30) × (${output.vacaciones.diasPendientes} + ${output.vacaciones.diasProporcionales.toFixed(2)}) = ${output.vacaciones.subtotal.toFixed(2)} BS.
   SUBTOTAL VACACIONES: ${output.vacaciones.subtotal.toFixed(2)} BS.

F. SUELDOS DEVENGADOS, PRIMA Y OTROS CONCEPTOS
   - Sueldos devengados: (${output.spi.toFixed(2)} / 30) × ${output.sueldosDevengados.diasPendientes} días = ${output.sueldosDevengados.subtotal.toFixed(2)} BS.
   - Prima legal declarada: ${output.primaAnual.montoDeclarado.toFixed(2)} BS.

G. DEDUCCIONES Y TOTAL
   - Subtotal de beneficios: ${output.subtotalBeneficios.toFixed(2)} BS.
   - Deducciones declaradas: ${output.deducciones.toFixed(2)} BS.
   - Total líquido pagable: ${output.totalFiniquito.toFixed(2)} BS.

${'-'.repeat(80)}
3. RESUMEN REFERENCIAL DE CONCEPTOS ESTIMADOS
${'-'.repeat(80)}

+--------------------------------------------------+-----------------------+
| CONCEPTO / RUBRO ESTIMADO                        | IMPORTE ESTIMADO (BS) |
+--------------------------------------------------+-----------------------+
| 1. Indemnización por Tiempo de Servicios         | ${output.indemnizacion.subtotal.toFixed(2).padStart(20)}  |
| 2. Desahucio (Tres sueldos por despido)          | ${output.desahucio.subtotal.toFixed(2).padStart(20)}  |
| 3. Aguinaldo Proporcional de Navidad             | ${output.aguinaldo.subtotal.toFixed(2).padStart(20)}  |
| 4. Compensación de Vacaciones No Gozadas         | ${output.vacaciones.subtotal.toFixed(2).padStart(20)}  |
| 5. Sueldos devengados pendientes                 | ${output.sueldosDevengados.subtotal.toFixed(2).padStart(20)}  |
| 6. Prima legal declarada                         | ${output.primaAnual.montoDeclarado.toFixed(2).padStart(20)}  |
+--------------------------------------------------+-----------------------+
| Subtotal de beneficios                           | ${output.subtotalBeneficios.toFixed(2).padStart(20)}  |
| Deducciones                                      | ${output.deducciones.toFixed(2).padStart(20)}  |
| TOTAL LÍQUIDO ESTIMADO (No oficial)              | ${output.totalFiniquito.toFixed(2).padStart(20)}  |
+--------------------------------------------------+-----------------------+

Son: ${output.totalEnLetras}.

Nota: Este documento es una estimación matemática orientativa basada en los datos declarados y en
las reglas codificadas en el sistema. No es una liquidación oficial ni confirma derechos,
obligaciones, conceptos aplicables o montos exigibles. Verifique la normativa vigente y los
antecedentes laborales con el Ministerio de Trabajo o un profesional competente.

${output.avisos.length > 0 ? `ADVERTENCIAS Y VALIDACIONES:\n${output.avisos.map((a: string) => `  ${a}`).join('\n')}\n` : ''}
${linea}
  `;

  return informe;
}
