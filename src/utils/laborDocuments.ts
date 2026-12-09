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
  const amount = Number(value.trim().replace(',', '.'));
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

export const getCalendarDaysBetween = (from: string, to: string): number | null => {
  if (!isValidDate(from) || !isValidDate(to)) return null;
  const [fromYear, fromMonth, fromDay] = from.split('-').map(Number);
  const [toYear, toMonth, toDay] = to.split('-').map(Number);
  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  return (Date.UTC(toYear, toMonth - 1, toDay) - Date.UTC(fromYear, fromMonth - 1, fromDay)) / millisecondsPerDay;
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
  return errors;
};

export const getLaborDocumentTimingNotice = (form: LaborDocumentForm): string => {
  const daysUntilStart = getCalendarDaysBetween(form.fechaDocumento, form.fechaDesde);
  const daysUntilEnd = getCalendarDaysBetween(form.fechaDocumento, form.fechaHasta);
  const daysUntilResignation = getCalendarDaysBetween(form.fechaDocumento, form.fechaEfectiva);
  const daysSinceConclusion = getCalendarDaysBetween(form.fechaEfectiva, form.fechaDocumento);

  if (form.type === 'Carta de renuncia' && daysUntilResignation !== null
    && daysUntilResignation >= 0 && daysUntilResignation < 30) {
    return `La fecha de salida está a ${daysUntilResignation} día(s) de la fecha del documento. Coordina la fecha con la empresa y revisa qué aplica a tu contrato y situación. Este aviso no determina un plazo legal ni si existe un acuerdo para una fecha distinta.`;
  }
  if (form.type === 'Solicitud de vacaciones' && daysUntilStart !== null
    && daysUntilStart >= 0 && daysUntilStart <= 7) {
    return `El periodo solicitado comienza en ${daysUntilStart} día(s). Confirma la aprobación y coordina la cobertura con tu empleador; la anticipación puede depender de las reglas internas y del caso.`;
  }
  if (form.type === 'Solicitud de permiso laboral' && daysUntilStart !== null) {
    if (daysUntilStart < 0 && daysUntilEnd !== null && daysUntilEnd < 0) {
      return 'Las fechas del permiso ya pasaron. Si se trata de una emergencia o una ausencia ocurrida, describe los hechos y coordina cómo registrarla; este documento no confirma que el permiso haya sido aprobado.';
    }
    if (daysUntilStart < 0) {
      return 'El periodo solicitado ya comenzó. Comunícate cuanto antes con tu empleador para coordinar la ausencia y confirmar cómo se registrará.';
    }
    if (daysUntilStart <= 7) {
      return `El permiso comienza en ${daysUntilStart} día(s). Coordínalo cuanto antes; si es una emergencia, explica lo ocurrido y consulta cómo justificar la ausencia.`;
    }
  }
  if (['Solicitud de pago de beneficios sociales', 'Solicitud de pago de finiquito', 'Reclamo por beneficios sociales'].includes(form.type)
    && daysSinceConclusion !== null && daysSinceConclusion > 15) {
    const dismissalFiniquito = form.type === 'Solicitud de pago de finiquito'
      && form.motivoFiniquito.toLocaleLowerCase('es').includes('despido');
    if (dismissalFiniquito) {
      return `Han transcurrido ${daysSinceConclusion} días calendario desde la fecha de despido ingresada. El artículo 9 del D.S. 28699 establece un plazo de 15 días calendario para el pago del finiquito por despido. Revisa el estado del trámite y consulta al Ministerio de Trabajo si necesitas orientación; este aviso no determina por sí solo un incumplimiento.`;
    }
    return `Han transcurrido ${daysSinceConclusion} días calendario desde la fecha de conclusión ingresada. Revisa el estado del trámite y confirma el plazo aplicable a tu causal con el empleador o el Ministerio de Trabajo; este aviso no determina por sí solo un incumplimiento.`;
  }
  return '';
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

export const getSignatureBlockLineIndexes = (content: string): Set<number> => {
  const lines = content.split('\n');
  const signatureLines = new Set<number>();

  for (let index = 0; index < lines.length; index += 1) {
    if (!/^_{15,}$/.test(lines[index].trim())) continue;

    signatureLines.add(index);
    for (let nextIndex = index + 1; nextIndex < lines.length && nextIndex <= index + 3; nextIndex += 1) {
      const line = lines[nextIndex].trim();
      if (!line) break;
      signatureLines.add(nextIndex);
      if (/^C\.I\./i.test(line)) break;
    }
  }

  return signatureLines;
};

const workerSummary = (form: LaborDocumentForm): string =>
  `Yo, ${form.nombre || '________________'}, con C.I. ${formatBolivianIdentityCard(form)}, quien desempeña el cargo de ${form.cargo || '________________'} en ${form.empresa || '________________'}${form.nitEmpresa ? ` (NIT ${form.nitEmpresa})` : ''}`;

const datesText = (start: string, end: string): string =>
  `${displayDate(start)}${end ? ` al ${displayDate(end)}` : ''}`;

const employmentPeriodText = (form: LaborDocumentForm): string => {
  const hasStartDate = isValidDate(form.fechaIngreso);
  const hasEndDate = isValidDate(form.fechaEfectiva);
  if (hasStartDate && hasEndDate) {
    return `Mi relación laboral inició el ${displayDate(form.fechaIngreso)} y concluyó el ${displayDate(form.fechaEfectiva)}.`;
  }
  if (hasStartDate) return `Mi relación laboral inició el ${displayDate(form.fechaIngreso)}.`;
  if (hasEndDate) return `Mi relación laboral concluyó el ${displayDate(form.fechaEfectiva)}.`;
  return '';
};

const declaredEvidenceText = (form: LaborDocumentForm): string =>
  form.respaldo.trim() ? `Respaldo que declaro disponible para revisión: ${form.respaldo.trim()}.` : '';

const reasonParagraphs = (form: LaborDocumentForm, reason: string, version: LaborDocumentVersion): string[] => {
  switch (form.type) {
    case 'Carta de renuncia': {
      const resignationReason: Record<string, string> = {
        'Motivos personales': 'Esta decisión responde a motivos personales que requieren mi atención en este momento.',
        'Nueva oportunidad laboral': 'Tomo esta decisión para asumir una nueva oportunidad laboral y continuar mi desarrollo profesional.',
        'Estudios o formación': 'He decidido dar prioridad a mis estudios o formación durante esta etapa.',
        'Motivos familiares o de salud': 'Esta decisión responde a motivos familiares o de salud que requieren mi atención.',
      };
      const reasonText = resignationReason[reason] ?? `El motivo de esta decisión es: ${reason || 'motivos personales'}.`;
      if (version === 'cordial') {
        return [
          `Por medio de la presente, quisiera comunicar mi decisión de renunciar al cargo que desempeño en ${form.empresa || 'la empresa'}. ${reasonText}`,
          `Mi relación laboral comenzó el ${displayDate(form.fechaIngreso)} y concluirá el ${displayDate(form.fechaEfectiva)}. Me encuentro disponible para coordinar la entrega de mis funciones y los asuntos pendientes durante el tiempo previo a mi salida.`,
          `Agradezco la oportunidad y la experiencia adquirida. Le agradeceré registrar esta comunicación e indicarme los pasos administrativos que debo seguir para concluir la relación laboral.`,
        ];
      }
      if (version === 'directa') {
        return [
          `Comunico mi renuncia al cargo de ${form.cargo || '________________'} en ${form.empresa || '________________'}. ${reasonText}`,
          `Mi fecha de ingreso fue el ${displayDate(form.fechaIngreso)} y mi último día será el ${displayDate(form.fechaEfectiva)}. Coordinaré la entrega de funciones y pendientes.`,
          `Agradezco la experiencia de trabajo. Solicito registrar esta comunicación e informarme los trámites administrativos de conclusión.`,
        ];
      }
      return [
        `Por medio de la presente, comunico formalmente mi decisión de presentar mi renuncia voluntaria al puesto que desempeño en ${form.empresa || 'la empresa'}. ${reasonText}`,
        `Informo que mi relación laboral inició el ${displayDate(form.fechaIngreso)} y concluirá el ${displayDate(form.fechaEfectiva)}. Durante el periodo previo a mi salida, quedo a disposición para coordinar la entrega de mi cargo, el traspaso de funciones y la finalización de asuntos pendientes.`,
        `Agradezco la oportunidad y la experiencia adquirida durante mi tiempo en la empresa. Solicito que se registre esta comunicación y se me informe sobre los pasos administrativos y la revisión de los conceptos que pudieran corresponder al cierre de la relación laboral.`,
      ];
    }
    case 'Solicitud de vacaciones': {
      const period = datesText(form.fechaDesde, form.fechaHasta);
      const coordination = form.coordinacion.trim()
        ? `Para facilitar la continuidad del trabajo, propongo esta coordinación: ${form.coordinacion.trim()}.`
        : 'Propongo coordinar con anticipación la atención de mis tareas y pendientes para facilitar la continuidad del trabajo.';
      if (version === 'cordial') {
        return [
          `Quisiera solicitar que se considere mi descanso entre el ${period}. El motivo de mi solicitud es: ${reason || 'organizar mis días de descanso'}.`,
          coordination,
          `Le agradeceré revisar si es posible programar este periodo y confirmarme la decisión.`,
        ];
      }
      if (version === 'directa') {
        return [
          `Solicito vacaciones del ${period} por el siguiente motivo: ${reason || 'uso planificado de días de descanso'}.`,
          form.coordinacion.trim()
            ? `La coordinación de pendientes propuesta es: ${form.coordinacion.trim()}.`
            : 'Coordinaré los pendientes antes de la fecha solicitada.',
          `Confirmen si el periodo puede programarse.`,
        ];
      }
      return [
        `Solicito la consideración del periodo de vacaciones comprendido entre el ${period}. El motivo indicado para esta solicitud es: ${reason || 'uso planificado de días de descanso'}.`,
        coordination,
        `Pido que se revise la disponibilidad de las fechas y se me comunique la decisión sobre su programación.`,
      ];
    }
    case 'Solicitud de permiso laboral': {
      const period = datesText(form.fechaDesde, form.fechaHasta);
      const isPastAbsence = isValidDate(form.fechaDocumento)
        && (isValidDate(form.fechaHasta)
          ? form.fechaHasta < form.fechaDocumento
          : isValidDate(form.fechaDesde) && form.fechaDesde < form.fechaDocumento);
      const coordination = form.coordinacion.trim()
        ? `La coordinación de tareas que propongo es: ${form.coordinacion.trim()}.`
        : 'Estoy disponible para coordinar las tareas urgentes que tenga asignadas.';
      if (version === 'cordial') {
        return [
          isPastAbsence
            ? `Quisiera solicitar que se registre la ausencia que tuve del ${period} por el siguiente motivo: ${reason || 'un asunto que requirió mi atención'}.`
            : `Quisiera pedir autorización para ausentarme del ${period} por el siguiente motivo: ${reason || 'un asunto que requiere mi atención'}.`,
          isPastAbsence
            ? `Informo las fechas para identificar el periodo de ausencia y revisar cómo se atendieron las tareas a mi cargo.`
            : `Informo las fechas para que podamos organizar el trabajo con anticipación. ${coordination}`,
          isPastAbsence
            ? `Le agradeceré revisar cómo corresponde justificar esta ausencia y comunicarme los pasos a seguir.`
            : `Le agradeceré revisar mi pedido y comunicarme la decisión correspondiente.`,
        ];
      }
      if (version === 'directa') {
        return [
          isPastAbsence
            ? `Solicito registrar la ausencia del ${period}. El motivo fue: ${reason || 'un asunto que requirió mi atención'}.`
            : `Solicito permiso para ausentarme del ${period}. El motivo es: ${reason || 'un asunto que requiere mi atención'}.`,
          isPastAbsence
            ? `Informo estas fechas para identificar el periodo de ausencia.`
            : form.coordinacion.trim()
              ? `La coordinación que propongo es: ${form.coordinacion.trim()}.`
              : `Dejaré coordinadas las tareas urgentes antes de ausentarme.`,
          isPastAbsence
            ? `Indíquenme cómo justificar o regularizar esta ausencia.`
            : `Comuníquenme si se autoriza el permiso.`,
        ];
      }
      return [
        isPastAbsence
          ? `Solicito que se registre y revise la ausencia correspondiente al periodo ${period}, por el siguiente motivo: ${reason || 'un asunto que requirió mi atención'}.`
          : `Solicito autorización para ausentarme entre el ${period} por el siguiente motivo: ${reason || 'un asunto que requiere mi atención'}.`,
        isPastAbsence
          ? `Comunico estas fechas para identificar el periodo de ausencia y facilitar la revisión de los antecedentes.`
          : `Comunico estas fechas para facilitar la planificación del trabajo. ${coordination}`,
        isPastAbsence
          ? `Pido que se me informe cómo justificar esta ausencia y los pasos que correspondan.`
          : `Pido que se registre esta solicitud y se me informe la decisión.`,
      ];
    }
    case 'Solicitud de pago de beneficios sociales': {
      const employmentPeriod = employmentPeriodText(form);
      const reportedDetails = form.hechos.trim()
        ? `Los conceptos o antecedentes que solicito revisar son: ${form.hechos.trim()}.`
        : 'Solicito revisar los conceptos que pudieran corresponder según mis antecedentes laborales.';
      const evidence = declaredEvidenceText(form);
      if (version === 'cordial') {
        return [
          `${employmentPeriod} El motivo de esta solicitud es: ${reason || 'la conclusión de la relación laboral'}.`,
          `${reportedDetails}${evidence ? ` ${evidence}` : ''}`,
          `Agradeceré que me compartan el detalle de la revisión y me orienten sobre los pasos para continuar con la gestión de pago.`,
        ];
      }
      if (version === 'directa') {
        return [
          `${employmentPeriod} El motivo indicado es: ${reason || 'conclusión de la relación laboral'}.`,
          `${reportedDetails}${evidence ? ` ${evidence}` : ''}`,
          `Entréguenme el detalle de la revisión e indiquen los pasos para gestionar el pago.`,
        ];
      }
      return [
        `${employmentPeriod} El motivo informado para esta solicitud es: ${reason || 'conclusión de la relación laboral'}.`,
        `${reportedDetails}${evidence ? ` ${evidence}` : ''}`,
        `Pido recibir el detalle de la revisión y la información necesaria para continuar la gestión de pago.`,
      ];
    }
    case 'Solicitud de certificado de trabajo': {
      const employmentDetails = [
        `el cargo de ${form.cargo || '________________'}`,
        ...(isValidDate(form.fechaIngreso) ? [`la fecha de ingreso indicada (${displayDate(form.fechaIngreso)})`] : []),
        ...(isValidDate(form.fechaEfectiva) ? [`la fecha de conclusión indicada (${displayDate(form.fechaEfectiva)})`] : []),
      ].join(' y ');
      const recordRequest = `El certificado puede consignar ${employmentDetails}, siempre que esos datos coincidan con los registros de la empresa.`;
      if (version === 'cordial') {
        return [
          `Quisiera solicitar un certificado de trabajo para ${reason || 'acreditar mi relación laboral'}.`,
          `${recordRequest} Les agradeceré verificar esa información antes de emitirlo.`,
          `Quedo atento(a) a la fecha y forma de entrega del documento. Si necesitan algún dato adicional para prepararlo, agradeceré que me lo indiquen.`,
        ];
      }
      if (version === 'directa') {
        return [
          `Solicito un certificado de trabajo para ${reason || 'acreditar mi relación laboral'}.`,
          `${recordRequest} Verifiquen esos datos antes de emitirlo.`,
          `Indíquenme cuándo estará disponible y si requieren información adicional.`,
        ];
      }
      return [
        `Solicito la emisión de un certificado de trabajo destinado a ${reason || 'acreditar mi relación laboral'}.`,
        `${recordRequest} Pido que la información sea contrastada con los registros de la empresa antes de la emisión.`,
        `Agradeceré que se me comunique cuándo estará disponible para su entrega y si se requiere algún dato adicional.`,
      ];
    }
    case 'Reclamo por salarios impagos': {
      const employmentPeriod = employmentPeriodText(form);
      const evidence = declaredEvidenceText(form);
      if (version === 'cordial') {
        return [
          `${employmentPeriod} Pido su colaboración para revisar el pago que declaro pendiente por el siguiente motivo: ${reason || 'salarios pendientes'}.`,
          `El periodo señalado es ${form.periodoReclamado} y el monto cuya revisión solicito es Bs ${form.montoReclamado}. Los antecedentes que aporto son: ${form.hechos}.${evidence ? ` ${evidence}` : ''}`,
          `Agradeceré contrastar esta información con los registros de pago y comunicarme el resultado de la revisión, así como la fecha prevista de regularización si se confirma un saldo pendiente.`,
        ];
      }
      if (version === 'directa') {
        return [
          `${employmentPeriod} Reclamo la revisión de un pago salarial que declaro pendiente por ${reason || 'salarios pendientes'}.`,
          `Periodo: ${form.periodoReclamado}. Monto declarado: Bs ${form.montoReclamado}. Hechos: ${form.hechos}.${evidence ? ` ${evidence}` : ''}`,
          `Verifiquen estos datos con los registros de pago y comuníquenme el resultado y, si corresponde, la fecha de regularización.`,
        ];
      }
      return [
        `${employmentPeriod} Solicito revisar el pago salarial que declaro pendiente por el siguiente motivo: ${reason || 'revisión de salarios pendientes'}.`,
        `El periodo señalado es ${form.periodoReclamado} y el monto cuya revisión pido es Bs ${form.montoReclamado}. Los hechos que expongo son: ${form.hechos}.${evidence ? ` ${evidence}` : ''}`,
        `Pido contrastar lo indicado con los registros de pago e informarme el resultado y, si se confirma un saldo, la fecha prevista de regularización.`,
      ];
    }
    case 'Reclamo por beneficios sociales': {
      const employmentPeriod = employmentPeriodText(form);
      const evidence = declaredEvidenceText(form);
      const reportedItems = form.hechos.trim()
        ? `Los conceptos o diferencias que solicito revisar son: ${form.hechos.trim()}.`
        : 'Solicito revisar los conceptos de beneficios sociales que pudieran corresponder según mis antecedentes.';
      if (version === 'cordial') {
        return [
          `Quisiera pedir que revisen los beneficios sociales relacionados con el siguiente motivo: ${reason || 'conclusión de mi relación laboral'}.`,
          `${employmentPeriod} Los antecedentes que deseo compartir son: ${form.hechos}.${evidence ? ` ${evidence}` : ''}`,
          `${reportedItems} Agradeceré que me entreguen el detalle de los conceptos revisados y me orienten sobre los pasos a seguir.`,
        ];
      }
      if (version === 'directa') {
        return [
          `Solicito revisar los beneficios sociales por el siguiente motivo: ${reason || 'conclusión de mi relación laboral'}.`,
          `${employmentPeriod} Hechos: ${form.hechos}.${evidence ? ` ${evidence}` : ''}`,
          `${reportedItems} Entréguenme el detalle de conceptos revisados e indiquen los pasos siguientes.`,
        ];
      }
      return [
        `Solicito revisar los conceptos de beneficios sociales relacionados con el siguiente motivo: ${reason || 'conclusión de mi relación laboral'}.`,
        `${employmentPeriod} Expongo estos antecedentes para su verificación: ${form.hechos}.${evidence ? ` ${evidence}` : ''}`,
        `${reportedItems} Pido recibir el detalle de los conceptos revisados y conocer los pasos que correspondan.`,
      ];
    }
    case 'Solicitud de pago de finiquito': {
      if (version === 'cordial') {
        return [
          `En atención a la conclusión de mi relación laboral por el motivo indicado (${reason || 'causa informada'}), quisiera solicitar la revisión del finiquito.`,
          `Trabajé desde el ${displayDate(form.fechaIngreso)} hasta el ${displayDate(form.fechaEfectiva)}. Les agradeceré compartir el detalle de los conceptos e importes calculados para poder verificar los datos.`,
          `También agradeceré que me orienten sobre cómo continuar con la emisión y entrega del documento.`,
        ];
      }
      if (version === 'directa') {
        return [
          `Solicito revisar el finiquito por el siguiente motivo: ${reason || 'conclusión de mi relación laboral'}.`,
          `Mi periodo laboral fue del ${displayDate(form.fechaIngreso)} al ${displayDate(form.fechaEfectiva)}.`,
          `Entréguenme el detalle de conceptos e importes y los pasos para emitir y entregar el documento.`,
        ];
      }
      return [
        `Solicito la revisión del finiquito relacionado con el siguiente motivo: ${reason || 'conclusión de mi relación laboral'}.`,
        `${employmentPeriodText(form)} Pido un detalle de los conceptos e importes calculados para verificar la información.`,
        `Solicito que se me informe el procedimiento para la emisión y entrega del documento.`,
      ];
    }
    default:
      return [reason];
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
  const paragraphs = reasonParagraphs(form, reason, version).join('\n\n');
  const salutation = version === 'cordial'
    ? 'Reciba un cordial saludo:'
    : version === 'directa'
      ? 'Me dirijo a ustedes para presentar esta comunicación:'
      : 'De mi consideración:';
  const constanciaText = version === 'cordial'
    ? 'Una vez verificados sus registros, la empresa podrá hacer constar que'
    : version === 'directa'
      ? 'Tras verificar sus registros, la empresa podrá certificar que'
      : 'Una vez contrastada la información con sus registros, la empresa podrá dejar constancia de que';
  const constanciaPeriod = employmentPeriodText(form);
  const constanciaDetail = form.funciones.trim()
    ? `Detalle laboral declarado para cotejo: ${form.funciones.trim()}.`
    : '';
  const constanciaBody = `MODELO PARA REVISIÓN Y EMISIÓN POR EL EMPLEADOR\n\nA QUIEN CORRESPONDA:\n\n${constanciaText} ${form.nombre || '________________'}, con C.I. ${formatBolivianIdentityCard(form)}, desempeña o desempeñó el cargo de ${form.cargo || '________________'} en ${form.empresa || '________________'}.\n\n${constanciaPeriod || 'Periodo de trabajo declarado: desde la fecha de ingreso indicada en los registros de la empresa.'} ${constanciaDetail} Esta información debe cotejarse antes de emitir o firmar la constancia.\n\n${version === 'directa' ? 'Se propone emitir esta constancia a solicitud de la persona interesada.' : 'Se propone extender la presente constancia a solicitud de la persona interesada para el uso que estime pertinente.'}\n\n${form.ciudad || '________________'}, ${displayDate(form.fechaDocumento)}.\n\n\n______________________________\nRepresentante autorizado\n${form.empresa || '________________'}`;
  const body: Record<string, string> = {
    'Carta de renuncia': `${destination(form)}\n\nRef.: COMUNICACIÓN DE RENUNCIA\n\n${salutation}\n\n${workerSummary(form)}.\n\n${paragraphs}\n\n${signature(form)}`,
    'Solicitud de vacaciones': `${destination(form)}\n\nRef.: SOLICITUD DE VACACIONES\n\n${salutation}\n\n${workerSummary(form)}.\n\n${paragraphs}\n\n${signature(form)}`,
    'Solicitud de permiso laboral': `${destination(form)}\n\nRef.: SOLICITUD DE PERMISO LABORAL\n\n${salutation}\n\n${workerSummary(form)}.\n\n${paragraphs}\n\n${signature(form)}`,
    'Solicitud de pago de beneficios sociales': `${destination(form)}\n\nRef.: SOLICITUD DE REVISIÓN Y PAGO DE BENEFICIOS SOCIALES\n\n${salutation}\n\n${workerSummary(form)}.\n\n${paragraphs}\n\n${signature(form)}`,
    'Solicitud de certificado de trabajo': `${destination(form)}\n\nRef.: SOLICITUD DE CERTIFICADO DE TRABAJO\n\n${salutation}\n\n${workerSummary(form)}.\n\n${paragraphs}\n\n${signature(form)}`,
    'Reclamo por salarios impagos': `${destination(form)}\n\nRef.: RECLAMO POR SALARIOS PENDIENTES\n\n${salutation}\n\n${workerSummary(form)}.\n\n${paragraphs}\n\n${signature(form)}`,
    'Denuncia por incumplimientos laborales': `${form.destinatario.trim() ? `A: ${form.destinatario.trim()}\n\n` : ''}Ref.: RELACIÓN DE HECHOS PARA REVISIÓN POR POSIBLES INCUMPLIMIENTOS LABORALES\n\n${workerSummary(form)}, expongo los hechos que solicito sean revisados:\n\nCategoría indicada: ${form.categoriaDenuncia}\nFechas o periodo: ${form.fechasHechos || 'No especificados'}\n\n${form.hechos}\n\nRespaldo que declaro tener: ${form.respaldo || 'No especificado'}\n\nSolicito orientación sobre la autoridad competente y los pasos que correspondan. Esta plantilla no acredita los hechos ni confirma la presentación oficial de una denuncia.\n\n${signature(form)}\n\nBorrador para revisión antes de su presentación.`,
    'Reclamo por beneficios sociales': `${destination(form)}\n\nRef.: RECLAMO PARA REVISIÓN DE BENEFICIOS SOCIALES\n\n${salutation}\n\n${workerSummary(form)}.\n\n${paragraphs}\n\n${signature(form)}`,
    'Constancia de trabajo': constanciaBody,
    'Modelo de contrato laboral de referencia': `MODELO DE REFERENCIA DE CONTRATO LABORAL\n\nEn ${form.ciudad || '________________'}, a ${displayDate(form.fechaDocumento)}, se identifican para revisión:\n\nEMPLEADOR: ${form.empresa || '________________'}${form.nitEmpresa ? `, NIT ${form.nitEmpresa}` : ''}.\nTRABAJADOR(A): ${form.nombre || '________________'}, C.I. ${formatBolivianIdentityCard(form)}.\n\nPRIMERA. FUNCIONES. La persona trabajadora desempeñaría el cargo de ${form.cargo || '________________'}, con las funciones descritas así: ${form.funciones || '________________'}.\n\nSEGUNDA. MODALIDAD Y VIGENCIA. Modalidad indicada: ${form.modalidadContrato || '________________'}. Fecha de inicio propuesta: ${displayDate(form.fechaIngreso)}${form.fechaEfectiva ? `; fecha de conclusión propuesta: ${displayDate(form.fechaEfectiva)}` : ''}.\n\nTERCERA. JORNADA Y REMUNERACIÓN. Jornada propuesta: ${form.jornada || '________________'}.${form.salarioMes1 ? ` Salario mensual de referencia: Bs ${form.salarioMes1}.` : ''}\n\nCUARTA. REVISIÓN. Las partes deben completar y revisar las condiciones, obligaciones, formalidades y compatibilidad con la normativa vigente antes de firmar. Este modelo no constituye asesoramiento ni garantiza validez legal.\n\n${form.motivo ? `Condiciones adicionales para revisión: ${form.motivo}\n\n` : ''}EMPLEADOR                              TRABAJADOR(A)\n\n______________________________        ______________________________\n${form.empresa || '________________'}        ${form.nombre || '________________'}\n                                        C.I. ${formatBolivianIdentityCard(form)}\n\nModelo referencial; requiere revisión jurídica antes de su uso.`,
    'Solicitud de pago de finiquito': `${destination(form)}\n\nRef.: SOLICITUD DE REVISIÓN Y PAGO DE FINIQUITO\n\n${salutation}\n\n${workerSummary(form)}. El motivo de conclusión indicado es: ${form.motivoFiniquito}.\n\n${paragraphs}\n\n${benefitsReport ? `Estimación del sistema basada en los datos declarados:\n${benefitsReport}\n\n` : 'El cálculo de beneficios está pendiente. Completa y verifica salarios y vacaciones para solicitar una estimación.\n\n'}${signature(form)}`,
    'Documento de liquidación de beneficios sociales para revisión': `${greeting(form)}\n\nDOCUMENTO DE LIQUIDACIÓN DE BENEFICIOS SOCIALES — BORRADOR PARA REVISIÓN\n\nIdentificación declarada:\nTrabajador(a): ${form.nombre || '________________'}; C.I.: ${formatBolivianIdentityCard(form)}.\nEmpleador: ${form.empresa || '________________'}${form.nitEmpresa ? `; NIT: ${form.nitEmpresa}` : ''}.\nCargo: ${form.cargo || '________________'}.\nPeriodo laboral declarado: ${displayDate(form.fechaIngreso)} al ${displayDate(form.fechaEfectiva)}.\nMotivo de conclusión indicado: ${form.motivoFiniquito || '________________'}.\n\nSalarios declarados para la estimación: Bs ${form.salarioMes1 || '________________'}, Bs ${form.salarioMes2 || '________________'} y Bs ${form.salarioMes3 || '________________'}.\nDías de vacaciones pendientes declarados: ${form.diasVacaciones || '________________'}.\n\n${benefitsReport ? `Resultado del motor de estimación:\n${benefitsReport}\n\n` : 'No se ha generado una estimación. Los datos deben verificarse y el cálculo debe revisarse antes de completar esta sección.\n\n'}Este documento no es una liquidación oficial ni confirma montos exigibles. Verificar los datos, los conceptos aplicables y el cálculo antes de firmar.\n\nELABORADO PARA REVISIÓN\n\n______________________________        ______________________________\n${form.nombre || 'Trabajador(a)'}                  ${form.empresa || 'Empleador'}\nC.I. ${formatBolivianIdentityCard(form)}\n\nBorrador sujeto a revisión de las partes y de un profesional competente.`,
  };
  const documentBody = body[form.type] ?? '';
  return `${greeting(form)}\n\n${form.type.toLocaleUpperCase('es-BO')}\n\n${documentBody}`;
};

export const sanitizeDocumentFilename = (value: string): string =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '').toLowerCase()
  || 'documento-laboral';
