import { FormEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle, Download, RotateCcw, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { createLaborDocx, createLaborPdf } from '../../utils/laborDocumentExports';
import { sanitizeDocumentFilename } from '../../utils/laborDocuments';
import { normalizeTextField } from '../../utils/textNormalization';
import {
  BenefitsForm,
  BenefitsFormErrors,
  BenefitsFormField,
  initialBenefitsForm,
  INVALID_BENEFITS_FORM_MESSAGE,
  isoDateToBolivian,
  normalizeBenefitsForm,
  validateBenefitsFormDates,
  validateBenefitsForm,
} from '../../utils/benefitsForm';

interface BenefitLine {
  subtotal: number;
}

interface BenefitResult {
  resultado?: {
    motivo: string;
    fechaIngreso: string;
    fechaRetiro: string;
    tiempoServicio: { anos: number; meses: number; dias: number; totalDiasComerciales: number };
    remuneraciones: { mes1: number; mes2: number; mes3: number; sumatoria: number };
    spi: number;
    salarioDiario: number;
    indemnizacion: BenefitLine & { porAnos: number; porMeses: number; porDias: number; avisos?: string[] };
    desahucio: BenefitLine & { aplica: boolean; razon: string };
    aguinaldo: BenefitLine & { mesesEnGestion: number; diasEnGestion: number; porMeses: number; porDias: number; avisos?: string[] };
    vacaciones: BenefitLine & {
      diasPendientes: number;
      diasProporcionalesGenerados?: number;
      diasDuodecimasTomadas?: number;
      diasProporcionales: number;
      escalaAnual: number;
      montoCompleto: number;
      montoProporcional: number;
    };
    sueldosDevengados: BenefitLine & { diasPendientes: number };
    primaAnual: BenefitLine & { meses: number; dias: number; montoDeclarado: number };
    subtotalBeneficios: number;
    deducciones: number;
    totalFiniquito: number;
    totalEnLetras?: string;
    avisos: string[];
  };
}

const numberFormatter = new Intl.NumberFormat('es-BO', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const bs = (value: number): string => `Bs ${numberFormatter.format(value)}`;

const fieldLabels: Record<BenefitsFormField, string> = {
  razonSocial: 'Nombre de la empresa',
  actividadEconomica: 'Actividad económica',
  domicilioEmpresa: 'Domicilio de la empresa',
  nombreTrabajador: 'Nombre del trabajador',
  ci: 'Carnet de identidad (CI)',
  edad: 'Edad',
  estadoCivil: 'Estado civil',
  profesion: 'Profesión u ocupación',
  ingreso: 'Fecha de ingreso',
  salida: 'Fecha de retiro',
  salario1: 'Total Mes 1 (Bs)',
  salario2: 'Total Mes 2 (Bs)',
  salario3: 'Total Mes 3 (Bs)',
  diasVacaciones: 'Vacación gestión pendiente (días)',
  diasSueldoPendientePago: 'Sueldos devengados (días pendientes)',
  primaLegal: 'Otros conceptos / Prima legal (Bs)',
  deducciones: 'Total deducciones (Bs)',
};

function computeLocalFiniquito(
  form: BenefitsForm,
  diasDuodecimasTomadosNum: number
): NonNullable<BenefitResult['resultado']> | null {
  const errors = validateBenefitsForm(form);
  if (Object.keys(errors).length > 0) return null;

  const parseIso = (iso: string): Date => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const r2 = (n: number): number => Math.round(n * 100) / 100;
  const commercialDay = (date: Date): number =>
    date.getFullYear() * 360 + date.getMonth() * 30 + date.getDate() - 1;

  const fechaIngresoDate = parseIso(form.ingreso);
  const fechaRetiroDate = parseIso(form.salida);
  const totalDiasComerciales = commercialDay(fechaRetiroDate) - commercialDay(fechaIngresoDate) + 1;
  const anos = Math.floor(totalDiasComerciales / 360);
  const remYears = totalDiasComerciales - anos * 360;
  const meses = Math.floor(remYears / 30);
  const dias = remYears - meses * 30;

  const mes1 = Number(form.salario1);
  const mes2 = Number(form.salario2);
  const mes3 = Number(form.salario3);
  const sumatoria = r2(mes1 + mes2 + mes3);
  const spiRaw = (mes1 + mes2 + mes3) / 3;
  const spi = r2(spiRaw);
  const salarioDiario = r2(spiRaw / 30);

  const aplicaIndemnizacion = form.motivo !== 'Despido Justificado' && totalDiasComerciales > 90;
  const porAnos = aplicaIndemnizacion ? r2(spiRaw * anos) : 0;
  const porMeses = aplicaIndemnizacion ? r2((spiRaw / 12) * meses) : 0;
  const porDias = aplicaIndemnizacion ? r2((spiRaw / 360) * dias) : 0;
  const indemnizacionSubtotal = r2(porAnos + porMeses + porDias);

  const aplicaDesahucio = form.motivo === 'Despido Injustificado';
  const desahucioSubtotal = aplicaDesahucio ? r2(spiRaw * 3) : 0;

  const inicioGestion = new Date(fechaRetiroDate.getFullYear(), 0, 1);
  const fechaInicioAguinaldo = fechaIngresoDate > inicioGestion ? fechaIngresoDate : inicioGestion;
  const diasGestion = commercialDay(fechaRetiroDate) - commercialDay(fechaInicioAguinaldo) + 1;
  const mesesEnGestion = Math.floor(diasGestion / 30);
  const diasEnGestion = diasGestion - mesesEnGestion * 30;
  const aguinaldoPorMeses = r2((spiRaw / 12) * mesesEnGestion);
  const fraccionMesAguinaldo = mesesEnGestion > 0 ? r2(diasEnGestion / 30) : diasEnGestion / 30;
  const aguinaldoPorDias = r2((spiRaw / 12) * fraccionMesAguinaldo);
  const aguinaldoSubtotal = r2(aguinaldoPorMeses + aguinaldoPorDias);

  const escalaAnual = totalDiasComerciales > 10 * 360 ? 30 : totalDiasComerciales > 5 * 360 ? 20 : 15;
  const diasCicloActual = totalDiasComerciales % 360;
  const diasProporcionalesBase = totalDiasComerciales <= 360 ? 0 : (escalaAnual * diasCicloActual) / 360;
  const diasProporcionalesGenerados = r2(diasProporcionalesBase);
  const tomados = Math.max(0, Math.min(Number.isFinite(diasDuodecimasTomadosNum) ? diasDuodecimasTomadosNum : 0, diasProporcionalesGenerados));
  const diasProporcionalesRestantesRaw = Math.max(0, diasProporcionalesBase - tomados);
  const diasProporcionales = r2(diasProporcionalesRestantesRaw);

  const diasPendientes = Number(form.diasVacaciones);
  const montoCompleto = r2((spiRaw / 30) * diasPendientes);
  const montoProporcional = r2((spiRaw / 30) * diasProporcionalesRestantesRaw);
  const vacacionesSubtotal = r2(montoCompleto + montoProporcional);

  const diasSueldoPendiente = Number(form.diasSueldoPendientePago || 0);
  const sueldosDevengadosSubtotal = r2((spiRaw / 30) * diasSueldoPendiente);
  const montoPrima = r2(Number(form.primaLegal || 0));
  const deducciones = r2(Number(form.deducciones || 0));

  const subtotalBeneficios = r2(
    indemnizacionSubtotal +
      desahucioSubtotal +
      aguinaldoSubtotal +
      vacacionesSubtotal +
      sueldosDevengadosSubtotal +
      montoPrima
  );
  const totalFiniquito = r2(subtotalBeneficios - deducciones);

  const avisos: string[] = [];
  if (!aplicaIndemnizacion && totalDiasComerciales <= 90) {
    avisos.push('⚠️ Advertencia: Se requieren más de 90 días computables para la indemnización por tiempo de servicios.');
  }
  if (diasGestion < 90) {
    avisos.push('⚠️ Advertencia: Menos de 3 meses trabajados en la gestión. Aguinaldo puede no aplicar completamente.');
  }

  return {
    motivo: form.motivo,
    fechaIngreso: isoDateToBolivian(form.ingreso),
    fechaRetiro: isoDateToBolivian(form.salida),
    tiempoServicio: { anos, meses, dias, totalDiasComerciales },
    remuneraciones: { mes1, mes2, mes3, sumatoria },
    spi,
    salarioDiario,
    indemnizacion: { porAnos, porMeses, porDias, subtotal: indemnizacionSubtotal },
    desahucio: {
      aplica: aplicaDesahucio,
      razon: aplicaDesahucio ? 'RETIRO FORZOSO (Despido Injustificado)' : form.motivo,
      subtotal: desahucioSubtotal,
    },
    aguinaldo: {
      mesesEnGestion,
      diasEnGestion,
      porMeses: aguinaldoPorMeses,
      porDias: aguinaldoPorDias,
      subtotal: aguinaldoSubtotal,
    },
    vacaciones: {
      diasPendientes,
      diasProporcionalesGenerados,
      diasDuodecimasTomadas: r2(tomados),
      diasProporcionales,
      escalaAnual,
      montoCompleto,
      montoProporcional,
      subtotal: vacacionesSubtotal,
    },
    sueldosDevengados: { diasPendientes: diasSueldoPendiente, subtotal: sueldosDevengadosSubtotal },
    primaAnual: { meses: 0, dias: 0, montoDeclarado: montoPrima, subtotal: montoPrima },
    subtotalBeneficios,
    deducciones,
    totalFiniquito,
    avisos,
  };
}

function buildFiniquitoDocumentContent(r: NonNullable<BenefitResult['resultado']>): string {
  const motivoLabel = r.motivo === 'Despido Injustificado' ? 'RETIRO FORZOSO (Despido Injustificado)' : r.motivo;
  const linea = '+--------------------------------------------------+-----------------------+';
  const fila = (concepto: string, monto: number): string =>
    `| ${concepto.padEnd(48)} | ${`Bs ${monto.toFixed(2)}`.padStart(21)} |`;

  return [
    'LIQUIDACIÓN ESTIMADA DE FINIQUITO Y BENEFICIOS SOCIALES',
    '==========================================================================',
    '',
    `Causal: ${motivoLabel}`,
    `Periodo: ${r.fechaIngreso} al ${r.fechaRetiro} (${r.tiempoServicio.anos} años, ${r.tiempoServicio.meses} meses, ${r.tiempoServicio.dias} días)`,
    `Sueldo Promedio Indemnizable (SPI): Bs ${r.spi.toFixed(2)}`,
    '',
    linea,
    '| CONCEPTO / RUBRO ESTIMADO                        |   IMPORTE ESTIMADO    |',
    linea,
    fila('1. Indemnización por Tiempo de Servicios', r.indemnizacion.subtotal),
    fila('2. Desahucio (Tres sueldos por despido)', r.desahucio.subtotal),
    fila('3. Aguinaldo Proporcional de Navidad', r.aguinaldo.subtotal),
    fila('4. Compensación de Vacaciones No Gozadas', r.vacaciones.subtotal),
    fila('5. Sueldos devengados pendientes', r.sueldosDevengados.subtotal),
    fila('6. Prima legal declarada', r.primaAnual.montoDeclarado),
    linea,
    fila('Subtotal de beneficios', r.subtotalBeneficios),
    fila('Deducciones', r.deducciones),
    fila('TOTAL LÍQUIDO ESTIMADO (No oficial)', r.totalFiniquito),
    linea,
    '',
    'Nota: Estimación orientativa no vinculante según datos declarados.',
  ].join('\n');
}

export default function BenefitsCalculatorPage(): JSX.Element {
  const { token } = useAuth();
  const [form, setForm] = useState<BenefitsForm>(initialBenefitsForm);
  const [result, setResult] = useState<BenefitResult | null>(null);
  const [diasDuodecimasTomados, setDiasDuodecimasTomados] = useState<string>('0');
  const [errors, setErrors] = useState<BenefitsFormErrors>({});
  const [loading, setLoading] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'PDF' | 'DOCX' | null>(null);
  const [saveMessage, setSaveMessage] = useState('');
  const [error, setError] = useState('');
  const requestInProgress = useRef(false);
  const currentForm = normalizeBenefitsForm(form);

  const update = <K extends keyof BenefitsForm>(key: K, value: BenefitsForm[K]): void => {
    const nextValue = typeof value === 'string' && !['ingreso', 'salida', 'motivo', 'salario1', 'salario2', 'salario3', 'diasVacaciones', 'diasSueldoPendientePago', 'primaLegal', 'deducciones', 'edad'].includes(key)
      ? normalizeTextField(value)
      : value;
    const next = { ...normalizeBenefitsForm(form), [key]: nextValue };
    setForm(next);
    if (key === 'ingreso' || key === 'salida') {
      setErrors((currentErrors) => ({
        ...currentErrors,
        ingreso: undefined,
        salida: undefined,
        ...validateBenefitsFormDates(next),
      }));
    } else {
      setErrors((currentErrors) => ({ ...currentErrors, [key]: undefined }));
    }
    setError('');
    setSaveMessage('');
  };

  const clearForm = (): void => {
    setForm(initialBenefitsForm);
    setDiasDuodecimasTomados('0');
    setErrors({});
    setResult(null);
    setError('');
    setSaveMessage('');
  };

  // Cálculo automático en tiempo real sin necesidad de apretar el botón
  useEffect(() => {
    const tomadosNum = Number(diasDuodecimasTomados || 0);
    const localResult = computeLocalFiniquito(currentForm, tomadosNum);
    if (!localResult) {
      setResult(null);
      return;
    }
    setResult({ resultado: localResult });
  }, [
    currentForm.ingreso,
    currentForm.salida,
    currentForm.motivo,
    currentForm.salario1,
    currentForm.salario2,
    currentForm.salario3,
    currentForm.diasVacaciones,
    currentForm.diasSueldoPendientePago,
    currentForm.primaLegal,
    currentForm.deducciones,
    diasDuodecimasTomados,
  ]);

  const persistFiniquitoDocument = async (
    finiquitoResult: NonNullable<BenefitResult['resultado']>,
    formato: 'PDF' | 'DOCX'
  ): Promise<{ title: string; content: string }> => {
    const title = `Finiquito Laboral (${finiquitoResult.fechaIngreso} al ${finiquitoResult.fechaRetiro})`;
    const content = buildFiniquitoDocumentContent(finiquitoResult);
    const response = await fetch('/api/laboral/documents', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: ['Bearer', token].join(' ') } : {}),
      },
      body: JSON.stringify({
        tipo: 'Liquidación de Finiquito',
        titulo: title,
        contenido: content,
        formato,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || 'No se pudo guardar el documento de cálculo laboral.');
    }
    return { title, content };
  };

  const calculate = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (requestInProgress.current) return;

    const calculationForm = normalizeBenefitsForm(form);
    setForm(calculationForm);
    const validationErrors = validateBenefitsForm(calculationForm);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length) {
      setError(INVALID_BENEFITS_FORM_MESSAGE);
      setResult(null);
      return;
    }

    const localAdjusted = computeLocalFiniquito(calculationForm, Number(diasDuodecimasTomados || 0));
    if (!localAdjusted) {
      setError(INVALID_BENEFITS_FORM_MESSAGE);
      return;
    }

    requestInProgress.current = true;
    setLoading(true);
    setError('');
    setSaveMessage('');
    try {
      setResult({ resultado: localAdjusted });
      await persistFiniquitoDocument(localAdjusted, 'PDF');
      setSaveMessage('Documento de cálculo laboral guardado en tu historial.');
    } catch (calculationError) {
      setError(calculationError instanceof Error
        ? calculationError.message
        : 'No se pudo guardar el cálculo laboral.');
    } finally {
      requestInProgress.current = false;
      setLoading(false);
    }
  };

  const handleExportFiniquito = async (formato: 'PDF' | 'DOCX'): Promise<void> => {
    if (!result?.resultado || exportingFormat) return;
    setExportingFormat(formato);
    setError('');
    setSaveMessage('');
    try {
      const { title, content } = await persistFiniquitoDocument(result.resultado, formato);
      const blob = formato === 'PDF'
        ? createLaborPdf(title, content)
        : await createLaborDocx(title, content);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${sanitizeDocumentFilename(title)}.${formato.toLowerCase()}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setSaveMessage(`Documento de cálculo laboral guardado en tu historial y descargado en ${formato}.`);
    } catch (exportErr) {
      setError(exportErr instanceof Error ? exportErr.message : 'No se pudo descargar el documento.');
    } finally {
      setExportingFormat(null);
    }
  };

  const renderDateField = (field: 'ingreso' | 'salida', min?: string): JSX.Element => (
    <div>
      <label htmlFor={field} className="mb-2 block text-sm font-medium text-slate-700">{fieldLabels[field]} *</label>
      <input
        id={field}
        type="date"
        required
        max={field === 'ingreso' ? currentForm.salida || undefined : undefined}
        min={field === 'salida' ? currentForm.ingreso || min : undefined}
        className="input-field"
        value={currentForm[field]}
        aria-invalid={Boolean(errors[field])}
        aria-describedby={errors[field] ? `${field}-error` : undefined}
        onChange={(event) => update(field, event.target.value)}
      />
      {errors[field] && <p id={`${field}-error`} className="mt-1 flex items-start gap-1 text-xs text-[#8B0000]"><AlertCircle size={13} className="mt-0.5 shrink-0" />{errors[field]}</p>}
    </div>
  );

  const renderAmountField = (field: 'salario1' | 'salario2' | 'salario3' | 'diasVacaciones', allowZero = false): JSX.Element => (
    <div>
      <label htmlFor={field} className="mb-2 block text-sm font-medium text-slate-700">{fieldLabels[field]} *</label>
      <input
        id={field}
        type="number"
        min={allowZero ? '0' : '0.01'}
        step={allowZero ? '0.5' : '0.01'}
        inputMode="decimal"
        required
        className="input-field"
        value={currentForm[field]}
        onChange={(event) => update(field, event.target.value)}
        aria-invalid={Boolean(errors[field])}
        aria-describedby={errors[field] ? `${field}-error` : undefined}
      />
      {errors[field] && <p id={`${field}-error`} className="mt-1 flex items-start gap-1 text-xs text-[#8B0000]"><AlertCircle size={13} className="mt-0.5 shrink-0" />{errors[field]}</p>}
    </div>
  );

  const renderOptionalAmountField = (field: 'diasSueldoPendientePago' | 'primaLegal' | 'deducciones'): JSX.Element => (
    <div>
      <label htmlFor={field} className="mb-2 block text-sm font-medium text-slate-700">{fieldLabels[field]}</label>
      <input
        id={field}
        type="number"
        min="0"
        step={field === 'diasSueldoPendientePago' ? '1' : '0.01'}
        inputMode="decimal"
        className="input-field"
        value={currentForm[field]}
        onChange={(event) => update(field, event.target.value)}
        aria-invalid={Boolean(errors[field])}
        aria-describedby={errors[field] ? `${field}-error` : undefined}
      />
      {errors[field] && <p id={`${field}-error`} className="mt-1 flex items-start gap-1 text-xs text-[#8B0000]"><AlertCircle size={13} className="mt-0.5 shrink-0" />{errors[field]}</p>}
    </div>
  );

  const resultValue = result?.resultado;
  const r2 = (n: number): number => Math.round(n * 100) / 100;
  const maxDuodecimasGeneradas = resultValue
    ? (resultValue.vacaciones.diasProporcionalesGenerados ?? resultValue.vacaciones.diasProporcionales)
    : 0;
  const otrosMonto = resultValue
    ? r2(resultValue.primaAnual.montoDeclarado + resultValue.sueldosDevengados.subtotal)
    : 0;

  return (
    <main className="min-h-screen bg-[#F8F9FA] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#C49A45]">Legislación Laboral Boliviana</p>
          <h1 className="mt-3 text-3xl font-bold text-[#1F4E34]">Calculadora de Finiquito y Beneficios Sociales</h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Ingresa únicamente los datos necesarios para el cálculo. El cuadro de liquidación con formato de Finiquito se actualiza automáticamente en tiempo real.
          </p>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <form onSubmit={(event) => void calculate(event)} noValidate className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            <section>
              <h2 className="text-lg font-bold text-[#1F4E34]">1. Periodo Laboral y Causal de Retiro</h2>
              <p className="mt-1 text-sm text-slate-600">
                Fechas exactas de ingreso y retiro para computar años, meses y días de servicio.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {renderDateField('ingreso')}
                {renderDateField('salida', currentForm.ingreso)}
                <div className="sm:col-span-2">
                  <label htmlFor="motivo" className="mb-2 block text-sm font-medium text-slate-700">Motivo del retiro *</label>
                  <select id="motivo" className="input-field" value={currentForm.motivo} onChange={(event) => update('motivo', event.target.value)}>
                    <option value="Despido Injustificado">RETIRO FORZOSO (Despido injustificado sin previo aviso)</option>
                    <option value="Renuncia Voluntaria">RENUNCIA VOLUNTARIA</option>
                    <option value="Despido Justificado">DESPIDO JUSTIFICADO</option>
                    <option value="Fin de contrato a plazo fijo">FIN DE CONTRATO A PLAZO FIJO</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="mt-6 border-t border-slate-200 pt-6">
              <h2 className="text-lg font-bold text-[#1F4E34]">2. Tres Últimos Salarios Ganados</h2>
              <p className="mt-1 text-sm text-slate-600">
                Totales mensuales percibidos (remuneración mensual + bonos) en los últimos 3 meses.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                {renderAmountField('salario1')}
                {renderAmountField('salario2')}
                {renderAmountField('salario3')}
              </div>
            </section>

            <section className="mt-6 border-t border-slate-200 pt-6">
              <h2 className="text-lg font-bold text-[#1F4E34]">3. Vacaciones, Otros Conceptos y Deducciones</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {renderAmountField('diasVacaciones', true)}
                <div>
                  <label htmlFor="diasDuodecimasTomadosInput" className="mb-2 block text-sm font-medium text-slate-700">
                    Vacación (Duodécimas) ya usadas (días) {maxDuodecimasGeneradas > 0 ? `(máx. ${maxDuodecimasGeneradas})` : ''}
                  </label>
                  <input
                    id="diasDuodecimasTomadosInput"
                    type="number"
                    min="0"
                    max={maxDuodecimasGeneradas > 0 ? String(maxDuodecimasGeneradas) : undefined}
                    step="0.25"
                    inputMode="decimal"
                    placeholder="Ej. 0 o 1"
                    className="input-field"
                    value={diasDuodecimasTomados}
                    onChange={(e) => setDiasDuodecimasTomados(e.target.value)}
                  />
                </div>
                {renderOptionalAmountField('diasSueldoPendientePago')}
                {renderOptionalAmountField('primaLegal')}
                <div className="sm:col-span-2">
                  {renderOptionalAmountField('deducciones')}
                </div>
              </div>
            </section>

            {error && <div role="alert" className="mt-5 rounded-xl border border-[#8B0000]/20 bg-[#8B0000]/5 px-4 py-3 text-sm text-[#8B0000]">{error}</div>}
            {saveMessage && <div role="status" className="mt-5 rounded-xl border border-[#1F4E34]/20 bg-[#1F4E34]/5 px-4 py-3 text-sm font-medium text-[#1F4E34]">{saveMessage}</div>}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button type="submit" disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F4E34] px-4 py-3 font-semibold text-white hover:bg-[#153d26] disabled:cursor-not-allowed disabled:opacity-50">
                <Save size={17} />{loading ? 'Guardando...' : 'Guardar'}
              </button>
              <button type="button" disabled={loading} onClick={clearForm} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                <RotateCcw size={17} />Limpiar formulario
              </button>
            </div>
          </form>

          <section aria-live="polite" className="rounded-[28px] border border-slate-300 bg-white p-5 shadow-soft sm:p-7">
            {!resultValue ? (
              <div>
                <h2 className="text-xl font-bold text-[#1F4E34]">Cuadro de Liquidación de Finiquito</h2>
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Ingresa las fechas de ingreso y retiro y los tres últimos salarios a la izquierda. El cuadro de liquidación se mostrará automáticamente sin necesidad de presionar el botón.
                </p>
              </div>
            ) : (
              <div className="text-xs text-slate-900 sm:text-sm">
                <div className="border-2 border-slate-800">
                  {/* Encabezado estilo Finiquito */}
                  <div className="border-b-2 border-slate-800 bg-slate-100 px-4 py-3 text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-600">Estado Plurinacional de Bolivia</p>
                    <h2 className="text-xl font-extrabold tracking-wide text-slate-900">FINIQUITO</h2>
                  </div>

                  {/* Resumen de Fechas, Motivo y Tiempo de Servicio */}
                  <div className="grid grid-cols-2 border-b border-slate-800 sm:grid-cols-4">
                    <div className="border-b border-r border-slate-800 p-2 sm:border-b-0">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">Fecha de Ingreso</span>
                      <span className="font-bold">{resultValue.fechaIngreso}</span>
                    </div>
                    <div className="border-b border-slate-800 p-2 sm:border-b-0 sm:border-r">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">Fecha de Retiro</span>
                      <span className="font-bold">{resultValue.fechaRetiro}</span>
                    </div>
                    <div className="border-r border-slate-800 p-2 sm:col-span-2">
                      <span className="block text-[10px] font-bold uppercase text-slate-500">Motivo del Retiro</span>
                      <span className="font-bold uppercase">{resultValue.motivo === 'Despido Injustificado' ? 'RETIRO FORZOSO' : resultValue.motivo}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 border-b-2 border-slate-800 bg-slate-50 text-center">
                    <div className="border-r border-slate-800 p-2 text-left font-bold uppercase">Tiempo de Servicio</div>
                    <div className="border-r border-slate-800 p-2">
                      <span className="font-bold">{resultValue.tiempoServicio.anos}</span> <span className="text-[11px] uppercase">Años</span>
                    </div>
                    <div className="border-r border-slate-800 p-2">
                      <span className="font-bold">{resultValue.tiempoServicio.meses}</span> <span className="text-[11px] uppercase">Meses</span>
                    </div>
                    <div className="p-2">
                      <span className="font-bold">{resultValue.tiempoServicio.dias}</span> <span className="text-[11px] uppercase">Días</span>
                    </div>
                  </div>

                  {/* II. Liquidación de la Remuneración Promedio Indemnizable */}
                  <div className="border-b border-slate-800 bg-slate-100 px-3 py-1.5 font-bold uppercase">
                    II.- Liquidación de la Remuneración Promedio Indemnizable en base a los 3 últimos meses
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-slate-800 bg-slate-50 text-[11px] uppercase">
                          <th className="border-r border-slate-800 p-2">A) Meses</th>
                          <th className="border-r border-slate-800 p-2 text-right">Mes 1</th>
                          <th className="border-r border-slate-800 p-2 text-right">Mes 2</th>
                          <th className="border-r border-slate-800 p-2 text-right">Mes 3</th>
                          <th className="p-2 text-right">Totales</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-slate-800 font-semibold">
                          <td className="border-r border-slate-800 p-2">TOTAL REMUNERACIÓN MENSUAL</td>
                          <td className="border-r border-slate-800 p-2 text-right">{bs(resultValue.remuneraciones.mes1)}</td>
                          <td className="border-r border-slate-800 p-2 text-right">{bs(resultValue.remuneraciones.mes2)}</td>
                          <td className="border-r border-slate-800 p-2 text-right">{bs(resultValue.remuneraciones.mes3)}</td>
                          <td className="p-2 text-right font-bold">{bs(resultValue.remuneraciones.sumatoria)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* III. Total Remuneración Promedio Indemnizable */}
                  <div className="flex items-center justify-between border-b-2 border-slate-800 bg-slate-100 px-3 py-2 font-bold">
                    <span>III.- TOTAL REMUNERACIÓN PROMEDIO INDEMNIZABLE (A + B) DIVIDIDO ENTRE 3:</span>
                    <span className="text-base text-[#1F4E34]">{bs(resultValue.spi)}</span>
                  </div>

                  {/* C y D. Beneficios Sociales */}
                  <div className="divide-y divide-slate-800">
                    {/* C) Desahucio */}
                    <div className="grid grid-cols-[1fr_auto] items-center">
                      <div className="border-r border-slate-800 p-2 font-semibold">
                        C) DESAHUCIO TRES MESES (EN CASO DE RETIRO FORZOSO)
                      </div>
                      <div className="w-36 p-2 text-right font-bold">{bs(resultValue.desahucio.subtotal)}</div>
                    </div>

                    {/* D) Indemnización por Tiempo de Trabajo */}
                    <div className="grid grid-cols-[1fr_auto_auto] items-center">
                      <div className="border-r border-slate-800 p-2 font-semibold">
                        D) INDEMNIZACIÓN POR TIEMPO DE TRABAJO:
                      </div>
                      <div className="border-r border-slate-800 px-3 py-2 text-right text-xs">
                        DE <strong>{resultValue.tiempoServicio.anos}</strong> AÑOS
                      </div>
                      <div className="w-36 p-2 text-right font-semibold">{bs(resultValue.indemnizacion.porAnos)}</div>
                    </div>
                    <div className="grid grid-cols-[1fr_auto_auto] items-center">
                      <div className="border-r border-slate-800 p-2 text-slate-500" />
                      <div className="border-r border-slate-800 px-3 py-2 text-right text-xs">
                        DE <strong>{resultValue.tiempoServicio.meses}</strong> MESES
                      </div>
                      <div className="w-36 p-2 text-right font-semibold">{bs(resultValue.indemnizacion.porMeses)}</div>
                    </div>
                    <div className="grid grid-cols-[1fr_auto_auto] items-center">
                      <div className="border-r border-slate-800 p-2 text-slate-500" />
                      <div className="border-r border-slate-800 px-3 py-2 text-right text-xs">
                        DE <strong>{resultValue.tiempoServicio.dias}</strong> DÍAS
                      </div>
                      <div className="w-36 p-2 text-right font-semibold">{bs(resultValue.indemnizacion.porDias)}</div>
                    </div>

                    {/* Aguinaldo */}
                    <div className="grid grid-cols-[1fr_auto_auto] items-center">
                      <div className="border-r border-slate-800 p-2 font-semibold">
                        AGUINALDO
                      </div>
                      <div className="border-r border-slate-800 px-3 py-2 text-right text-xs">
                        DE <strong>{resultValue.aguinaldo.mesesEnGestion}</strong> MESES Y <strong>{resultValue.aguinaldo.diasEnGestion}</strong> DÍAS
                      </div>
                      <div className="w-36 p-2 text-right font-bold">{bs(resultValue.aguinaldo.subtotal)}</div>
                    </div>

                    {/* Vacación (Duodécimas) con selector integrado */}
                    <div className="grid grid-cols-[1fr_auto_auto] items-center bg-[#C49A45]/5">
                      <div className="border-r border-slate-800 p-2">
                        <span className="font-semibold">VACACIÓN (Duodécimas)</span>
                        {(resultValue.vacaciones.diasDuodecimasTomadas ?? 0) > 0 && (
                          <span className="ml-2 text-[11px] text-amber-800">
                            (Generados: {maxDuodecimasGeneradas} días − Tomados: {resultValue.vacaciones.diasDuodecimasTomadas} días)
                          </span>
                        )}
                      </div>
                      <div className="border-r border-slate-800 px-3 py-2 text-right text-xs">
                        DE <strong>{resultValue.tiempoServicio.meses}</strong> MESES Y <strong>{resultValue.vacaciones.diasProporcionales}</strong> DÍAS
                      </div>
                      <div className="w-36 p-2 text-right font-semibold">
                        {bs(resultValue.vacaciones.montoProporcional)}
                      </div>
                    </div>

                    {/* Otros */}
                    <div className="grid grid-cols-[1fr_auto] items-center">
                      <div className="border-r border-slate-800 p-2 font-semibold">
                        OTROS {otrosMonto > 0 ? `(Prima: ${bs(resultValue.primaAnual.montoDeclarado)} / Devengados: ${bs(resultValue.sueldosDevengados.subtotal)})` : ''}
                      </div>
                      <div className="w-36 p-2 text-right font-semibold">{bs(otrosMonto)}</div>
                    </div>

                    {/* Vacación Gestión */}
                    <div className="grid grid-cols-[1fr_auto_auto] items-center">
                      <div className="border-r border-slate-800 p-2 font-semibold">
                        VACACIÓN (Gestión pendiente)
                      </div>
                      <div className="border-r border-slate-800 px-3 py-2 text-right text-xs">
                        DE <strong>{resultValue.vacaciones.diasPendientes}</strong> DÍAS
                      </div>
                      <div className="w-36 p-2 text-right font-semibold">{bs(resultValue.vacaciones.montoCompleto)}</div>
                    </div>

                    {/* IV. Total Beneficios Sociales */}
                    <div className="grid grid-cols-[1fr_auto] items-center bg-slate-100 font-bold">
                      <div className="border-r border-slate-800 p-2.5">
                        IV.- TOTAL BENEFICIOS SOCIALES: C + D
                      </div>
                      <div className="w-36 p-2.5 text-right text-base text-[#1F4E34]">{bs(resultValue.subtotalBeneficios)}</div>
                    </div>

                    {/* E) Deducciones */}
                    <div className="grid grid-cols-[1fr_auto] items-center">
                      <div className="border-r border-slate-800 p-2 font-semibold">
                        E) DEDUCCIONES (TOTAL):
                      </div>
                      <div className="w-36 p-2 text-right font-semibold">{bs(resultValue.deducciones)}</div>
                    </div>

                    {/* V. Importe Líquido a Pagar */}
                    <div className="grid grid-cols-[1fr_auto] items-center bg-[#1F4E34] text-white">
                      <div className="border-r border-white/20 p-3 font-bold">
                        V. IMPORTE LÍQUIDO A PAGAR C + D - E =
                      </div>
                      <div className="w-36 p-3 text-right text-lg font-extrabold text-[#E8D6A0]">{bs(resultValue.totalFiniquito)}</div>
                    </div>
                  </div>
                </div>

                {resultValue.avisos.length > 0 && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                    <ul className="list-inside list-disc space-y-1 text-xs text-amber-900">
                      {resultValue.avisos.map((warning) => <li key={warning}>{warning}</li>)}
                    </ul>
                  </div>
                )}

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    disabled={loading || Boolean(exportingFormat)}
                    onClick={(event) => {
                      const fakeEvent = { preventDefault: () => undefined } as FormEvent<HTMLFormElement>;
                      void calculate(fakeEvent);
                      event.currentTarget.blur();
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F4E34] px-4 py-3 text-sm font-semibold text-white hover:bg-[#153d26] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Save size={16} />
                    {loading ? 'Guardando...' : 'Guardar'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(exportingFormat) || loading}
                    onClick={() => void handleExportFiniquito('PDF')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F4E34] bg-white px-4 py-3 text-sm font-semibold text-[#1F4E34] hover:bg-[#1F4E34]/5 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download size={16} />
                    {exportingFormat === 'PDF' ? 'Descargando PDF...' : 'Descargar PDF'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(exportingFormat) || loading}
                    onClick={() => void handleExportFiniquito('DOCX')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F4E34] bg-white px-4 py-3 text-sm font-semibold text-[#1F4E34] hover:bg-[#1F4E34]/5 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download size={16} />
                    {exportingFormat === 'DOCX' ? 'Descargando DOCX...' : 'Descargar DOCX'}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
