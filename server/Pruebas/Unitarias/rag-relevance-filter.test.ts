import test from 'node:test';
import assert from 'node:assert/strict';
import { rerankFragments } from '../../services/ragChatService.js';

const makeFragment = (
  id: string,
  article: string,
  text: string,
  semanticRelevance: number
) => ({
  id_fragmento: id,
  texto_fragmento: text,
  normativa: 'Decreto Supremo 5516',
  tipo: 'Decreto Supremo',
  numero: '5516',
  articulo: article,
  fuente: 'Gaceta Oficial',
  fecha: '2026-01-13',
  id_documento: id,
  id_normativa: '5516',
  version: '1',
  pagina: null,
  semanticRelevance,
});

test('trata K como un máximo y excluye fragmentos débiles o no relacionados', () => {
  const query = 'salario mínimo nacional Bolivia 2026';
  const candidates = [
    makeFragment(
      'salario-minimo',
      'Artículo 23: Incremento del salario mínimo nacional',
      'El salario mínimo nacional para Bolivia en la gestión 2026 es de Bs 3.300.',
      0.8
    ),
    makeFragment(
      'negociacion-salarial',
      'Artículo 21: Negociación salarial',
      'Se reconoce el salario y se respeta el salario mínimo nacional como piso inderogable.',
      0.74
    ),
    makeFragment(
      'seguridad-social',
      'Artículo 24: Aportes',
      'Los aportes nacionales se realizan a la seguridad social.',
      0.68
    ),
    makeFragment(
      'beneficios-generales',
      'Artículo 8: Beneficios',
      'Los beneficios sociales se calculan según el tiempo trabajado.',
      0.6
    ),
  ];

  const selected = rerankFragments(candidates, query, 5);
  const capped = rerankFragments(candidates, query, 1);
  const weakOnly = rerankFragments([
    makeFragment('weak', 'Artículo sobre otros asuntos', 'Regulación administrativa general.', 0.55),
  ], query, 5);
  const semanticOnly = rerankFragments([
    makeFragment('unrelated-semantic-match', 'Compensación de cotizaciones', 'Regulación de pensiones y aportes.', 0.72),
  ], query, 5);

  assert.deepEqual(selected.map((fragment) => fragment.id_fragmento), [
    'salario-minimo',
    'negociacion-salarial',
  ]);
  assert.equal(capped.length, 1);
  assert.deepEqual(weakOnly, []);
  assert.deepEqual(semanticOnly, []);
});
