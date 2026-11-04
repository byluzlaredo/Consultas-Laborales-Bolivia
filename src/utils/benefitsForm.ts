export const INVALID_BENEFITS_FORM_MESSAGE = 'Ingrese fechas y montos válidos para realizar el cálculo';

export type BenefitsFormField =
  | 'ingreso'
  | 'salida'
  | 'salario1'
  | 'salario2'
  | 'salario3'
  | 'diasVacaciones';

export interface BenefitsForm {
  ingreso: string;
  salida: string;
  motivo: string;
  salario1: string;
  salario2: string;
  salario3: string;
  diasVacaciones: string;
}

export type BenefitsFormErrors = Partial<Record<BenefitsFormField, string>>;

export const initialBenefitsForm: BenefitsForm = {
  ingreso: '',
  salida: '',
  motivo: 'Renuncia Voluntaria',
  salario1: '',
  salario2: '',
  salario3: '',
  diasVacaciones: '0',
};

const isValidIsoDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const isValidAmount = (value: string, allowZero = false): boolean => {
  if (!value.trim()) return false;
  const number = Number(value);
  return Number.isFinite(number) && (allowZero ? number >= 0 : number > 0);
};

export const validateBenefitsForm = (form: BenefitsForm): BenefitsFormErrors => {
  const errors: BenefitsFormErrors = {};
  Object.assign(errors, validateBenefitsFormDates(form));
  for (const field of ['salario1', 'salario2', 'salario3'] as const) {
    if (!isValidAmount(form[field])) errors[field] = INVALID_BENEFITS_FORM_MESSAGE;
  }
  if (!isValidAmount(form.diasVacaciones, true)) errors.diasVacaciones = INVALID_BENEFITS_FORM_MESSAGE;
  if (!['Renuncia Voluntaria', 'Despido Injustificado', 'Despido Justificado'].includes(form.motivo)) {
    errors.salida = INVALID_BENEFITS_FORM_MESSAGE;
  }
  if (!form.ingreso) errors.ingreso = INVALID_BENEFITS_FORM_MESSAGE;
  if (!form.salida) errors.salida = INVALID_BENEFITS_FORM_MESSAGE;
  return errors;
};

export const validateBenefitsFormDates = (form: BenefitsForm): BenefitsFormErrors => {
  const errors: BenefitsFormErrors = {};
  const ingresoValid = isValidIsoDate(form.ingreso);
  const salidaValid = isValidIsoDate(form.salida);

  if (form.ingreso && !ingresoValid) errors.ingreso = 'Ingrese una fecha de inicio válida.';
  if (form.salida && !salidaValid) errors.salida = 'Ingrese una fecha de retiro válida.';
  if (ingresoValid && salidaValid && form.salida <= form.ingreso) {
    errors.ingreso = 'La fecha de inicio debe ser anterior a la fecha de retiro.';
    errors.salida = 'La fecha de retiro debe ser posterior a la fecha de inicio.';
  }
  return errors;
};

export const averageBenefitsSalary = (form: BenefitsForm): number | null => {
  const values = [form.salario1, form.salario2, form.salario3].map(Number);
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
};

export const isoDateToBolivian = (value: string): string => {
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
};
