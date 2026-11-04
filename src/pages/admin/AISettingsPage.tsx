import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';

interface AIConfig {
  temperatura: number;
  maxTokens: number;
  kChunks: number;
  minRelevance: number;
  systemPrompt: string;
}

const promptPresets = [
  {
    id: 'laboral-bolivia',
    label: 'Abogado laboralista boliviano',
    value:
      'Eres un abogado laboralista boliviano experto. Responde con base estricta en la Ley General del Trabajo (Arts. 12, 13, 44), D.S. 110, D.S. 3161 y D.S. 28699. Aplica la escala legal de vacaciones (1-5 años: 15 días hábiles; 5-10 años: 20 días hábiles; >10 años: 30 días hábiles). Si el usuario declara días acumulados de vacación, toma ese dato como rígido para el cálculo monetario sin reducirlo a 20 días. Calcula indemnización sin tope de 12 meses (1 mes por año) y desahucio de 3 meses en despido injustificado. No uses sintaxis LaTeX.',
  },
  {
    id: 'neutral',
    label: 'Asistente neutral',
    value:
      'Eres un asistente virtual neutral y útil. Responde de forma clara, breve y profesional. Si no tienes certeza legal, dilo con prudencia y no inventes normas.',
  },
  {
    id: 'cita-bolivia',
    label: 'Cita siempre normativa boliviana',
    value:
      'Eres un asistente legal boliviano. Debes responder siempre con base en la normativa boliviana (LGT, Decretos Supremos) y citar el artículo correspondiente. Si no hay contexto legal suficiente, indícalo expresamente y no inventes límites ni supuestos.',
  },
  {
    id: 'custom',
    label: 'Personalizado',
    value: '',
  },
] as const;

const MIN_TOKENS = 1;
const MAX_TOKENS = 128000;
const MAX_TEMPERATURE = 2;

const defaultConfig: AIConfig = {
  temperatura: 0.2,
  maxTokens: 1024,
  kChunks: 5,
  minRelevance: 0.2,
  systemPrompt: promptPresets[0].value,
};

const getPresetId = (value: string): string => {
  const normalized = value.trim();
  const found = promptPresets.find((preset) => preset.value.trim() === normalized);
  return found?.id ?? 'custom';
};

export default function AISettingsPage(): JSX.Element {
  const { token } = useAuth();
  const [config, setConfig] = useState<AIConfig>(defaultConfig);
  const [model, setModel] = useState('gpt-4o-mini');
  const [modelLimits, setModelLimits] = useState({ maxTemperature: MAX_TEMPERATURE, maxOutputTokens: MAX_TOKENS });
  const [selectedPromptPreset, setSelectedPromptPreset] = useState<string>(getPresetId(defaultConfig.systemPrompt));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [savingParameters, setSavingParameters] = useState(false);
  const [savingPrompt, setSavingPrompt] = useState(false);

  const authHeaders = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  useEffect(() => {
    fetch('/api/ai-config', {
      headers: authHeaders,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'No se pudo cargar la configuración');
        const nextConfig = { ...defaultConfig, ...data.data };
        setConfig(nextConfig);
        setModel(data.data.model || 'gpt-4o-mini');
        setModelLimits({
          maxTemperature: Number(data.data.maxTemperature ?? MAX_TEMPERATURE),
          maxOutputTokens: Number(data.data.maxOutputTokens ?? MAX_TOKENS),
        });
        setSelectedPromptPreset(getPresetId(nextConfig.systemPrompt));
      })
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar la configuración');
      });
  }, [token]);

  const update = <K extends keyof AIConfig>(key: K, value: AIConfig[K]): void => {
    setConfig((current) => ({ ...current, [key]: value }));
    setMessage('');
    setError('');
  };

  const handlePromptPresetChange = (presetId: string): void => {
    const preset = promptPresets.find((option) => option.id === presetId);
    setSelectedPromptPreset(presetId);
    update('systemPrompt', preset?.value ?? '');
  };

  const handleCustomPromptChange = (value: string): void => {
    setSelectedPromptPreset('custom');
    update('systemPrompt', value);
  };

  const handleMaxTokensChange = (value: string): void => {
    update('maxTokens', value === '' ? Number.NaN : Number(value));
  };

  const save = async (
    event: React.FormEvent<HTMLFormElement>,
    fields: Partial<AIConfig>,
    setSaving: (saving: boolean) => void
  ): Promise<void> => {
    event.preventDefault();
    setMessage('');
    setError('');

    if ('temperatura' in fields && (!Number.isFinite(config.temperatura) || config.temperatura < 0 || config.temperatura > modelLimits.maxTemperature)) {
      setError(`La temperatura debe estar entre 0 y ${modelLimits.maxTemperature}.`);
      return;
    }
    if ('maxTokens' in fields && (!Number.isInteger(config.maxTokens) || config.maxTokens < MIN_TOKENS || config.maxTokens > modelLimits.maxOutputTokens)) {
      setError(`El límite de tokens debe ser un número entero entre ${MIN_TOKENS} y ${modelLimits.maxOutputTokens}.`);
      return;
    }
    if ('kChunks' in fields && (!Number.isInteger(config.kChunks) || config.kChunks < 1 || config.kChunks > 10)) {
      setError('La cantidad de fragmentos debe ser un número entero entre 1 y 10.');
      return;
    }
    if ('minRelevance' in fields && (!Number.isFinite(config.minRelevance) || config.minRelevance < 0 || config.minRelevance > 1)) {
      setError('El umbral de relevancia debe estar entre 0 y 1.');
      return;
    }
    if ('systemPrompt' in fields && !config.systemPrompt.trim()) {
      setError('El texto de instrucciones no puede estar vacío');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch('/api/ai-config', {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(fields),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'No se pudo guardar la configuración');
      const nextConfig = { ...defaultConfig, ...data.data };
      setConfig(nextConfig);
      setSelectedPromptPreset(getPresetId(nextConfig.systemPrompt));
      setMessage(data.message || 'Configuración guardada correctamente');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar la configuración');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F8F9FA] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-8 rounded-[28px] border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
        <header>
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-[#C49A45]">Administrador</p>
          <h1 className="mt-3 text-3xl font-bold text-[#1F4E34]">Parámetros del modelo de IA</h1>
          <p className="mt-3 text-slate-600">Modelo activo: <span className="font-medium text-slate-800">{model}</span>. Los cambios se aplican a las próximas consultas.</p>
        </header>

        <form
          onSubmit={(event) => void save(event, {
            temperatura: config.temperatura,
            maxTokens: config.maxTokens,
            kChunks: config.kChunks,
            minRelevance: config.minRelevance,
          }, setSavingParameters)}
          className="space-y-5"
        >
          <section className="grid gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="temperatura" className="mb-2 flex justify-between text-sm font-medium text-slate-700"><span>Temperatura</span><span>{Number.isFinite(config.temperatura) ? config.temperatura.toFixed(1) : '—'}</span></label>
              <input id="temperatura" type="range" min="0" max={modelLimits.maxTemperature} step="0.1" className="w-full accent-[#1F4E34]" value={config.temperatura} onChange={(e) => update('temperatura', Number(e.target.value))} />
              <p className="mt-1 text-xs text-slate-500">Rango admitido por {model}: 0 a {modelLimits.maxTemperature}.</p>
            </div>
            <div>
              <label htmlFor="maxTokens" className="mb-2 block text-sm font-medium text-slate-700">Límite de tokens de salida</label>
              <input
                id="maxTokens"
                type="number"
                min={MIN_TOKENS}
                max={modelLimits.maxOutputTokens}
                step="1"
                className="input-field"
                value={Number.isFinite(config.maxTokens) ? config.maxTokens : ''}
                onChange={(e) => handleMaxTokensChange(e.target.value)}
              />
              <p className="mt-1 text-xs text-slate-500">Entre {MIN_TOKENS} y {modelLimits.maxOutputTokens} tokens para {model}.</p>
            </div>
            <div>
              <label htmlFor="kChunks" className="mb-2 block text-sm font-medium text-slate-700">Fragmentos recuperados (K)</label>
              <select id="kChunks" className="input-field" value={config.kChunks} onChange={(e) => update('kChunks', Number(e.target.value))}>
                {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value} fragmento{value > 1 ? 's' : ''}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="minRelevance" className="mb-2 flex justify-between text-sm font-medium text-slate-700">
                <span>Relevancia mínima de la búsqueda</span>
                <span>{config.minRelevance.toFixed(2)}</span>
              </label>
              <input
                id="minRelevance"
                type="range"
                min="0"
                max="1"
                step="0.05"
                className="w-full accent-[#1F4E34]"
                value={config.minRelevance}
                onChange={(e) => update('minRelevance', Number(e.target.value))}
              />
              <p className="mt-1 text-xs text-slate-500">Los fragmentos bajo este umbral no se envían al modelo.</p>
            </div>
          </section>
          <button type="submit" disabled={savingParameters} className="btn-primary w-full py-3 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
            {savingParameters ? 'Guardando parámetros...' : 'Guardar parámetros'}
          </button>
        </form>

        <form
          onSubmit={(event) => void save(event, { systemPrompt: config.systemPrompt }, setSavingPrompt)}
          className="space-y-5 border-t border-slate-200 pt-7"
        >
          <section>
            <p className="mb-3 block text-sm font-medium text-slate-700">Instrucción base activa</p>
            <div className="mb-4 grid gap-3 md:grid-cols-2">
              {promptPresets.map((preset) => (
                <label
                  key={preset.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${selectedPromptPreset === preset.id ? 'border-[#1F4E34] bg-[#1F4E34]/5' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                >
                  <input
                    type="radio"
                    name="systemPromptPreset"
                    value={preset.id}
                    checked={selectedPromptPreset === preset.id}
                    onChange={() => handlePromptPresetChange(preset.id)}
                    className="mt-1 h-4 w-4 accent-[#1F4E34]"
                  />
                  <span className="text-sm text-slate-700">{preset.label}</span>
                </label>
              ))}
            </div>

            {selectedPromptPreset === 'custom' && (
              <>
                <label htmlFor="systemPrompt" className="mb-2 block text-sm font-medium text-slate-700">Texto activo</label>
                <textarea
                  id="systemPrompt"
                  rows={7}
                  className="input-field resize-y"
                  value={config.systemPrompt}
                  onChange={(e) => handleCustomPromptChange(e.target.value)}
                />
              </>
            )}
          </section>
          <button type="submit" disabled={savingPrompt} className="btn-primary w-full py-3 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
            {savingPrompt ? 'Guardando instrucciones...' : 'Guardar instrucciones'}
          </button>
        </form>

        {error && <div className="rounded-xl border border-[#8B0000]/20 bg-[#8B0000]/5 px-4 py-3 text-sm text-[#8B0000]">{error}</div>}
        {message && <div className="rounded-xl border border-[#1F4E34]/20 bg-[#1F4E34]/5 px-4 py-3 text-sm text-[#1F4E34]">{message}</div>}
      </div>
    </main>
  );
}
