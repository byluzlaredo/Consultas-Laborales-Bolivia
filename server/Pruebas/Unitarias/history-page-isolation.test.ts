import test from 'node:test';
import assert from 'node:assert/strict';
import { readProjectSource } from '../sourceTestUtils.js';

test('el historial de documentos no reutiliza datos de otra sesión', () => {
  const historyPage = readProjectSource('src/pages/user/HistoryPage.tsx');
  const laborController = readProjectSource('server/controllers/laboralController.ts');

  assert.match(historyPage, /cache:\s*'no-store'/);
  assert.match(historyPage, /setHistory\(\{\s*documents:\s*\[\],\s*chats:\s*\[\]\s*\}\)/);
  assert.match(historyPage, /controller\.abort\(\)/);
  assert.match(laborController, /Cache-Control',\s*'private, no-store, max-age=0'/);
  assert.match(laborController, /WHERE d\.id_usuario = \$1/);
});
