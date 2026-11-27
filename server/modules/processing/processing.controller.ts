import type { Request, Response } from 'express';
import { NormativaService } from '../normativa/normativa.service.js';
import { queryDb } from '../../database/index.js';
import { processClaimedLegalDocument } from './legalProcessingService.js';

class ProcessingController {
  async procesarNormativa(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const normativaId = Array.isArray(id) ? id[0] : id;

    if (!normativaId) {
      res.status(400).json({ message: 'ID de normativa requerido' });
      return;
    }

    try {
      // Obtener datos de la normativa
      const normativa = await NormativaService.getNormativaById(normativaId);
      if (!normativa) {
        res.status(404).json({ message: 'Normativa no encontrada' });
        return;
      }

      const versionResult = await queryDb<{ id_documento: string }>(
        `SELECT id_documento
         FROM documento_legal
         WHERE id_normativa = $1 AND es_version_actual = TRUE
         LIMIT 1`,
        [normativaId],
        true
      );
      const version = versionResult[0];
      if (!version) {
        res.status(404).json({ message: 'Archivo de normativa no encontrado' });
        return;
      }

      await processClaimedLegalDocument(version.id_documento);
      const fragments = await queryDb<{ cantidad: number }>(
        `SELECT COUNT(*)::INTEGER AS cantidad
         FROM fragmento_legal f
         JOIN articulo a ON a.id_articulo = f.id_articulo
         WHERE a.id_documento = $1`,
        [version.id_documento],
        true
      );

      res.json({
        success: true,
        message: Number(fragments[0]?.cantidad || 0) > 0
          ? 'Normativa procesada e indexada con sus fragmentos relacionados con trabajo.'
          : 'El PDF se conserva, pero no se encontraron artículos relacionados con trabajo para incluir en el asistente.',
        normativaId,
      });
    } catch (error) {
      console.error('Error initiating processing:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Error al iniciar procesamiento',
      });
    }
  }

  async reintentar(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const normativaId = Array.isArray(id) ? id[0] : id;

    if (!normativaId) {
      res.status(400).json({ message: 'ID de normativa requerido' });
      return;
    }

    try {
      await NormativaService.setProcessingStatus(normativaId, 'PENDIENTE', null);

      res.json({
        success: true,
        message: 'Procesamiento reintentado',
        normativaId,
      });
    } catch (error) {
      console.error('Error retrying processing:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Error al reintentar procesamiento',
      });
    }
  }

  async obtenerEstado(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const normativaId = Array.isArray(id) ? id[0] : id;

    if (!normativaId) {
      res.status(400).json({ message: 'ID de normativa requerido' });
      return;
    }

    try {
      const normativa = await NormativaService.getNormativaById(normativaId);

      if (!normativa) {
        res.status(404).json({ message: 'Normativa no encontrada' });
        return;
      }

      // Contar fragmentos procesados
      const fragmentosResult = await queryDb<{ cantidad: number }>(
        `SELECT COUNT(*)::INTEGER AS cantidad
         FROM fragmento_legal f
         JOIN articulo a ON a.id_articulo = f.id_articulo
         JOIN documento_legal d ON d.id_documento = a.id_documento
         WHERE d.id_normativa = $1 AND d.es_version_actual = TRUE`,
        [normativaId],
        true
      );

      const progressResult = await queryDb<{
        processing_step: string | null;
        processing_attempts: number;
        processing_started_at: string | null;
        processing_finished_at: string | null;
      }>(
        `SELECT processing_step, processing_attempts,
                processing_started_at, processing_finished_at
         FROM documento_legal
         WHERE id_normativa = $1 AND es_version_actual = TRUE
         LIMIT 1`,
        [normativaId],
        true
      );

      const fragmentos = fragmentosResult[0];
      const progress = progressResult[0];

      res.json({
        normativaId,
        estado: normativa.estado_procesamiento,
        estadoVigencia: normativa.estado_vigencia,
        error: normativa.error_procesamiento,
        titulo: normativa.titulo,
        fragmentosProcesados: fragmentos?.cantidad || 0,
        etapa: progress?.processing_step ?? null,
        intentos: progress?.processing_attempts ?? 0,
        iniciadoEn: progress?.processing_started_at ?? null,
        finalizadoEn: progress?.processing_finished_at ?? null,
        fechaCreacion: normativa.fecha_creacion,
      });
    } catch (error) {
      console.error('Error fetching processing status:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Error al obtener estado',
      });
    }
  }

  async listarEnProceso(req: Request, res: Response): Promise<void> {
    try {
      const normativas = await queryDb(
        `SELECT id_normativa, titulo, estado_procesamiento, fecha_creacion,
                (SELECT d.processing_step
                 FROM documento_legal d
                 WHERE d.id_normativa = n.id_normativa AND d.es_version_actual = TRUE
                 LIMIT 1) AS etapa,
                (SELECT d.processing_attempts
                 FROM documento_legal d
                 WHERE d.id_normativa = n.id_normativa AND d.es_version_actual = TRUE
                 LIMIT 1) AS intentos,
                (SELECT COUNT(*)
                 FROM fragmento_legal f
                 JOIN articulo a ON a.id_articulo = f.id_articulo
                 JOIN documento_legal d ON d.id_documento = a.id_documento
                 WHERE d.id_normativa = n.id_normativa AND d.es_version_actual = TRUE) AS cantidad_fragmentos
         FROM normativa n
         WHERE estado_procesamiento IN ('PROCESANDO', 'PENDIENTE', 'ERROR')
         ORDER BY fecha_creacion DESC`,
        [],
        true
      );

      res.json({
        procesando: normativas,
      });
    } catch (error) {
      console.error('Error listing processing documents:', error);
      res.status(500).json({
        message: error instanceof Error ? error.message : 'Error al listar documentos',
      });
    }
  }
}

export const processingController = new ProcessingController();
