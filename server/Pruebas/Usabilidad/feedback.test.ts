import assert from 'node:assert/strict';
import test from 'node:test';
import { readProjectSource } from '../sourceTestUtils.js';

test('usabilidad muestra estados de error y carga en acciones principales', () => {
  // Arrange
  const calculator = readProjectSource('src/pages/user/BenefitsCalculatorPage.tsx');
  const history = readProjectSource('src/pages/user/HistoryPage.tsx');
  const users = readProjectSource('src/pages/admin/UsersManagementPage.tsx');
  const normativa = readProjectSource('src/pages/admin/NormativaManagementPage.tsx');

  // Act
  const hasFeedback = calculator.includes('setError')
    && calculator.includes('loading')
    && history.includes('role="alert"')
    && users.includes('handleReactivate')
    && users.includes("JSON.stringify({ activo: true })")
    && users.includes("'Reactivar'")
    && normativa.includes("'Procesar documento'")
    && normativa.includes("'Reintentar procesamiento'")
    && !normativa.includes('⚡ Procesar')
    && !normativa.includes('⏳ Procesando');

  // Assert
  assert.equal(hasFeedback, true);
});