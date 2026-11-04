export const LABOR_DOCUMENT_TYPES = [
  'Carta de renuncia',
  'Solicitud de vacaciones',
  'Solicitud de permiso laboral',
  'Solicitud de pago de beneficios sociales',
  'Solicitud de certificado de trabajo',
  'Reclamo por salarios impagos',
  'Reclamo por beneficios sociales',
  'Constancia de trabajo',
  'Solicitud de pago de finiquito',
] as const;

export type LaborDocumentType = (typeof LABOR_DOCUMENT_TYPES)[number];
export type LaborDocumentCategory = 'Cartas y solicitudes' | 'Reclamos' | 'Documentos laborales';
export type LaborDocumentVersion = 'cordial' | 'formal' | 'directa';

export const LABOR_DOCUMENT_CATEGORIES: LaborDocumentCategory[] = [
  'Cartas y solicitudes',
  'Reclamos',
  'Documentos laborales',
];

export const LABOR_DOCUMENT_CATEGORY_BY_TYPE: Record<LaborDocumentType, LaborDocumentCategory> = {
  'Carta de renuncia': 'Cartas y solicitudes',
  'Solicitud de vacaciones': 'Cartas y solicitudes',
  'Solicitud de permiso laboral': 'Cartas y solicitudes',
  'Solicitud de pago de beneficios sociales': 'Cartas y solicitudes',
  'Solicitud de certificado de trabajo': 'Cartas y solicitudes',
  'Reclamo por salarios impagos': 'Reclamos',
  'Reclamo por beneficios sociales': 'Reclamos',
  'Constancia de trabajo': 'Documentos laborales',
  'Solicitud de pago de finiquito': 'Documentos laborales',
};

export type LaborDocumentField =
  | 'nombre'
  | 'ciNumero'
  | 'ciComplemento'
  | 'ciExtension'
  | 'cargoDestinatario'
  | 'coordinacion'
  | 'motivoPersonalizado'
  | 'empresa'
  | 'nitEmpresa'
  | 'cargo'
  | 'destinatario'
  | 'ciudad'
  | 'fechaDocumento'
  | 'fechaIngreso'
  | 'fechaEfectiva'
  | 'fechaDesde'
  | 'fechaHasta'
  | 'motivo'
  | 'tipoSolicitud'
  | 'antecedentes'
  | 'categoriaDenuncia'
  | 'hechos'
  | 'fechasHechos'
  | 'respaldo'
  | 'motivoFiniquito'
  | 'salarioMes1'
  | 'salarioMes2'
  | 'salarioMes3'
  | 'diasVacaciones'
  | 'montoReclamado'
  | 'periodoReclamado'
  | 'modalidadContrato'
  | 'jornada'
  | 'funciones';

export interface LaborDocumentForm {
  type: LaborDocumentType;
  nombre: string;
  ciNumero: string;
  ciComplemento: string;
  ciExtension: string;
  cargoDestinatario: string;
  coordinacion: string;
  motivoPersonalizado: string;
  empresa: string;
  nitEmpresa: string;
  cargo: string;
  destinatario: string;
  ciudad: string;
  fechaDocumento: string;
  fechaIngreso: string;
  fechaEfectiva: string;
  fechaDesde: string;
  fechaHasta: string;
  motivo: string;
  tipoSolicitud: string;
  antecedentes: string;
  categoriaDenuncia: string;
  hechos: string;
  fechasHechos: string;
  respaldo: string;
  motivoFiniquito: string;
  salarioMes1: string;
  salarioMes2: string;
  salarioMes3: string;
  diasVacaciones: string;
  montoReclamado: string;
  periodoReclamado: string;
  modalidadContrato: string;
  jornada: string;
  funciones: string;
}

export type LaborDocumentErrors = Partial<Record<LaborDocumentField, string>>;

export const INVALID_DOCUMENT_MESSAGE = 'Completa los campos obligatorios para actualizar la vista previa.';
export const EXPORT_DOCUMENT_ERROR = 'Error al procesar el archivo. Intente exportar nuevamente';

export const htmlDateToDisplay = (value: string): string => {
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
};

export const initialLaborDocumentForm: LaborDocumentForm = {
  type: 'Carta de renuncia',
  nombre: '',
  ciNumero: '',
  ciComplemento: '',
  ciExtension: '',
  cargoDestinatario: '',
  coordinacion: '',
  motivoPersonalizado: '',
  empresa: '',
  nitEmpresa: '',
  cargo: '',
  destinatario: '',
  ciudad: '',
  fechaDocumento: '',
  fechaIngreso: '',
  fechaEfectiva: '',
  fechaDesde: '',
  fechaHasta: '',
  motivo: '',
  tipoSolicitud: '',
  antecedentes: '',
  categoriaDenuncia: '',
  hechos: '',
  fechasHechos: '',
  respaldo: '',
  motivoFiniquito: '',
  salarioMes1: '',
  salarioMes2: '',
  salarioMes3: '',
  diasVacaciones: '0',
  montoReclamado: '',
  periodoReclamado: '',
  modalidadContrato: '',
  jornada: '',
  funciones: '',
};

const dateFields: LaborDocumentField[] = ['fechaDocumento', 'fechaIngreso', 'fechaEfectiva', 'fechaDesde', 'fechaHasta'];
const finiquitoTypes: LaborDocumentType[] = [
  'Solicitud de pago de finiquito',
];

export const LABOR_DOCUMENT_REASON_OPTIONS: Partial<Record<LaborDocumentType, string[]>> = {
  'Carta de renuncia': ['Motivos personales', 'Nueva oportunidad laboral', 'Estudios o formación', 'Motivos familiares o de salud'],
  'Solicitud de vacaciones': ['Uso de días de vacación pendientes', 'Descanso planificado', 'Motivo personal'],
  'Solicitud de permiso laboral': ['Consulta médica', 'Trámite personal', 'Emergencia familiar', 'Otro asunto justificado'],
  'Solicitud de pago de beneficios sociales': ['Conclusión de la relación laboral', 'Solicitud de revisión de conceptos pendientes'],
  'Solicitud de certificado de trabajo': ['Presentación laboral', 'Trámite personal', 'Acreditación de experiencia'],
  'Reclamo por salarios impagos': ['Salario de uno o más periodos pendiente de pago', 'Diferencia salarial pendiente', 'Otro concepto salarial'],
  'Reclamo por beneficios sociales': ['Falta de pago de conceptos pendientes', 'Diferencia en el cálculo recibido', 'Falta de entrega del finiquito'],
  'Solicitud de pago de finiquito': ['Conclusión de la relación laboral', 'Solicitud de detalle y revisión del finiquito'],
};

const getReason = (form: LaborDocumentForm): string =>
  form.motivo === 'Personalizado' ? form.motivoPersonalizado.trim() : form.motivoPersonalizado.trim() || form.motivo.trim();

const isValidDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const validAmount = (value: string, allowZero = false): boolean => {
  if (!value.trim()) return false;
  const amount = Number(value);
  return Number.isFinite(amount) && (allowZero ? amount >= 0 : amount > 0);
};

export const BOLIVIAN_CI_EXTENSIONS = ['LP', 'CB', 'SC', 'OR', 'PT', 'TJ', 'CH', 'BN', 'PA'] as const;

export const getTodayDateInputValue = (): string => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const formatBolivianIdentityCard = (form: Pick<LaborDocumentForm, 'ciNumero' | 'ciComplemento' | 'ciExtension'>): string => {
  const number = form.ciNumero.trim() || '________';
  const complement = form.ciComplemento.trim() ? `-${form.ciComplemento.trim().toUpperCase()}` : '';
  const extension = form.ciExtension.trim().toUpperCase() || '__';
  return `${number}${complement} ${extension}`;
};

export const isFiniquitoDocument = (type: LaborDocumentType): boolean => finiquitoTypes.includes(type);

export const requiredLaborDocumentFields = (type: LaborDocumentType): LaborDocumentField[] => {
  const common: LaborDocumentField[] = ['nombre', 'ciNumero', 'ciExtension', 'empresa', 'ciudad', 'fechaDocumento'];
  const requirements: Record<LaborDocumentType, LaborDocumentField[]> = {
    'Carta de renuncia': [...common, 'cargo', 'fechaIngreso', 'fechaEfectiva'],
    'Solicitud de vacaciones': [...common, 'cargo', 'destinatario', 'fechaDesde', 'fechaHasta'],
    'Solicitud de permiso laboral': [...common, 'cargo', 'destinatario', 'fechaDesde', 'fechaHasta', 'motivo'],
    'Solicitud de pago de beneficios sociales': [...common, 'cargo', 'destinatario', 'fechaEfectiva', 'motivo'],
    'Solicitud de certificado de trabajo': [...common, 'cargo', 'destinatario'],
    'Reclamo por salarios impagos': [...common, 'cargo', 'destinatario', 'periodoReclamado', 'montoReclamado', 'hechos'],
    'Reclamo por beneficios sociales': [...common, 'cargo', 'destinatario', 'fechaIngreso', 'fechaEfectiva', 'hechos'],
    'Constancia de trabajo': [...common, 'cargo', 'fechaIngreso'],
    'Solicitud de pago de finiquito': [...common, 'cargo', 'fechaIngreso', 'fechaEfectiva', 'motivoFiniquito', 'salarioMes1', 'salarioMes2', 'salarioMes3', 'diasVacaciones'],
  };
  return requirements[type];
};

export const validateLaborDocumentForm = (form: LaborDocumentForm): LaborDocumentErrors => {
  const errors: LaborDocumentErrors = {};
  const required = requiredLaborDocumentFields(form.type);

  for (const field of required) {
    if (!form[field].trim()) errors[field] = 'Este campo es obligatorio.';
  }
  if (form.ciNumero && !/^\d{5,8}$/.test(form.ciNumero)) {
    errors.ciNumero = 'El número base debe contener únicamente entre 5 y 8 dígitos.';
  }
  if (form.ciComplemento && !/^[A-Za-z0-9]+$/.test(form.ciComplemento)) {
    errors.ciComplemento = 'El complemento debe contener solo letras y números, sin guion.';
  }
  if (form.ciExtension && !BOLIVIAN_CI_EXTENSIONS.some((extension) => extension === form.ciExtension.toUpperCase())) {
    errors.ciExtension = 'Usa una sigla válida: LP, CB, SC, OR, PT, TJ, CH, BN o PA.';
  }
  if (form.motivo === 'Personalizado' && !form.motivoPersonalizado.trim()) {
    errors.motivoPersonalizado = 'Describe el motivo personalizado.';
  }
  Object.assign(errors, validateLaborDocumentDates(form));

  if (form.type === 'Reclamo por salarios impagos' && form.montoReclamado && !validAmount(form.montoReclamado)) {
    errors.montoReclamado = 'Ingrese un monto mayor que cero.';
  }
  if (isFiniquitoDocument(form.type)) {
    for (const field of ['salarioMes1', 'salarioMes2', 'salarioMes3'] as const) {
      if (form[field] && !validAmount(form[field])) errors[field] = 'Ingrese un monto mayor que cero.';
    }
    if (form.diasVacaciones && !validAmount(form.diasVacaciones, true)) {
      errors.diasVacaciones = 'Ingrese una cantidad válida de días igual o mayor a cero.';
    }
  }
  return errors;
};

export const validateLaborDocumentDates = (form: LaborDocumentForm): LaborDocumentErrors => {
  const errors: LaborDocumentErrors = {};

  for (const field of dateFields) {
    if (form[field] && !isValidDate(form[field])) errors[field] = 'Ingrese una fecha válida.';
  }

  if (['Carta de renuncia', 'Solicitud de pago de beneficios sociales', 'Reclamo por beneficios sociales', 'Constancia de trabajo', ...finiquitoTypes].includes(form.type)
    && isValidDate(form.fechaIngreso) && isValidDate(form.fechaEfectiva)
    && form.fechaEfectiva <= form.fechaIngreso) {
    errors.fechaIngreso = 'La fecha de inicio debe ser anterior a la fecha de finalización.';
    errors.fechaEfectiva = 'La fecha de finalización debe ser posterior a la fecha de inicio.';
  }
  if (form.type === 'Carta de renuncia'
    && isValidDate(form.fechaIngreso)
    && form.fechaIngreso > getTodayDateInputValue()) {
    errors.fechaIngreso = 'La fecha de inicio no puede ser posterior a hoy.';
  }
  if (['Solicitud de vacaciones', 'Solicitud de permiso laboral'].includes(form.type)
    && isValidDate(form.fechaDesde) && isValidDate(form.fechaHasta)
    && form.fechaHasta < form.fechaDesde) {
    errors.fechaDesde = 'La fecha inicial no puede ser posterior a la fecha final.';
    errors.fechaHasta = 'La fecha final debe ser igual o posterior a la inicial.';
  }
  if (form.type === 'Carta de renuncia'
    && isValidDate(form.fechaDocumento) && isValidDate(form.fechaEfectiva)
    && form.fechaEfectiva < form.fechaDocumento) {
    errors.fechaEfectiva = 'La fecha de salida no puede ser anterior a la fecha de emisión.';
  }
  if (form.type === 'Solicitud de permiso laboral'
    && isValidDate(form.fechaDocumento) && isValidDate(form.fechaDesde)
    && form.fechaDesde < form.fechaDocumento) {
    errors.fechaDesde = 'La fecha del permiso no puede ser anterior a la fecha de emisión.';
  }

  return errors;
};

const displayDate = (value: string): string => {
  if (!isValidDate(value)) return '________________';
  return htmlDateToDisplay(value);
};

const greeting = (form: LaborDocumentForm): string =>
  `${form.ciudad || '________________'}, ${displayDate(form.fechaDocumento)}`;

const destination = (form: LaborDocumentForm): string => {
  const recipient = form.destinatario.trim();
  const recipientRole = form.cargoDestinatario.trim();
  const addressee = recipient
    ? `Señor(a): ${recipient}${recipientRole ? `\n${recipientRole}` : ''}`
    : recipientRole
      ? `A: ${recipientRole}`
      : '';
  return `${addressee ? `${addressee}\n` : ''}${form.empresa || '________________'}\nPresente.-`;
};

const signature = (form: LaborDocumentForm): string =>
  `Atentamente,\n\n\n______________________________\n${form.nombre || 'Nombre del trabajador'}\nC.I. ${formatBolivianIdentityCard(form)}`;

const workerSummary = (form: LaborDocumentForm): string =>
  `Yo, ${form.nombre || '________________'}, con C.I. ${formatBolivianIdentityCard(form)}, quien desempeña el cargo de ${form.cargo || '________________'} en ${form.empresa || '________________'}${form.nitEmpresa ? ` (NIT ${form.nitEmpresa})` : ''}`;

const datesText = (start: string, end: string): string =>
  `${displayDate(start)}${end ? ` al ${displayDate(end)}` : ''}`;

const reasonParagraph = (form: LaborDocumentForm, reason: string): string => {
  switch (form.type) {
    case 'Carta de renuncia': {
      const reasonPhrase: Record<string, string> = {
        'Motivos personales': 'por motivos personales',
        'Nueva oportunidad laboral': 'para iniciar una nueva oportunidad laboral',
        'Estudios o formación': 'para continuar mis estudios y formación',
        'Motivos familiares o de salud': 'para atender motivos familiares o de salud',
      };
      const reasonText = reasonPhrase[reason] ?? (reason ? `por el motivo indicado: ${reason}` : 'por motivos personales');
      return `He tomado la decisión de renunciar ${reasonText}. He considerado esta determinación con responsabilidad y atendiendo a mis circunstancias actuales. Agradezco la experiencia y las oportunidades recibidas durante el tiempo que trabajé en la empresa. Me comprometo a coordinar la entrega ordenada de mis funciones y asuntos pendientes. Solicito que se registre esta comunicación y se realicen las gestiones correspondientes a mi desvinculación.`;
    }
    case 'Solicitud de vacaciones':
      return `Solicito que se considere el periodo de vacaciones comprendido entre el ${datesText(form.fechaDesde, form.fechaHasta)}. El motivo de mi solicitud es ${reason || 'el uso planificado de mis días de descanso'}. Propongo coordinar con anticipación las tareas que pudieran quedar pendientes. Durante ese periodo no podré atender mis funciones habituales. Agradeceré que se revise la disponibilidad y se confirme la programación correspondiente.`;
    case 'Solicitud de permiso laboral':
      return `Solicito autorización para ausentarme durante el periodo comprendido entre el ${datesText(form.fechaDesde, form.fechaHasta)}. El motivo de esta solicitud es ${reason || 'un asunto que requiere mi atención'}. Informo estas fechas para facilitar la organización del trabajo. Coordinaré con anticipación las tareas urgentes que tenga asignadas. Agradeceré que se registre y se me comunique la decisión sobre este permiso.`;
    case 'Solicitud de pago de beneficios sociales':
      return `El motivo de esta solicitud es ${reason || 'la conclusión de mi relación laboral'}. Mi relación laboral concluyó el ${displayDate(form.fechaEfectiva)}. Solicito que se revisen los antecedentes y los conceptos que correspondan. También pido que se me proporcione el detalle de la revisión realizada. Agradeceré que se me informe el procedimiento para continuar con la gestión de pago.`;
    case 'Solicitud de certificado de trabajo':
      return `Solicito la emisión de un certificado de trabajo para ${reason || 'acreditar mi relación laboral'}. El documento podrá consignar el cargo y el periodo que consten en los registros de la empresa. Pido que la información sea contrastada con dichos registros antes de su emisión. Este certificado será utilizado para el fin indicado en esta solicitud. Agradeceré que se me informe cuándo estará disponible para su entrega.`;
    case 'Reclamo por salarios impagos':
      return `El motivo de este reclamo es ${reason || 'la revisión de salarios pendientes'}. Los periodos que declaro pendientes son ${form.periodoReclamado}. El monto que solicito revisar es Bs ${form.montoReclamado}. Expongo los antecedentes proporcionados para facilitar la verificación: ${form.hechos}. Solicito que se contrasten estos datos con los registros de pago y se me comunique el resultado.`;
    case 'Reclamo por beneficios sociales':
      return `El motivo de este reclamo es ${reason || 'la revisión de beneficios sociales pendientes'}. Mi relación laboral inició el ${displayDate(form.fechaIngreso)} y concluyó el ${displayDate(form.fechaEfectiva)}. Solicito que se revisen los conceptos que correspondan según mis antecedentes laborales. Expongo la información relacionada con mi solicitud: ${form.hechos}. Agradeceré que se me entregue el detalle de la revisión y se me informe los pasos a seguir.`;
    case 'Solicitud de pago de finiquito':
      return `El motivo de esta solicitud es ${reason || 'la conclusión de mi relación laboral'}. Mi relación laboral inició el ${displayDate(form.fechaIngreso)} y concluyó el ${displayDate(form.fechaEfectiva)}. Solicito que se revisen los datos y conceptos aplicables a mi finiquito. Pido que se me proporcione un detalle de los importes calculados para poder verificarlos. Agradeceré que se me informe el procedimiento para la emisión y entrega del documento.`;
    default:
      return reason;
  }
};

export const buildLaborDocumentPreview = (
  input: LaborDocumentForm,
  benefitsReport = '',
  version: LaborDocumentVersion = 'formal'
): string => {
  const form: LaborDocumentForm = {
    ...input,
    motivo: input.motivo === 'Personalizado'
      ? input.motivoPersonalizado
      : input.motivoPersonalizado || input.motivo,
  };
  const reason = getReason(form);
  const paragraph = reasonParagraph(form, reason);
  const body: Record<string, string> = {
    'Carta de renuncia': `${destination(form)}\n\nRef.: COMUNICACIÓN DE RENUNCIA\n\nDe mi consideración:\n\n${workerSummary(form)}, comunico formalmente mi decisión de renunciar a mi puesto de trabajo, con efecto a partir del ${displayDate(form.fechaEfectiva)}. Mi fecha de ingreso fue el ${displayDate(form.fechaIngreso)}.\n\n${paragraph}\n\n${signature(form)}`,
    'Solicitud de vacaciones': `${destination(form)}\n\nRef.: SOLICITUD DE VACACIONES\n\nDe mi consideración:\n\n${workerSummary(form)}.\n\n${paragraph}${form.coordinacion ? `\n\nCoordinación de pendientes: ${form.coordinacion}` : ''}\n\n${signature(form)}`,
    'Solicitud de permiso laboral': `${destination(form)}\n\nRef.: SOLICITUD DE PERMISO LABORAL\n\nDe mi consideración:\n\n${workerSummary(form)}.\n\n${paragraph}${form.coordinacion ? `\n\nCoordinación de pendientes: ${form.coordinacion}` : ''}\n\n${signature(form)}`,
    'Solicitud de pago de beneficios sociales': `${destination(form)}\n\nRef.: SOLICITUD DE REVISIÓN Y PAGO DE BENEFICIOS SOCIALES\n\nDe mi consideración:\n\n${workerSummary(form)}.\n\n${paragraph}\n\n${signature(form)}`,
    'Solicitud de certificado de trabajo': `${destination(form)}\n\nRef.: SOLICITUD DE CERTIFICADO DE TRABAJO\n\nDe mi consideración:\n\n${workerSummary(form)}.\n\n${paragraph}\n\n${signature(form)}`,
    'Reclamo por salarios impagos': `${destination(form)}\n\nRef.: RECLAMO POR SALARIOS PENDIENTES\n\nDe mi consideración:\n\n${workerSummary(form)}.\n\n${paragraph}\n\n${signature(form)}`,
    'Denuncia por incumplimientos laborales': `${form.destinatario.trim() ? `A: ${form.destinatario.trim()}\n\n` : ''}Ref.: RELACIÓN DE HECHOS PARA REVISIÓN POR POSIBLES INCUMPLIMIENTOS LABORALES\n\n${workerSummary(form)}, expongo los hechos que solicito sean revisados:\n\nCategoría indicada: ${form.categoriaDenuncia}\nFechas o periodo: ${form.fechasHechos || 'No especificados'}\n\n${form.hechos}\n\nRespaldo que declaro tener: ${form.respaldo || 'No especificado'}\n\nSolicito orientación sobre la autoridad competente y los pasos que correspondan. Esta plantilla no acredita los hechos ni confirma la presentación oficial de una denuncia.\n\n${signature(form)}\n\nBorrador para revisión antes de su presentación.`,
    'Reclamo por beneficios sociales': `${destination(form)}\n\nRef.: RECLAMO PARA REVISIÓN DE BENEFICIOS SOCIALES\n\nDe mi consideración:\n\n${workerSummary(form)}.\n\n${paragraph}\n\n${signature(form)}`,
    'Constancia de trabajo': `A QUIEN CORRESPONDA:\n\nPor medio de la presente, ${form.empresa || '________________'} deja constancia de que ${form.nombre || '________________'}, con C.I. ${formatBolivianIdentityCard(form)}, desempeña o desempeñó el cargo de ${form.cargo || '________________'} desde el ${displayDate(form.fechaIngreso)}.${form.fechaEfectiva ? ` La relación laboral concluyó el ${displayDate(form.fechaEfectiva)}.` : ''}\n\nLa presente constancia se extiende a solicitud de la persona interesada para el uso que estime pertinente.\n\n${form.ciudad || '________________'}, ${displayDate(form.fechaDocumento)}.\n\n\n______________________________\nRepresentante autorizado\n${form.empresa || '________________'}`,
    'Modelo de contrato laboral de referencia': `MODELO DE REFERENCIA DE CONTRATO LABORAL\n\nEn ${form.ciudad || '________________'}, a ${displayDate(form.fechaDocumento)}, se identifican para revisión:\n\nEMPLEADOR: ${form.empresa || '________________'}${form.nitEmpresa ? `, NIT ${form.nitEmpresa}` : ''}.\nTRABAJADOR(A): ${form.nombre || '________________'}, C.I. ${formatBolivianIdentityCard(form)}.\n\nPRIMERA. FUNCIONES. La persona trabajadora desempeñaría el cargo de ${form.cargo || '________________'}, con las funciones descritas así: ${form.funciones || '________________'}.\n\nSEGUNDA. MODALIDAD Y VIGENCIA. Modalidad indicada: ${form.modalidadContrato || '________________'}. Fecha de inicio propuesta: ${displayDate(form.fechaIngreso)}${form.fechaEfectiva ? `; fecha de conclusión propuesta: ${displayDate(form.fechaEfectiva)}` : ''}.\n\nTERCERA. JORNADA Y REMUNERACIÓN. Jornada propuesta: ${form.jornada || '________________'}.${form.salarioMes1 ? ` Salario mensual de referencia: Bs ${form.salarioMes1}.` : ''}\n\nCUARTA. REVISIÓN. Las partes deben completar y revisar las condiciones, obligaciones, formalidades y compatibilidad con la normativa vigente antes de firmar. Este modelo no constituye asesoramiento ni garantiza validez legal.\n\n${form.motivo ? `Condiciones adicionales para revisión: ${form.motivo}\n\n` : ''}EMPLEADOR                              TRABAJADOR(A)\n\n______________________________        ______________________________\n${form.empresa || '________________'}        ${form.nombre || '________________'}\n                                        C.I. ${formatBolivianIdentityCard(form)}\n\nModelo referencial; requiere revisión jurídica antes de su uso.`,
    'Solicitud de pago de finiquito': `${destination(form)}\n\nRef.: SOLICITUD DE REVISIÓN Y PAGO DE FINIQUITO\n\nDe mi consideración:\n\n${workerSummary(form)}. Mi fecha de ingreso fue el ${displayDate(form.fechaIngreso)} y la fecha de conclusión indicada es ${displayDate(form.fechaEfectiva)}. El motivo informado es: ${form.motivoFiniquito}.\n\n${paragraph}\n\n${benefitsReport ? `Estimación del sistema basada en los datos declarados:\n${benefitsReport}\n\n` : 'El cálculo de beneficios está pendiente. Completa y verifica salarios y vacaciones para solicitar una estimación.\n\n'}${signature(form)}`,
    'Documento de liquidación de beneficios sociales para revisión': `${greeting(form)}\n\nDOCUMENTO DE LIQUIDACIÓN DE BENEFICIOS SOCIALES — BORRADOR PARA REVISIÓN\n\nIdentificación declarada:\nTrabajador(a): ${form.nombre || '________________'}; C.I.: ${formatBolivianIdentityCard(form)}.\nEmpleador: ${form.empresa || '________________'}${form.nitEmpresa ? `; NIT: ${form.nitEmpresa}` : ''}.\nCargo: ${form.cargo || '________________'}.\nPeriodo laboral declarado: ${displayDate(form.fechaIngreso)} al ${displayDate(form.fechaEfectiva)}.\nMotivo de conclusión indicado: ${form.motivoFiniquito || '________________'}.\n\nSalarios declarados para la estimación: Bs ${form.salarioMes1 || '________________'}, Bs ${form.salarioMes2 || '________________'} y Bs ${form.salarioMes3 || '________________'}.\nDías de vacaciones pendientes declarados: ${form.diasVacaciones || '________________'}.\n\n${benefitsReport ? `Resultado del motor de estimación:\n${benefitsReport}\n\n` : 'No se ha generado una estimación. Los datos deben verificarse y el cálculo debe revisarse antes de completar esta sección.\n\n'}Este documento no es una liquidación oficial ni confirma montos exigibles. Verificar los datos, los conceptos aplicables y el cálculo antes de firmar.\n\nELABORADO PARA REVISIÓN\n\n______________________________        ______________________________\n${form.nombre || 'Trabajador(a)'}                  ${form.empresa || 'Empleador'}\nC.I. ${formatBolivianIdentityCard(form)}\n\nBorrador sujeto a revisión de las partes y de un profesional competente.`,
  };
  let versionedBody = body[form.type] ?? '';
  if (version === 'cordial') {
    versionedBody = versionedBody
      .replace(/De mi consideración:/g, 'Reciba un cordial saludo.')
      .replace(/\bsolicito\b/gi, 'quisiera solicitar')
      .replace(/Agradeceré/g, 'Le agradecería');
  } else if (version === 'directa') {
    versionedBody = versionedBody
      .replace(/De mi consideración:/g, 'Por medio de la presente, formulo formalmente esta solicitud:')
      .replace(/\bsolicito\b/gi, 'requiero formalmente')
      .replace(/Agradeceré/g, 'Solicito que');
  }
  return `${greeting(form)}\n\n${form.type.toLocaleUpperCase('es-BO')}\n\n${versionedBody}`;
};

export const sanitizeDocumentFilename = (value: string): string =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '').toLowerCase()
  || 'documento-laboral';
