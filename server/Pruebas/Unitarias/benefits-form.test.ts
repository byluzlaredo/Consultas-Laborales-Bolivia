import assert from 'node:assert/strict';
import test from 'node:test';
import {
  averageBenefitsSalary,
  initialBenefitsForm,
  INVALID_BENEFITS_FORM_MESSAGE,
  validateBenefitsFormDates,
  validateBenefitsForm,
} from '../../../src/utils/benefitsForm';

test('formulario vacío identifica fechas y salarios requeridos', () => {
  const errors = validateBenefitsForm(initialBenefitsForm);

  assert.equal(errors.ingreso, INVALID_BENEFITS_FORM_MESSAGE);
  assert.equal(errors.salida, INVALID_BENEFITS_FORM_MESSAGE);
  assert.equal(errors.salario1, INVALID_BENEFITS_FORM_MESSAGE);
  assert.equal(errors.salario2, INVALID_BENEFITS_FORM_MESSAGE);
  assert.equal(errors.salario3, INVALID_BENEFITS_FORM_MESSAGE);
  assert.equal(errors.diasVacaciones, undefined);
});

test('rechaza fechas inexistentes y retiro anterior al ingreso', () => {
  const impossibleDate = validateBenefitsForm({
    ...initialBenefitsForm,
    ingreso: '2024-02-30',
    salida: '2024-03-01',
    salario1: '3000',
    salario2: '3000',
    salario3: '3000',
  });
  const reversedDates = validateBenefitsForm({
    ...initialBenefitsForm,
    ingreso: '2024-03-01',
    salida: '2024-02-29',
    salario1: '3000',
    salario2: '3000',
    salario3: '3000',
  });

  assert.equal(impossibleDate.ingreso, 'Ingrese una fecha de inicio válida.');
  assert.equal(reversedDates.salida, 'La fecha de retiro debe ser posterior a la fecha de inicio.');
  assert.equal(reversedDates.ingreso, 'La fecha de inicio debe ser anterior a la fecha de retiro.');
});

test('valida fechas al completar el formulario, sin esperar al envío', () => {
  const errors = validateBenefitsFormDates({
    ...initialBenefitsForm,
    ingreso: '2024-12-10',
    salida: '2024-12-10',
  });

  assert.equal(errors.ingreso, 'La fecha de inicio debe ser anterior a la fecha de retiro.');
  assert.equal(errors.salida, 'La fecha de retiro debe ser posterior a la fecha de inicio.');
});

test('rechaza salarios negativos o no numéricos y admite cero días de vacaciones', () => {
  const errors = validateBenefitsForm({
    ...initialBenefitsForm,
    ingreso: '2023-01-01',
    salida: '2024-01-01',
    salario1: '-1',
    salario2: 'no-numérico',
    salario3: '3000',
    diasVacaciones: '0',
  });

  assert.equal(errors.salario1, INVALID_BENEFITS_FORM_MESSAGE);
  assert.equal(errors.salario2, INVALID_BENEFITS_FORM_MESSAGE);
  assert.equal(errors.salario3, undefined);
  assert.equal(errors.diasVacaciones, undefined);
});

test('calcula el promedio de los tres salarios válidos', () => {
  const form = {
    ...initialBenefitsForm,
    salario1: '3000',
    salario2: '3300',
    salario3: '3600',
  };

  assert.equal(averageBenefitsSalary(form), 3300);
  assert.equal(averageBenefitsSalary(initialBenefitsForm), null);
});
