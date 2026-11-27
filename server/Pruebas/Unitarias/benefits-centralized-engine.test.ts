import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularBeneficios, validateBenefitsInput } from '../../services/benefitsCalculationService.js';

const input = {
  fechaIngreso: '01/01/2020',
  fechaRetiro: '01/01/2026',
  motivo: 'Despido Injustificado' as const,
  salarioMes1: 3000,
  salarioMes2: 3000,
  salarioMes3: 3000,
  diasVacacionesPendientes: 5,
};

test('cuenta ambos extremos y aplica indemnización y desahucio solo según causal', () => {
  const result = calcularBeneficios(input);

  assert.equal(result.tiempoServicio.totalDiasComerciales, 2161);
  assert.equal(result.tiempoServicio.anos, 6);
  assert.equal(result.tiempoServicio.dias, 1);
  assert.equal(result.indemnizacion.subtotal, 18008.33);
  assert.equal(result.desahucio.subtotal, 9000);
  assert.equal(result.desahucio.razon, 'Aplicado exclusivamente por despido injustificado.');
  assert.equal(result.estado, 'exitoso');
  assert.equal(result.totalLiquidoPagable, result.totalFiniquito);
});

test('requiere más de 90 días para indemnización y no la concede automáticamente en despido justificado', () => {
  const exactlyNinetyDays = calcularBeneficios({
    ...input,
    fechaIngreso: '01/01/2025',
    fechaRetiro: '30/03/2025',
    diasVacacionesPendientes: 0,
    motivo: 'Renuncia Voluntaria',
  });
  const justifiedDismissal = calcularBeneficios({
    ...input,
    motivo: 'Despido Justificado',
  });

  assert.equal(exactlyNinetyDays.tiempoServicio.totalDiasComerciales, 90);
  assert.equal(exactlyNinetyDays.indemnizacion.subtotal, 0);
  assert.equal(justifiedDismissal.indemnizacion.subtotal, 0);
  assert.equal(justifiedDismissal.desahucio.subtotal, 0);
});

test('incluye vacaciones proporcionales, sueldo devengado, prima y otros conceptos ingresados', () => {
  const result = calcularBeneficios({
    ...input,
    motivo: 'Renuncia Voluntaria',
    diasSueldoPendientePago: 2,
    mesesPrima: 3,
    diasPrima: 15,
    otrosConceptos: 400,
    quinqueniosPagados: 1,
  });

  assert.equal(result.indemnizacion.quinqueniosDescontados, 15000);
  assert.equal(result.sueldosDevengados.subtotal, 200);
  assert.equal(result.primaAnual.subtotal, 875);
  assert.equal(result.otrosConceptos, 400);
  assert.equal(result.vacaciones.diasProporcionales, 0.06);
  assert.equal(result.vacaciones.subtotal, 505.56);
  assert.equal(result.subtotalBeneficios, 4997.22);
});

test('suma prima legal declarada y resta deducciones del total líquido', () => {
  const result = calcularBeneficios({
    ...input,
    primaLegal: 500,
    deducciones: 200,
  });

  assert.equal(result.primaAnual.montoDeclarado, 500);
  assert.equal(result.primaAnual.subtotal, 500);
  assert.equal(result.deducciones, 200);
  assert.equal(result.totalFiniquito, result.subtotalBeneficios - 200);
});

test('actualiza por UFV y aplica multa del 30% solo después de 15 días', () => {
  const result = calcularBeneficios({
    ...input,
    fechaRetiro: '01/01/2026',
    fechaPago: '17/01/2026',
    ufvRetiro: 2,
    ufvPago: 2.2,
  });

  assert.equal(result.actualizacionUfv.aplica, true);
  assert.equal(result.actualizacionUfv.montoActualizado, 30274.44);
  assert.equal(result.multaTreintaPorciento, 9082.33);
  assert.equal(result.totalFiniquito, 39356.77);
});

test('no aplica la multa cuando la fecha de pago está dentro de los 15 días calendario', () => {
  const result = calcularBeneficios({
    ...input,
    fechaPago: '16/01/2026',
  });

  assert.equal(result.multaTreintaPorciento, 0);
  assert.equal(result.actualizacionUfv.aplica, false);
  assert.equal(result.totalFiniquito, result.subtotalBeneficios);
});

test('rechaza valores incompletos o negativos en los datos opcionales', () => {
  assert.equal(validateBenefitsInput({ ...input, diasSueldoPendientePago: -1 }).valid, false);
  assert.equal(validateBenefitsInput({ ...input, ufvRetiro: 2 }).valid, false);
});
