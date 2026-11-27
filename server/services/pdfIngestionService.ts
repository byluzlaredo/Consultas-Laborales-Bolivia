import fs from 'fs';
import path from 'path';
import pdfParse from 'pdf-parse';
import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { SupabaseStorageService } from '../modules/normativa/supabaseStorage.service.js';
import { NormativaService } from '../modules/normativa/normativa.service.js';

const pool = new Pool({
  connectionString: process.env.DATABASE_VECTORIAL_URL || 'postgresql://postgres:postgres@127.0.0.1:55433/db_vectorial',
});

export interface IngestNormativaInput {
  titulo: string;
  tipo: string;
  numero: string;
  fuente: string;
  fechaPublicacion: string | null;
  filePath: string;
  fileName: string;
  sizeMb: number;
  extractedText?: string;
  pageCount?: number;
}

const splitIntoArticles = (text: string): Array<{ numero: number; titulo: string; texto: string }> => {
  const normalized = text.replace(/\r/g, ' ');
  const articlePattern = /(ART[ÍI]CULO|ARTICULO)\s*\d{1,3}°?\s*[:.-]?\s*([^\n]+)/gi;
  const matches = [...normalized.matchAll(articlePattern)];

  if (matches.length === 0) {
    return [{ numero: 1, titulo: 'Artículo 1', texto: normalized.slice(0, 2000) }];
  }

  const entries: Array<{ numero: number; titulo: string; texto: string }> = [];

  matches.forEach((match, index) => {
    const rawNumber = match[0].match(/\d{1,3}/)?.[0] ?? String(index + 1);
    const title = match[0].trim();
    const start = match.index ?? 0;
    const nextStart = matches[index + 1]?.index ?? normalized.length;
    const articleText = normalized.slice(start + match[0].length, nextStart).trim();

    entries.push({
      numero: Number(rawNumber),
      titulo: title,
      texto: articleText,
    });
  });

  return entries;
};

export const ingestNormativaPdf = async (input: IngestNormativaInput) => {
  const { titulo, tipo, numero, fuente, fechaPublicacion, filePath, fileName, sizeMb } = input;

  if (!fs.existsSync(filePath)) {
    throw new Error('El archivo PDF no existe en la ruta indicada.');
  }

  const fileBuffer = fs.readFileSync(filePath);
  if (fileBuffer.length > 20 * 1024 * 1024) {
    throw new Error('El archivo excede el tamaño máximo permitido de 20 MB');
  }
  const fileValidation = NormativaService.validatePdfContent(fileBuffer);
  if (!fileValidation.valid) {
    throw new Error(fileValidation.message || 'Formato de archivo no válido. Solo se permiten archivos PDF');
  }
  const suppliedText = input.extractedText?.trim();
  let parsedText = '';
  let parsedPageCount = 0;
  try {
    const pdfData = await pdfParse(fileBuffer);
    parsedText = pdfData.text || '';
    parsedPageCount = pdfData.numpages || 0;
  } catch (error) {
    if (!suppliedText) throw error;
  }
  const fullText = parsedText.trim() ? parsedText : suppliedText || '';
  if (!fullText.trim()) {
    throw new Error('No se pudo extraer texto del PDF.');
  }
  const articleChunks = splitIntoArticles(fullText);

  const idNormativa = uuidv4();
  const idDocumento = uuidv4();
  const objectPath = `${idNormativa}/v1/${idDocumento}.pdf`;
  const client = await pool.connect();
  let uploaded = false;

  try {
    await SupabaseStorageService.upload(objectPath, fileBuffer);
    uploaded = true;
    await client.query('BEGIN');

    const normativaQuery = `
      INSERT INTO normativa
        (id_normativa, titulo, tipo, numero, fuente, fecha_publicacion, estado,
         estado_vigencia, estado_procesamiento)
      VALUES ($1, $2, $3, $4, $5, $6, 'INACTIVO', 'INACTIVO', 'PENDIENTE')
    `;

    await client.query(normativaQuery, [idNormativa, titulo, tipo, numero, fuente, fechaPublicacion]);

    const documentoQuery = `
      INSERT INTO documento_legal
        (id_documento, id_normativa, nombre, url_fuente, contenido_completo, total_paginas, version,
         storage_bucket, storage_path, es_version_actual, estado_procesamiento)
      VALUES ($1, $2, $3, $4, $5, $6, '1', $7, $8, TRUE, 'PENDIENTE')
    `;

    const nombreArchivo = path.basename(fileName);
    await client.query(documentoQuery, [
      idDocumento,
      idNormativa,
      nombreArchivo,
      `supabase://${SupabaseStorageService.bucket}/${objectPath}`,
      fullText,
      parsedPageCount || input.pageCount || 1,
      SupabaseStorageService.bucket,
      objectPath,
    ]);

    for (const [index, article] of articleChunks.entries()) {
      const articuloResult = await client.query(
        `INSERT INTO articulo (id_documento, numero_articulo, titulo) VALUES ($1, $2, $3) RETURNING id_articulo`,
        [idDocumento, article.numero || index + 1, article.titulo || `Artículo ${index + 1}`]
      );

      const idArticulo = articuloResult.rows[0].id_articulo;

      const fragmentText = article.texto || fullText;
      const fragments = fragmentText
        .split(/(?=(?:ART[ÍI]CULO|ARTICULO)\s*\d{1,3})/gi)
        .filter((part) => part.trim().length > 0)
        .slice(0, 3);

      for (let i = 0; i < fragments.length; i += 1) {
        const fragment = fragments[i];
        await client.query(
          `INSERT INTO fragmento_legal (id_articulo, numero_fragmento, texto_fragmento, pagina)
           VALUES ($1, $2, $3, $4)`,
          [idArticulo, i + 1, fragment.trim(), i + 1]
        );
      }

      if (fragments.length === 0) {
        await client.query(
          `INSERT INTO fragmento_legal (id_articulo, numero_fragmento, texto_fragmento, pagina)
           VALUES ($1, $2, $3, $4)`,
          [idArticulo, 1, fragmentText.slice(0, 2000).trim(), 1]
        );
      }
    }

    await client.query('COMMIT');

    return {
      success: true,
      normativaId: idNormativa,
      documentoId: idDocumento,
      archivo: fileName,
      sizeMb,
      estado: 'Pendiente de Procesamiento',
      articulos: articleChunks.length,
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    if (uploaded) {
      try {
        await SupabaseStorageService.remove(objectPath);
      } catch (cleanupError) {
        console.error('No se pudo compensar la carga del PDF importado:', {
          objectPath,
          error: cleanupError instanceof Error ? cleanupError.message : 'Error desconocido',
        });
      }
    }
    const message = error instanceof Error ? error.message : 'Error al procesar el PDF';
    throw new Error(message);
  } finally {
    client.release();
  }
};
