import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLaborDocx, createLaborPdf } from '../../../src/utils/laborDocumentExports';
import {
  buildLaborDocumentPreview,
  BOLIVIAN_CI_EXTENSIONS,
  formatBolivianIdentityCard,
  getCalendarDaysBetween,
  getSignatureBlockLineIndexes,
  getTodayDateInputValue,
  getLaborDocumentTimingNotice,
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
  assert.equal(permissionInPast.fechaDesde, undefined);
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

test('calculates calendar-day intervals for contextual timing notices', () => {
  assert.equal(getCalendarDaysBetween('2025-03-20', '2025-04-19'), 30);
  assert.equal(getCalendarDaysBetween('2025-03-20', '2025-03-19'), -1);
  assert.equal(getCalendarDaysBetween('2025-02-28', '2025-03-01'), 1);
  assert.equal(getCalendarDaysBetween('2025-02-29', '2025-03-01'), null);
  assert.equal(getCalendarDaysBetween('', '2025-03-01'), null);
});

test('shows timing notices only when dates make them relevant', () => {
  const resignationNotice = getLaborDocumentTimingNotice({
    ...validResignation,
    fechaEfectiva: '2025-04-10',
  });
  assert.match(resignationNotice, /a 21 día\(s\)/);
  assert.match(resignationNotice, /no determina un plazo legal/);
  assert.equal(getLaborDocumentTimingNotice({ ...validResignation, fechaEfectiva: '2025-04-19' }), '');

  const vacation = {
    ...validResignation,
    type: 'Solicitud de vacaciones' as const,
    fechaDesde: '2025-03-27',
  };
  assert.match(getLaborDocumentTimingNotice(vacation), /comienza en 7 día\(s\)/);
  assert.equal(getLaborDocumentTimingNotice({ ...vacation, fechaDesde: '2025-03-28' }), '');

  const permission = {
    ...validResignation,
    type: 'Solicitud de permiso laboral' as const,
    fechaDesde: '2025-03-19',
  };
  assert.match(getLaborDocumentTimingNotice(permission), /ya comenzó/);
  assert.match(buildLaborDocumentPreview(permission), /se registre y revise la ausencia/);
  assert.doesNotMatch(buildLaborDocumentPreview(permission), /Solicito autorización para ausentarme/);

  assert.equal(getLaborDocumentTimingNotice({
    ...validResignation,
    type: 'Solicitud de pago de finiquito',
    fechaEfectiva: '2025-03-19',
  }), '');
  assert.match(getLaborDocumentTimingNotice({
    ...validResignation,
    type: 'Solicitud de pago de finiquito',
    fechaEfectiva: '2025-03-04',
  }), /Han transcurrido 16 días calendario/);
  assert.match(getLaborDocumentTimingNotice({
    ...validResignation,
    type: 'Solicitud de pago de finiquito',
    motivoFiniquito: 'Despido injustificado',
    fechaEfectiva: '2025-03-04',
  }), /artículo 9 del D\.S\. 28699 establece un plazo de 15 días calendario/);
  assert.doesNotMatch(getLaborDocumentTimingNotice({
    ...validResignation,
    type: 'Solicitud de pago de finiquito',
    motivoFiniquito: 'Renuncia voluntaria',
    fechaEfectiva: '2025-03-04',
  }), /artículo 9 del D\.S\. 28699/);
  assert.match(getLaborDocumentTimingNotice({
    ...validResignation,
    type: 'Reclamo por beneficios sociales',
    fechaEfectiva: '2025-03-04',
  }), /Han transcurrido 16 días calendario/);
  assert.equal(getLaborDocumentTimingNotice({
    ...validResignation,
    type: 'Reclamo por salarios impagos',
  }), '');
  assert.equal(getLaborDocumentTimingNotice({
    ...validResignation,
    type: 'Solicitud de certificado de trabajo',
  }), '');
});

test('does not use the worker name as a made-up recipient', () => {
  const preview = buildLaborDocumentPreview({ ...validResignation, cargoDestinatario: '' });

  assert.match(preview, /Empresa de prueba\nPresente\.-/);
  assert.doesNotMatch(preview, /Representante de la empresa/);
  assert.match(preview, /María Pérez/);
});

test('identifies only the signature line, name and identity card for centered rendering', () => {
  const preview = buildLaborDocumentPreview(validResignation);
  const lines = preview.split('\n');
  const signatureIndex = lines.findIndex((line) => /^_{15,}$/.test(line.trim()));
  const centeredLines = getSignatureBlockLineIndexes(preview);

  assert.ok(signatureIndex >= 0);
  assert.equal(centeredLines.has(signatureIndex), true);
  assert.equal(centeredLines.has(signatureIndex + 1), true);
  assert.equal(centeredLines.has(signatureIndex + 2), true);
  assert.equal(centeredLines.has(lines.findIndex((line) => line === 'Atentamente,')), false);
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
  assert.match(formal, /El motivo de esta decisión es: motivos familiares/);
  assert.doesNotMatch(formal, /Descripción de lo solicitado|Solicitud específica/);
  const letterBody = formal.split('De mi consideración:\n\n')[1].split('\n\nAtentamente,')[0];
  assert.equal(letterBody.split('\n\n').length, 4);
  assert.match(cordial, /motivos familiares/);
  assert.match(direct, /motivos familiares/);

  const studiesReason = buildLaborDocumentPreview({ ...validResignation, motivo: 'Estudios o formación' });
  assert.match(studiesReason, /He decidido dar prioridad a mis estudios o formación/);
  const newOpportunity = buildLaborDocumentPreview({ ...validResignation, motivo: 'Nueva oportunidad laboral' });
  assert.match(newOpportunity, /asumir una nueva oportunidad laboral y continuar mi desarrollo profesional/);
  assert.ok(validateLaborDocumentForm({ ...form, motivoPersonalizado: '' }).motivoPersonalizado);
});

test('rewrites the complete document-specific body for all three tones', () => {
  for (const type of LABOR_DOCUMENT_TYPES) {
    const form: LaborDocumentForm = {
      ...validResignation,
      type,
      destinatario: 'Empleador',
      fechaDesde: '2025-05-01',
      fechaHasta: '2025-05-05',
      motivo: 'Motivo personalizado y verificable',
      motivoPersonalizado: 'Motivo personalizado y verificable',
      hechos: 'Antecedente declarado por la persona trabajadora',
      montoReclamado: '1200',
      periodoReclamado: 'marzo de 2025',
      motivoFiniquito: 'Renuncia voluntaria',
      salarioMes1: '5000',
      salarioMes2: '5000',
      salarioMes3: '5000',
      diasVacaciones: '2',
    };
    const previews = (['cordial', 'formal', 'directa'] as const).map((version) =>
      buildLaborDocumentPreview(form, '', version)
    );
    const bodies = previews.map((preview) => preview.slice(preview.indexOf('\n\n')));

    assert.equal(new Set(bodies).size, 3, `${type} should have three distinct complete bodies`);
    for (const preview of previews) {
      assert.ok(preview.split('\n\n').length >= 7, `${type} should be formatted in multiple paragraphs`);
      if (type !== 'Constancia de trabajo') {
        assert.match(preview, /Motivo personalizado y verificable/);
      }
    }
  }
});

test('uses the supplied recommendations to include relevant facts without inventing claims', () => {
  const vacation = buildLaborDocumentPreview({
    ...validResignation,
    type: 'Solicitud de vacaciones',
    fechaDesde: '2025-05-01',
    fechaHasta: '2025-05-10',
    motivo: 'Uso de días de vacación pendientes',
    coordinacion: 'Mi compañero cubrirá las consultas urgentes',
  });
  assert.match(vacation, /Mi compañero cubrirá las consultas urgentes/);
  assert.match(vacation, /se me comunique la decisión/);
  assert.doesNotMatch(vacation, /Coordinación de pendientes:/);

  const salaryClaim = buildLaborDocumentPreview({
    ...validResignation,
    type: 'Reclamo por salarios impagos',
    fechaIngreso: '2020-01-15',
    fechaEfectiva: '',
    periodoReclamado: 'agosto de 2025',
    montoReclamado: '4500',
    hechos: 'No recibí el abono correspondiente',
    respaldo: 'Boleta del mes y extracto bancario',
  });
  assert.match(salaryClaim, /Mi relación laboral inició el 15\/01\/2020/);
  assert.match(salaryClaim, /agosto de 2025/);
  assert.match(salaryClaim, /Bs 4500/);
  assert.match(salaryClaim, /Boleta del mes y extracto bancario/);
  assert.match(salaryClaim, /si se confirma un saldo, la fecha prevista de regularización/);
  assert.doesNotMatch(salaryClaim, /CONMINO|plazo definitivo de 24 horas/);

  const certificate = buildLaborDocumentPreview({
    ...validResignation,
    type: 'Solicitud de certificado de trabajo',
    fechaIngreso: '2023-01-01',
    fechaEfectiva: '2026-06-30',
  });
  assert.match(certificate, /cargo de Asistente/);
  assert.match(certificate, /fecha de ingreso indicada \(01\/01\/2023\)/);
  assert.match(certificate, /fecha de conclusión indicada \(30\/06\/2026\)/);
  assert.match(certificate, /coincidan con los registros de la empresa/);

  const employmentCertificate = buildLaborDocumentPreview({
    ...validResignation,
    type: 'Constancia de trabajo',
    funciones: 'presta servicios de manera regular en el área administrativa',
  });
  assert.match(employmentCertificate, /MODELO PARA REVISIÓN Y EMISIÓN POR EL EMPLEADOR/);
  assert.match(employmentCertificate, /presta servicios de manera regular en el área administrativa/);
  assert.match(employmentCertificate, /debe cotejarse antes de emitir o firmar/);
});
