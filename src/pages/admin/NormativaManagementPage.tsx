import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';

interface Normativa {
  id_normativa: string;
  titulo: string;
  tipo: 'Ley' | 'Decreto Supremo' | 'Resolución Ministerial';
  numero: string;
  fuente: string;
  fecha_publicacion: string | null;
  estado: string;
  estado_vigencia: string;
  estado_procesamiento: string;
  error_procesamiento: string | null;
  fecha_creacion: string;
  version: number;
  cantidad_versiones?: number;
  cantidad_fragmentos?: number;
}

interface NormativaVersion {
  id_version: string;
  numero_version: number;
  fecha_version: string;
  estado_procesamiento: string;
  es_version_actual: boolean;
  id_version_anterior: string | null;
}

interface NormativaForm {
  titulo: string;
  tipo: 'Ley' | 'Decreto Supremo' | 'Resolución Ministerial';
  numero: string;
  fuente: string;
  fecha_publicacion: string;
  archivo?: File;
}

type NormativaStatus = 'ACTIVO' | 'DEROGADA' | 'MODIFICADA' | 'INACTIVO';

const authHeaderName = 'Authorization';
const getAuthHeaders = (): Record<string, string> => ({
  [authHeaderName]: 'Bearer ' + (localStorage.getItem('clb_token') || ''),
});

export default function NormativaManagementPage(): JSX.Element {
  const [normativas, setNormativas] = useState<Normativa[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [processingId, setProcessingId] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState('');
  const [titleFilter, setTitleFilter] = useState('');
  const [numberFilter, setNumberFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [selectedNormativaId, setSelectedNormativaId] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<NormativaStatus>('INACTIVO');
  const [versionFile, setVersionFile] = useState<File | null>(null);
  const [versionHistory, setVersionHistory] = useState<NormativaVersion[]>([]);
  const [isLoadingVersions, setIsLoadingVersions] = useState(false);
  const [metadataDraft, setMetadataDraft] = useState({
    titulo: '',
    tipo: 'Ley' as NormativaForm['tipo'],
    numero: '',
    fuente: '',
    fecha_publicacion: '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [form, setForm] = useState<NormativaForm>({
    titulo: '',
    tipo: 'Ley',
    numero: '',
    fuente: '',
    fecha_publicacion: '',
  });

  useEffect(() => {
    const fetchNormativas = async (): Promise<void> => {
      const token = localStorage.getItem('clb_token');
      try {
        const searchParams = new URLSearchParams();
        if (filterStatus) searchParams.set('estado', filterStatus);
        if (searchFilter.trim()) searchParams.set('search', searchFilter.trim());
        if (titleFilter.trim()) searchParams.set('titulo', titleFilter.trim());
        if (numberFilter.trim()) searchParams.set('numero', numberFilter.trim());
        if (sourceFilter.trim()) searchParams.set('fuente', sourceFilter.trim());
        if (typeFilter) searchParams.set('tipo', typeFilter);
        if (dateFrom) searchParams.set('fecha_desde', dateFrom);
        if (dateTo) searchParams.set('fecha_hasta', dateTo);
        const query = searchParams.toString();
        const url = query ? `/api/normativa?${query}` : '/api/normativa';
        const response = await fetch(url, {
          headers: getAuthHeaders(),
        });

        if (!response.ok) {
          throw new Error('Error al cargar normativas');
        }

        const data = await response.json();
        const items = (data.data || []) as Normativa[];
        setNormativas(items);
        const selected = items.find((item) => item.id_normativa === selectedNormativaId) || items[0];
        if (selected) {
          setSelectedNormativaId(selected.id_normativa);
          setSelectedStatus((selected.estado_vigencia as NormativaStatus) || 'INACTIVO');
          setMetadataDraft({
            titulo: selected.titulo,
            tipo: selected.tipo,
            numero: selected.numero,
            fuente: selected.fuente,
            fecha_publicacion: selected.fecha_publicacion?.slice(0, 10) || '',
          });
        } else {
          setSelectedNormativaId('');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error desconocido');
      } finally {
        setIsLoading(false);
      }
    };

    fetchNormativas();
  }, [filterStatus, searchFilter, titleFilter, numberFilter, sourceFilter, typeFilter, dateFrom, dateTo]);

  useEffect(() => {
    if (!selectedNormativaId) {
      setVersionHistory([]);
      setIsLoadingVersions(false);
      return;
    }

    let active = true;
    const fetchVersions = async (): Promise<void> => {
      setVersionHistory([]);
      setIsLoadingVersions(true);
      try {
        const response = await fetch(`/api/normativa/${selectedNormativaId}/versiones`, {
          headers: getAuthHeaders(),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'No se pudo consultar el historial de versiones');
        if (active) setVersionHistory(Array.isArray(result.data) ? result.data as NormativaVersion[] : []);
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Error al consultar versiones');
      } finally {
        if (active) setIsLoadingVersions(false);
      }
    };
    void fetchVersions();
    return () => {
      active = false;
    };
  }, [selectedNormativaId]);

  const selectNormativa = (id: string): void => {
    setSelectedNormativaId(id);
    const item = normativas.find((normativa) => normativa.id_normativa === id);
    if (!item) return;
    setSelectedStatus((item.estado_vigencia as NormativaStatus) || 'INACTIVO');
    setMetadataDraft({
      titulo: item.titulo,
      tipo: item.tipo,
      numero: item.numero,
      fuente: item.fuente,
      fecha_publicacion: item.fecha_publicacion?.slice(0, 10) || '',
    });
  };

  const handleFormChange = (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ): void => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>): void => {
    if (event.target.files) {
      setForm((prev) => ({ ...prev, archivo: event.target.files?.[0] }));
    }
  };

  const handleUpload = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!form.titulo.trim() || !form.numero.trim() || !form.fuente.trim() || !form.fecha_publicacion || !form.archivo) {
      setError('Completa todos los campos obligatorios');
      return;
    }
    if (form.archivo.type !== 'application/pdf' && !form.archivo.name.toLowerCase().endsWith('.pdf')) {
      setError('Formato de archivo no válido. Solo se permiten archivos PDF');
      return;
    }
    if (form.archivo.size > 20 * 1024 * 1024) {
      setError('El archivo excede el tamaño máximo permitido de 20 MB');
      return;
    }

    setIsUploading(true);
    const token = localStorage.getItem('clb_token');
    const formData = new FormData();
    formData.append('titulo', form.titulo);
    formData.append('tipo', form.tipo);
    formData.append('numero', form.numero);
    formData.append('fuente', form.fuente);
    formData.append('fecha_publicacion', form.fecha_publicacion);
    formData.append('file', form.archivo);

    try {
      const response = await fetch('/api/normativa', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Error al subir normativa');
      }

      setForm({
        titulo: '',
        tipo: 'Ley',
        numero: '',
        fuente: '',
        fecha_publicacion: '',
      });
      setShowUploadForm(false);
      setSuccess('Documento cargado exitosamente');

      // Refresh list
      const listResponse = await fetch('/api/normativa', {
        headers: getAuthHeaders(),
      });
      const data = await listResponse.json();
      setNormativas(data.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setIsUploading(false);
    }
  };

  const handleChangeStatus = async (
    normativaId: string,
    newStatus: NormativaStatus
  ): Promise<void> => {
    if (!window.confirm(`¿Confirma cambiar la vigencia normativa a ${newStatus}?`)) return;
    const token = localStorage.getItem('clb_token');
    try {
      const response = await fetch(`/api/normativa/${normativaId}/estado`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ estado: newStatus }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'No se pudo actualizar el registro normativo seleccionado.');
      }

      const result = await response.json();
      setNormativas(
        normativas.map((n) =>
          n.id_normativa === normativaId
            ? { ...n, estado: result.data?.estado || newStatus, estado_vigencia: result.data?.estado_vigencia || newStatus }
            : n
        )
      );
      setSelectedStatus((result.data?.estado as NormativaStatus) || newStatus);
      setError('');
      setSuccess('Estado normativo actualizado correctamente');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el registro normativo seleccionado.';
      setError(message);
    }
  };

  const handleSaveMetadata = async (): Promise<void> => {
    if (!selectedNormativaId) {
      setError('No se pudo actualizar el registro normativo seleccionado.');
      return;
    }
    if (!metadataDraft.titulo.trim() || !metadataDraft.numero.trim() || !metadataDraft.fuente.trim() || !metadataDraft.fecha_publicacion) {
      setError('Completa todos los campos obligatorios.');
      return;
    }
    if (!window.confirm('¿Confirma guardar los metadatos y el estado de vigencia de esta norma?')) return;

    setIsSaving(true);
    setError('');
    setSuccess('');
    try {
      const response = await fetch(`/api/normativa/${selectedNormativaId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ ...metadataDraft, estado: selectedStatus }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'No se pudo actualizar el registro normativo seleccionado.');
      setNormativas((current) => current.map((item) =>
        item.id_normativa === selectedNormativaId ? { ...item, ...result.data } : item
      ));
      setSuccess('Estado normativo actualizado correctamente');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo actualizar el registro normativo seleccionado.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddVersion = async (): Promise<void> => {
    if (!selectedNormativaId || !versionFile) {
      setError('Seleccione un archivo PDF para registrar una nueva versión.');
      return;
    }
    if (versionFile.type !== 'application/pdf' && !versionFile.name.toLowerCase().endsWith('.pdf')) {
      setError('Formato de archivo no válido. Solo se permiten archivos PDF');
      return;
    }
    if (versionFile.size > 20 * 1024 * 1024) {
      setError('El archivo excede el tamaño máximo permitido de 20 MB');
      return;
    }
    if (!window.confirm('¿Registrar una nueva versión? La vigencia no cambiará automáticamente.')) return;

    setIsSaving(true);
    setError('');
    setSuccess('');
    const formData = new FormData();
    formData.append('file', versionFile);
    try {
      const response = await fetch(`/api/normativa/${selectedNormativaId}/version`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: formData,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'No se pudo registrar la versión.');
      setVersionFile(null);
      setSuccess('Nueva versión registrada como pendiente de procesamiento y sin cambiar la vigencia.');
      await refreshSelectedNormativa();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo registrar la versión.');
    } finally {
      setIsSaving(false);
    }
  };

  const refreshSelectedNormativa = async (): Promise<void> => {
    const headers = getAuthHeaders();
    const [versionsResponse, listResponse] = await Promise.all([
      fetch(`/api/normativa/${selectedNormativaId}/versiones`, { headers }),
      fetch('/api/normativa', { headers }),
    ]);
    const versionsResult = await versionsResponse.json();
    const listResult = await listResponse.json();
    if (!versionsResponse.ok) throw new Error(versionsResult.message || 'No se pudo actualizar el historial.');
    if (!listResponse.ok) throw new Error(listResult.message || 'No se pudo actualizar el listado.');
    setVersionHistory(versionsResult.data || []);
    setNormativas(listResult.data || []);
  };

  const handleOpenVersion = async (versionId: string): Promise<void> => {
    const pdfWindow = window.open('about:blank', '_blank');
    if (!pdfWindow) {
      setError('El navegador bloqueó la pestaña del PDF. Permite ventanas emergentes para abrir este documento.');
      return;
    }
    pdfWindow.opener = null;
    pdfWindow.document.title = 'Cargando PDF...';

    try {
      const response = await fetch(`/api/normativa/${selectedNormativaId}/versiones/${versionId}/url`, {
        headers: getAuthHeaders(),
      });
      const result = await response.json();
      if (!response.ok || !result.data?.url) throw new Error(result.message || 'No se pudo abrir el documento.');
      pdfWindow.location.replace(result.data.url);
    } catch (requestError) {
      pdfWindow.close();
      setError(requestError instanceof Error ? requestError.message : 'No se pudo abrir el documento.');
    }
  };

  const handleActivateVersion = async (versionId: string): Promise<void> => {
    if (!window.confirm('¿Usar esta versión como documento fuente para el RAG? La vigencia jurídica no cambiará.')) return;
    try {
      const response = await fetch(`/api/normativa/${selectedNormativaId}/versiones/${versionId}/actual`, {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'No se pudo seleccionar la versión.');
      await refreshSelectedNormativa();
      setSuccess(result.message || 'Versión seleccionada y pendiente de procesamiento.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo seleccionar la versión.');
    }
  };

  const handleProcessNormativa = async (normativaId: string): Promise<void> => {
    try {
      setError('');
      setSuccess('');
      setProcessingId(normativaId);
      const response = await fetch(`/api/admin/normativa/${normativaId}/procesar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) {
        throw new Error(result.message || 'Error al procesar normativa');
      }

      setSuccess(result.message || 'Procesamiento completado.');
      setNormativas((current) => current.map((item) =>
        item.id_normativa === normativaId
          ? { ...item, estado_procesamiento: 'PROCESADO', error_procesamiento: null }
          : item
      ));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setProcessingId('');
    }
  };

  const getStatusBadge = (status: string): string => {
    const statusMap: Record<string, string> = {
      ACTIVO: 'bg-green-100 text-green-800',
      INACTIVO: 'bg-gray-100 text-gray-800',
      'Pendiente de Procesamiento': 'bg-yellow-100 text-yellow-800',
      'PENDIENTE_PROCESAMIENTO': 'bg-yellow-100 text-yellow-800',
      PENDIENTE: 'bg-yellow-100 text-yellow-800',
      DEROGADA: 'bg-red-100 text-red-800',
      MODIFICADA: 'bg-orange-100 text-orange-800',
      PROCESANDO: 'bg-blue-100 text-blue-800',
      'Procesando': 'bg-blue-100 text-blue-800',
      'Procesado / Activo': 'bg-green-100 text-green-800',
      PROCESADO: 'bg-green-100 text-green-800',
      ERROR: 'bg-red-100 text-red-800',
    };
    return statusMap[status] || 'bg-slate-100 text-slate-800';
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-8 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-3xl font-bold text-[#1F4E34]">Gestión de Normativa</h1>
            <p className="mt-2 text-slate-600">Administra documentos legales y normativas</p>
          </div>
          <button
            onClick={() => setShowUploadForm(!showUploadForm)}
            className="btn-primary whitespace-nowrap text-sm"
          >
            {showUploadForm ? 'Cancelar' : 'Subir Normativa'}
          </button>
        </div>

        {/* Upload Form */}
        {showUploadForm && (
          <div className="mb-6 rounded-lg border border-slate-200 bg-white p-6 shadow-soft">
            <h2 className="mb-4 text-lg font-bold text-[#1F4E34]">Subir Nueva Normativa</h2>
            <form onSubmit={handleUpload} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">Título</label>
                  <input
                    name="titulo"
                    value={form.titulo}
                    onChange={handleFormChange}
                    type="text"
                    className="input-field w-full"
                    required
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">Tipo</label>
                  <select
                    name="tipo"
                    value={form.tipo}
                    onChange={handleFormChange}
                    className="input-field w-full"
                  >
                    <option>Ley</option>
                    <option>Decreto Supremo</option>
                    <option>Resolución Ministerial</option>
                  </select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">Número</label>
                  <input
                    name="numero"
                    value={form.numero}
                    onChange={handleFormChange}
                    type="text"
                    className="input-field w-full"
                    required
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">Fuente</label>
                  <input
                    name="fuente"
                    value={form.fuente}
                    onChange={handleFormChange}
                    type="text"
                    className="input-field w-full"
                    required
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Fecha de Publicación
                  </label>
                  <input
                    name="fecha_publicacion"
                    value={form.fecha_publicacion}
                    onChange={handleFormChange}
                    type="date"
                    className="input-field w-full"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-medium text-slate-700">Archivo PDF</label>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handleFileChange}
                    className="input-field w-full"
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                className="btn-primary text-sm"
                disabled={isUploading}
              >
                {isUploading ? 'Subiendo...' : 'Subir Normativa'}
              </button>
            </form>
          </div>
        )}

        {/* Filter */}
        <div className="mb-6 rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
            <label className="text-sm font-medium text-slate-700">
              Buscar
              <input value={searchFilter} onChange={(event) => setSearchFilter(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Título, número o fuente" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Título
              <input value={titleFilter} onChange={(event) => setTitleFilter(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Número
              <input value={numberFilter} onChange={(event) => setNumberFilter(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Fuente
              <input value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Tipo
              <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2">
                <option value="">Todos</option>
                <option value="Ley">Ley</option>
                <option value="Decreto Supremo">Decreto Supremo</option>
                <option value="Resolución Ministerial">Resolución Ministerial</option>
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Vigencia
              <select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2">
                <option value="">Todas</option>
                <option value="ACTIVO">Activa</option>
                <option value="INACTIVO">Inactiva</option>
                <option value="DEROGADA">Derogada</option>
                <option value="MODIFICADA">Modificada</option>
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Publicada desde
              <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Publicada hasta
              <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
          </div>
        </div>

        <div className="mb-6 rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
          <div className="flex flex-col gap-4 md:flex-row md:items-end">
            <div className="flex-1">
              <label className="text-sm font-medium text-slate-700">Documento normativo</label>
              <select
                value={selectedNormativaId}
                onChange={(e) => selectNormativa(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-4 py-2 text-sm"
              >
                <option value="">Seleccione un documento</option>
                {normativas.map((item) => (
                  <option key={item.id_normativa} value={item.id_normativa}>
                    {item.titulo}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-full md:max-w-xs">
              <label className="text-sm font-medium text-slate-700">Estado de vigencia</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value as NormativaStatus)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-4 py-2 text-sm"
              >
                <option value="ACTIVO">Activa</option>
                <option value="INACTIVO">Inactiva</option>
                <option value="DEROGADA">Derogada</option>
                <option value="MODIFICADA">Modificada</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleSaveMetadata}
              className="btn-primary text-sm"
              disabled={isSaving}
            >
              {isSaving ? 'Guardando...' : 'Guardar metadatos y vigencia'}
            </button>
          </div>
          {selectedNormativaId && (
            <div className="mt-5 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-5">
              <label className="text-sm font-medium text-slate-700">
                Título
                <input value={metadataDraft.titulo} onChange={(event) => setMetadataDraft((current) => ({ ...current, titulo: event.target.value }))} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Tipo
                <select value={metadataDraft.tipo} onChange={(event) => setMetadataDraft((current) => ({ ...current, tipo: event.target.value as NormativaForm['tipo'] }))} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2">
                  <option>Ley</option>
                  <option>Decreto Supremo</option>
                  <option>Resolución Ministerial</option>
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Número
                <input value={metadataDraft.numero} onChange={(event) => setMetadataDraft((current) => ({ ...current, numero: event.target.value }))} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Fuente
                <input value={metadataDraft.fuente} onChange={(event) => setMetadataDraft((current) => ({ ...current, fuente: event.target.value }))} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Publicación
                <input type="date" value={metadataDraft.fecha_publicacion} onChange={(event) => setMetadataDraft((current) => ({ ...current, fecha_publicacion: event.target.value }))} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
            </div>
          )}
          {selectedNormativaId && (
            <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-end">
              <label className="flex-1 text-sm font-medium text-slate-700">
                Registrar una nueva versión PDF (máx. 20 MB)
                <input type="file" accept=".pdf,application/pdf" onChange={(event) => setVersionFile(event.target.files?.[0] || null)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <button type="button" onClick={handleAddVersion} disabled={isSaving || !versionFile} className="btn-primary text-sm disabled:opacity-50">
                {isSaving ? 'Guardando...' : 'Registrar nueva versión'}
              </button>
            </div>
          )}
        </div>

        {success && (
          <div role="status" className="mb-6 rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-800">
            {success}
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div role="alert" className="mb-6 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Normativas Table */}
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-soft">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-slate-600">Cargando normativas...</div>
            </div>
          ) : normativas.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-slate-600">No se encontraron normativas</div>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8F9FA]">
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Título</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Tipo</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Vigencia</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Procesamiento</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Metadatos</th>
                  <th className="px-6 py-3 text-center text-sm font-semibold text-slate-700">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {normativas.map((normativa) => (
                  <tr key={normativa.id_normativa} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-6 py-4 text-sm font-medium text-slate-900">
                      {normativa.titulo}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">{normativa.tipo}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${getStatusBadge(normativa.estado_vigencia)}`}>
                        {normativa.estado_vigencia}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${getStatusBadge(normativa.estado_procesamiento)}`}>
                        {normativa.estado_procesamiento}
                      </span>
                      {normativa.error_procesamiento && (
                        <p className="mt-1 max-w-xs text-xs text-red-700">{normativa.error_procesamiento}</p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      <div>{normativa.numero}</div>
                      <div className="max-w-xs text-xs">{normativa.fuente}</div>
                      <div className="text-xs">{normativa.fecha_publicacion ? new Date(`${normativa.fecha_publicacion.slice(0, 10)}T00:00:00`).toLocaleDateString('es-BO') : 'Sin fecha'}</div>
                      <div className="mt-1 text-xs">Versión {normativa.version} · {normativa.cantidad_versiones || 0} registrada(s)</div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          aria-expanded={selectedNormativaId === normativa.id_normativa}
                          onClick={() => selectNormativa(selectedNormativaId === normativa.id_normativa ? '' : normativa.id_normativa)}
                          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          {selectedNormativaId === normativa.id_normativa ? 'Ocultar versiones' : 'Ver versiones'}
                        </button>
                        {(normativa.estado_procesamiento === 'PENDIENTE' || normativa.estado_procesamiento === 'ERROR') && (
                          <button
                            type="button"
                            disabled={Boolean(processingId)}
                            onClick={() => handleProcessNormativa(normativa.id_normativa)}
                            className="rounded-md border border-[#1F4E34] bg-white px-3 py-2 text-xs font-semibold text-[#1F4E34] transition hover:bg-[#1F4E34] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {processingId === normativa.id_normativa
                              ? 'Procesando...'
                              : normativa.estado_procesamiento === 'ERROR'
                                ? 'Reintentar procesamiento'
                                : 'Procesar documento'}
                          </button>
                        )}
                        {normativa.estado_procesamiento === 'PROCESANDO' && (
                          <span className="text-xs font-medium text-blue-700">
                            {processingId === normativa.id_normativa ? 'Procesando...' : 'En procesamiento'}
                          </span>
                        )}
                        {processingId !== normativa.id_normativa && (
                          <select
                            aria-label={`Cambiar vigencia de ${normativa.titulo}`}
                            value={normativa.estado_vigencia}
                            onChange={(e) =>
                              handleChangeStatus(normativa.id_normativa, e.target.value as NormativaStatus)
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-xs"
                          >
                            <option value="ACTIVO">Activa</option>
                            <option value="INACTIVO">Inactiva</option>
                            <option value="DEROGADA">Derogada</option>
                            <option value="MODIFICADA">Modificada</option>
                          </select>
                        )}
                      </div>

                      {selectedNormativaId === normativa.id_normativa && (
                        <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5 shadow-soft" aria-labelledby="version-history-heading">
                          <h2 id="version-history-heading" className="text-lg font-bold text-[#1F4E34]">Historial de versiones</h2>
                          <p className="mt-2 text-sm leading-6 text-slate-600">
                            Cada versión es un PDF completo e independiente. Al subir otra no se modifica ni se elimina la anterior; selecciona cuál será la fuente del RAG y procésala para actualizar la búsqueda.
                          </p>
                          {isLoadingVersions ? (
                            <p role="status" className="mt-3 text-sm text-slate-600">Cargando versiones de esta norma...</p>
                          ) : versionHistory.length === 0 ? (
                            <p className="mt-3 text-sm text-slate-600">No hay versiones registradas.</p>
                          ) : (
                            <ol className="mt-4 divide-y divide-slate-100">
                              {versionHistory.map((version) => (
                                <li key={version.id_version} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                                  <div className="text-sm text-slate-700">
                                    <strong>Versión {version.numero_version}</strong>
                                    {version.es_version_actual && <span className="ml-2 rounded-full bg-green-100 px-2 py-1 text-xs text-green-800">Seleccionada para RAG</span>}
                                    <div className="mt-1 text-xs text-slate-500">
                                      {new Date(version.fecha_version).toLocaleString('es-BO')} · Procesamiento: {version.estado_procesamiento}
                                    </div>
                                  </div>
                                  <div className="flex gap-2">
                                    <button type="button" onClick={() => handleOpenVersion(version.id_version)} className="rounded border border-slate-300 px-3 py-1.5 text-xs hover:bg-slate-50">
                                      Ver PDF
                                    </button>
                                    {!version.es_version_actual && (
                                      <button type="button" onClick={() => handleActivateVersion(version.id_version)} className="rounded border border-[#1F4E34] px-3 py-1.5 text-xs text-[#1F4E34] hover:bg-green-50">
                                        Seleccionar para RAG
                                      </button>
                                    )}
                                  </div>
                                </li>
                              ))}
                            </ol>
                          )}
                        </section>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
