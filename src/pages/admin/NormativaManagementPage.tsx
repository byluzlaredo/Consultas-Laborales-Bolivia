import { Fragment, useEffect, useState } from 'react';
import InfoTooltip from '../../components/InfoTooltip';

interface Normativa {
  id_normativa: string;
  titulo: string;
  tipo: 'Ley' | 'Decreto Supremo' | 'Resolución Ministerial' | 'Código' | 'Decreto Ley' | 'Jurisprudencia' | 'Instructivo';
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

type NormativaStatus = 'ACTIVO' | 'INACTIVO' | 'DEROGADA' | 'MODIFICADA';

const statusLabels: Record<NormativaStatus, string> = {
  ACTIVO: 'Activa',
  INACTIVO: 'Inactiva',
  DEROGADA: 'Derogada',
  MODIFICADA: 'Modificada',
};

const authHeaderName = 'Authorization';
const getAuthHeaders = (): Record<string, string> => ({
  [authHeaderName]: 'Bearer ' + (localStorage.getItem('clb_token') || ''),
});

export default function NormativaManagementPage(): JSX.Element {
  const [normativas, setNormativas] = useState<Normativa[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [success, setSuccess] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [selectedNormativaId, setSelectedNormativaId] = useState<string>('');
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [versionHistory, setVersionHistory] = useState<NormativaVersion[]>([]);
  const [isLoadingVersions, setIsLoadingVersions] = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    normativaId: string;
    newStatus: NormativaStatus;
    title: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    let requestInProgress = false;
    const controller = new AbortController();
    setIsLoading(true);
    setError('');

    const fetchNormativas = async (): Promise<void> => {
      if (requestInProgress) return;
      requestInProgress = true;
      try {
        const searchParams = new URLSearchParams();
        if (filterStatus) searchParams.set('estado', filterStatus);
        if (searchFilter.trim()) searchParams.set('search', searchFilter.trim());
        if (typeFilter) searchParams.set('tipo', typeFilter);
        const query = searchParams.toString();
        const url = query ? `/api/normativa?${query}` : '/api/normativa';
        const response = await fetch(url, {
          headers: getAuthHeaders(),
          signal: controller.signal,
        });

        if (!response.ok) {
          const result = await response.json() as { message?: string };
          throw new Error(result.message || 'Error al cargar normativas');
        }

        const data = await response.json() as { data?: Normativa[] };
        const items = Array.isArray(data.data) ? data.data : [];
        if (!active) return;
        setNormativas(items);
        setSelectedNormativaId((current) =>
          items.find((item) => item.id_normativa === current)?.id_normativa || items[0]?.id_normativa || ''
        );
      } catch (err) {
        if (active && !(err instanceof DOMException && err.name === 'AbortError')) {
          setError(err instanceof Error ? err.message : 'Error desconocido');
        }
      } finally {
        requestInProgress = false;
        if (active) setIsLoading(false);
      }
    };

    const refreshWhenVisible = (): void => {
      if (document.visibilityState === 'visible') void fetchNormativas();
    };

    const timeoutId = window.setTimeout(() => {
      void fetchNormativas();
    }, searchFilter.trim() ? 250 : 0);
    const intervalId = window.setInterval(refreshWhenVisible, 15000);
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      controller.abort();
    };
  }, [filterStatus, searchFilter, typeFilter]);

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

  useEffect(() => {
    if (!pendingStatusChange) return;

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setPendingStatusChange(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingStatusChange]);

  const selectNormativa = (id: string): void => {
    setSelectedNormativaId(id);
  };

  const handleChangeStatus = (
    normativaId: string,
    newStatus: NormativaStatus
  ): void => {
    const normativa = normativas.find((item) => item.id_normativa === normativaId);
    setPendingStatusChange({
      normativaId,
      newStatus,
      title: normativa?.titulo || 'la normativa seleccionada',
    });
  };

  const confirmStatusChange = async (): Promise<void> => {
    if (!pendingStatusChange) return;
    const { normativaId, newStatus } = pendingStatusChange;
    setPendingStatusChange(null);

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
      setError('');
      setSuccess('Estado normativo actualizado correctamente');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el registro normativo seleccionado.';
      setError(message);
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
        <div className="mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[#1F4E34]">Gestión de Normativa</h1>
            <p className="mt-2 text-slate-600">Administra documentos legales y normativas</p>
          </div>
        </div>

        {/* Filter */}
        <div className="mb-6 rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(10rem,1fr)_minmax(10rem,1fr)]">
            <label className="text-sm font-medium text-slate-700">
              Buscar normativa
              <input
                type="search"
                value={searchFilter}
                onChange={(event) => setSearchFilter(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="Título, tipo, número o fuente"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Tipo
              <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2">
                <option value="">Todos</option>
                <option value="Ley">Ley</option>
                <option value="Decreto Supremo">Decreto Supremo</option>
                <option value="Resolución Ministerial">Resolución Ministerial</option>
                <option value="Código">Código</option>
                <option value="Decreto Ley">Decreto Ley</option>
                <option value="Jurisprudencia">Jurisprudencia</option>
                <option value="Instructivo">Instructivo</option>
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Filtrar por vigencia
              <select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2">
                <option value="">Todas</option>
                <option value="ACTIVO">Activa</option>
                <option value="INACTIVO">Inactiva</option>
                <option value="DEROGADA">Derogada</option>
                <option value="MODIFICADA">Modificada</option>
              </select>
            </label>
          </div>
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

        <div className="mb-3 text-sm text-slate-500">
          {normativas.length} {normativas.length === 1 ? 'norma encontrada' : 'normas encontradas'}
        </div>

        <div className="grid gap-3 md:hidden">
          {isLoading ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">Cargando normativas...</div>
          ) : normativas.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">No se encontraron normativas</div>
          ) : normativas.map((normativa) => (
            <article key={normativa.id_normativa} className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words text-sm font-semibold text-slate-900">{normativa.titulo}</h2>
                  <p className="mt-1 break-words text-xs text-slate-500">{normativa.tipo} · {normativa.numero}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getStatusBadge(normativa.estado_vigencia)}`}>{normativa.estado_vigencia}</span>
                <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getStatusBadge(normativa.estado_procesamiento)}`}>{normativa.estado_procesamiento}</span>
                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">Versión {normativa.version} de {normativa.cantidad_versiones || 0}</span>
              </div>
              {normativa.estado_procesamiento === 'PENDIENTE' || normativa.estado_procesamiento === 'ERROR' ? (
                <button type="button" disabled={Boolean(processingId)} onClick={() => handleProcessNormativa(normativa.id_normativa)} className="mt-3 w-full rounded-lg border border-[#1F4E34] px-3 py-2 text-xs font-semibold text-[#1F4E34] disabled:opacity-60">
                  {processingId === normativa.id_normativa ? 'Procesando...' : normativa.estado_procesamiento === 'ERROR' ? 'Reintentar procesamiento' : 'Procesar documento'}
                </button>
              ) : null}
              <label className="mt-3 block text-xs font-medium text-slate-600">
                Vigencia legal
                <select
                  aria-label={`Cambiar vigencia legal de ${normativa.titulo}`}
                  value={normativa.estado_vigencia}
                  onChange={(event) => handleChangeStatus(normativa.id_normativa, event.target.value as NormativaStatus)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                >
                  <option value="ACTIVO">Activa</option>
                  <option value="INACTIVO">Inactiva</option>
                  <option value="DEROGADA">Derogada</option>
                  <option value="MODIFICADA">Modificada</option>
                </select>
              </label>
            </article>
          ))}
        </div>

        {/* Normativas Table */}
        <div className="hidden overflow-hidden rounded-lg border border-slate-200 bg-white shadow-soft md:block">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-slate-600">Cargando normativas...</div>
            </div>
          ) : normativas.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-slate-600">No se encontraron normativas</div>
            </div>
          ) : (
            <table className="w-full table-fixed">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8F9FA]">
                  <th className="w-[30%] px-3 py-3 text-left text-sm font-semibold text-slate-700">Título / número</th>
                  <th className="w-[13%] px-3 py-3 text-left text-sm font-semibold text-slate-700">Tipo</th>
                  <th className="w-[12%] px-3 py-3 text-left text-sm font-semibold text-slate-700">Vigencia</th>
                  <th className="w-[15%] px-3 py-3 text-left text-sm font-semibold text-slate-700">Procesamiento</th>
                  <th className="w-[10%] px-3 py-3 text-left text-sm font-semibold text-slate-700">Versiones</th>
                  <th className="w-[20%] px-3 py-3 text-center text-sm font-semibold text-slate-700">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {normativas.map((normativa) => (
                  <Fragment key={normativa.id_normativa}>
                  <tr className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="break-words px-3 py-4 text-sm font-medium text-slate-900">
                      {normativa.titulo}
                      <div className="mt-1 text-xs font-normal text-slate-500">{normativa.numero}</div>
                    </td>
                    <td className="break-words px-3 py-4 text-sm text-slate-600">{normativa.tipo}</td>
                    <td className="px-3 py-4">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${getStatusBadge(normativa.estado_vigencia)}`}>
                        {normativa.estado_vigencia}
                      </span>
                    </td>
                    <td className="break-words px-3 py-4 text-sm text-slate-600">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${getStatusBadge(normativa.estado_procesamiento)}`}>
                        {normativa.estado_procesamiento}
                      </span>
                      {normativa.error_procesamiento && (
                        <p className="mt-1 max-w-xs text-xs text-red-700">{normativa.error_procesamiento}</p>
                      )}
                    </td>
                    <td className="break-words px-3 py-4 text-sm text-slate-600">
                      Versión {normativa.version} de {normativa.cantidad_versiones || 0}
                    </td>
                    <td className="px-3 py-4 text-center">
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          aria-expanded={selectedNormativaId === normativa.id_normativa && showVersionHistory}
                          onClick={() => {
                            selectNormativa(normativa.id_normativa);
                            setShowVersionHistory((visible) => selectedNormativaId === normativa.id_normativa ? !visible : true);
                          }}
                          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          {selectedNormativaId === normativa.id_normativa && showVersionHistory ? 'Ocultar versiones' : 'Ver versiones'}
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
                            aria-label={`Cambiar vigencia legal de ${normativa.titulo}`}
                            title="Solo se consideran en las consultas del asistente las normas Activas y procesadas."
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

                    </td>
                  </tr>
                  {selectedNormativaId === normativa.id_normativa && showVersionHistory && (
                    <tr>
                      <td colSpan={6} className="border-b border-slate-200 bg-slate-50/70 p-4 sm:p-6">
                        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-soft" aria-labelledby="version-history-heading">
                          <h2 id="version-history-heading" className="text-lg font-bold text-[#1F4E34]">
                            Historial de versiones
                            <InfoTooltip label="Ayuda sobre historial de versiones">
                              Cada versión conserva su propio PDF. Subir una nueva no borra ni
                              cambia la anterior. Selecciona cuál usará el asistente y procésala;
                              el sistema procesa el PDF completo, no solo las diferencias.
                            </InfoTooltip>
                          </h2>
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
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      {pendingStatusChange && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPendingStatusChange(null);
          }}
        >
          <section
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="status-confirmation-title"
            aria-describedby="status-confirmation-description"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-700" aria-hidden="true">
                <span className="text-lg font-semibold">!</span>
              </div>
              <div className="min-w-0 flex-1">
                <h2 id="status-confirmation-title" className="text-base font-semibold text-slate-900">
                  Confirmar cambio de vigencia
                </h2>
                <p className="mt-1 break-words text-sm text-slate-600">{pendingStatusChange.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setPendingStatusChange(null)}
                className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Cerrar confirmación"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>
            <p id="status-confirmation-description" className="mt-4 text-sm leading-6 text-slate-600">
              La norma cambiará a{' '}
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${getStatusBadge(pendingStatusChange.newStatus)}`}>
                {statusLabels[pendingStatusChange.newStatus]}
              </span>
              . El documento y sus versiones se conservarán.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setPendingStatusChange(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void confirmStatusChange()}
                className="rounded-lg bg-[#1F4E34] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#173c28] focus:outline-none focus:ring-2 focus:ring-[#1F4E34] focus:ring-offset-2"
              >
                Confirmar
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
