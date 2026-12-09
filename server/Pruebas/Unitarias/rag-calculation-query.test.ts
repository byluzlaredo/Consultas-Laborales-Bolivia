import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeQuery, hasExplicitDateRange } from '../../services/ragChatService.js';
import { estimateBenefitsByDeclaredDuration } from '../../services/benefitsCalculationService.js';

test('analiza una consulta de cálculo sin generar una respuesta programada', () => {
  // Arrange
  const query = 'me despidieron después de trabajar 5 años';

  // Act
  const analysis = analyzeQuery(query, '');

  // Assert
  assert.equal(analysis.intent, 'calculo');
  assert.equal(analysis.facts.despido, true);
  assert.equal(analysis.facts.antiguedadAnios, 5);
  assert.ok(analysis.missingData.includes('fecha de ingreso y fecha de retiro'));
  assert.match(analysis.retrievalQuery, /despid|indemniz|beneficios|vacaciones|sueldo/i);
});

test('preserva ocho meses exactos y no habilita el cálculo con fechas inventadas', () => {
  const context = [
    'Usuario: Trabajé durante 8 meses en una empresa, ganaba Bs 3.000 al mes y me despidieron sin justificación ni previo aviso. ¿Qué beneficios sociales me corresponden?',
    'Asistente: El cálculo consideró 8 meses y 1 día.',
  ].join('\n\n');

  const analysis = analyzeQuery('si dije 8 porque 8 y 1 día?', context);

  assert.equal(analysis.facts.tiempoServicioMeses, 8);
  assert.equal(analysis.facts.tiempoServicioDias, 0);
  assert.equal(analysis.facts.salarioMensualDeclarado, 3000);
  assert.equal(analysis.facts.despidoInjustificado, true);
  assert.equal(hasExplicitDateRange(analysis.facts), false);
  assert.ok(!analysis.missingData.includes('fecha de ingreso y fecha de retiro'));

  const estimate = estimateBenefitsByDeclaredDuration({
    months: 8,
    days: 0,
    salaryMonthly: 3000,
    motive: 'Despido Injustificado',
  });
  assert.equal(estimate.indemnizacion, 2000);
  assert.equal(estimate.desahucio, 9000);
  assert.equal(estimate.aguinaldoSiMismaGestion, 2000);
  assert.equal(estimate.totalSiAguinaldoPendiente, 13000);
});

test('no estima aguinaldo de una gestión con duración superior a doce meses', () => {
  const estimate = estimateBenefitsByDeclaredDuration({
    months: 14,
    days: 0,
    salaryMonthly: 3000,
    motive: 'Despido Injustificado',
  });

  assert.equal(estimate.aguinaldoSiMismaGestion, null);
  assert.equal(estimate.totalSiAguinaldoPendiente, null);
});

test('acepta fechas de ingreso y retiro expresadas con nombres de meses', () => {
  const analysis = analyzeQuery(
    'calcula mis beneficios por despido injustificado desde el 1 de abril de 2026 hasta el 30 de noviembre de 2026',
    ''
  );

  assert.equal(analysis.facts.fechaIngreso, '2026-04-01');
  assert.equal(analysis.facts.fechaRetiro, '2026-11-30');
  assert.equal(hasExplicitDateRange(analysis.facts), true);
});
