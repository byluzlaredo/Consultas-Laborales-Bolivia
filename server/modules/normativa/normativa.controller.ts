import type { Request, Response } from 'express';
import multer from 'multer';
import { DuplicateNormativaError, NormativaService } from './normativa.service.js';
import type { UploadNormativaDto, UpdateNormativaDto, ChangeStatusDto } from './normativa.dto.js';

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024,
  },
});

export const createLocalPdfMetadata = (date = new Date()): { fuente: string; fecha_publicacion: string } => ({
  fuente: 'PDF local',
  fecha_publicacion: new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/La_Paz' }).format(date),
});

/**
 * POST /api/normativa
 * Cargar nueva normativa con archivo PDF
 */
export const uploadNormativaController = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        message: 'Debe adjuntar un archivo PDF válido',
      });
      return;
    }

    const fileValidation = NormativaService.validateFile({
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
    });

    if (!fileValidation.valid) {
      res.status(fileValidation.message === 'El archivo excede el tamaño máximo permitido de 20 MB' ? 413 : 400).json({
        success: false,
        message: fileValidation.message,
      });
      return;
    }
    const pdfValidation = NormativaService.validatePdfContent(req.file.buffer);
    if (!pdfValidation.valid) {
      res.status(400).json({ success: false, message: pdfValidation.message });
      return;
    }

    const { titulo, tipo, numero }: UploadNormativaDto = req.body;
    const { fuente, fecha_publicacion } = createLocalPdfMetadata();
    const metadataValidation = NormativaService.validateMetadata({
      titulo,
      tipo,
      numero,
      fuente,
      fecha_publicacion,
    });

    if (!metadataValidation.valid) {
      res.status(400).json({
        success: false,
        message: metadataValidation.message,
      });
      return;
    }

    const result = await NormativaService.createNormativa(
      {
        titulo: titulo.trim(),
        tipo,
        numero: numero.trim(),
        fuente,
        fecha_publicacion,
      },
      req.file.buffer,
      req.user?.id
    );

    res.status(201).json({
      success: true,
      message: 'Documento cargado exitosamente',
      data: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al cargar normativa';
    const status = error instanceof DuplicateNormativaError
      ? 409
      : message.includes('Supabase Storage no está configurado') ? 503 : 500;
    res.status(status).json({
      success: false,
      message,
    });
  }
};

/**
 * GET /api/normativa
 * Obtener todas las normativas
 */
export const getNormativasController = async (req: Request, res: Response): Promise<void> => {
  try {
    const asString = (value: unknown): string | undefined =>
      typeof value === 'string' ? value : undefined;
    const normativas = await NormativaService.getNormativas({
      search: asString(req.query.search),
      titulo: asString(req.query.titulo),
      tipo: asString(req.query.tipo),
      numero: asString(req.query.numero),
      fuente: asString(req.query.fuente),
      estado: asString(req.query.estado),
      estado_procesamiento: asString(req.query.estado_procesamiento),
      fecha_desde: asString(req.query.fecha_desde),
      fecha_hasta: asString(req.query.fecha_hasta),
    });

    res.status(200).json({
      success: true,
      data: normativas,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al obtener normativas';
    const status = /fecha.*inválida|rango de fechas/i.test(message) ? 400 : 500;
    res.status(status).json({ success: false, message });
  }
};

/**
 * GET /api/normativa/:id
 * Obtener normativa por ID
 */
export const getNormativaController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const normativa = await NormativaService.getNormativaById(id);

    res.status(200).json({
      success: true,
      data: normativa,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al obtener normativa';
    res.status(404).json({ success: false, message });
  }
};

/**
 * PATCH /api/normativa/:id
 * Actualizar normativa
 */
export const updateNormativaController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const data: UpdateNormativaDto = req.body;

    const normativa = await NormativaService.updateNormativa(id, data, req.user?.id);

    res.status(200).json({
      success: true,
      message: NormativaService.getUpdateSuccessMessage(),
      data: normativa,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : NormativaService.getUpdateErrorMessage();
    const status = message === 'No se pudo actualizar la normativa' ? 500 : 400;
    res.status(status).json({
      success: false,
      message: message === 'No se pudo actualizar la normativa' ? NormativaService.getUpdateErrorMessage() : message,
    });
  }
};

export const uploadVersionNormativaController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };

    if (!req.file) {
      res.status(400).json({
        success: false,
        message: 'Debe adjuntar un archivo PDF válido',
      });
      return;
    }

    const fileValidation = NormativaService.validateFile({
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
    });

    if (!fileValidation.valid) {
      res.status(fileValidation.message === 'El archivo excede el tamaño máximo permitido de 20 MB' ? 413 : 400).json({
        success: false,
        message: fileValidation.message,
      });
      return;
    }
    const pdfValidation = NormativaService.validatePdfContent(req.file.buffer);
    if (!pdfValidation.valid) {
      res.status(400).json({ success: false, message: pdfValidation.message });
      return;
    }

    const metadata = req.body as UploadNormativaDto;
    const result = await NormativaService.addVersion(id, req.file.buffer, req.user?.id, metadata);

    res.status(200).json({
      success: true,
      message: 'Versión del documento registrada correctamente.',
      data: result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : NormativaService.getUpdateErrorMessage();
    const status = error instanceof DuplicateNormativaError
      ? 409
      : message.includes('Supabase Storage no está configurado')
      ? 503
      : message === 'No se pudo actualizar la normativa' || message.includes('Supabase Storage')
        ? 500
        : 400;
    res.status(status).json({
      success: false,
      message: message === 'No se pudo actualizar la normativa' ? NormativaService.getUpdateErrorMessage() : message,
    });
  }
};

export const getNormativaVersionsController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const versions = await NormativaService.getVersionHistory(id);
    res.status(200).json({ success: true, data: versions });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al consultar el historial de versiones';
    res.status(500).json({ success: false, message });
  }
};

export const getNormativaVersionUrlController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, versionId } = req.params as { id: string; versionId: string };
    const url = await NormativaService.getVersionSignedUrl(id, versionId);
    res.status(200).json({ success: true, data: { url } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo acceder al archivo normativo';
    const status = message.includes('Supabase Storage no está configurado')
      ? 503
      : message.includes('Supabase Storage')
        ? 502
        : 404;
    res.status(status).json({ success: false, message });
  }
};

export const getCitationPdfFileController = async (req: Request, res: Response): Promise<void> => {
  try {
    const asStr = (val: unknown): string | undefined => (typeof val === 'string' && val.trim() ? val.trim() : undefined);
    const { buffer, fileName } = await NormativaService.getCitationPdfFile({
      idDocumento: asStr(req.query.idDocumento),
      idNormativa: asStr(req.query.idNormativa),
      normativa: asStr(req.query.normativa),
      numero: asStr(req.query.numero),
    });
    const isDownload = req.query.download === '1' || req.query.download === 'true';
    const requestedPage = Number(asStr(req.query.pagina));
    const page = !isDownload
      ? (Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : await NormativaService.findArticlePage(buffer, asStr(req.query.articulo)))
      : null;
    if (page) res.setHeader('X-Pdf-Page', String(page));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${isDownload ? 'attachment' : 'inline'}; filename="${fileName.replace(/"/g, '')}"`
    );
    res.status(200).send(buffer);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo acceder al archivo PDF normativo';
    res.status(404).json({ success: false, message });
  }
};

export const activateNormativaVersionController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id, versionId } = req.params as { id: string; versionId: string };
    const normativa = await NormativaService.activateVersion(id, versionId, req.user?.id);
    res.status(200).json({
      success: true,
      message: 'Versión normativa seleccionada correctamente. Debe procesarse para indexarla.',
      data: normativa,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo seleccionar la versión normativa';
    res.status(400).json({ success: false, message });
  }
};

/**
 * PATCH /api/normativa/:id/estado
 * Cambiar estado de normativa
 */
export const changeStatusController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const data: ChangeStatusDto = req.body;

    const normativa = await NormativaService.changeStatus(id, data, req.user?.id);

    res.status(200).json({
      success: true,
      message: NormativaService.getUpdateSuccessMessage(),
      data: normativa,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : NormativaService.getUpdateErrorMessage();
    res.status(400).json({
      success: false,
      message: message === 'No se pudo actualizar la normativa' ? NormativaService.getUpdateErrorMessage() : message,
    });
  }
};

/**
 * POST /api/normativa/:id/activar
 * Activar normativa
 */
export const activateNormativaController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const normativa = await NormativaService.activate(id, req.user?.id);

    res.status(200).json({
      success: true,
      message: 'Normativa activada correctamente',
      data: normativa,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al activar normativa';
    res.status(400).json({ success: false, message });
  }
};

/**
 * POST /api/normativa/:id/desactivar
 * Desactivar normativa
 */
export const deactivateNormativaController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params as { id: string };
    const normativa = await NormativaService.deactivate(id, req.user?.id);

    res.status(200).json({
      success: true,
      message: 'Normativa desactivada correctamente',
      data: normativa,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al desactivar normativa';
    res.status(400).json({ success: false, message });
  }
};

/**
 * GET /api/admin/normativa/estadisticas
 * Obtener estadísticas de normativa
 */
export const getNormativaStatisticsController = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const stats = await NormativaService.getStatistics();

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al obtener estadísticas';
    res.status(500).json({ success: false, message });
  }
};
