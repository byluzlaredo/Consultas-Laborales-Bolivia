import type { Request, Response } from 'express';
import { Pool } from 'pg';
import { LEGAL_SYSTEM_PROMPT } from '../config/legalSystemPrompt';

const pool = new Pool({
  connectionString: process.env.DATABASE_SISTEMA_URL || 'postgresql://postgres:postgres@127.0.0.1:55432/db_sistema',
});

const defaults = {
  temperatura: 0.2,
  maxTokens: 1024,
  kChunks: 5,
  minRelevance: 0.2,
  systemPrompt: LEGAL_SYSTEM_PROMPT,
};

const MIN_OUTPUT_TOKENS = 256;
const MAX_MIN_RELEVANCE = 0.45;

export const getModelMaxOutputTokens = (model: string): number =>
  model === 'gpt-6-luna' ? 128000 : 16384;

export const validateModelParameters = (
  temperature: unknown,
  maxTokens: unknown,
  maxOutputTokens = 128000
): boolean => {
  const numericTemperature = parseFiniteNumber(temperature);
  const numericMaxTokens = parseFiniteNumber(maxTokens);

  if (numericTemperature === null || numericMaxTokens === null) {
    return false;
  }

  return numericTemperature >= 0 && numericTemperature <= 2
    && Math.round(numericTemperature * 10) === numericTemperature * 10
    && Number.isInteger(numericMaxTokens)
    && numericMaxTokens >= MIN_OUTPUT_TOKENS
    && numericMaxTokens <= maxOutputTokens;
};

export const validateSystemPrompt = (value: unknown): boolean => {
  return typeof value === 'string' && value.trim().length > 0;
};

export const validateKChunks = (value: unknown): boolean => {
  const numericValue = parseFiniteNumber(value);
  return numericValue !== null && Number.isInteger(numericValue) && numericValue >= 1 && numericValue <= 10;
};

export const validateMinRelevance = (value: unknown): boolean => {
  const numericValue = parseFiniteNumber(value);
  return numericValue !== null && numericValue >= 0 && numericValue <= MAX_MIN_RELEVANCE
    && Math.round(numericValue * 100) === numericValue * 100;
};

const parseFiniteNumber = (value: unknown): number | null => {
  if ((typeof value !== 'number' && typeof value !== 'string') || (typeof value === 'string' && !value.trim())) {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const toConfig = (row: Record<string, unknown> | undefined) => ({
  temperatura: Number(row?.temperatura ?? defaults.temperatura),
  maxTokens: Number(row?.max_tokens ?? defaults.maxTokens),
  kChunks: Number(row?.k_chunks ?? defaults.kChunks),
  minRelevance: Math.max(0, Math.min(Number(row?.min_relevance ?? defaults.minRelevance), MAX_MIN_RELEVANCE)),
  systemPrompt: typeof row?.system_prompt === 'string' && row.system_prompt.trim()
    ? row.system_prompt
    : defaults.systemPrompt,
});

export const getAIConfig = async (_req: Request, res: Response): Promise<void> => {
  try {
    const result = await pool.query('SELECT * FROM configuracion_sistema WHERE id_configuracion = 1');
    res.json({
      success: true,
      data: {
        ...toConfig(result.rows[0]),
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        maxTemperature: 2,
        maxOutputTokens: getModelMaxOutputTokens(process.env.OPENAI_MODEL || 'gpt-4o-mini'),
      },
    });
  } catch (error) {
    console.error('getAIConfig error', error);
    res.status(500).json({ success: false, message: 'No se pudo cargar la configuración del modelo.' });
  }
};

export const saveAIConfig = async (req: Request, res: Response): Promise<void> => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    res.status(400).json({ success: false, message: 'La configuración enviada no es válida.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const hasTemperature = Object.prototype.hasOwnProperty.call(body, 'temperatura');
  const hasMaxTokens = Object.prototype.hasOwnProperty.call(body, 'maxTokens');
  const hasKChunks = Object.prototype.hasOwnProperty.call(body, 'kChunks');
  const hasMinRelevance = Object.prototype.hasOwnProperty.call(body, 'minRelevance');
  const hasSystemPrompt = Object.prototype.hasOwnProperty.call(body, 'systemPrompt');
  const isModelUpdate = hasTemperature || hasMaxTokens || hasKChunks || hasMinRelevance;
  const hasUpdate = isModelUpdate || hasSystemPrompt;

  if (!hasUpdate) {
    res.status(400).json({ success: false, message: 'No se recibieron cambios para guardar.' });
    return;
  }

  try {
    const currentResult = await pool.query('SELECT * FROM configuracion_sistema WHERE id_configuracion = 1');
    const current = toConfig(currentResult.rows[0]);

    const temperatura = hasTemperature ? body.temperatura : current.temperatura;
    const maxTokens = hasMaxTokens ? body.maxTokens : current.maxTokens;
    const kChunks = hasKChunks ? body.kChunks : current.kChunks;
    const minRelevance = hasMinRelevance ? body.minRelevance : current.minRelevance;
    const systemPrompt = hasSystemPrompt ? body.systemPrompt : current.systemPrompt;

    if (isModelUpdate && !validateModelParameters(
      temperatura,
      maxTokens,
      getModelMaxOutputTokens(process.env.OPENAI_MODEL || 'gpt-4o-mini')
    )) {
      res.status(400).json({ success: false, message: 'Los valores ingresados están fuera del rango permitido' });
      return;
    }

    if (hasKChunks && !validateKChunks(kChunks)) {
      res.status(400).json({ success: false, message: 'La cantidad de fragmentos debe ser un número entero entre 1 y 10.' });
      return;
    }

    if (hasMinRelevance && !validateMinRelevance(minRelevance)) {
      res.status(400).json({ success: false, message: `El umbral de relevancia debe estar entre 0 y ${MAX_MIN_RELEVANCE}.` });
      return;
    }

    if (hasSystemPrompt && !validateSystemPrompt(systemPrompt)) {
      res.status(400).json({ success: false, message: 'El texto de instrucciones no puede estar vacío' });
      return;
    }

    const values: unknown[] = [];
    const assignments: string[] = [];
    const addAssignment = (column: string, value: unknown): void => {
      values.push(value);
      assignments.push(`${column} = $${values.length}`);
    };

    if (hasTemperature) addAssignment('temperatura', Number(temperatura));
    if (hasMaxTokens) addAssignment('max_tokens', Number(maxTokens));
    if (hasKChunks) addAssignment('k_chunks', Number(kChunks));
    if (hasMinRelevance) addAssignment('min_relevance', Number(minRelevance));
    if (hasSystemPrompt) addAssignment('system_prompt', String(systemPrompt).trim());
    assignments.push('fecha_actualizacion = CURRENT_TIMESTAMP');

    await pool.query(
      `INSERT INTO configuracion_sistema (id_configuracion, system_prompt)
       VALUES (1, $1)
       ON CONFLICT (id_configuracion) DO NOTHING`,
      [defaults.systemPrompt]
    );

    const result = await pool.query(
      `UPDATE configuracion_sistema
       SET ${assignments.join(', ')}
       WHERE id_configuracion = 1
       RETURNING *`,
      values
    );

    const message = hasSystemPrompt && !isModelUpdate
      ? 'Instrucciones del asistente guardadas con éxito'
      : 'Parámetros del modelo actualizados correctamente';

    res.json({ success: true, message, data: toConfig(result.rows[0]) });
  } catch (error) {
    console.error('saveAIConfig error', error);
    res.status(500).json({ success: false, message: 'No se pudo guardar la configuración del modelo.' });
  }
};
