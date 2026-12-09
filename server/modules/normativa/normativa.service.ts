import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { v4 as uuidv4 } from 'uuid';
import pdfParse from 'pdf-parse';
import { getClient, queryDb, queryDbSingle } from '../../database/index.js';
import { SupabaseStorageService } from './supabaseStorage.service.js';
import type {
  UploadNormativaDto,
  UpdateNormativaDto,
  ChangeStatusDto,
  NormativaResponse,
  VersionResponse,
} from './normativa.dto.js';

interface NormativaDb {
  id_normativa: string;
  titulo: string;
  tipo: string;
  numero: string;
  fuente: string;
  fecha_publicacion: string | null;
  estado: string;
  estado_vigencia: string;
  estado_procesamiento: string;
  error_procesamiento: string | null;
  fecha_creacion: string;
  version_actual?: string | null;
  cantidad_versiones?: number;
}

interface VersionDb {
  id_version: string;
  id_normativa: string;
  numero_version: number;
  archivo_url: string;
  estado: string;
  fecha_version: string;
  fecha_creacion: string;
  estado_procesamiento?: string;
  es_version_actual?: boolean;
  id_version_anterior?: string | null;
  subido_por?: number | null;
}

interface DuplicateNormativaDb {
  id_normativa: string;
  titulo: string;
  tipo: string;
  numero: string;
}

export class DuplicateNormativaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DuplicateNormativaError';
  }
}

const findDuplicateNormativaQuery = `
  SELECT n.id_normativa, n.titulo, n.tipo, n.numero
  FROM normativa n
  LEFT JOIN documento_legal d ON d.id_normativa = n.id_normativa
  WHERE (
    LOWER(BTRIM(n.tipo)) = $1
    AND (
      ($2::text IS NOT NULL AND REGEXP_REPLACE(n.numero, '[^0-9]', '', 'g') = $2)
      OR ($2::text IS NULL AND LOWER(BTRIM(n.titulo)) = $3 AND LOWER(BTRIM(n.numero)) = $4)
    )
  ) OR d.contenido_sha256 = $5
  LIMIT 1`;

export class NormativaService {
  static readonly allowedTypes = [
    'Ley',
    'Decreto Supremo',
    'Resolución Ministerial',
    'Código',
    'Decreto Ley',
    'Jurisprudencia',
    'Instructivo',
  ];
  static readonly allowedLegalStatuses = ['ACTIVO', 'INACTIVO', 'DEROGADA', 'MODIFICADA'];

  private static isLegalStatus(value: string): value is ChangeStatusDto['estado'] {
    return this.allowedLegalStatuses.includes(value);
  }

  private static normalizeMetadataPart(value: string): string {
    return value.toLocaleLowerCase('es-BO')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .replace(/\s+/g, ' ');
  }

  static getNormativaDeduplicationKey(data: { titulo: string; tipo: string; numero: string }): string {
    const tipo = this.normalizeMetadataPart(data.tipo);
    const numero = this.normalizeMetadataPart(data.numero);
    const numericIdentifier = /^[\sNn°ºo#./-]*\d[\d\s./-]*$/i.test(data.numero)
      ? data.numero.match(/\d+/g)?.join('')
      : null;
    return numericIdentifier
      ? `${tipo}:numero:${numericIdentifier}`
      : `${tipo}:titulo:${this.normalizeMetadataPart(data.titulo)}:numero:${numero}`;
  }

  static validatePdfContent(file: Buffer): { valid: boolean; message?: string } {
    const pdfHeader = Buffer.from('%PDF-');
    const header = file.subarray(0, Math.min(file.length, 1024));
    if (header.indexOf(pdfHeader) === -1) {
      return {
        valid: false,
        message: 'Formato de archivo no válido. Solo se permiten archivos PDF',
      };
    }
    return { valid: true };
  }

  static normalizeStatus(status?: string): string {
    const value = `${status ?? ''}`.trim();
    if (!value) return 'PENDIENTE_PROCESAMIENTO';

    const upper = value.toUpperCase();
    if (upper === 'ACTIVO' || upper === 'VIGENTE') return 'ACTIVO';
    if (upper === 'INACTIVO' || upper === 'NO_VIGENTE' || upper === 'DESACTIVADO') return 'INACTIVO';
    if (upper.includes('PENDIENTE')) return 'PENDIENTE_PROCESAMIENTO';
    if (upper.includes('PROCESANDO')) return 'PROCESANDO';
    if (upper.includes('ERROR')) return 'ERROR';
    if (upper.includes('DEROGADA')) return 'DEROGADA';
    if (upper.includes('MODIFICADA')) return 'MODIFICADA';
    return upper;
  }

  static formatStatus(status?: string): string {
    const value = this.normalizeStatus(status);
    const map: Record<string, string> = {
      ACTIVO: 'ACTIVO',
      INACTIVO: 'INACTIVO',
      PENDIENTE_PROCESAMIENTO: 'Pendiente de Procesamiento',
      PROCESANDO: 'PROCESANDO',
      DEROGADA: 'DEROGADA',
      MODIFICADA: 'MODIFICADA',
      ERROR: 'ERROR',
    };
    return map[value] ?? value;
  }

  static getUpdateSuccessMessage(): string {
    return 'Estado normativo actualizado correctamente.';
  }

  static getUpdateErrorMessage(): string {
    return 'No se pudo actualizar el registro normativo seleccionado.';
  }

  static validateFile(file: { originalname?: string; mimetype?: string; size?: number }): { valid: boolean; message?: string } {
    const fileName = file.originalname ?? '';
    const isPdf = file.mimetype === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf');

    if (!isPdf) {
      return { valid: false, message: 'Formato de archivo no válido. Solo se permiten archivos PDF' };
    }

    if ((file.size ?? 0) > 20 * 1024 * 1024) {
      return { valid: false, message: 'El archivo excede el tamaño máximo permitido de 20 MB' };
    }

    return { valid: true };
  }

  static validateMetadata(data: Partial<UploadNormativaDto>): { valid: boolean; message?: string } {
    const missing: string[] = [];

    if (!String(data.titulo ?? '').trim()) missing.push('Título');
    if (!String(data.tipo ?? '').trim()) missing.push('Tipo');
    if (!String(data.numero ?? '').trim()) missing.push('Número');
    if (!String(data.fuente ?? '').trim()) missing.push('Fuente');
    if (!String(data.fecha_publicacion ?? '').trim()) missing.push('Fecha de Publicación');

    if (missing.length > 0) {
      return { valid: false, message: `Faltan campos obligatorios: ${missing.join(', ')}` };
    }

    if (!this.allowedTypes.includes(String(data.tipo))) {
      return {
        valid: false,
        message: `Tipo de norma inválido. Debe ser uno de: ${this.allowedTypes.join(', ')}`,
      };
    }

    if (!this.isValidPublicationDate(String(data.fecha_publicacion))) {
      return { valid: false, message: 'Fecha de publicación inválida' };
    }

    return { valid: true };
  }

  private static isValidPublicationDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  private static async removeUploadedObject(objectPath: string): Promise<void> {
    try {
      await SupabaseStorageService.remove(objectPath);
    } catch (error) {
      console.error('No se pudo compensar la carga de Storage; requiere reconciliación:', {
        objectPath,
        error: error instanceof Error ? error.message : 'Error desconocido',
      });
      throw new Error(`La operación falló y el archivo requiere limpieza manual: ${objectPath}`);
    }
  }

  static async createNormativa(
    data: UploadNormativaDto,
    file: Buffer,
    uploadedBy?: number
  ): Promise<{ normativa: NormativaResponse; version: VersionResponse }> {
    const metadataValidation = this.validateMetadata(data);
    if (!metadataValidation.valid) {
      throw new Error(metadataValidation.message);
    }
    const fileValidation = this.validatePdfContent(file);
    if (!fileValidation.valid) throw new Error(fileValidation.message);

    const fileSha256 = createHash('sha256').update(file).digest('hex');
    const tipoKey = this.normalizeMetadataPart(data.tipo);
    const tituloKey = this.normalizeMetadataPart(data.titulo);
    const numeroKey = this.normalizeMetadataPart(data.numero);
    const isNumberedNormativa = /^[\sNn°ºo#./-]*\d[\d\s./-]*$/i.test(data.numero);
    const numeroDigits = isNumberedNormativa ? data.numero.match(/\d+/g)?.join('') ?? null : null;
    const duplicateParams = [tipoKey, numeroDigits, tituloKey, numeroKey, fileSha256];
    const existing = await queryDbSingle<DuplicateNormativaDb>(
      findDuplicateNormativaQuery,
      duplicateParams,
      true
    );
    if (existing) {
      throw new DuplicateNormativaError(
        `La normativa "${existing.titulo}" (${existing.tipo} ${existing.numero}) ya está registrada. Si deseas cargar una actualización, agrega una nueva versión.`
      );
    }

    const id_normativa = uuidv4();
    const id_version = uuidv4();
    const objectPath = `${id_normativa}/v1/${id_version}.pdf`;
    const client = await getClient(true);
    let uploaded = false;

    try {
      await SupabaseStorageService.upload(objectPath, file);
      uploaded = true;
      await client.query('BEGIN');
      const deduplicationKey = this.getNormativaDeduplicationKey(data);
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))', [
        tipoKey,
        deduplicationKey,
      ]);
      const duplicate = await client.query<DuplicateNormativaDb>(
        findDuplicateNormativaQuery,
        duplicateParams
      );
      if (duplicate.rowCount) {
        const existingNormativa = duplicate.rows[0];
        throw new DuplicateNormativaError(
          `La normativa "${existingNormativa.titulo}" (${existingNormativa.tipo} ${existingNormativa.numero}) ya está registrada. Si deseas cargar una actualización, agrega una nueva versión.`
        );
      }

      await client.query(
        `INSERT INTO normativa
           (id_normativa, titulo, tipo, numero, fuente, fecha_publicacion, estado,
            estado_vigencia, estado_procesamiento, actualizado_por)
         VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVO', 'ACTIVO', 'PENDIENTE', $7)`,
        [
          id_normativa,
          data.titulo.trim(),
          data.tipo,
          data.numero.trim(),
          data.fuente.trim(),
          data.fecha_publicacion,
          uploadedBy ?? null,
        ]
      );
      await client.query(
        `INSERT INTO documento_legal
           (id_documento, id_normativa, nombre, url_fuente, version, total_paginas,
            storage_bucket, storage_path, contenido_sha256, es_version_actual, estado_procesamiento, subido_por)
         VALUES ($1, $2, $3, $4, '1', NULL, $5, $6, $7, TRUE, 'PENDIENTE', $8)`,
        [
          id_version,
          id_normativa,
          `${data.titulo.trim()}_v1.pdf`,
          `supabase://${SupabaseStorageService.bucket}/${objectPath}`,
          SupabaseStorageService.bucket,
          objectPath,
          fileSha256,
          uploadedBy ?? null,
        ]
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (uploaded) await this.removeUploadedObject(objectPath).catch((cleanupError) => {
        console.error(cleanupError);
      });
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new DuplicateNormativaError('Este mismo archivo normativo ya fue cargado anteriormente.');
      }
      throw error;
    } finally {
      client.release();
    }

    return {
      normativa: {
        id_normativa,
        titulo: data.titulo.trim(),
        tipo: data.tipo,
        numero: data.numero.trim(),
        fuente: data.fuente.trim(),
        fecha_publicacion: data.fecha_publicacion,
        estado: 'ACTIVO',
        estado_vigencia: 'ACTIVO',
        estado_procesamiento: 'PENDIENTE',
        error_procesamiento: null,
        fecha_creacion: new Date().toISOString(),
        version: 1,
        activa: true,
      },
      version: {
        id_version,
        id_normativa,
        numero_version: 1,
        archivo_url: `supabase://${SupabaseStorageService.bucket}/${objectPath}`,
        estado: 'PENDIENTE',
        fecha_version: new Date().toISOString(),
        fecha_creacion: new Date().toISOString(),
        estado_procesamiento: 'PENDIENTE',
        es_version_actual: true,
        id_version_anterior: null,
        subido_por: uploadedBy ?? null,
      },
    };
  }

  static async addVersion(
    id_normativa: string,
    file: Buffer,
    uploadedBy?: number,
    metadata?: Partial<UploadNormativaDto>
  ): Promise<NormativaResponse> {
    if (!this.validatePdfContent(file).valid) {
      throw new Error('Formato de archivo no válido. Solo se permiten archivos PDF');
    }
    if (metadata && Object.keys(metadata).length > 0) {
      const current = await this.getNormativaById(id_normativa);
      const metadataValidation = this.validateMetadata({
        titulo: metadata.titulo ?? current.titulo,
        tipo: metadata.tipo ?? current.tipo as UploadNormativaDto['tipo'],
        numero: metadata.numero ?? current.numero,
        fuente: metadata.fuente ?? current.fuente,
        fecha_publicacion: metadata.fecha_publicacion ?? current.fecha_publicacion ?? '',
      });
      if (!metadataValidation.valid) throw new Error(metadataValidation.message);
    }

    const fileSha256 = createHash('sha256').update(file).digest('hex');
    const id_documento = uuidv4();
    const client = await getClient(true);
    let objectPath = '';
    let uploaded = false;

    try {
      await client.query('BEGIN');
      const normativaResult = await client.query<NormativaDb>(
        'SELECT * FROM normativa WHERE id_normativa = $1 FOR UPDATE',
        [id_normativa]
      );
      const normativa = normativaResult.rows[0];
      if (!normativa) throw new Error('Normativa no encontrada');

      const duplicateFile = await client.query<{ id_documento: string }>(
        'SELECT id_documento FROM documento_legal WHERE contenido_sha256 = $1 LIMIT 1',
        [fileSha256]
      );
      if (duplicateFile.rowCount) {
        throw new DuplicateNormativaError('Este mismo archivo ya está registrado. Para corregir metadatos, edita la normativa existente.');
      }

      const versionResult = await client.query<{ next_version: number; previous_id: string | null }>(
        `SELECT COALESCE(MAX(CASE WHEN version ~ '^[0-9]+$' THEN version::INTEGER ELSE 0 END), 0) + 1 AS next_version,
                (SELECT id_documento FROM documento_legal
                 WHERE id_normativa = $1
                 ORDER BY CASE WHEN version ~ '^[0-9]+$' THEN version::INTEGER ELSE 0 END DESC,
                          fecha_creacion DESC NULLS LAST
                 LIMIT 1) AS previous_id
         FROM documento_legal WHERE id_normativa = $1`,
        [id_normativa]
      );
      const { next_version: versionNumber, previous_id: previousId } = versionResult.rows[0];
      objectPath = `${id_normativa}/v${versionNumber}/${id_documento}.pdf`;

      await SupabaseStorageService.upload(objectPath, file);
      uploaded = true;
      await client.query(
        `INSERT INTO documento_legal
           (id_documento, id_normativa, nombre, url_fuente, version, total_paginas,
            storage_bucket, storage_path, contenido_sha256, id_version_anterior, es_version_actual,
            estado_procesamiento, subido_por)
         VALUES ($1, $2, $3, $4, $5, NULL, $6, $7, $8, $9, FALSE, 'PENDIENTE', $10)`,
        [
          id_documento,
          id_normativa,
          `version_${versionNumber}.pdf`,
          `supabase://${SupabaseStorageService.bucket}/${objectPath}`,
          String(versionNumber),
          SupabaseStorageService.bucket,
          objectPath,
          fileSha256,
          previousId,
          uploadedBy ?? null,
        ]
      );
      if (metadata && Object.keys(metadata).length > 0) {
        await client.query(
          `UPDATE normativa
           SET titulo = $2, tipo = $3, numero = $4, fuente = $5, fecha_publicacion = $6,
               actualizado_por = $7
           WHERE id_normativa = $1`,
          [
            id_normativa,
            (metadata.titulo ?? normativa.titulo).trim(),
            metadata.tipo ?? normativa.tipo,
            (metadata.numero ?? normativa.numero).trim(),
            (metadata.fuente ?? normativa.fuente).trim(),
            metadata.fecha_publicacion ?? normativa.fecha_publicacion,
            uploadedBy ?? null,
          ]
        );
      }
      if (normativa.estado_vigencia !== 'ACTIVO') {
        await client.query(
          `UPDATE normativa
           SET estado = 'ACTIVO', estado_vigencia = 'ACTIVO', actualizado_por = $2
           WHERE id_normativa = $1`,
          [id_normativa, uploadedBy ?? null]
        );
        await client.query(
          `INSERT INTO normativa_estado_historial
             (id_normativa, estado_anterior, estado_nuevo, actualizado_por)
           VALUES ($1, $2, 'ACTIVO', $3)`,
          [id_normativa, normativa.estado_vigencia, uploadedBy ?? null]
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      if (uploaded && objectPath) await this.removeUploadedObject(objectPath).catch((cleanupError) => {
        console.error(cleanupError);
      });
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === '23505'
      ) {
        throw new DuplicateNormativaError('Este mismo archivo ya está registrado.');
      }
      throw error;
    } finally {
      client.release();
    }

    return this.getNormativaById(id_normativa);
  }

  private static toNormativaResponse(normativa: NormativaDb): NormativaResponse {
    const legalStatus = normativa.estado_vigencia || normativa.estado;
    return {
      id_normativa: normativa.id_normativa,
      titulo: normativa.titulo,
      tipo: normativa.tipo,
      numero: normativa.numero,
      fuente: normativa.fuente,
      fecha_publicacion: normativa.fecha_publicacion,
      estado: legalStatus,
      estado_vigencia: legalStatus,
      estado_procesamiento: normativa.estado_procesamiento || 'PENDIENTE',
      error_procesamiento: normativa.error_procesamiento ?? null,
      fecha_creacion: normativa.fecha_creacion,
      version: Number.parseInt(normativa.version_actual || '1', 10) || 1,
      cantidad_versiones: Number(normativa.cantidad_versiones || 0),
      activa: legalStatus === 'ACTIVO',
    };
  }

  static async getNormativas(filters: {
    search?: string;
    titulo?: string;
    tipo?: string;
    numero?: string;
    fuente?: string;
    estado?: string;
    estado_procesamiento?: string;
    fecha_desde?: string;
    fecha_hasta?: string;
  } = {}): Promise<NormativaResponse[]> {
    if (filters.fecha_desde && !this.isValidPublicationDate(filters.fecha_desde)) {
      throw new Error('Fecha inicial de búsqueda inválida');
    }
    if (filters.fecha_hasta && !this.isValidPublicationDate(filters.fecha_hasta)) {
      throw new Error('Fecha final de búsqueda inválida');
    }
    if (filters.fecha_desde && filters.fecha_hasta && filters.fecha_desde > filters.fecha_hasta) {
      throw new Error('El rango de fechas de búsqueda no es válido');
    }

    const conditions: string[] = [];
    const values: string[] = [];
    const addLikeFilter = (column: string, value?: string): void => {
      if (!value?.trim()) return;
      values.push(`%${value.trim()}%`);
      conditions.push(`${column} ILIKE $${values.length}`);
    };

    addLikeFilter('n.titulo', filters.titulo);
    addLikeFilter('n.numero', filters.numero);
    addLikeFilter('n.fuente', filters.fuente);
    if (filters.search?.trim()) {
      values.push(`%${filters.search.trim()}%`);
      const parameter = `$${values.length}`;
      conditions.push(`(n.titulo ILIKE ${parameter} OR n.tipo ILIKE ${parameter} OR n.numero ILIKE ${parameter} OR n.fuente ILIKE ${parameter})`);
    }
    if (filters.tipo?.trim()) {
      values.push(filters.tipo.trim());
      conditions.push(`n.tipo = $${values.length}`);
    }
    if (filters.estado?.trim()) {
      values.push(this.normalizeStatus(filters.estado));
      conditions.push(`n.estado_vigencia = $${values.length}`);
    }
    if (filters.estado_procesamiento?.trim()) {
      values.push(filters.estado_procesamiento.trim().toUpperCase());
      conditions.push(`n.estado_procesamiento = $${values.length}`);
    }
    if (filters.fecha_desde) {
      values.push(filters.fecha_desde);
      conditions.push(`n.fecha_publicacion >= $${values.length}::date`);
    }
    if (filters.fecha_hasta) {
      values.push(filters.fecha_hasta);
      conditions.push(`n.fecha_publicacion <= $${values.length}::date`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const normativas = await queryDb<NormativaDb>(
      `SELECT n.*,
              current_version.version AS version_actual,
              (SELECT COUNT(*)::INTEGER FROM documento_legal versions
               WHERE versions.id_normativa = n.id_normativa) AS cantidad_versiones
       FROM normativa n
       LEFT JOIN LATERAL (
         SELECT version FROM documento_legal
         WHERE id_normativa = n.id_normativa AND es_version_actual = TRUE
         ORDER BY fecha_creacion DESC NULLS LAST LIMIT 1
       ) current_version ON TRUE
       ${where}
       ORDER BY n.fecha_creacion DESC`,
      values,
      true
    );
    return normativas.map((normativa) => this.toNormativaResponse(normativa));
  }

  static async getNormativaById(id: string): Promise<NormativaResponse> {
    const normativa = await queryDbSingle<NormativaDb>(
      `SELECT n.*,
              current_version.version AS version_actual,
              (SELECT COUNT(*)::INTEGER FROM documento_legal versions
               WHERE versions.id_normativa = n.id_normativa) AS cantidad_versiones
       FROM normativa n
       LEFT JOIN LATERAL (
         SELECT version FROM documento_legal
         WHERE id_normativa = n.id_normativa AND es_version_actual = TRUE
         ORDER BY fecha_creacion DESC NULLS LAST LIMIT 1
       ) current_version ON TRUE
       WHERE n.id_normativa = $1`,
      [id],
      true
    );
    if (!normativa) throw new Error('Normativa no encontrada');
    return this.toNormativaResponse(normativa);
  }

  static async updateNormativa(
    id: string,
    data: UpdateNormativaDto,
    updatedBy?: number
  ): Promise<NormativaResponse> {
    const client = await getClient(true);
    try {
      await client.query('BEGIN');
      const currentResult = await client.query<{ estado_vigencia: string }>(
        'SELECT estado_vigencia FROM normativa WHERE id_normativa = $1 FOR UPDATE',
        [id]
      );
      const current = currentResult.rows[0];
      if (!current) throw new Error('No se pudo actualizar la normativa');

      const updates: string[] = [];
      const values: unknown[] = [];
      const addUpdate = (column: string, value: unknown): void => {
        values.push(value);
        updates.push(`${column} = $${values.length}`);
      };
      if (data.titulo !== undefined) {
        if (!data.titulo.trim()) throw new Error('El título es obligatorio');
        addUpdate('titulo', data.titulo.trim());
      }
      if (data.tipo !== undefined) {
        if (!this.allowedTypes.includes(data.tipo)) throw new Error('Tipo de norma inválido');
        addUpdate('tipo', data.tipo);
      }
      if (data.numero !== undefined) {
        if (!data.numero.trim()) throw new Error('El número es obligatorio');
        addUpdate('numero', data.numero.trim());
      }
      if (data.fuente !== undefined) {
        if (!data.fuente.trim()) throw new Error('La fuente es obligatoria');
        addUpdate('fuente', data.fuente.trim());
      }
      if (data.fecha_publicacion !== undefined) {
        if (!this.isValidPublicationDate(data.fecha_publicacion)) throw new Error('Fecha de publicación inválida');
        addUpdate('fecha_publicacion', data.fecha_publicacion);
      }

      let nextStatus = current.estado_vigencia;
      if (data.estado !== undefined) {
        nextStatus = this.normalizeStatus(data.estado);
        if (!this.isLegalStatus(nextStatus)) {
          throw new Error('Estado de vigencia inválido');
        }
        addUpdate('estado_vigencia', nextStatus);
        addUpdate('estado', nextStatus);
      }
      if (updatedBy !== undefined) addUpdate('actualizado_por', updatedBy);
      if (updates.length > 0) {
        values.push(id);
        await client.query(
          `UPDATE normativa SET ${updates.join(', ')} WHERE id_normativa = $${values.length}`,
          values
        );
      }
      if (nextStatus !== current.estado_vigencia) {
        await client.query(
          `INSERT INTO normativa_estado_historial
             (id_normativa, estado_anterior, estado_nuevo, actualizado_por)
           VALUES ($1, $2, $3, $4)`,
          [id, current.estado_vigencia, nextStatus, updatedBy ?? null]
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
    return this.getNormativaById(id);
  }

  static async changeStatus(
    id: string,
    status: ChangeStatusDto,
    updatedBy?: number
  ): Promise<NormativaResponse> {
    const estado = this.normalizeStatus(status.estado);
    if (!this.isLegalStatus(estado)) {
      throw new Error('Estado de vigencia inválido');
    }
    return this.updateNormativa(id, { estado }, updatedBy);
  }

  static async getVersionHistory(id: string): Promise<VersionResponse[]> {
    const versions = await queryDb<VersionDb>(
      `SELECT id_documento AS id_version,
              id_normativa,
              COALESCE(NULLIF(version, '')::INTEGER, 1) AS numero_version,
              url_fuente AS archivo_url,
              estado_procesamiento AS estado,
              fecha_creacion AS fecha_version,
              fecha_creacion,
              estado_procesamiento,
              es_version_actual,
              id_version_anterior,
              subido_por
       FROM documento_legal
       WHERE id_normativa = $1
       ORDER BY CASE WHEN version ~ '^[0-9]+$' THEN version::INTEGER ELSE 0 END DESC,
                fecha_creacion DESC NULLS LAST`,
      [id],
      true
    );
    return versions.map((version) => ({
      id_version: version.id_version,
      id_normativa: version.id_normativa,
      numero_version: Number(version.numero_version),
      archivo_url: version.archivo_url,
      estado: version.estado,
      fecha_version: version.fecha_version,
      fecha_creacion: version.fecha_creacion,
      estado_procesamiento: version.estado_procesamiento,
      es_version_actual: version.es_version_actual,
      id_version_anterior: version.id_version_anterior,
      subido_por: version.subido_por,
    }));
  }

  static async getVersionSignedUrl(idNormativa: string, versionId: string): Promise<string> {
    const version = await queryDbSingle<{ storage_path: string | null; storage_bucket: string | null }>(
      `SELECT storage_path, storage_bucket
       FROM documento_legal WHERE id_normativa = $1 AND id_documento = $2`,
      [idNormativa, versionId],
      true
    );
    if (!version?.storage_path) throw new Error('El archivo de esta versión no está disponible en Storage.');
    if (version.storage_bucket !== SupabaseStorageService.bucket) {
      throw new Error('El archivo pertenece a un bucket Storage no configurado.');
    }
    return SupabaseStorageService.createSignedUrl(version.storage_path);
  }

  static async getCitationPdfFile(params: {
    idDocumento?: string;
    idNormativa?: string;
    normativa?: string;
    numero?: string;
  }): Promise<{ buffer: Buffer; fileName: string }> {
    const pdfDir = path.resolve('src/PDF');
    let doc: {
      id_documento: string;
      nombre: string | null;
      url_fuente: string | null;
      storage_path: string | null;
      storage_bucket: string | null;
      titulo: string;
    } | null = null;

    if (params.idDocumento) {
      doc = await queryDbSingle(
        `SELECT d.id_documento, d.nombre, d.url_fuente, d.storage_path, d.storage_bucket, n.titulo
         FROM documento_legal d
         JOIN normativa n ON n.id_normativa = d.id_normativa
         WHERE d.id_documento = $1 LIMIT 1`,
        [params.idDocumento],
        true
      );
    }

    if (!doc && params.idNormativa) {
      doc = await queryDbSingle(
        `SELECT d.id_documento, d.nombre, d.url_fuente, d.storage_path, d.storage_bucket, n.titulo
         FROM documento_legal d
         JOIN normativa n ON n.id_normativa = d.id_normativa
         WHERE d.id_normativa = $1 AND d.es_version_actual = TRUE
         ORDER BY d.fecha_creacion DESC NULLS LAST LIMIT 1`,
        [params.idNormativa],
        true
      );
    }

    if (!doc && (params.normativa || params.numero)) {
      doc = await queryDbSingle(
        `SELECT d.id_documento, d.nombre, d.url_fuente, d.storage_path, d.storage_bucket, n.titulo
         FROM documento_legal d
         JOIN normativa n ON n.id_normativa = d.id_normativa
         WHERE d.es_version_actual = TRUE
           AND (
             ($1::text <> '' AND LOWER(n.titulo) = LOWER($1))
             OR ($2::text <> '' AND LOWER(n.numero) = LOWER($2))
             OR ($1::text <> '' AND n.titulo ILIKE '%' || $1 || '%')
           )
         ORDER BY d.fecha_creacion DESC NULLS LAST LIMIT 1`,
        [params.normativa?.trim() || '', params.numero?.trim() || ''],
        true
      );
    }

    if (doc?.storage_path) {
      const buffer = await SupabaseStorageService.download(doc.storage_path);
      const safeName = (doc.nombre || `${doc.titulo}.pdf`).replace(/[^\w.\-]/g, '_');
      return { buffer, fileName: safeName.endsWith('.pdf') ? safeName : `${safeName}.pdf` };
    }

    const candidateNames: string[] = [];
    if (doc?.nombre) candidateNames.push(path.basename(doc.nombre));
    if (doc?.url_fuente && !doc.url_fuente.startsWith('supabase://')) {
      candidateNames.push(path.basename(doc.url_fuente));
    }

    for (const candidate of candidateNames) {
      const resolved = path.resolve(pdfDir, candidate);
      if (resolved.startsWith(pdfDir) && resolved.toLowerCase().endsWith('.pdf')) {
        try {
          const buffer = await fs.readFile(resolved);
          return { buffer, fileName: candidate };
        } catch {
          // try next candidate
        }
      }
    }

    // Fallback: match in src/PDF by title/number tokens
    const files = (await fs.readdir(pdfDir).catch(() => [] as string[])).filter((f) =>
      f.toLowerCase().endsWith('.pdf')
    );
    const searchRaw = `${doc?.titulo || ''} ${params.normativa || ''} ${params.numero || ''}`
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ');
    const tokens = searchRaw.split(/\s+/).filter((t) => t.length >= 2 && t !== 'normativa' && t !== 'boliviana');
    if (tokens.length > 0) {
      let bestFile = '';
      let bestScore = 0;
      for (const file of files) {
        const fileNorm = file.toLowerCase().replace(/[^a-z0-9]/g, ' ');
        const score = tokens.reduce((acc, token) => (fileNorm.includes(token) ? acc + ( /^\d+$/.test(token) ? 3 : 1 ) : acc), 0);
        if (score > bestScore) {
          bestScore = score;
          bestFile = file;
        }
      }
      if (bestFile && bestScore > 0) {
        const buffer = await fs.readFile(path.resolve(pdfDir, bestFile));
        return { buffer, fileName: bestFile };
      }
    }

    throw new Error('No se encontró el archivo PDF del documento normativo solicitado.');
  }

  /**
   * Busca la página del PDF donde aparece el artículo citado (p. ej. "Artículo 13").
   * Devuelve null si no puede determinarse.
   */
  static async findArticlePage(buffer: Buffer, articulo?: string): Promise<number | null> {
    const articleNumber = String(articulo ?? '').match(/(\d{1,4})/)?.[1];
    if (!articleNumber) return null;
    const pages: string[] = [];
    try {
      await pdfParse(buffer, {
        pagerender: async (pageData: { getTextContent: (opts?: unknown) => Promise<{ items: Array<{ str: string }> }> }) => {
          const content = await pageData.getTextContent({ normalizeWhitespace: true });
          const text = content.items.map((item) => item.str).join(' ');
          pages.push(text);
          return text;
        },
      });
    } catch {
      return null;
    }
    const normalize = (value: string): string => value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .toUpperCase();
    const pattern = new RegExp(`\\bART(?:ICULO|\\.)\\s*(?:N[°ºO.]?\\s*)?${articleNumber}(?!\\d)`);
    const index = pages.findIndex((text) => pattern.test(normalize(text)));
    return index >= 0 ? index + 1 : null;
  }

  static async activateVersion(
    idNormativa: string,
    versionId: string,
    updatedBy?: number
  ): Promise<NormativaResponse> {
    const client = await getClient(true);
    try {
      await client.query('BEGIN');
      const normativaResult = await client.query(
        'SELECT id_normativa FROM normativa WHERE id_normativa = $1 FOR UPDATE',
        [idNormativa]
      );
      if (!normativaResult.rows[0]) throw new Error('Normativa no encontrada');

      const versionResult = await client.query(
        `SELECT id_documento FROM documento_legal
         WHERE id_documento = $1 AND id_normativa = $2 FOR UPDATE`,
        [versionId, idNormativa]
      );
      if (!versionResult.rows[0]) throw new Error('La versión seleccionada no pertenece a esta normativa');

      await client.query(
        `UPDATE documento_legal SET es_version_actual = FALSE WHERE id_normativa = $1`,
        [idNormativa]
      );
      await client.query(
        `UPDATE documento_legal SET es_version_actual = TRUE WHERE id_documento = $1`,
        [versionId]
      );
      await client.query(
        `UPDATE normativa
         SET estado_procesamiento = 'PENDIENTE', error_procesamiento = NULL,
             actualizado_por = $2
         WHERE id_normativa = $1`,
        [idNormativa, updatedBy ?? null]
      );
      await client.query(
        `UPDATE documento_legal
         SET estado_procesamiento = 'PENDIENTE', error_procesamiento = NULL,
             processing_attempts = 0, processing_started_at = NULL, processing_heartbeat_at = NULL,
             processing_finished_at = NULL, processing_step = NULL
         WHERE id_documento = $1`,
        [versionId]
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
    return this.getNormativaById(idNormativa);
  }

  static async setProcessingStatus(
    idNormativa: string,
    status: 'PENDIENTE' | 'PROCESANDO' | 'PROCESADO' | 'ERROR',
    errorMessage?: string | null,
    versionId?: string
  ): Promise<void> {
    const client = await getClient(true);
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE normativa
         SET estado_procesamiento = $2, error_procesamiento = $3
         WHERE id_normativa = $1`,
        [idNormativa, status, errorMessage ?? null]
      );
      if (versionId) {
        await client.query(
          `UPDATE documento_legal
           SET estado_procesamiento = $2, error_procesamiento = $3,
               processing_attempts = CASE WHEN $2 = 'PENDIENTE' THEN 0 ELSE processing_attempts END,
               processing_started_at = CASE WHEN $2 = 'PENDIENTE' THEN NULL ELSE processing_started_at END,
               processing_heartbeat_at = CASE WHEN $2 = 'PENDIENTE' THEN NULL ELSE processing_heartbeat_at END,
               processing_finished_at = CASE WHEN $2 = 'PENDIENTE' THEN NULL ELSE processing_finished_at END,
               processing_step = CASE WHEN $2 = 'PENDIENTE' THEN NULL ELSE processing_step END
           WHERE id_documento = $1 AND id_normativa = $4`,
          [versionId, status, errorMessage ?? null, idNormativa]
        );
      } else {
        await client.query(
          `UPDATE documento_legal
           SET estado_procesamiento = $2, error_procesamiento = $3,
               processing_attempts = CASE WHEN $2 = 'PENDIENTE' THEN 0 ELSE processing_attempts END,
               processing_started_at = CASE WHEN $2 = 'PENDIENTE' THEN NULL ELSE processing_started_at END,
               processing_heartbeat_at = CASE WHEN $2 = 'PENDIENTE' THEN NULL ELSE processing_heartbeat_at END,
               processing_finished_at = CASE WHEN $2 = 'PENDIENTE' THEN NULL ELSE processing_finished_at END,
               processing_step = CASE WHEN $2 = 'PENDIENTE' THEN NULL ELSE processing_step END
           WHERE id_normativa = $1 AND es_version_actual = TRUE`,
          [idNormativa, status, errorMessage ?? null]
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  static async activate(id: string, updatedBy?: number): Promise<NormativaResponse> {
    return this.changeStatus(id, { estado: 'ACTIVO' }, updatedBy);
  }

  static async deactivate(id: string, updatedBy?: number): Promise<NormativaResponse> {
    return this.changeStatus(id, { estado: 'INACTIVO' }, updatedBy);
  }

  static async getStatistics(): Promise<{
    totalNormativas: number;
    activas: number;
    inactivas: number;
    derogadas: number;
    modificadas: number;
    procesadas: number;
    pendienteProcesamiento: number;
    procesando: number;
    conError: number;
  }> {
    const stats = await queryDbSingle<{
      total: number | string;
      activas: number | string;
      inactivas: number | string;
      derogadas: number | string;
      modificadas: number | string;
      procesadas: number | string;
      pendiente: number | string;
      procesando: number | string;
      error: number | string;
    }>(
      `SELECT
        COUNT(*)::INTEGER AS total,
        COUNT(*) FILTER (WHERE UPPER(estado_vigencia) = 'ACTIVO')::INTEGER AS activas,
        COUNT(*) FILTER (WHERE UPPER(estado_vigencia) = 'INACTIVO')::INTEGER AS inactivas,
        COUNT(*) FILTER (WHERE UPPER(estado_vigencia) = 'DEROGADA')::INTEGER AS derogadas,
        COUNT(*) FILTER (WHERE UPPER(estado_vigencia) = 'MODIFICADA')::INTEGER AS modificadas,
        COUNT(*) FILTER (WHERE UPPER(estado_procesamiento) = 'PROCESADO')::INTEGER AS procesadas,
        COUNT(*) FILTER (WHERE UPPER(estado_procesamiento) IN ('PENDIENTE', 'PENDIENTE_PROCESAMIENTO'))::INTEGER AS pendiente,
        COUNT(*) FILTER (WHERE UPPER(estado_procesamiento) = 'PROCESANDO')::INTEGER AS procesando,
        COUNT(*) FILTER (WHERE UPPER(estado_procesamiento) = 'ERROR')::INTEGER AS error
       FROM normativa`,
      [],
      true
    );

    return {
      totalNormativas: Number(stats?.total ?? 0),
      activas: Number(stats?.activas ?? 0),
      inactivas: Number(stats?.inactivas ?? 0),
      derogadas: Number(stats?.derogadas ?? 0),
      modificadas: Number(stats?.modificadas ?? 0),
      procesadas: Number(stats?.procesadas ?? 0),
      pendienteProcesamiento: Number(stats?.pendiente ?? 0),
      procesando: Number(stats?.procesando ?? 0),
      conError: Number(stats?.error ?? 0),
    };
  }

  static async getNormativasByStatus(status: string): Promise<NormativaResponse[]> {
    return this.getNormativas({ estado: status });
  }
}
