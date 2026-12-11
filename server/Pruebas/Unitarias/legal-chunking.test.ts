import assert from 'node:assert/strict';
import test from 'node:test';
import { chunkArticle, extractLegalArticles, filterLaborRelevantArticle, isLaborRelevant, MAX_TOKENS, OVERLAP_TOKENS } from '../../services/textChunkerService.js';

test('filtra artículos de leyes complementarias por pertinencia laboral', () => {
  assert.equal(
    isLaborRelevant('Se prohíbe toda forma de violencia física contra niñas, niños y adolescentes.'),
    false
  );
  assert.equal(
    isLaborRelevant('Se prohíbe el trabajo de niñas, niños y adolescentes en actividades peligrosas.'),
    true
  );
  assert.equal(
    isLaborRelevant('El empleador pagará el salario y beneficios sociales que correspondan.'),
    true
  );
  assert.equal(isLaborRelevant('El trabajador social realizará la evaluación familiar.'), false);
  assert.equal(isLaborRelevant('La ley protege la maternidad y promueve la lactancia materna.'), false);
  assert.equal(isLaborRelevant('El Salario Dominical se define como un incentivo diferenciado del haber básico.'), true);
});

test('conserva solo los párrafos laborales dentro de un artículo mixto', () => {
  const filtered = filterLaborRelevantArticle({
    number: 10,
    title: 'Artículo 10: Protección de niñas y niños',
    text: 'Se prohíbe toda forma de violencia física contra niñas, niños y adolescentes.\nEl trabajo infantil en actividades peligrosas queda prohibido.',
    hierarchy: [],
  });

  assert.ok(filtered);
  assert.equal(filtered.text, 'El trabajo infantil en actividades peligrosas queda prohibido.');
});

test('conserva el artículo 2 del Decreto Ley 16187 sobre contratos sucesivos', () => {
  const article = extractLegalArticles(
    'ARTÍCULO 2.- No está permitido más de dos contratos sucesivos a plazo fijo. Tampoco están permitidos\n'
    + 'contratos a plazo en tareas propias y permanentes de la Empresa. En caso de evidenciarse la infracción\n'
    + 'se dispondrá que el contrato a plazo fijo se convierta en contrato de tiempo indefinido.'
  ).find((item) => item.number === 2);

  assert.ok(article);
  const filtered = filterLaborRelevantArticle(article);
  assert.ok(filtered);
  assert.match(filtered.text, /contratos sucesivos a plazo fijo/);
  assert.match(filtered.text, /tareas propias y permanentes/);
});

test('RF08: conserva preámbulo, capítulos, numeración y contenido de artículos', () => {
  const articles = extractLegalArticles(
    'LEY DE PRUEBA\nCAPÍTULO I\nSECCIÓN I\nARTÍCULO 1.- Objeto\nLa norma regula derechos laborales.\nARTICULO 2. Alcance\nAplica a las relaciones laborales.'
  );

  assert.equal(articles.length, 3);
  assert.equal(articles[0].number, 0);
  assert.match(articles[0].text, /LEY DE PRUEBA/);
  assert.equal(articles[1].number, 1);
  assert.match(articles[1].title, /CAPÍTULO I \/ SECCIÓN I \/ ARTÍCULO 1/);
  assert.match(articles[1].text, /La norma regula derechos laborales/);
  assert.equal(articles[2].number, 2);
  assert.match(articles[2].text, /Aplica a las relaciones laborales/);
});

test('RF08: mantiene los saltos de línea de párrafos y listas dentro de los fragmentos', () => {
  const chunks = chunkArticle({
    number: 2,
    title: 'Artículo 2: Obligaciones',
    text: '1. Primera obligación.\n2. Segunda obligación.',
    hierarchy: [],
  });

  assert.match(chunks[0].text, /Primera obligación\.\n2\. Segunda obligación\./);
});

test('RF08: incluye el encabezado en cada fragmento y solapa artículos extensos', () => {
  const article = {
    number: 7,
    title: 'CAPÍTULO II / ARTÍCULO 7: Jornada',
    text: Array.from({ length: 1_100 }, (_, index) => `palabra${index}`).join(' '),
    hierarchy: ['CAPÍTULO II'],
  };
  const chunks = chunkArticle(article);
  const headingWords = article.title.split(/\s+/).length;

  assert.ok(chunks.length > 2);
  for (const chunk of chunks) {
    assert.ok(chunk.text.startsWith(article.title));
    assert.ok(chunk.text.split(/\s+/).length <= MAX_TOKENS);
    assert.equal(chunk.page, null);
  }

  const firstContent = chunks[0].text.split('\n')[1].split(/\s+/);
  const secondContent = chunks[1].text.split('\n').slice(1).join('\n').split(/\s+/);
  const overlap = Math.min(OVERLAP_TOKENS, MAX_TOKENS - headingWords - 1);
  assert.deepEqual(firstContent.slice(-overlap), secondContent.slice(0, overlap));
});

test('RF08: representa documentos sin artículos sin inventar numeración legal', () => {
  const articles = extractLegalArticles('Texto normativo general.');
  assert.equal(articles.length, 1);
  assert.equal(articles[0].number, 0);
  assert.equal(articles[0].title, 'Texto normativo');
  assert.equal(articles[0].text, 'Texto normativo general.');
});
