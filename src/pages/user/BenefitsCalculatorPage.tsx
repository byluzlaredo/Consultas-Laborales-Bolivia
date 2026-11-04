import { FormEvent, useRef, useState } from 'react';
import { AlertCircle, Calculator, RotateCcw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  averageBenefitsSalary,
  BenefitsForm,
  BenefitsFormErrors,
  BenefitsFormField,
  initialBenefitsForm,
  INVALID_BENEFITS_FORM_MESSAGE,
  isoDateToBolivian,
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
    vacaciones: BenefitLine & { diasPendientes: number };
    totalFiniquito: number;
    avisos: string[];
  };
}

const moneyFormatter = new Intl.NumberFormat('es-BO', {
  style: 'currency',
  currency: 'BOB',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const money = (value: number): string => moneyFormatter.format(value);

const fieldLabels: Record<BenefitsFormField, string> = {
  ingreso: 'Fecha de ingreso al trabajo',
  salida: 'Fecha de retiro o fecha de corte',
  salario1: 'Sueldo del último mes (Bs)',
  salario2: 'Sueldo del penúltimo mes (Bs)',
  salario3: 'Sueldo del antepenúltimo mes (Bs)',
  diasVacaciones: 'Días de vacaciones pendientes',
};

const conceptDetails = (result: NonNullable<BenefitResult['resultado']>) => [
  {
    name: 'Indemnización por tiempo de servicios',
    base: `${result.spi.toFixed(2)} Bs × ${result.tiempoServicio.anos} año(s), ${result.tiempoServicio.meses} mes(es) y ${result.tiempoServicio.dias} día(s)`,
    formula: `SPI × años + (SPI ÷ 12 × meses) + (SPI ÷ 360 × días)`,
    amount: result.indemnizacion.subtotal,
    reason: result.tiempoServicio.totalDiasComerciales < 90
      ? 'No incluida por el umbral mínimo aplicado por el motor existente; revisa los antecedentes y la regla aplicable.'
      : 'Calculada por el motor según el tiempo de servicio.',
    applicable: result.tiempoServicio.totalDiasComerciales >= 90,
  },
  {
    name: 'Aguinaldo proporcional',
    base: `${result.aguinaldo.mesesEnGestion} mes(es) y ${result.aguinaldo.diasEnGestion} día(s) de la gestión`,
    formula: `(SPI ÷ 12 × meses) + (SPI ÷ 360 × días)`,
    amount: result.aguinaldo.subtotal,
    reason: result.aguinaldo.avisos?.join(' ') || 'Estimación del proporcional de la gestión según el motor existente.',
    applicable: result.aguinaldo.subtotal > 0,
  },
  {
    name: 'Vacaciones pendientes',
    base: `${result.vacaciones.diasPendientes} día(s) × (SPI ÷ 30)`,
    formula: `(SPI ÷ 30) × días pendientes declarados`,
    amount: result.vacaciones.subtotal,
    reason: result.vacaciones.diasPendientes > 0
      ? 'Calculada únicamente con los días pendientes declarados.'
      : 'No se incluyó importe porque se declararon cero días pendientes.',
    applicable: result.vacaciones.diasPendientes > 0,
  },
  {
    name: 'Desahucio',
    base: result.desahucio.aplica ? `${result.spi.toFixed(2)} Bs × 3` : result.desahucio.razon,
    formula: result.desahucio.aplica ? 'SPI × 3' : 'No aplica para la causal seleccionada por el motor.',
    amount: result.desahucio.subtotal,
    reason: result.desahucio.razon,
    applicable: result.desahucio.aplica,
  },
];

export default function BenefitsCalculatorPage(): JSX.Element {
  const { token } = useAuth();
  const [form, setForm] = useState<BenefitsForm>(initialBenefitsForm);
  const [result, setResult] = useState<BenefitResult | null>(null);
  const [errors, setErrors] = useState<BenefitsFormErrors>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestInProgress = useRef(false);
  const average = averageBenefitsSalary(form);

  const update = <K extends keyof BenefitsForm>(key: K, value: BenefitsForm[K]): void => {
    const next = { ...form, [key]: value };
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
    setResult(null);
    setError('');
  };

  const clearForm = (): void => {
    setForm(initialBenefitsForm);
    setErrors({});
    setResult(null);
    setError('');
  };

  const calculate = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (requestInProgress.current) return;

    const validationErrors = validateBenefitsForm(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length) {
      setError(INVALID_BENEFITS_FORM_MESSAGE);
      setResult(null);
      return;
    }

    requestInProgress.current = true;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const response = await fetch('/api/laboral/calculations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: ['Bearer', token].join(' ') } : {}),
        },
        body: JSON.stringify({
          fechaIngreso: isoDateToBolivian(form.ingreso),
          fechaRetiro: isoDateToBolivian(form.salida),
          motivo: form.motivo,
          salarioMes1: Number(form.salario1),
          salarioMes2: Number(form.salario2),
          salarioMes3: Number(form.salario3),
          diasVacacionesPendientes: Number(form.diasVacaciones),
        }),
      });
      if (!response.ok) {
        setError(response.status === 400 ? INVALID_BENEFITS_FORM_MESSAGE : 'Error al procesar la estimación de beneficios');
        return;
      }

      const data = await response.json() as { success?: boolean; data?: BenefitResult };
      if (!data.success || !data.data?.resultado) {
        setError('Error al procesar la estimación de beneficios');
        return;
      }
      setResult(data.data);
    } catch {
      setError('Error al procesar la estimación de beneficios');
    } finally {
      requestInProgress.current = false;
      setLoading(false);
    }
  };

  const renderDateField = (field: 'ingreso' | 'salida', min?: string): JSX.Element => (
    <div>
      <label htmlFor={field} className="mb-2 block text-sm font-medium text-slate-700">{fieldLabels[field]} *</label>
      <input
        id={field}
        type="date"
        required
        max={field === 'ingreso' ? form.salida || undefined : undefined}
        min={field === 'salida' ? form.ingreso || min : undefined}
        className="input-field"
        value={form[field]}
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
        value={form[field]}
        onChange={(event) => update(field, event.target.value)}
        aria-invalid={Boolean(errors[field])}
        aria-describedby={errors[field] ? `${field}-error` : undefined}
      />
      {errors[field] && <p id={`${field}-error`} className="mt-1 flex items-start gap-1 text-xs text-[#8B0000]"><AlertCircle size={13} className="mt-0.5 shrink-0" />{errors[field]}</p>}
    </div>
  );

  const resultValue = result?.resultado;

  return (
    <main className="min-h-screen bg-[#F8F9FA] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#C49A45]">Cálculos laborales</p>
          <h1 className="mt-3 text-3xl font-bold text-[#1F4E34]">Calculadora de beneficios sociales</h1>
          <p className="mt-2 max-w-3xl text-slate-600">Ingresa las fechas, causal, los tres últimos sueldos y los días de vacaciones pendientes para obtener un desglose orientativo.</p>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <form onSubmit={(event) => void calculate(event)} noValidate className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            <section>
              <h2 className="text-lg font-bold text-[#1F4E34]">Datos laborales</h2>
              <p className="mt-1 text-sm text-slate-600">El periodo se usa para calcular antigüedad y la proporción anual estimada.</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {renderDateField('ingreso')}
                {renderDateField('salida', form.ingreso)}
                <div className="sm:col-span-2">
                  <label htmlFor="motivo" className="mb-2 block text-sm font-medium text-slate-700">Causal de desvinculación *</label>
                  <select id="motivo" className="input-field" value={form.motivo} onChange={(event) => update('motivo', event.target.value)}>
                    <option value="Renuncia Voluntaria">Renuncia voluntaria</option>
                    <option value="Despido Injustificado">Despido injustificado</option>
                    <option value="Despido Justificado">Despido justificado</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="mt-8 border-t border-slate-200 pt-6">
              <h2 className="text-lg font-bold text-[#1F4E34]">Datos salariales</h2>
              <p className="mt-1 text-sm text-slate-600">Se requieren tres importes para calcular el promedio salarial que usa el motor existente.</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {renderAmountField('salario1')}
                {renderAmountField('salario2')}
                {renderAmountField('salario3')}
                {renderAmountField('diasVacaciones', true)}
              </div>
              <div className="mt-4 rounded-xl bg-[#1F4E34]/5 p-4">
                <p className="text-sm text-slate-700">Promedio de los tres sueldos ingresados</p>
                <p className="mt-1 text-xl font-bold text-[#1F4E34]">{average === null ? 'Ingresa tres sueldos válidos' : money(average)}</p>
                <p className="mt-2 text-xs leading-5 text-slate-600">Los días de vacaciones son un dato declarado por ti porque el sistema no tiene registros de vacaciones gozadas.</p>
              </div>
            </section>

            {error && <div role="alert" className="mt-5 rounded-xl border border-[#8B0000]/20 bg-[#8B0000]/5 px-4 py-3 text-sm text-[#8B0000]">{error}</div>}
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button type="submit" disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F4E34] px-4 py-3 font-semibold text-white hover:bg-[#153d26] disabled:cursor-not-allowed disabled:opacity-50">
                <Calculator size={17} />{loading ? 'Calculando...' : 'Calcular beneficios'}
              </button>
              <button type="button" disabled={loading} onClick={clearForm} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                <RotateCcw size={17} />Limpiar formulario
              </button>
            </div>
          </form>

          <section aria-live="polite" className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            {!resultValue ? (
              <div>
                <h2 className="text-xl font-bold text-[#1F4E34]">Resultados del cálculo</h2>
                <p className="mt-3 text-sm leading-6 text-slate-600">Completa los datos y selecciona “Calcular beneficios” para ver el resumen, los conceptos y las bases utilizadas.</p>
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                  Esta herramienta ofrece una estimación orientativa, no una liquidación oficial ni asesoramiento jurídico. Los días pendientes de vacaciones son declarados por quien realiza el cálculo.
                </div>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#C49A45]">Estimación orientativa</p>
                    <h2 className="mt-2 text-2xl font-bold text-[#1F4E34]">Desglose de beneficios</h2>
                  </div>
                  <span className="rounded-full bg-[#1F4E34]/10 px-3 py-1 text-xs font-semibold text-[#1F4E34]">{resultValue.motivo}</span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Promedio salarial (SPI)</p>
                    <p className="mt-1 font-bold text-slate-900">{money(resultValue.spi)}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Tiempo de servicio</p>
                    <p className="mt-1 font-bold text-slate-900">{resultValue.tiempoServicio.anos} años, {resultValue.tiempoServicio.meses} meses y {resultValue.tiempoServicio.dias} días</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4 sm:col-span-2">
                    <p className="text-xs text-slate-500">Periodo y remuneraciones</p>
                    <p className="mt-1 text-sm font-semibold text-slate-800">{resultValue.fechaIngreso} al {resultValue.fechaRetiro}</p>
                    <p className="mt-1 text-xs text-slate-600">Últimos tres sueldos: {money(resultValue.remuneraciones.mes1)}, {money(resultValue.remuneraciones.mes2)} y {money(resultValue.remuneraciones.mes3)}</p>
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  {conceptDetails(resultValue).map((concept) => (
                    <article key={concept.name} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-slate-800">{concept.name}</h3>
                          <span className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-medium ${concept.applicable ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                            {concept.applicable ? 'Incluido en el cálculo' : 'No aplicable / sin importe'}
                          </span>
                        </div>
                        <p className="text-lg font-bold text-[#1F4E34]">{money(concept.amount)}</p>
                      </div>
                      <p className="mt-3 text-sm text-slate-700"><span className="font-medium">Base:</span> {concept.base}</p>
                      <p className="mt-1 text-xs text-slate-500"><span className="font-medium">Fórmula usada por el motor:</span> {concept.formula}</p>
                      <p className="mt-2 text-xs leading-5 text-slate-600">{concept.reason}</p>
                    </article>
                  ))}
                </div>

                <div className="mt-5 rounded-2xl bg-[#1F4E34] p-5 text-white">
                  <p className="text-sm font-medium text-white/80">Total estimado</p>
                  <p className="mt-1 text-3xl font-bold text-[#E8D6A0]">{money(resultValue.totalFiniquito)}</p>
                  <p className="mt-2 text-xs leading-5 text-white/80">Total compuesto por los conceptos devueltos por el motor existente. Puede variar tras revisar antecedentes, causal, reglas aplicables y periodos.</p>
                </div>

                {resultValue.avisos.length > 0 && (
                  <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <h3 className="text-sm font-semibold text-amber-900">Observaciones para revisión</h3>
                    <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-5 text-amber-900">
                      {resultValue.avisos.map((warning) => <li key={warning}>{warning}</li>)}
                    </ul>
                  </div>
                )}
                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-600">
                  El sistema no tiene información sobre pagos pendientes, bonos, comisiones, vacaciones efectivamente gozadas ni otros antecedentes que podrían modificar una liquidación. No se incluyen conceptos no ingresados.
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
