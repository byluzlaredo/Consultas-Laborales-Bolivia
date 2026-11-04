import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLaborDocx, createLaborPdf } from '../../../src/utils/laborDocumentExports';
import {
  buildLaborDocumentPreview,
  BOLIVIAN_CI_EXTENSIONS,
  formatBolivianIdentityCard,
  getTodayDateInputValue,
  htmlDateToDisplay,
  initialLaborDocumentForm,
  LABOR_DOCUMENT_TYPES,
  LaborDocumentForm,
  requiredLaborDocumentFields,
  sanitizeDocumentFilename,
  validateLaborDocumentDates,
  validateLaborDocumentForm,
} from '../../../src/utils/laborDocuments';
import {
  confirmManualBoliviaLocation,
  detectBoliviaLocation,
  formatBoliviaLocationForHeading,
  parseBoliviaLocation,
  reverseGeocodeBolivia,
} from '../../../src/utils/boliviaLocation';

const validResignation: LaborDocumentForm = {
  ...initialLaborDocumentForm,
  nombre: 'María Pérez',
  ciNumero: '1234567',
  ciComplemento: '1A',
  ciExtension: 'LP',
  empresa: 'Empresa de prueba',
  cargo: 'Asistente',
  ciudad: 'La Paz',
  fechaDocumento: '2025-03-20',
  fechaIngreso: '2020-01-15',
  fechaEfectiva: '2025-04-01',
};

test('validates required fields and employment date order', () => {
  assert.equal(Object.keys(validateLaborDocumentForm(validResignation)).length, 0);

  const invalid = validateLaborDocumentForm({
    ...validResignation,
    nombre: ' ',
    fechaEfectiva: '2019-12-01',
  });
  assert.ok(invalid.nombre);
  assert.ok(invalid.fechaEfectiva);
});

test('validates the three parts of a Bolivian identity card', () => {
  assert.equal(formatBolivianIdentityCard(validResignation), '1234567-1A LP');
  assert.match(buildLaborDocumentPreview(validResignation), /C\.I\. 1234567-1A LP/);

  const withoutComplement = { ...validResignation, ciComplemento: '' };
  assert.equal(formatBolivianIdentityCard(withoutComplement), '1234567 LP');
  assert.equal(Object.keys(validateLaborDocumentForm(withoutComplement)).length, 0);

  for (const invalidNumber of ['1234', '123456789', '12A456', ' 1234567']) {
    assert.ok(validateLaborDocumentForm({ ...validResignation, ciNumero: invalidNumber }).ciNumero);
  }
  assert.ok(validateLaborDocumentForm({ ...validResignation, ciComplemento: '1-A' }).ciComplemento);
  assert.ok(validateLaborDocumentForm({ ...validResignation, ciComplemento: '1 A' }).ciComplemento);
  for (const invalidExtension of ['XX', 'LP ']) {
    assert.ok(validateLaborDocumentForm({ ...validResignation, ciExtension: invalidExtension }).ciExtension);
  }

  for (const extension of BOLIVIAN_CI_EXTENSIONS) {
    assert.equal(
      Object.keys(validateLaborDocumentForm({ ...validResignation, ciExtension: extension.toLowerCase() })).length,
      0
    );
  }
  assert.ok(validateLaborDocumentForm({ ...validResignation, ciNumero: '' }).ciNumero);
  assert.ok(validateLaborDocumentForm({ ...validResignation, ciExtension: '' }).ciExtension);
});

test('shows date order errors immediately for employment and requested date ranges', () => {
  const employmentErrors = validateLaborDocumentDates({
    ...validResignation,
    fechaIngreso: '2025-04-01',
    fechaEfectiva: '2025-04-01',
  });
  const vacationErrors = validateLaborDocumentDates({
    ...validResignation,
    type: 'Solicitud de vacaciones',
    fechaDesde: '2025-05-10',
    fechaHasta: '2025-05-01',
  });
  const resignationBeforeLetter = validateLaborDocumentDates({
    ...validResignation,
    fechaDocumento: '2025-03-20',
    fechaEfectiva: '2025-03-19',
  });
  const permissionInPast = validateLaborDocumentDates({
    ...validResignation,
    type: 'Solicitud de permiso laboral',
    fechaDocumento: '2025-03-20',
    fechaDesde: '2025-03-19',
  });

  assert.ok(employmentErrors.fechaIngreso);
  assert.ok(employmentErrors.fechaEfectiva);
  assert.ok(vacationErrors.fechaDesde);
  assert.ok(vacationErrors.fechaHasta);
  assert.ok(resignationBeforeLetter.fechaEfectiva);
  assert.ok(permissionInPast.fechaDesde);
});

test('requires a resignation employment start date no later than today', () => {
  const today = getTodayDateInputValue();
  const dateAfter = (date: string, days: number): string => {
    const value = new Date(`${date}T12:00:00`);
    value.setDate(value.getDate() + days);
    return [
      value.getFullYear(),
      String(value.getMonth() + 1).padStart(2, '0'),
      String(value.getDate()).padStart(2, '0'),
    ].join('-');
  };
  const tomorrow = dateAfter(today, 1);

  assert.equal(
    validateLaborDocumentDates({ ...validResignation, fechaIngreso: today, fechaEfectiva: tomorrow }).fechaIngreso,
    undefined
  );
  assert.ok(validateLaborDocumentForm({ ...validResignation, fechaIngreso: '' }).fechaIngreso);
  assert.match(
    validateLaborDocumentDates({
      ...validResignation,
      fechaIngreso: tomorrow,
      fechaEfectiva: dateAfter(today, 2),
    }).fechaIngreso ?? '',
    /no puede ser posterior a hoy/
  );
  assert.equal(
    validateLaborDocumentDates({ ...validResignation, type: 'Solicitud de vacaciones', fechaIngreso: tomorrow }).fechaIngreso,
    undefined
  );
});

test('formats HTML dates and creates a fact-based draft', () => {
  assert.equal(htmlDateToDisplay('2025-03-20'), '20/03/2025');
  const preview = buildLaborDocumentPreview({ ...validResignation, cargoDestinatario: 'Jefa de Recursos Humanos' });
  assert.match(preview, /20\/03\/2025/);
  assert.match(preview, /María Pérez/);
  assert.match(preview, /Jefa de Recursos Humanos/);
  assert.doesNotMatch(preview, /Borrador para revisión|Modelo orientativo/);
  assert.equal(sanitizeDocumentFilename('Carta de renuncia'), 'carta-de-renuncia');
});

test('does not use the worker name as a made-up recipient', () => {
  const preview = buildLaborDocumentPreview({ ...validResignation, cargoDestinatario: '' });

  assert.match(preview, /Empresa de prueba\nPresente\.-/);
  assert.doesNotMatch(preview, /Representante de la empresa/);
  assert.match(preview, /María Pérez/);
});

test('creates readable PDF and DOCX file containers', async () => {
  const content = buildLaborDocumentPreview(validResignation);
  const pdf = createLaborPdf('Carta de renuncia', content);
  const docx = await createLaborDocx('Carta de renuncia', content);
  const pdfHeader = new Uint8Array(await pdf.slice(0, 5).arrayBuffer());
  const docxHeader = new Uint8Array(await docx.slice(0, 2).arrayBuffer());

  assert.ok(pdf.size > 100);
  assert.equal(new TextDecoder().decode(pdfHeader), '%PDF-');
  assert.ok(docx.size > 100);
  assert.deepEqual([...docxHeader], [0x50, 0x4b]);
});

test('detects only the department after permission is granted and reverse geocoding succeeds', async () => {
  const detected = await detectBoliviaLocation({
    getCurrentPosition: (success) => success({
      coords: { latitude: -16.5, longitude: -68.15 },
    } as GeolocationPosition),
  }, async (coordinates) => {
    assert.deepEqual(coordinates, { latitude: -16.5, longitude: -68.15 });
    return { department: 'La Paz' };
  });
  assert.deepEqual(detected, { department: 'La Paz' });
});

test('handles permission denial and geolocation errors without reverse-geocoding', async () => {
  const reverseGeocoder = async (): Promise<never> => {
    throw new Error('Reverse geocoder must not be called');
  };
  const denied = detectBoliviaLocation({
    getCurrentPosition: (_success, error) => error?.({ code: 1 } as GeolocationPositionError),
  }, reverseGeocoder);
  await assert.rejects(denied, /No se concedió permiso/);

  const unavailable = detectBoliviaLocation({
    getCurrentPosition: (_success, error) => error?.({ code: 2 } as GeolocationPositionError),
  }, reverseGeocoder);
  await assert.rejects(unavailable, /No se pudo obtener tu ubicación/);
  await assert.rejects(detectBoliviaLocation(undefined), /no admite la detección/);
});

test('falls back when geocoding fails or cannot identify the department', async () => {
  const geocoded = await reverseGeocodeBolivia(
    { latitude: -16.5, longitude: -68.15 },
    async (input) => {
      const url = new URL(String(input));
      assert.equal(url.searchParams.get('countrycodes'), 'bo');
      assert.equal(url.searchParams.get('lat'), '-16.5');
      return new Response(JSON.stringify({
        address: { state: 'Departamento de La Paz', city: 'La Paz' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
  );
  assert.deepEqual(geocoded, { department: 'La Paz' });

  await assert.rejects(
    reverseGeocodeBolivia({ latitude: -16.5, longitude: -68.15 }, async () => new Response('', { status: 503 })),
    /geocodificación no está disponible/
  );
  await assert.rejects(
    reverseGeocodeBolivia({ latitude: -16.5, longitude: -68.15 }, async () => { throw new Error('offline'); }),
    /offline/
  );
  assert.throws(() => parseBoliviaLocation({ city: 'La Paz' }), /No se pudo determinar el departamento/);
  assert.deepEqual(
    parseBoliviaLocation({ state: 'Departamento de La Paz', city: 'La Paz' }),
    { department: 'La Paz' }
  );
});

test('uses only the selected department in the document heading', () => {
  const correctedLocation = confirmManualBoliviaLocation('La Paz');
  assert.deepEqual(correctedLocation, { department: 'La Paz' });
  assert.equal(confirmManualBoliviaLocation('Not a department'), null);
  assert.ok(correctedLocation);

  const headingCity = formatBoliviaLocationForHeading(correctedLocation);
  const correctedPreview = buildLaborDocumentPreview({ ...validResignation, ciudad: headingCity });
  assert.match(correctedPreview, /^La Paz,/);
  assert.doesNotMatch(correctedPreview, /Lugar de trabajo indicado|Lugar de presentación indicado/);
});

test('provides nine document templates with document-specific required fields', () => {
  assert.equal(LABOR_DOCUMENT_TYPES.length, 9);
  const availableTypes: readonly string[] = LABOR_DOCUMENT_TYPES;
  assert.ok(!availableTypes.includes('Denuncia por incumplimientos laborales'));
  assert.ok(!availableTypes.includes('Modelo de contrato laboral de referencia'));
  assert.ok(!availableTypes.includes('Documento de liquidación de beneficios sociales para revisión'));
  const previews = LABOR_DOCUMENT_TYPES.map((type) => buildLaborDocumentPreview({
    ...validResignation,
    type,
    destinatario: 'Empleador',
    fechaDesde: '2025-05-01',
    fechaHasta: '2025-05-05',
    motivo: 'Motivo proporcionado',
    tipoSolicitud: 'Solicitud',
    categoriaDenuncia: 'Salarios impagos',
    hechos: 'Hechos proporcionados por el trabajador',
    montoReclamado: '1200',
    periodoReclamado: 'marzo de 2025',
    modalidadContrato: 'Indefinida',
    jornada: 'Completa',
    funciones: 'Funciones descritas por las partes',
    motivoFiniquito: 'Renuncia Voluntaria',
    salarioMes1: '5000',
    salarioMes2: '5000',
    salarioMes3: '5000',
  }));
  assert.equal(new Set(previews).size, 9);
  assert.ok(previews.every((preview, index) => preview.includes(LABOR_DOCUMENT_TYPES[index].toLocaleUpperCase('es-BO'))));
  assert.ok(previews.every((preview) =>
    !/VERSIÓN \d|Modelo orientativo|Borrador para revisión|Solicitud sujeta a revisión|Teléfono:|Domicilio:/.test(preview)
  ));

  assert.ok(requiredLaborDocumentFields('Solicitud de vacaciones').includes('fechaDesde'));
  assert.ok(requiredLaborDocumentFields('Reclamo por salarios impagos').includes('montoReclamado'));
  assert.ok(!requiredLaborDocumentFields('Constancia de trabajo').includes('montoReclamado'));
});

test('supports the three saved drafting versions and custom reasons and requests', () => {
  const form = {
    ...validResignation,
    motivo: 'Personalizado',
    motivoPersonalizado: 'motivos familiares',
  };
  const cordial = buildLaborDocumentPreview(form, '', 'cordial');
  const formal = buildLaborDocumentPreview(form, '', 'formal');
  const direct = buildLaborDocumentPreview(form, '', 'directa');

  assert.notEqual(cordial, formal);
  assert.notEqual(formal, direct);
  for (const preview of [cordial, formal, direct]) {
    assert.doesNotMatch(preview, /VERSIÓN \d|Modelo orientativo|Borrador para revisión|Solicitud sujeta a revisión/);
    assert.doesNotMatch(preview, /Teléfono:|Domicilio:/);
  }
  assert.match(formal, /He tomado la decisión de renunciar por el motivo indicado: motivos familiares/);
  assert.doesNotMatch(formal, /Descripción de lo solicitado|Solicitud específica/);
  const paragraph = formal.match(/He tomado la decisión de renunciar ([\s\S]*?)\n\nAtentamente,/);
  assert.ok(paragraph);
  assert.equal((paragraph[1].match(/\./g) ?? []).length, 5);

  const studiesReason = buildLaborDocumentPreview({ ...validResignation, motivo: 'Estudios o formación' });
  assert.match(studiesReason, /renunciar para continuar mis estudios y formación/);
  assert.ok(validateLaborDocumentForm({ ...form, motivoPersonalizado: '' }).motivoPersonalizado);
});
