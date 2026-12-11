import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeQuery,
  buildDismissalResponseInstructions,
  getEffectiveRetrievalMinRelevance,
  getOfficialMinimumWageEvidence,
  getSalaryOfferComparisonFacts,
  rerankFragments,
} from '../../services/ragChatService.js';

const makeFragment = (
  id: string,
  article: string,
  text: string,
  semanticRelevance: number
) => ({
  id_fragmento: id,
  texto_fragmento: text,
  normativa: 'Decreto Supremo 4928',
  tipo: 'Decreto Supremo',
  numero: '4928',
  articulo: article,
  fuente: 'Gaceta Oficial',
  fecha: '2023-05-01',
  id_documento: id,
  id_normativa: '4928',
  version: '1',
  pagina: null,
  semanticRelevance,
});

test('trata K como un máximo y excluye fragmentos débiles o no relacionados', () => {
  const query = 'salario mínimo nacional Bolivia 2023';
  const candidates = [
    makeFragment(
      'salario-minimo',
      'Artículo 7: Salario mínimo nacional',
      'El salario mínimo nacional para Bolivia en la gestión 2023 es de Bs 2.362.',
      0.8
    ),
    makeFragment(
      'negociacion-salarial',
      'Artículo 7: Salario mínimo nacional',
      'El salario mínimo nacional constituye el piso de remuneración para la gestión 2023.',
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

test('recupera consultas sobre el salario mínimo incluso con erratas comunes y umbral alto', () => {
  const analysis = analyzeQuery('cual es el seuldo minimo', 'Usuario: me despidieron\nAsistente: necesito los datos del finiquito.');

  assert.equal(analysis.intent, 'consulta_laboral');
  assert.match(analysis.retrievalQuery, /salario mínimo nacional/);
  assert.doesNotMatch(analysis.retrievalQuery, /despidieron|finiquito/);
  assert.equal(getEffectiveRetrievalMinRelevance(0.9), 0.45);
  assert.equal(getEffectiveRetrievalMinRelevance(0.2), 0.2);
});

test('interpreta “del 2023” como respuesta a la pregunta previa sobre salario mínimo', () => {
  const context = [
    'Usuario: slaario minimo',
    'Asistente: El contexto no permite confirmar el monto. Dime de qué año necesitas el dato.',
  ].join('\n\n');
  const analysis = analyzeQuery('del 2023', context);

  assert.equal(analysis.intent, 'consulta_laboral');
  assert.match(analysis.retrievalQuery, /salario mínimo nacional Bolivia gestión 2023/);
  assert.doesNotMatch(analysis.retrievalQuery, /finiquito|despido/i);
});

test('interpreta “la del 2023” como seguimiento del salario mínimo reciente', () => {
  const context = [
    'Usuario: me ofrecen Bs 2.500 de sueldo mensual',
    'Asistente: ¿En qué año comenzarías? Así puedo comparar el monto con el salario mínimo.',
    'Usuario: es un trabajo de 8 horas al día',
    'Asistente: El salario mínimo nacional fue confirmado por la fuente oficial.',
    'Usuario: qué gestiones tienes los sueldos?',
    'Asistente: El salario mínimo nacional vigente depende de la gestión y de su norma oficial.',
  ].join('\n\n');
  const analysis = analyzeQuery('la del 2023 cual era?', context);

  assert.equal(analysis.intent, 'consulta_laboral');
  assert.match(analysis.retrievalQuery, /salario mínimo nacional Bolivia gestión 2023/);
  assert.doesNotMatch(analysis.retrievalQuery, /2500|500|finiquito|despido/i);
});

test('compara una oferta mensual con el mínimo y no hereda cifras del asistente', () => {
  const analysis = analyzeQuery(
    'me quieren poagar 2500 esta bien?',
    'Usuario: me despidieron en otro trabajo.\nAsistente: el pago podría incluir Bs 500.\nUsuario: me quieren poagar 2500 esta bien?'
  );

  assert.equal(analysis.intent, 'consulta_laboral');
  assert.equal(analysis.facts.salarioOfrecido, 2500);
  assert.equal(analysis.facts.despido, undefined);
  assert.match(analysis.retrievalQuery, /salario ofrecido Bs 2500/);
  assert.match(analysis.retrievalQuery, /salario mínimo nacional Bolivia gestión \d{4}/);
  assert.doesNotMatch(analysis.retrievalQuery, /\b500\b|finiquito|despido/i);

  const workingHoursOffer = analyzeQuery(
    'me quieren pagar 2500 por trabajar jornada de 8 horas matutinas esta bien?',
    ''
  );
  assert.equal(workingHoursOffer.facts.salarioOfrecido, 2500);
  assert.match(workingHoursOffer.retrievalQuery, /^salario mínimo nacional Bolivia gestión \d{4}/);
  assert.doesNotMatch(workingHoursOffer.retrievalQuery, /jornada|horario/);

  const typoOffer = analyzeQuery(
    'me estan ofrciendo pagar 3600 de suledo al mes por jornada de 8 horas lunes a viernes esta bien?',
    ''
  );
  assert.equal(typoOffer.intent, 'consulta_laboral');
  assert.equal(typoOffer.facts.salarioOfrecido, 3600);
  assert.equal(typoOffer.facts.jornada, true);
  assert.equal(typoOffer.facts.horasDiarias, 8);
  assert.equal(typoOffer.facts.diasSemanales, 5);
  assert.equal(typoOffer.facts.horasSemanales, 40);
  assert.match(typoOffer.retrievalQuery, /salario mínimo nacional Bolivia gestión \d{4}/);
  assert.match(typoOffer.retrievalQuery, /salario ofrecido Bs 3600/);
  assert.doesNotMatch(typoOffer.retrievalQuery, /indemnización|finiquito|despido/);

  const clarification = analyzeQuery(
    'de sueldo mensual',
    [
      'Usuario: me despidieron en otro trabajo.\nAsistente: el pago podría incluir Bs 500.',
      'Usuario: me quieren poagar 2500 esta bien?\nAsistente: ¿De qué concepto es el pago?',
    ].join('\n\n')
  );
  assert.equal(clarification.facts.salarioOfrecido, 2500);
  assert.match(clarification.retrievalQuery, /salario ofrecido Bs 2500/);

  const publicSectorOffer = analyzeQuery(
    'Busqué trabajo en el Ministerio de Salud; trabajaré 6 meses con sueldo de Bs 2.500 y me piden renunciar después pagándome Bs 100. ¿Está bien?',
    ''
  );
  assert.equal(publicSectorOffer.facts.salarioOfrecido, 2500);
  assert.match(publicSectorOffer.retrievalQuery, /Ministerio de Salud/i);
  assert.match(publicSectorOffer.retrievalQuery, /renunciar/);
  assert.match(publicSectorOffer.retrievalQuery, /Bs 100/);
  assert.match(publicSectorOffer.retrievalQuery, new RegExp(`salario mínimo nacional Bolivia gestión ${new Date().getFullYear()}`));
});

test('mantiene las consultas sobre domingos y feriados fuera de la comparación de salario mínimo', () => {
  const initialQuestion = 'Trabajo en una empresa desde hace 3 años y mi jefe me exige trabajar los domingos y feriados sin pagarme un monto adicional. ¿Cuánto deberían pagarme por esas jornadas?';
  const initial = analyzeQuery(initialQuestion, '');

  assert.equal(initial.intent, 'consulta_laboral');
  assert.equal(initial.facts.salarioOfrecido, undefined);
  assert.match(initial.retrievalQuery, /domingos y feriados/i);
  assert.doesNotMatch(initial.retrievalQuery, /salario mínimo nacional Bolivia gestión/);

  const history = [
    `Usuario: ${initialQuestion}`,
    'Asistente: Los fragmentos disponibles no confirman un recargo para esas jornadas.',
    'Usuario: sueldo de 300 y domingos son 5 y feriados son 6',
    'Asistente: Comparación salarial con el mínimo nacional.',
    'Usuario: sueldo de 3000 y domingos son 5 y feriados son 6',
    'Asistente: Comparación salarial con el mínimo nacional.',
  ].join('\n\n');
  const followUp = analyzeQuery('sueldo de 3300 y domingos son 5 y feriados sin 6', history);

  assert.equal(followUp.intent, 'consulta_laboral');
  assert.equal(followUp.facts.salarioOfrecido, undefined);
  assert.equal(followUp.facts.salarioMensualDeclarado, 3300);
  assert.equal(followUp.facts.domingosTrabajados, 5);
  assert.equal(followUp.facts.feriadosTrabajados, 6);
  assert.match(followUp.retrievalQuery, /pago adicional por trabajo en domingos y feriados/i);
  assert.doesNotMatch(followUp.retrievalQuery, /salario mínimo nacional Bolivia gestión/);
  assert.doesNotMatch(followUp.retrievalQuery, /sueldo de 300(?:\D|$)|sueldo de 3000/);
});

test('interpreta la pregunta por gestiones como solicitud de histórico salarial', () => {
  const analysis = analyzeQuery('qué gestiones tienes los sueldos?', '');

  assert.equal(analysis.intent, 'consulta_laboral');
  assert.match(analysis.retrievalQuery, /salario mínimo nacional Bolivia montos oficiales por gestión/);
  assert.match(analysis.retrievalQuery, /2023.*2024.*2025.*2026/);
});

test('prepara al modelo para responder con prudencia ante un despido sin fragmentos recuperados', () => {
  const analysis = analyzeQuery(
    'me despidieron de forma horrible dejaron una caja en la puerta con contrato roto diciendo que no trabajaría o me denunciarían',
    ''
  );
  const instructions = buildDismissalResponseInstructions(analysis);

  assert.equal(analysis.intent, 'denuncia');
  assert.equal(analysis.facts.despido, true);
  assert.equal(analysis.facts.posibleConflicto, true);
  assert.match(analysis.retrievalQuery, /despido comunicación de terminación amenaza/);
  assert.match(instructions, /Reconoce los hechos concretos/);
  assert.match(instructions, /preservar documentos y mensajes/);
  assert.match(instructions, /Si falta una fuente pertinente/);
  assert.doesNotMatch(instructions, /### Qué puedes hacer ahora|Conserva las pruebas:/);
});

test('mantiene un estilo natural y prudente para casos de despido o amenaza', () => {
  const analysis = analyzeQuery(
    'me despidieron y dejaron mi contrato roto en la puerta; dijeron que me denunciarían',
    ''
  );
  const instructions = buildDismissalResponseInstructions(analysis);

  assert.match(instructions, /lista breve con pasos concretos/);
  assert.match(instructions, /hechos concretos/);
  assert.match(instructions, /Explica brevemente para qué sirve cada paso/);
  assert.match(instructions, /sin una fuente recuperada que las respalde/);
  assert.match(instructions, /solo si falta un dato/);
  assert.doesNotMatch(instructions, /### Qué hacer ahora|180-260 palabras|Termina con una sola pregunta/);
});

test('extrae el salario mínimo únicamente de una fuente oficial de la gestión consultada', () => {
  const fragment = {
    ...makeFragment(
      'salario-minimo-2023',
      'Artículo 7: Salario mínimo nacional',
      'El salario mínimo nacional para la gestión 2023 es de Bs 2.362.',
      0.62
    ),
    normativa: 'Decreto Supremo N° 4928',
    fecha: '2023-05-01',
    fuente: 'https://www.gacetaoficialdebolivia.gob.bo/',
  };
  const context = [
    'Usuario: slaario minimo',
    'Asistente: Dime de qué año necesitas el dato.',
  ].join('\n\n');
  const followUp = analyzeQuery('del 2023', context);
  const result = getOfficialMinimumWageEvidence(followUp.retrievalQuery, [fragment], 2026);

  assert.ok(result);
  assert.equal(result.amount, 2362);
  assert.equal(result.year, 2023);
  assert.equal(result.source.numero, '4928');
  assert.equal(
    getOfficialMinimumWageEvidence('salario mínimo nacional Bolivia gestión 2026', [fragment], 2026),
    null
  );
  const presentationQuestion = analyzeQuery(
    'En la gestión 2023 me ofrecen Bs 2.000 de sueldo mensual por trabajar 8 horas al día. ¿Está bien?',
    ''
  );
  assert.equal(presentationQuestion.facts.salarioOfrecido, 2000);
  const presentationFacts = getSalaryOfferComparisonFacts(
    presentationQuestion.retrievalQuery,
    [fragment],
    2026
  );
  assert.ok(presentationFacts);
  assert.equal(presentationFacts.offeredAmount, 2000);
  assert.equal(presentationFacts.minimumAmount, 2362);
  assert.equal(presentationFacts.difference, 362);
  assert.equal(presentationFacts.outcome, 'below');

  const comparison = getSalaryOfferComparisonFacts(
    'salario mínimo nacional Bolivia gestión 2023 salario ofrecido Bs 2000',
    [fragment],
    2026
  );
  assert.ok(comparison);
  assert.equal(comparison.offeredAmount, 2000);
  assert.equal(comparison.minimumAmount, 2362);
  assert.equal(comparison.outcome, 'below');
});

test('extrae el salario mínimo 2026 desde el artículo 23 del D.S. 5516 oficial', () => {
  const fragment = {
    ...makeFragment(
      'salario-minimo-5516',
      'ARTÍCULO 23: (INCREMENTO DEL SALARIO MÍNIMO NACIONAL)',
      'El monto determinado para el Salario Mínimo Nacional es de Bs3.300.- con efecto retroactivo al 1 de enero de 2026.',
      0.9
    ),
    normativa: 'Decreto Supremo N° 5516 - Incremento del Salario Mínimo Nacional',
    tipo: 'Decreto Supremo',
    numero: '5516',
    fecha: '2026-01-13',
    fuente: 'https://www.gacetaoficialdebolivia.gob.bo/normas/verGratis_gob/281033',
  };
  const question = analyzeQuery(
    '¿Cuál es el salario mínimo que debe recibir un trabajador en Bolivia por una jornada laboral completa, según la normativa vigente?',
    ''
  );
  const result = getOfficialMinimumWageEvidence(question.retrievalQuery, [fragment], 2026);

  assert.ok(result);
  assert.equal(result.amount, 3300);
  assert.equal(result.year, 2026);
  assert.equal(result.effectiveDate, '1 de enero de 2026');
  assert.match(result.source.articulo, /ARTÍCULO 23/);
  const salaryOffer = analyzeQuery(
    'En 2026 me están ofreciendo pagar 3600 de sueldo al mes por jornada de 8 horas lunes a viernes, ¿está bien?',
    ''
  );
  const comparison = getSalaryOfferComparisonFacts(salaryOffer.retrievalQuery, [fragment], 2026);
  assert.ok(comparison);
  assert.equal(comparison.offeredAmount, 3600);
  assert.equal(comparison.minimumAmount, 3300);
  assert.equal(comparison.difference, 300);
  assert.equal(comparison.outcome, 'above');
  assert.equal(
    getOfficialMinimumWageEvidence(question.retrievalQuery, [
      { ...fragment, fuente: 'PDF cargado por administración' },
    ], 2026),
    null
  );
  assert.equal(
    getOfficialMinimumWageEvidence('salario mínimo por jornada en 2026', [fragment], 2026),
    null
  );
});
