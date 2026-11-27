import assert from 'node:assert/strict';
import test from 'node:test';
import {
  initialBenefitsForm,
  INVALID_BENEFITS_FORM_MESSAGE,
  normalizeBenefitsForm,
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
  assert.equal(reversedDates.salida, 'La fecha de retiro no puede ser anterior a la fecha de inicio.');
  assert.equal(reversedDates.ingreso, 'La fecha de inicio debe ser anterior a la fecha de retiro.');
});

test('acepta un vínculo de un día computando ambos extremos', () => {
  const errors = validateBenefitsFormDates({
    ...initialBenefitsForm,
    ingreso: '2024-12-10',
    salida: '2024-12-10',
  });

  assert.equal(errors.ingreso, undefined);
  assert.equal(errors.salida, undefined);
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

test('completa valores nuevos faltantes de un formulario preservado por actualización en caliente', () => {
  const staleForm = {
    ingreso: '2023-01-01',
    salida: '2024-01-01',
    motivo: 'Renuncia Voluntaria',
    salario1: '3000',
    salario2: '3000',
    salario3: '3000',
    diasVacaciones: '0',
    diasSueldoPendientePago: '0',
  };

  const normalized = normalizeBenefitsForm(staleForm);
  const errors = validateBenefitsForm(staleForm);

  assert.equal(normalized.primaLegal, '0');
  assert.equal(normalized.deducciones, '0');
  assert.equal(normalized.nombreTrabajador, '');
  assert.deepEqual(errors, {});
});

test('restaura los valores iniciales cuando un campo llega como undefined', () => {
  const normalized = normalizeBenefitsForm({
    ...initialBenefitsForm,
    primaLegal: undefined,
    deducciones: undefined,
  });

  assert.equal(normalized.primaLegal, '0');
  assert.equal(normalized.deducciones, '0');
});
