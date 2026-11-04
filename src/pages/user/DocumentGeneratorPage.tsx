import { useState } from 'react';
import { AlertCircle, BriefcaseBusiness, ChevronDown, ChevronUp, FileText, Info, Pencil, Search, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { createLaborDocx, createLaborPdf } from '../../utils/laborDocumentExports';
import {
  buildLaborDocumentPreview,
  EXPORT_DOCUMENT_ERROR,
  getTodayDateInputValue,
  htmlDateToDisplay,
  initialLaborDocumentForm,
  isFiniquitoDocument,
  INVALID_DOCUMENT_MESSAGE,
  LABOR_DOCUMENT_CATEGORIES,
  LABOR_DOCUMENT_CATEGORY_BY_TYPE,
  LABOR_DOCUMENT_TYPES,
  LaborDocumentCategory,
  LaborDocumentErrors,
  LaborDocumentField,
  LaborDocumentForm,
  LaborDocumentType,
  LaborDocumentVersion,
  LABOR_DOCUMENT_REASON_OPTIONS,
  BOLIVIAN_CI_EXTENSIONS,
  requiredLaborDocumentFields,
  sanitizeDocumentFilename,
  validateLaborDocumentDates,
  validateLaborDocumentForm,
} from '../../utils/laborDocuments';
import {
  confirmManualBoliviaLocation,
  detectBoliviaLocation,
  formatBoliviaLocationForHeading,
} from '../../utils/boliviaLocation';
import { DEPARTAMENTOS_BOLIVIA, type DepartamentoBolivia } from '../../types/auth';

type ExportFormat = 'PDF' | 'DOCX';

const descriptions: Record<LaborDocumentType, string> = {
  'Carta de renuncia': 'Comunica formalmente tu decisión de concluir la relación laboral.',
  'Solicitud de vacaciones': 'Solicita fechas específicas para programar tus vacaciones.',
  'Solicitud de permiso laboral': 'Pide autorización para ausentarte durante un periodo indicado.',
  'Solicitud de pago de beneficios sociales': 'Solicita revisar los conceptos que correspondan al concluir el trabajo.',
  'Solicitud de certificado de trabajo': 'Pide un certificado basado en los registros del empleador.',
  'Reclamo por salarios impagos': 'Expón periodos y montos que declaras pendientes de pago.',
  'Reclamo por beneficios sociales': 'Solicita revisar conceptos laborales pendientes, sin inventar importes.',
  'Constancia de trabajo': 'Prepara un modelo para que el empleador verifique y emita la constancia.',
  'Solicitud de pago de finiquito': 'Solicita la revisión del cálculo y pago que pudiera corresponder.',
};

const iconByCategory: Record<LaborDocumentCategory, typeof FileText> = {
  'Cartas y solicitudes': FileText,
  Reclamos: ShieldAlert,
  'Documentos laborales': BriefcaseBusiness,
};

const examples: Record<LaborDocumentType, string> = {
  'Carta de renuncia': 'Comunicar la decisión de renunciar, indicar el último día de trabajo y coordinar la entrega de funciones.',
  'Solicitud de vacaciones': 'Solicitar un periodo de descanso y dejar constancia de cómo se coordinarán los pendientes.',
  'Solicitud de permiso laboral': 'Pedir permiso para una consulta, trámite u otro motivo e indicar cómo se atenderán las tareas urgentes.',
  'Solicitud de pago de beneficios sociales': 'Pedir al empleador que revise los conceptos y comunique el detalle del pago al concluir la relación laboral.',
  'Solicitud de certificado de trabajo': 'Pedir un certificado que refleje el cargo y periodo que consten en los registros del empleador.',
  'Reclamo por salarios impagos': 'Solicitar la revisión de periodos salariales declarados como pendientes y consignar el monto reclamado.',
  'Reclamo por beneficios sociales': 'Solicitar la revisión de conceptos o diferencias pendientes, explicando los antecedentes.',
  'Constancia de trabajo': 'Preparar un modelo para que la empresa verifique y emita una constancia laboral.',
  'Solicitud de pago de finiquito': 'Pedir el detalle y revisión del finiquito después de la conclusión de la relación laboral.',
};

const labels: Record<LaborDocumentField, string> = {
  nombre: 'Nombre completo del trabajador',
  ciNumero: 'Número base del carnet',
  ciComplemento: 'Complemento por homonimia',
  ciExtension: 'Extensión departamental',
  cargoDestinatario: 'Cargo del destinatario',
  coordinacion: 'Coordinación de tareas o pendientes',
  motivoPersonalizado: 'Escribe tu motivo',
  empresa: 'Empresa o empleador',
  nitEmpresa: 'NIT de la empresa',
  cargo: 'Cargo desempeñado',
  destinatario: 'Destinatario',
  ciudad: 'Ciudad para el encabezado del documento',
  fechaDocumento: 'Fecha del documento',
  fechaIngreso: 'Fecha de inicio de la relación laboral',
  fechaEfectiva: 'Fecha de finalización',
  fechaDesde: 'Fecha inicial solicitada',
  fechaHasta: 'Fecha final solicitada',
  motivo: 'Motivo o información adicional',
  tipoSolicitud: 'Tipo de solicitud',
  antecedentes: 'Antecedentes',
  categoriaDenuncia: 'Tipo de incumplimiento',
  hechos: 'Descripción de los hechos',
  fechasHechos: 'Fechas o periodo de los hechos',
  respaldo: 'Respaldo disponible',
  motivoFiniquito: 'Motivo de finalización',
  salarioMes1: 'Salario del último mes (Bs)',
  salarioMes2: 'Salario del penúltimo mes (Bs)',
  salarioMes3: 'Salario del antepenúltimo mes (Bs)',
  diasVacaciones: 'Días de vacaciones pendientes',
  montoReclamado: 'Monto que declaras pendiente (Bs)',
  periodoReclamado: 'Periodo al que corresponde el reclamo',
  modalidadContrato: 'Modalidad propuesta',
  jornada: 'Jornada propuesta',
  funciones: 'Funciones principales',
};

const documentDateFields = new Set<keyof LaborDocumentForm>([
  'fechaDocumento',
  'fechaIngreso',
  'fechaEfectiva',
  'fechaDesde',
  'fechaHasta',
]);

const downloadBlob = (blob: Blob, title: string, format: ExportFormat): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeDocumentFilename(title)}.${format.toLowerCase()}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const FieldError = ({ message }: { message?: string }): JSX.Element | null =>
  message ? <p className="mt-1 flex items-center gap-1 text-xs text-[#8B0000]"><AlertCircle size={13} />{message}</p> : null;

export default function DocumentGeneratorPage(): JSX.Element {
  const { token } = useAuth();
  const [form, setForm] = useState<LaborDocumentForm>(initialLaborDocumentForm);
  const [fieldErrors, setFieldErrors] = useState<LaborDocumentErrors>({});
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [savedPreview, setSavedPreview] = useState('');
  const [benefitsReport, setBenefitsReport] = useState('');
  const [documentVersion, setDocumentVersion] = useState<LaborDocumentVersion>('formal');
  const [manualPreview, setManualPreview] = useState<string | null>(null);
  const [previewDraft, setPreviewDraft] = useState('');
  const [isEditingPreview, setIsEditingPreview] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<LaborDocumentCategory | 'Todas'>('Todas');
  const [documentPickerOpen, setDocumentPickerOpen] = useState(true);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(false);
  const [manualLocationOpen, setManualLocationOpen] = useState(false);
  const [locationDraft, setLocationDraft] = useState<{ department: DepartamentoBolivia | '' }>({ department: '' });
  const [locationSource, setLocationSource] = useState<'detected' | 'manual' | null>(null);
  const [locationMessage, setLocationMessage] = useState('');

  const update = <K extends keyof LaborDocumentForm>(key: K, value: LaborDocumentForm[K]): void => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (documentDateFields.has(key)) {
      const dateErrors = validateLaborDocumentDates(next);
      setFieldErrors((current) => {
        const remaining = { ...current };
        for (const dateField of ['fechaDocumento', 'fechaIngreso', 'fechaEfectiva', 'fechaDesde', 'fechaHasta'] as const) {
          delete remaining[dateField];
        }
        return { ...remaining, ...dateErrors };
      });
    } else {
      setFieldErrors((current) => ({ ...current, [key]: undefined }));
    }
    setError('');
    setMessage('');
    setSavedPreview('');
    setBenefitsReport('');
    setManualPreview(null);
    setPreviewDraft('');
    setIsEditingPreview(false);
  };

  const selectDocumentVersion = (version: LaborDocumentVersion): void => {
    setDocumentVersion(version);
    setSavedPreview('');
    setManualPreview(null);
    setPreviewDraft('');
    setIsEditingPreview(false);
    setMessage('');
  };

  const selectType = (type: LaborDocumentType): void => {
    setForm((current) => ({ ...current, type }));
    setDocumentPickerOpen(false);
    setFieldErrors({});
    setError('');
    setMessage('');
    setSavedPreview('');
    setBenefitsReport('');
    setManualPreview(null);
    setPreviewDraft('');
    setIsEditingPreview(false);
    setDocumentVersion('formal');
  };

  const detectLocation = async (): Promise<void> => {
    setLocating(true);
    setLocationError(false);
    setLocationMessage('');
    try {
      const location = await detectBoliviaLocation(
        typeof navigator !== 'undefined' ? navigator.geolocation : undefined
      );
      setLocationDraft(location);
      setLocationSource('detected');
      setManualLocationOpen(false);
    } catch {
      setLocationDraft({ department: '' });
      setLocationSource(null);
      setLocationError(true);
      setManualLocationOpen(true);
    } finally {
      setLocating(false);
    }
  };

  const confirmLocation = (): void => {
    const location = confirmManualBoliviaLocation(locationDraft.department);
    if (!location) {
      setLocationMessage('Selecciona un departamento.');
      return;
    }
    update('ciudad', formatBoliviaLocationForHeading(location));
    setManualLocationOpen(false);
    setLocationError(false);
    setLocationMessage('Ciudad del encabezado actualizada.');
  };

  const generatedPreview = buildLaborDocumentPreview(form, benefitsReport, documentVersion);
  const preview = manualPreview ?? generatedPreview;
  const documentTitle = form.type;
  const requiredFields = requiredLaborDocumentFields(form.type);
  const validationErrors = validateLaborDocumentForm(form);
  const canExport = Object.keys(validationErrors).length === 0;
  const visibleTypes = LABOR_DOCUMENT_TYPES.filter((type) =>
    type.toLocaleLowerCase('es').includes(search.trim().toLocaleLowerCase('es'))
    && (category === 'Todas' || LABOR_DOCUMENT_CATEGORY_BY_TYPE[type] === category)
  );

  const renderTextField = (
    field: LaborDocumentField,
    options: { multiline?: boolean; type?: string; required?: boolean; rows?: number; max?: string } = {}
  ): JSX.Element => {
    const required = options.required ?? requiredFields.includes(field);
    const id = `document-${field}`;
    return (
      <div className={options.multiline ? 'sm:col-span-2' : ''} key={field}>
        <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-700">
          {labels[field]}{required ? ' *' : field === 'cargoDestinatario' ? '' : ' (opcional)'}
        </label>
        {options.multiline ? (
          <textarea
            id={id}
            rows={options.rows ?? 3}
            className="input-field resize-y"
            value={form[field]}
            aria-invalid={Boolean(fieldErrors[field])}
            aria-describedby={fieldErrors[field] ? `${id}-error` : undefined}
            onChange={(event) => update(field, event.target.value)}
          />
        ) : (
          <input
            id={id}
            type={options.type ?? 'text'}
            max={options.max}
            className="input-field"
            value={form[field]}
            aria-invalid={Boolean(fieldErrors[field])}
            aria-describedby={fieldErrors[field] ? `${id}-error` : undefined}
            onChange={(event) => update(field, event.target.value)}
          />
        )}
        {fieldErrors[field] && <span id={`${id}-error`}><FieldError message={fieldErrors[field]} /></span>}
      </div>
    );
  };

  const renderSelectField = (
    field: 'categoriaDenuncia' | 'motivoFiniquito',
    options: string[]
  ): JSX.Element => (
    <div key={field}>
      <label htmlFor={`document-${field}`} className="mb-2 block text-sm font-medium text-slate-700">
        {labels[field]} *
      </label>
      <select
        id={`document-${field}`}
        className="input-field"
        value={form[field]}
        aria-invalid={Boolean(fieldErrors[field])}
        onChange={(event) => update(field, event.target.value)}
      >
        <option value="">Selecciona una opción</option>
        {options.map((option) => <option value={option} key={option}>{option}</option>)}
      </select>
      <FieldError message={fieldErrors[field]} />
    </div>
  );

  const renderMotiveField = (): JSX.Element | null => {
    const options = LABOR_DOCUMENT_REASON_OPTIONS[form.type];
    if (!options) return null;
    const required = requiredFields.includes('motivo');
    return (
      <div className="sm:col-span-2">
        <label htmlFor="document-motivo" className="mb-2 block text-sm font-medium text-slate-700">
          Motivo o detalle{required ? ' *' : ' (opcional)'}
        </label>
        <select
          id="document-motivo"
          className="input-field"
          value={form.motivo}
          aria-invalid={Boolean(fieldErrors.motivo)}
          onChange={(event) => update('motivo', event.target.value)}
        >
          <option value="">Selecciona un motivo o elige uno personalizado</option>
          {options.map((option) => <option value={option} key={option}>{option}</option>)}
          <option value="Personalizado">Escribir un motivo personalizado</option>
        </select>
        <FieldError message={fieldErrors.motivo} />
        {form.motivo === 'Personalizado' && renderTextField('motivoPersonalizado', { multiline: true, required: false })}
      </div>
    );
  };

  const renderContactDetails = (): JSX.Element => (
    <div className="sm:col-span-2">
      {renderTextField('cargoDestinatario', { required: false })}
    </div>
  );

  const renderRedactionVersions = (): JSX.Element => {
    const versions: { id: LaborDocumentVersion; label: string; tone: string }[] = [
      { id: 'cordial', label: 'Versión 1', tone: 'Cordial' },
      { id: 'formal', label: 'Versión 2', tone: 'Formal' },
      { id: 'directa', label: 'Versión 3', tone: 'Directa' },
    ];
    return (
      <section className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <h3 className="text-sm font-bold text-slate-800">Versiones de redacción</h3>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {versions.map((version) => (
            <button
              type="button"
              key={version.id}
              aria-pressed={documentVersion === version.id}
              onClick={() => selectDocumentVersion(version.id)}
              className={`rounded-xl border px-2 py-2 text-sm transition sm:px-3 ${documentVersion === version.id ? 'border-[#1F4E34] bg-[#1F4E34] text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-[#1F4E34]'}`}
            >
              <span className="block font-semibold">{version.label}</span>
              <span className="block text-xs">{version.tone}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-600">Elige el tono; el texto de la vista previa y el archivo descargado se actualizan con esa versión.</p>
      </section>
    );
  };

  const renderIdentityFields = (): JSX.Element => (
    <div className="sm:col-span-2">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-slate-800">Carnet de identidad *</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="document-ciNumero" className="mb-2 block text-sm font-medium text-slate-700">
              {labels.ciNumero} *
            </label>
            <input
              id="document-ciNumero"
              type="text"
              inputMode="numeric"
              maxLength={8}
              className="input-field"
              value={form.ciNumero}
              placeholder="Ej.: 1234567"
              aria-invalid={Boolean(fieldErrors.ciNumero)}
              aria-describedby={fieldErrors.ciNumero ? 'document-ciNumero-help document-ciNumero-error' : 'document-ciNumero-help'}
              onChange={(event) => update('ciNumero', event.target.value)}
            />
            <p id="document-ciNumero-help" className="mt-1 text-xs text-slate-500">Solo números, entre 5 y 8 dígitos.</p>
            {fieldErrors.ciNumero && <span id="document-ciNumero-error"><FieldError message={fieldErrors.ciNumero} /></span>}
          </div>
          <div>
            <label htmlFor="document-ciComplemento" className="mb-2 block text-sm font-medium text-slate-700">
              {labels.ciComplemento} (opcional)
            </label>
            <input
              id="document-ciComplemento"
              type="text"
              className="input-field"
              value={form.ciComplemento}
              placeholder="Ej.: 1A"
              aria-invalid={Boolean(fieldErrors.ciComplemento)}
              aria-describedby={fieldErrors.ciComplemento ? 'document-ciComplemento-help document-ciComplemento-error' : 'document-ciComplemento-help'}
              onChange={(event) => update('ciComplemento', event.target.value.toUpperCase())}
            />
            <p id="document-ciComplemento-help" className="mt-1 text-xs text-slate-500">Déjalo vacío si no tienes complemento. No escribas el guion.</p>
            {fieldErrors.ciComplemento && <span id="document-ciComplemento-error"><FieldError message={fieldErrors.ciComplemento} /></span>}
          </div>
          <div>
            <label htmlFor="document-ciExtension" className="mb-2 block text-sm font-medium text-slate-700">
              {labels.ciExtension} *
            </label>
            <select
              id="document-ciExtension"
              className="input-field"
              value={form.ciExtension}
              aria-invalid={Boolean(fieldErrors.ciExtension)}
              aria-describedby={fieldErrors.ciExtension ? 'document-ciExtension-help document-ciExtension-error' : 'document-ciExtension-help'}
              onChange={(event) => update('ciExtension', event.target.value.toUpperCase())}
            >
              <option value="">Selecciona un departamento</option>
              {BOLIVIAN_CI_EXTENSIONS.map((extension) => (
                <option key={extension} value={extension}>{extension}</option>
              ))}
            </select>
            <p id="document-ciExtension-help" className="mt-1 text-xs text-slate-500">Elige la sigla que aparece en tu carnet: {BOLIVIAN_CI_EXTENSIONS.join(', ')}.</p>
            {fieldErrors.ciExtension && <span id="document-ciExtension-error"><FieldError message={fieldErrors.ciExtension} /></span>}
          </div>
        </div>
      </fieldset>
    </div>
  );

  const renderSpecificFields = (): JSX.Element | null => {
    switch (form.type) {
      case 'Carta de renuncia':
        return <>{renderTextField('fechaIngreso', { type: 'date', max: getTodayDateInputValue() })}{renderTextField('fechaEfectiva', { type: 'date' })}{renderContactDetails()}{renderMotiveField()}</>;
      case 'Solicitud de vacaciones':
        return <>{renderTextField('destinatario')}{renderTextField('fechaDesde', { type: 'date' })}{renderTextField('fechaHasta', { type: 'date' })}{renderContactDetails()}{renderMotiveField()}{renderTextField('coordinacion', { multiline: true, required: false })}</>;
      case 'Solicitud de permiso laboral':
        return <>{renderTextField('destinatario')}{renderTextField('fechaDesde', { type: 'date' })}{renderTextField('fechaHasta', { type: 'date' })}{renderContactDetails()}{renderMotiveField()}{renderTextField('coordinacion', { multiline: true, required: false })}</>;
      case 'Solicitud de pago de beneficios sociales':
        return <>{renderTextField('destinatario')}{renderTextField('fechaEfectiva', { type: 'date' })}{renderContactDetails()}{renderMotiveField()}</>;
      case 'Solicitud de certificado de trabajo':
        return <>{renderTextField('destinatario')}{renderTextField('fechaIngreso', { type: 'date', required: false })}{renderTextField('fechaEfectiva', { type: 'date', required: false })}{renderContactDetails()}{renderMotiveField()}</>;
      case 'Reclamo por salarios impagos':
        return <>{renderTextField('destinatario')}{renderTextField('periodoReclamado')}{renderTextField('montoReclamado', { type: 'number' })}{renderTextField('hechos', { multiline: true, rows: 4 })}{renderTextField('respaldo', { multiline: true, required: false })}{renderContactDetails()}{renderMotiveField()}</>;
      case 'Reclamo por beneficios sociales':
        return <>{renderTextField('destinatario')}{renderTextField('fechaIngreso', { type: 'date' })}{renderTextField('fechaEfectiva', { type: 'date' })}{renderTextField('hechos', { multiline: true, rows: 4 })}{renderTextField('respaldo', { multiline: true, required: false })}{renderContactDetails()}{renderMotiveField()}</>;
      case 'Constancia de trabajo':
        return <>{renderTextField('fechaIngreso', { type: 'date' })}{renderTextField('fechaEfectiva', { type: 'date', required: false })}{renderContactDetails()}</>;
      case 'Solicitud de pago de finiquito':
        return <>{renderTextField('fechaIngreso', { type: 'date' })}{renderTextField('fechaEfectiva', { type: 'date' })}{renderSelectField('motivoFiniquito', ['Despido injustificado', 'Renuncia voluntaria', 'Despido justificado', 'Otra causa'])}{renderTextField('salarioMes1', { type: 'number' })}{renderTextField('salarioMes2', { type: 'number' })}{renderTextField('salarioMes3', { type: 'number' })}{renderTextField('diasVacaciones', { type: 'number' })}{renderContactDetails()}{renderMotiveField()}</>;
    }
    return null;
  };

  const calculateBenefits = async (): Promise<void> => {
    if (calculating || exporting) return;
    const errors = validateLaborDocumentForm(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      setError(INVALID_DOCUMENT_MESSAGE);
      return;
    }
    setCalculating(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/laboral/calculations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: ['Bearer', token].join(' ') } : {}) },
        body: JSON.stringify({
          fechaIngreso: htmlDateToDisplay(form.fechaIngreso),
          fechaRetiro: htmlDateToDisplay(form.fechaEfectiva),
          motivo: form.motivoFiniquito,
          salarioMes1: Number(form.salarioMes1),
          salarioMes2: Number(form.salarioMes2),
          salarioMes3: Number(form.salarioMes3),
          diasVacacionesPendientes: Number(form.diasVacaciones),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'No se pudo calcular la estimación.');
      setBenefitsReport(String(data.data?.informe || ''));
      setManualPreview(null);
      setPreviewDraft('');
      setIsEditingPreview(false);
      setMessage('Estimación actualizada. Revisa los datos y el resultado.');
      setSavedPreview('');
    } catch (calculationError) {
      setError(calculationError instanceof Error ? calculationError.message : 'No se pudo calcular la estimación.');
    } finally {
      setCalculating(false);
    }
  };

  const exportDocument = async (format: ExportFormat): Promise<void> => {
    if (exporting) return;
    const errors = validateLaborDocumentForm(form);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setError(INVALID_DOCUMENT_MESSAGE);
      return;
    }
    setExporting(format);
    setError('');
    setMessage('');
    try {
      const blob = format === 'PDF' ? createLaborPdf(documentTitle, preview) : await createLaborDocx(documentTitle, preview);
      if (blob.size < 100) throw new Error(EXPORT_DOCUMENT_ERROR);
      const savedDocumentKey = `${format}\n${preview}`;
      if (savedPreview !== savedDocumentKey) {
        const response = await fetch('/api/laboral/documents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: ['Bearer', token].join(' ') } : {}) },
          body: JSON.stringify({ tipo: form.type, titulo: documentTitle, contenido: preview, formato: format }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || EXPORT_DOCUMENT_ERROR);
        setSavedPreview(savedDocumentKey);
      }
      downloadBlob(blob, documentTitle, format);
      setMessage(`Borrador ${format} generado y guardado en tu historial.`);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : EXPORT_DOCUMENT_ERROR);
    } finally {
      setExporting(null);
    }
  };

  return (
    <main className="min-h-screen bg-[#F8F9FA] px-4 py-8 pb-28 sm:px-6 lg:px-8 lg:pb-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#C49A45]">Documentos laborales</p>
          <h1 className="mt-3 text-3xl font-bold text-[#1F4E34]">Elige y completa tu documento</h1>
          <p className="mt-2 max-w-3xl text-slate-600">Hay 9 modelos orientativos para Bolivia. La vista previa se actualiza mientras completas los datos y eliges una versión.</p>
        </header>

        <section className="mb-8 rounded-[28px] border border-slate-200 bg-white p-5 shadow-soft sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {documentPickerOpen ? (
              <p className="text-sm font-semibold text-slate-700">Selecciona un documento</p>
            ) : (
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Documento seleccionado</p>
                <p className="mt-1 truncate font-bold text-[#1F4E34]">{form.type}</p>
              </div>
            )}
            <button
              type="button"
              aria-expanded={documentPickerOpen}
              onClick={() => setDocumentPickerOpen((open) => !open)}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#1F4E34] px-3 py-2 text-sm font-semibold text-[#1F4E34] hover:bg-[#1F4E34]/5"
            >
              {documentPickerOpen ? <><ChevronUp size={16} />Ocultar modelos</> : <><ChevronDown size={16} />Cambiar documento</>}
            </button>
          </div>
          {documentPickerOpen && (
            <>
              <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <label className="relative block md:max-w-sm md:flex-1">
                  <span className="sr-only">Buscar documentos</span>
                  <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input className="input-field pl-10" placeholder="Buscar documento..." value={search} onChange={(event) => setSearch(event.target.value)} />
                </label>
                <div className="flex flex-wrap gap-2" aria-label="Filtrar por categoría">
                  <button type="button" onClick={() => setCategory('Todas')} className={`rounded-full px-4 py-2 text-sm font-medium ${category === 'Todas' ? 'bg-[#1F4E34] text-white' : 'border border-slate-300 text-slate-700'}`}>Todas</button>
                  {LABOR_DOCUMENT_CATEGORIES.map((item) => (
                    <button type="button" key={item} onClick={() => setCategory(item)} className={`rounded-full px-4 py-2 text-sm font-medium ${category === item ? 'bg-[#1F4E34] text-white' : 'border border-slate-300 text-slate-700'}`}>{item}</button>
                  ))}
                </div>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {visibleTypes.map((type) => {
                  const Icon = iconByCategory[LABOR_DOCUMENT_CATEGORY_BY_TYPE[type]];
                  return (
                    <article
                      key={type}
                      title={descriptions[type]}
                      className={`rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-soft ${form.type === type ? 'border-[#1F4E34] bg-[#1F4E34]/5 ring-1 ring-[#1F4E34]/20' : 'border-slate-200 bg-white'}`}
                    >
                      <button type="button" onClick={() => selectType(type)} aria-pressed={form.type === type} className="w-full text-left">
                        <Icon className="text-[#1F4E34]" size={21} />
                        <span className="mt-3 block text-sm font-bold text-slate-800">{type}</span>
                        <span className="mt-1 block text-xs leading-5 text-slate-600">{descriptions[type]}</span>
                      </button>
                      <details className="mt-3 border-t border-slate-200 pt-2">
                        <summary className="flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#1F4E34]">
                          <Info size={14} /> ¿Para qué sirve?
                        </summary>
                        <p className="mt-2 text-xs leading-5 text-slate-600">{examples[type]}</p>
                      </details>
                    </article>
                  );
                })}
                {!visibleTypes.length && <p className="col-span-full py-4 text-center text-sm text-slate-500">No encontramos documentos con esa búsqueda.</p>}
              </div>
            </>
          )}
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            <p className="text-sm font-semibold text-[#C49A45]">{LABOR_DOCUMENT_CATEGORY_BY_TYPE[form.type]}</p>
            <h2 className="mt-2 text-2xl font-bold text-[#1F4E34]">{form.type}</h2>
            <p className="mt-2 text-sm text-slate-600">Los campos con * son obligatorios; los demás son opcionales.</p>
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">Modelo orientativo para Bolivia; no es un formato oficial ni sustituye la revisión de los datos y requisitos aplicables.</p>
            {renderRedactionVersions()}

            <section className="mt-7 grid gap-5 sm:grid-cols-2">
              {renderTextField('nombre')}
              {renderIdentityFields()}
              {renderTextField('empresa')}
              {renderTextField('cargo')}
              {renderSpecificFields()}
              {renderTextField('fechaDocumento', { type: 'date' })}
            </section>

            <section className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
              <h3 className="text-lg font-bold text-[#1F4E34]">Ciudad para el encabezado del documento *</h3>
              <p className="mt-1 text-sm text-slate-600">Detecta la ciudad o complétala manualmente. Esta ubicación solo llena el encabezado.</p>
              <div className="mt-4">
                <label htmlFor="document-ciudad" className="mb-2 block text-sm font-medium text-slate-700">Departamento para el encabezado</label>
                <input
                  id="document-ciudad"
                  className="input-field"
                  value={form.ciudad}
                  placeholder="Ej.: La Paz"
                  aria-invalid={Boolean(fieldErrors.ciudad)}
                  aria-describedby={fieldErrors.ciudad ? 'document-ciudad-error' : undefined}
                  onChange={(event) => update('ciudad', event.target.value)}
                />
                {fieldErrors.ciudad && <span id="document-ciudad-error"><FieldError message={fieldErrors.ciudad} /></span>}
              </div>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" disabled={locating} onClick={() => void detectLocation()} className="rounded-xl bg-[#1F4E34] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                  {locating ? 'Detectando ubicación...' : 'Detectar mi ubicación'}
                </button>
                <button type="button" onClick={() => { setManualLocationOpen((open) => !open); setLocationSource('manual'); setLocationError(false); setLocationMessage(''); }} className="rounded-xl border border-[#1F4E34] px-4 py-2.5 text-sm font-semibold text-[#1F4E34]">
                  {manualLocationOpen ? 'Ocultar selección manual' : 'Seleccionar departamento'}
                </button>
              </div>
              {locationError && <p role="status" className="mt-3 text-sm text-[#8B0000]">No pudimos detectar tu ubicación. Puedes seleccionar tu departamento manualmente.</p>}
              {locationDraft.department && (
                <div className="mt-4 rounded-xl border border-[#1F4E34]/20 bg-white p-4">
                  <p className="text-sm font-semibold text-slate-800">{locationSource === 'detected' ? 'Departamento detectado' : 'Departamento seleccionado'}: {locationDraft.department}</p>
                  <p className="mt-1 text-xs text-slate-600">Confírmalo para llenar el encabezado.</p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <button type="button" onClick={confirmLocation} className="rounded-lg bg-[#1F4E34] px-3 py-2 text-sm font-semibold text-white">Usar para el encabezado</button>
                  </div>
                </div>
              )}
              {manualLocationOpen && (
                <div className="mt-4 grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="current-location-department" className="mb-2 block text-sm font-medium text-slate-700">Departamento</label>
                    <select
                      id="current-location-department"
                      className="input-field"
                      value={locationDraft.department}
                      onChange={(event) => {
                        const department = DEPARTAMENTOS_BOLIVIA.find((value) => value === event.target.value) ?? '';
                        setLocationDraft({ department });
                        setLocationSource('manual');
                      }}
                    >
                      <option value="">Selecciona un departamento</option>
                      {DEPARTAMENTOS_BOLIVIA.map((department) => <option value={department} key={department}>{department}</option>)}
                    </select>
                  </div>
                  <p className="text-xs text-slate-600">La ubicación solo completa el departamento del encabezado.</p>
                  <button type="button" disabled={!locationDraft.department} onClick={confirmLocation} className="rounded-lg bg-[#1F4E34] px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2 sm:justify-self-start">
                    Usar para el encabezado
                  </button>
                </div>
              )}
              {locationMessage && <p role="status" className="mt-3 text-sm text-[#1F4E34]">{locationMessage}</p>}
            </section>

            {isFiniquitoDocument(form.type) && (
              <div className="mt-5 rounded-xl bg-amber-50 p-4">
                <p className="text-sm leading-6 text-amber-900">La vista previa se actualiza al escribir. La estimación del sistema se solicita aparte para evitar guardar cálculos incompletos mientras editas.</p>
                <button type="button" disabled={calculating || !canExport} onClick={() => void calculateBenefits()} className="mt-3 rounded-xl border border-amber-800 px-4 py-2.5 text-sm font-semibold text-amber-900 disabled:cursor-not-allowed disabled:opacity-50">
                  {calculating ? 'Calculando estimación...' : 'Calcular estimación'}
                </button>
              </div>
            )}
            {error && <div role="alert" className="mt-5 rounded-xl border border-[#8B0000]/20 bg-[#8B0000]/5 px-4 py-3 text-sm text-[#8B0000]">{error}</div>}
            {message && <div role="status" className="mt-5 rounded-xl border border-[#1F4E34]/20 bg-[#1F4E34]/5 px-4 py-3 text-sm text-[#1F4E34]">{message}</div>}
          </section>

          <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-soft sm:p-7 lg:sticky lg:top-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#C49A45]">Vista previa en vivo</p>
                <h2 className="mt-2 text-xl font-bold text-[#1F4E34]">{documentTitle}</h2>
                <p className="mt-1 text-xs text-slate-500">Se actualiza automáticamente mientras completas los campos.</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${canExport ? 'bg-[#1F4E34]/10 text-[#1F4E34]' : 'bg-amber-100 text-amber-900'}`}>
                {canExport ? 'Datos completos' : 'Borrador en edición'}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {!isEditingPreview ? (
                <button
                  type="button"
                  onClick={() => { setPreviewDraft(preview); setIsEditingPreview(true); }}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#1F4E34] px-3 py-2 text-sm font-semibold text-[#1F4E34]"
                >
                  <Pencil size={15} />Editar este documento
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => { setManualPreview(previewDraft); setIsEditingPreview(false); }}
                    className="rounded-lg bg-[#1F4E34] px-3 py-2 text-sm font-semibold text-white"
                  >
                    Aplicar cambios
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingPreview(false)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"
                  >
                    Cancelar edición
                  </button>
                </>
              )}
              {manualPreview !== null && !isEditingPreview && (
                <button
                  type="button"
                  onClick={() => setManualPreview(null)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"
                >
                  Restaurar plantilla automática
                </button>
              )}
            </div>
            {isEditingPreview ? (
              <label className="mt-3 block">
                <span className="sr-only">Editar contenido de este documento</span>
                <textarea
                  autoFocus
                  rows={20}
                  value={previewDraft}
                  onChange={(event) => setPreviewDraft(event.target.value)}
                  className="input-field mt-2 min-h-[320px] max-w-full resize-y whitespace-pre-wrap break-words font-serif text-sm leading-7 sm:min-h-[480px]"
                  aria-label="Editar contenido de este documento"
                />
                <span className="mt-2 block text-xs text-slate-500">Los cambios se aplican solo a este documento y se incluirán en el archivo descargado; no modifican la plantilla para otros usuarios.</span>
              </label>
            ) : (
              <article aria-live="polite" className="mt-5 max-h-[65vh] min-h-[320px] max-w-full overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-white p-4 font-serif text-[14px] leading-7 text-slate-800 shadow-inner sm:max-h-[72vh] sm:min-h-[480px] sm:p-8 [overflow-wrap:anywhere]">
                {preview}
              </article>
            )}
            {!canExport && <p className="mt-3 text-sm text-slate-600">Completa los campos obligatorios para descargarlo. La vista previa refleja lo que vas escribiendo.</p>}
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button type="button" disabled={Boolean(exporting) || !canExport || isEditingPreview} onClick={() => void exportDocument('PDF')} className="btn-primary w-full py-3 disabled:cursor-not-allowed disabled:opacity-50">
                {exporting === 'PDF' ? 'Generando PDF...' : 'Descargar PDF'}
              </button>
              <button type="button" disabled={Boolean(exporting) || !canExport || isEditingPreview} onClick={() => void exportDocument('DOCX')} className="rounded-xl border border-[#1F4E34] px-4 py-3 font-semibold text-[#1F4E34] disabled:cursor-not-allowed disabled:opacity-50">
                {exporting === 'DOCX' ? 'Generando DOCX...' : 'Descargar DOCX'}
              </button>
            </div>
          </section>
        </div>
        <div className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-2 gap-3 border-t border-slate-200 bg-white/95 p-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden">
          <button type="button" disabled={Boolean(exporting) || !canExport || isEditingPreview} onClick={() => void exportDocument('PDF')} className="btn-primary min-w-0 px-2 py-3 text-sm disabled:cursor-not-allowed disabled:opacity-50">
            {exporting === 'PDF' ? 'Preparando...' : 'Guardar PDF'}
          </button>
          <button type="button" disabled={Boolean(exporting) || !canExport || isEditingPreview} onClick={() => void exportDocument('DOCX')} className="min-w-0 rounded-xl border border-[#1F4E34] px-2 py-3 text-sm font-semibold text-[#1F4E34] disabled:cursor-not-allowed disabled:opacity-50">
            {exporting === 'DOCX' ? 'Preparando...' : 'Guardar DOCX'}
          </button>
        </div>
      </div>
    </main>
  );
}
