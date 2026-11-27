import { type ChangeEvent, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

type NormativaTipo =
  | 'Ley'
  | 'Decreto Supremo'
  | 'Resolución Ministerial'
  | 'Código'
  | 'Decreto Ley'
  | 'Jurisprudencia'
  | 'Instructivo';

interface Normativa {
  id_normativa: string;
  titulo: string;
  tipo: NormativaTipo;
  numero: string;
  estado_vigencia: string;
  estado_procesamiento: string;
}

interface NormativaVersion {
  id_version: string;
  numero_version: number;
  estado_procesamiento: string;
  es_version_actual: boolean;
}

interface MetadataDraft {
  titulo: string;
  tipo: NormativaTipo;
  numero: string;
}

const authHeaders = (): Record<string, string> => ({
  Authorization: `Bearer ${localStorage.getItem('clb_token') || ''}`,
});

const emptyDraft: MetadataDraft = { titulo: '', tipo: 'Ley', numero: '' };

export default function NormativaEditPage(): JSX.Element {
  const [searchParams] = useSearchParams();
  const [normativas, setNormativas] = useState<Normativa[]>([]);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(searchParams.get('id') || '');
  const [draft, setDraft] = useState<MetadataDraft>(emptyDraft);
  const [versions, setVersions] = useState<NormativaVersion[]>([]);
  const [versionFile, setVersionFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('search', query.trim());
        const response = await fetch(`/api/normativa${params.size ? `?${params}` : ''}`, {
          headers: authHeaders(),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'No se pudieron cargar las normativas.');
        if (active) {
          const items = (result.data || []) as Normativa[];
          setNormativas(items);
          if (selectedId && !items.some((item) => item.id_normativa === selectedId)) {
            setSelectedId('');
            setDraft(emptyDraft);
          }
        }
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Error al cargar normativas.');
      } finally {
        if (active) setIsLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, selectedId]);

  const selected = normativas.find((item) => item.id_normativa === selectedId);

  useEffect(() => {
    if (!selected) {
      setDraft(emptyDraft);
      setVersions([]);
      return;
    }
    setDraft({ titulo: selected.titulo, tipo: selected.tipo, numero: selected.numero });
    let active = true;
    const loadVersions = async (): Promise<void> => {
      try {
        const response = await fetch(`/api/normativa/${selected.id_normativa}/versiones`, {
          headers: authHeaders(),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'No se pudo cargar el historial de versiones.');
        if (active) setVersions(Array.isArray(result.data) ? result.data as NormativaVersion[] : []);
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Error al cargar versiones.');
      }
    };
    void loadVersions();
    return () => {
      active = false;
    };
  }, [selectedId]);

  const handleDraftChange = (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>): void => {
    const { name, value } = event.target;
    setDraft((current) => ({ ...current, [name]: value }));
  };

  const handleSave = async (): Promise<void> => {
    if (!selected || !draft.titulo.trim() || !draft.numero.trim()) {
      setError('Completa el título y el número de la norma.');
      return;
    }
    setIsSaving(true);
    setError('');
    setSuccess('');
    try {
      const response = await fetch(`/api/normativa/${selected.id_normativa}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ ...draft, estado: 'ACTIVO' }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'No se pudo guardar la norma.');
      setNormativas((current) => current.map((item) =>
        item.id_normativa === selected.id_normativa ? { ...item, ...result.data, estado_vigencia: 'ACTIVO' } : item
      ));
      setSuccess('Cambios guardados. La norma quedó marcada como activa.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo guardar la norma.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddVersion = async (): Promise<void> => {
    if (!selected || !versionFile) {
      setError('Selecciona el PDF de la nueva versión.');
      return;
    }
    if (versionFile.type !== 'application/pdf' && !versionFile.name.toLowerCase().endsWith('.pdf')) {
      setError('Formato de archivo no válido. Solo se permiten archivos PDF.');
      return;
    }
    if (versionFile.size > 20 * 1024 * 1024) {
      setError('El archivo excede el tamaño máximo permitido de 20 MB.');
      return;
    }
    setIsSaving(true);
    setError('');
    setSuccess('');
    try {
      const formData = new FormData();
      formData.append('file', versionFile);
      const response = await fetch(`/api/normativa/${selected.id_normativa}/version`, {
        method: 'POST',
        headers: authHeaders(),
        body: formData,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'No se pudo subir el PDF.');
      setVersionFile(null);
      setSuccess('PDF subido a Storage y registrado en el historial de versiones.');
      const versionResponse = await fetch(`/api/normativa/${selected.id_normativa}/versiones`, {
        headers: authHeaders(),
      });
      const versionResult = await versionResponse.json();
      if (!versionResponse.ok) throw new Error(versionResult.message || 'El PDF se guardó, pero no se pudo actualizar el historial.');
      setVersions(Array.isArray(versionResult.data) ? versionResult.data as NormativaVersion[] : []);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo subir el PDF.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUseVersion = async (versionId: string): Promise<void> => {
    if (!selected || !window.confirm('¿Usar esta versión como documento fuente para las consultas?')) return;
    setIsSaving(true);
    setError('');
    setSuccess('');
    try {
      const response = await fetch(`/api/normativa/${selected.id_normativa}/versiones/${versionId}/actual`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'No se pudo seleccionar la versión.');
      const versionResponse = await fetch(`/api/normativa/${selected.id_normativa}/versiones`, {
        headers: authHeaders(),
      });
      const versionResult = await versionResponse.json();
      if (!versionResponse.ok) throw new Error(versionResult.message || 'No se pudo actualizar el historial.');
      setVersions(Array.isArray(versionResult.data) ? versionResult.data as NormativaVersion[] : []);
      setSuccess('Versión seleccionada. Procesa la norma desde la tabla para actualizar las consultas.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo seleccionar la versión.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-[#1F4E34]">Modificar normativa</h1>
            <p className="mt-2 text-sm text-slate-600">Busca una ley o decreto, edita sus datos o carga una nueva versión en Storage.</p>
          </div>
        </div>

        {error && <div role="alert" className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        {success && <div role="status" className="mb-4 rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-800">{success}</div>}

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
          <label htmlFor="normativa-search" className="block text-sm font-semibold text-slate-700">Buscar normativa</label>
          <input
            id="normativa-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Título o número de ley/decreto"
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
          />
          <label htmlFor="normativa-select" className="mt-4 block text-sm font-semibold text-slate-700">Seleccionar norma</label>
          <select
            id="normativa-select"
            value={selectedId}
            onChange={(event) => setSelectedId(event.target.value)}
            className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
            disabled={isLoading}
          >
            <option value="">{isLoading ? 'Cargando...' : 'Elige una norma'}</option>
            {normativas.map((item) => (
              <option key={item.id_normativa} value={item.id_normativa}>{item.titulo} · {item.numero}</option>
            ))}
          </select>
        </section>

        {selected && (
          <div className="mt-6 grid gap-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
              <h2 className="text-lg font-bold text-[#1F4E34]">Datos de la normativa</h2>
              <p className="mt-1 text-sm text-slate-600">Al guardar los cambios, la norma queda marcada como activa. La fecha y la fuente registradas se conservan.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Título
                  <input name="titulo" value={draft.titulo} onChange={handleDraftChange} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Tipo
                  <select name="tipo" value={draft.tipo} onChange={handleDraftChange} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2">
                    <option>Ley</option>
                    <option>Decreto Supremo</option>
                    <option>Resolución Ministerial</option>
                    <option>Código</option>
                    <option>Decreto Ley</option>
                    <option>Jurisprudencia</option>
                    <option>Instructivo</option>
                  </select>
                </label>
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Número o referencia
                  <input name="numero" value={draft.numero} onChange={handleDraftChange} className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
              </div>
              <button type="button" onClick={handleSave} disabled={isSaving} className="btn-primary mt-5 text-sm disabled:opacity-60">
                {isSaving ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
              <h2 className="text-lg font-bold text-[#1F4E34]">Subir otra versión del PDF</h2>
              <p className="mt-1 text-sm text-slate-600">El archivo se almacena en Storage como una nueva versión; las versiones anteriores se conservan.</p>
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <input type="file" accept="application/pdf,.pdf" onChange={(event) => setVersionFile(event.target.files?.[0] || null)} className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <button type="button" onClick={handleAddVersion} disabled={isSaving || !versionFile} className="btn-primary whitespace-nowrap text-sm disabled:opacity-60">
                  {isSaving ? 'Subiendo...' : 'Subir PDF a Storage'}
                </button>
              </div>
              <h3 className="mt-6 text-sm font-semibold text-slate-800">Historial de versiones</h3>
              {versions.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No hay versiones registradas.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100">
                  {versions.map((version) => (
                    <li key={version.id_version} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                      <span className="font-medium text-slate-800">
                        Versión {version.numero_version}
                        {version.es_version_actual ? ' · fuente actual' : ''}
                        {' · '}
                        {version.estado_procesamiento}
                      </span>
                      {!version.es_version_actual && (
                        <button type="button" onClick={() => handleUseVersion(version.id_version)} disabled={isSaving} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
                          Usar como fuente
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
