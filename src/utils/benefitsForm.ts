export const INVALID_BENEFITS_FORM_MESSAGE = 'Ingrese fechas y montos válidos para realizar el cálculo';

export type BenefitsFormField =
  | 'razonSocial'
  | 'actividadEconomica'
  | 'domicilioEmpresa'
  | 'nombreTrabajador'
  | 'ci'
  | 'edad'
  | 'estadoCivil'
  | 'profesion'
  | 'ingreso'
  | 'salida'
  | 'salario1'
  | 'salario2'
  | 'salario3'
  | 'diasVacaciones'
  | 'diasSueldoPendientePago'
  | 'primaLegal'
  | 'deducciones';

export interface BenefitsForm {
  razonSocial: string;
  actividadEconomica: string;
  domicilioEmpresa: string;
  nombreTrabajador: string;
  ci: string;
  edad: string;
  estadoCivil: string;
  profesion: string;
  ingreso: string;
  salida: string;
  motivo: string;
  salario1: string;
  salario2: string;
  salario3: string;
  diasVacaciones: string;
  diasSueldoPendientePago: string;
  primaLegal: string;
  deducciones: string;
}

export type BenefitsFormErrors = Partial<Record<BenefitsFormField, string>>;

export const initialBenefitsForm: BenefitsForm = {
  razonSocial: '',
  actividadEconomica: '',
  domicilioEmpresa: '',
  nombreTrabajador: '',
  ci: '',
  edad: '',
  estadoCivil: '',
  profesion: '',
  ingreso: '',
  salida: '',
  motivo: 'Renuncia Voluntaria',
  salario1: '',
  salario2: '',
  salario3: '',
  diasVacaciones: '0',
  diasSueldoPendientePago: '0',
  primaLegal: '0',
  deducciones: '0',
};

export const normalizeBenefitsForm = (form?: Partial<BenefitsForm> | null): BenefitsForm => {
  const normalized = { ...initialBenefitsForm, ...form };
  for (const field of Object.keys(initialBenefitsForm) as BenefitsFormField[]) {
    if (typeof normalized[field] !== 'string') normalized[field] = initialBenefitsForm[field];
  }
  return normalized;
};

const isValidIsoDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const isValidAmount = (value: unknown, allowZero = false): boolean => {
  if (typeof value !== 'string') return false;
  if (!value.trim()) return false;
  const number = Number(value);
  return Number.isFinite(number) && (allowZero ? number >= 0 : number > 0);
};

export const validateBenefitsForm = (formValues: Partial<BenefitsForm>): BenefitsFormErrors => {
  const form = normalizeBenefitsForm(formValues);
  const errors: BenefitsFormErrors = {};
  Object.assign(errors, validateBenefitsFormDates(form));
  for (const field of ['salario1', 'salario2', 'salario3'] as const) {
    if (!isValidAmount(form[field])) errors[field] = INVALID_BENEFITS_FORM_MESSAGE;
  }
  if (!isValidAmount(form.diasVacaciones, true)) errors.diasVacaciones = INVALID_BENEFITS_FORM_MESSAGE;
  for (const field of ['diasSueldoPendientePago', 'primaLegal', 'deducciones'] as const) {
    if (!isValidAmount(form[field], true)) errors[field] = INVALID_BENEFITS_FORM_MESSAGE;
  }
  if (!['Renuncia Voluntaria', 'Despido Injustificado', 'Despido Justificado', 'Fin de contrato a plazo fijo'].includes(form.motivo)) {
    errors.salida = INVALID_BENEFITS_FORM_MESSAGE;
  }
  if (!form.ingreso) errors.ingreso = INVALID_BENEFITS_FORM_MESSAGE;
  if (!form.salida) errors.salida = INVALID_BENEFITS_FORM_MESSAGE;
  return errors;
};

export const validateBenefitsFormDates = (formValues: Partial<BenefitsForm>): BenefitsFormErrors => {
  const form = normalizeBenefitsForm(formValues);
  const errors: BenefitsFormErrors = {};
  const ingresoValid = isValidIsoDate(form.ingreso);
  const salidaValid = isValidIsoDate(form.salida);

  if (form.ingreso && !ingresoValid) errors.ingreso = 'Ingrese una fecha de inicio válida.';
  if (form.salida && !salidaValid) errors.salida = 'Ingrese una fecha de retiro válida.';
  if (ingresoValid && salidaValid && form.salida < form.ingreso) {
    errors.ingreso = 'La fecha de inicio debe ser anterior a la fecha de retiro.';
    errors.salida = 'La fecha de retiro no puede ser anterior a la fecha de inicio.';
  }
  return errors;
};

export const isoDateToBolivian = (value: string): string => {
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
};
