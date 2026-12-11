import fs from 'node:fs/promises';
import path from 'node:path';
import pdfParse from 'pdf-parse';
import { Pool, type PoolClient } from 'pg';
import { SupabaseStorageService } from '../modules/normativa/supabaseStorage.service.js';

const MAX_TOKENS = 512;
const OVERLAP_TOKENS = 50;
const MAX_PDF_BYTES = 20 * 1024 * 1024;
const pool = new Pool({
  connectionString:
    process.env.DATABASE_VECTORIAL_URL ||
    'postgresql://postgres:postgres@127.0.0.1:55433/db_vectorial',
});

export interface LegalArticle {
  number: number;
  title: string;
  text: string;
  hierarchy: string[];
}

export interface LegalChunk {
  number: number;
  text: string;
  page: number | null;
}

export interface ChunkingResult {
  documentId: string;
  normativeId: string;
  articles: number;
  fragments: number;
  hasLaborContent: boolean;
  estado: string;
}

const normalizeText = (text: string): string =>
  text
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const getTokens = (text: string): string[] => text.split(/\s+/).filter(Boolean);

export const isLaborRelevant = (text: string): boolean => {
  const normalized = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\btrabajador(?:es)? social(?:es)?\b/g, '');

  const [title = '', ...bodyLines] = normalized.split('\n');
  const body = bodyLines.join('\n');
  const directTitleTerms =
    /\b(?:trabaj(?:o|ar)|trabajador(?:es|as)?|trabajadora|laboral(?:es)?|empleador(?:es)?|empleado(?:s|as)?|empleada|empleo|salario(?:s)?|sueldo(?:s)?|aguinaldo(?:s)?|vacacion(?:es)?|jornada(?:s)?|desahucio|finiquito(?:s)?|beneficios sociales|ocupacional|prevision social|seguridad social|sindicato(?:s)?|sindical(?:es)?|huelga(?:s)?|teletrabajo|cotizacion(?:es)?|jubilacion(?:es)?|contrato(?:s)? de trabajo|relacion(?:es)? laboral(?:es)?|accidente(?:s)? de trabajo|enfermedad(?:es)? profesional(?:es)?)\b/i;
  const childLaborTerms =
    /\btrabaj(?:o|ar)\b.{0,100}\b(?:niñ[oa]s?|adolescentes?|infantil|asalariado|remunerado|peligroso|insalubre|forzoso|cuenta propia|empleador|familiar)\b|\b(?:niñ[oa]s?|adolescentes?|infantil|asalariado|remunerado|peligroso|insalubre|forzoso|cuenta propia|empleador)\b.{0,100}\btrabaj(?:o|ar)\b/i;
  const workContext =
    /\b(?:trabajador(?:es|as)?|trabajadora|empleador(?:es)?|empleado(?:s|as)?|empleada|empleo|laboral(?:es)?|ocupacional|contrato de trabajo|relacion de trabajo|relacion laboral|seguridad social|prevision social|trabajo)\b/i;
  const wageWithEmploymentContext =
    /\b(?:salario(?:s)?|sueldo(?:s)?|remuneracion(?:es)?|jornada(?:s)?|maternidad|lactancia|pension(?:es)?|indemnizacion(?:es)?|liquidacion(?:es)?|licencia(?:s)?)\b/i.test(body)
    && workContext.test(body);
  const directBodyContext =
    /\b(?:relacion(?:es)? laborales?|contrato(?:s)? de trabajo|derechos? laborales?|seguridad social|prevision social|higiene y seguridad ocupacional|accidente(?:s)? de trabajo|enfermedad(?:es)? profesional(?:es)?|trabajo forzoso|trabajo infantil|trabajo adolescente|edad minima para trabajar|actividad(?:es)? laborales?|estabilidad laboral|acoso laboral|discriminacion laboral|beneficios sociales|jornada laboral|licencia por maternidad|salario dominical)\b/i.test(body);
  const fixedTermContractContext =
    /\b(?:contratos?\s+sucesivos?|contratos?\s+a\s+plazo\s+fijo|plazo\s+fijo|tareas?\s+propias\s+y\s+permanentes)\b/i.test(normalized);

  return directTitleTerms.test(title)
    || childLaborTerms.test(normalized)
    || directBodyContext
    || fixedTermContractContext
    || wageWithEmploymentContext
    || /\bactividades? en el marco familiar\b|\bactividades? comunitarias familiares\b/i.test(normalized);
};

const findHierarchy = (line: string, hierarchy: string[]): string[] => {
  const titleMatch = line.match(/^T[ÍI]TULO\s+(.+)$/i);
  const chapterMatch = line.match(/^CAP[ÍI]TULO\s+(.+)$/i);
  const sectionMatch = line.match(/^SECCI[ÓO]N\s+(.+)$/i);
  const bookMatch = line.match(/^LIBRO\s+(.+)$/i);

  if (titleMatch) {
    return [...hierarchy.filter((item) => /^LIBRO/i.test(item)), titleMatch[0].trim()];
  }

  if (bookMatch) return [bookMatch[0].trim()];
  if (chapterMatch) {
    return [
      ...hierarchy.filter((item) => /^(?:LIBRO|T[ÍI]TULO)/i.test(item)),
      chapterMatch[0].trim(),
    ];
  }
  if (sectionMatch) {
    return [
      ...hierarchy.filter((item) => /^(?:LIBRO|T[ÍI]TULO|CAP[ÍI]TULO)/i.test(item)),
      sectionMatch[0].trim(),
    ];
  }

  return hierarchy;
};

export const extractLegalArticles = (text: string): LegalArticle[] => {
  const normalized = normalizeText(text);
  const lines = normalized.split('\n');
  const articlePattern = /^(ART[ÍI]CULO|ARTICULO)\s+(\d{1,4})(?:\s*[°º.-])?\s*[:.-]?\s*(.*)$/i;
  const articles: LegalArticle[] = [];
  let hierarchy: string[] = [];
  let current: LegalArticle | null = null;
  const introductoryLines: string[] = [];

  const appendLine = (line: string): void => {
    if (!line.trim()) return;
    if (!current) {
      introductoryLines.push(line.trim());
      return;
    }
    current.text = `${current.text}${current.text ? '\n' : ''}${line.trim()}`;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    hierarchy = findHierarchy(line, hierarchy);
    const articleMatch = line.match(articlePattern);

    if (!articleMatch) {
      appendLine(line);
      continue;
    }

    if (current) articles.push(current);

    const articleHeading = `${articleMatch[1]} ${articleMatch[2]}${articleMatch[3] ? `: ${articleMatch[3]}` : ''}`;
    current = {
      number: Number(articleMatch[2]),
      title: [...hierarchy, articleHeading].join(' / ').slice(0, 255),
      text: articleMatch[3].trim(),
      hierarchy: [...hierarchy],
    };
  }

  if (current) articles.push(current);

  if (articles.length === 0) {
    return [{ number: 0, title: 'Texto normativo', text: normalized, hierarchy: [] }];
  }

  if (introductoryLines.length > 0) {
    articles.unshift({
      number: 0,
      title: 'Texto introductorio',
      text: introductoryLines.join('\n'),
      hierarchy: [],
    });
  }

  return articles.length > 0
    ? articles
    : [{ number: 0, title: 'Texto normativo', text: normalized, hierarchy: [] }];
};

export const chunkArticle = (article: LegalArticle): LegalChunk[] => {
  const heading = article.title.trim();
  const headingTokens = getTokens(heading);
  const contentLimit = Math.max(1, MAX_TOKENS - headingTokens.length);
  const paragraphs = article.text
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) {
    return [{ number: 1, text: heading, page: null }];
  }

  const contentChunks: string[] = [];
  let currentParagraphs: string[] = [];
  let currentWordCount = 0;
  const flushParagraphs = (): void => {
    if (currentParagraphs.length === 0) return;
    contentChunks.push(currentParagraphs.join('\n'));
    currentParagraphs = [];
    currentWordCount = 0;
  };

  for (const paragraph of paragraphs) {
    const words = getTokens(paragraph);
    if (words.length > contentLimit) {
      flushParagraphs();
      let start = 0;
      while (start < words.length) {
        const end = Math.min(start + contentLimit, words.length);
        contentChunks.push(words.slice(start, end).join(' '));
        if (end === words.length) break;
        start = end - Math.min(OVERLAP_TOKENS, contentLimit - 1);
      }
      continue;
    }

    if (currentWordCount + words.length > contentLimit) flushParagraphs();
    currentParagraphs.push(paragraph);
    currentWordCount += words.length;
  }

  flushParagraphs();
  return contentChunks.map((content, index) => ({
    number: index + 1,
    text: [heading, content].filter(Boolean).join('\n'),
    page: null,
  }));
};

export const filterLaborRelevantArticle = (article: LegalArticle): LegalArticle | null => {
  const paragraphs = article.text.split(/\n+/).map((paragraph) => paragraph.trim()).filter(Boolean);
  const relevantParagraphs = paragraphs.filter((paragraph) =>
    isLaborRelevant(`${article.title}\n${paragraph}`)
  );
  if (relevantParagraphs.length === 0) {
    return isLaborRelevant(article.title) ? article : null;
  }
  return { ...article, text: relevantParagraphs.join('\n') };
};

const getDocument = async (client: PoolClient, documentId: string) => {
  const result = await client.query<{
    id_documento: string;
    id_normativa: string;
    url_fuente: string | null;
    storage_path: string | null;
    storage_bucket: string | null;
    es_version_actual: boolean;
    contenido_completo: string | null;
  }>(
    `SELECT id_documento, id_normativa, url_fuente, storage_path, storage_bucket,
            es_version_actual, contenido_completo
     FROM documento_legal
     WHERE id_documento = $1`,
    [documentId]
  );

  if (result.rowCount === 0) {
    throw new Error('El documento legal no existe.');
  }

  return result.rows[0];
};

export const chunkLegalDocument = async (documentId: string): Promise<ChunkingResult> => {
  const client = await pool.connect();
  let normativeId = '';

  try {
    const document = await getDocument(client, documentId);
    normativeId = document.id_normativa;

    if (!document.es_version_actual) {
      throw new Error('Fallo en la extracción o fragmentación del texto normativo');
    }
    if (document.storage_path && document.storage_bucket !== SupabaseStorageService.bucket) {
      throw new Error('El bucket Storage del documento no coincide con la configuración del servidor.');
    }

    if (!document.storage_path && (!document.url_fuente || (!document.url_fuente.startsWith('file:') && !document.url_fuente.includes(path.sep)))) {
      throw new Error('Fallo en la extracción o fragmentación del texto normativo');
    }

    const fileBuffer = document.storage_path
      ? await SupabaseStorageService.download(document.storage_path)
      : await fs.readFile(
        document.url_fuente!.startsWith('file:')
          ? new URL(document.url_fuente!).pathname
          : document.url_fuente!
      ).catch(() => {
        throw new Error('Fallo en la extracción o fragmentación del texto normativo');
      });

    if (
      fileBuffer.length === 0
      || fileBuffer.length > MAX_PDF_BYTES
      || !fileBuffer.subarray(0, 1024).includes(Buffer.from('%PDF-'))
    ) {
      throw new Error('Fallo en la extracción o fragmentación del texto normativo');
    }

    const storedText = document.contenido_completo?.trim();
    const extractedText = storedText
      ? storedText
      : (await pdfParse(fileBuffer))?.text || '';
    const fullText = normalizeText(extractedText);
    if (fullText.length === 0) {
      throw new Error('Fallo en la extracción o fragmentación del texto normativo');
    }
    const extractedArticles = extractLegalArticles(fullText);
    if (extractedArticles.every((article) => getTokens(article.text).length === 0)) {
      throw new Error('Fallo en la extracción o fragmentación del texto normativo');
    }
    const articles = extractedArticles
      .map(filterLaborRelevantArticle)
      .filter((article): article is LegalArticle => article !== null);

    await client.query('BEGIN');
    await client.query(
      `DELETE FROM articulo WHERE id_documento = $1`,
      [documentId]
    );

    let fragments = 0;
    for (const article of articles) {
      const articleResult = await client.query<{ id_articulo: string }>(
        `INSERT INTO articulo (id_documento, numero_articulo, titulo)
         VALUES ($1, $2, $3)
         RETURNING id_articulo`,
        [documentId, article.number, article.title]
      );

      for (const chunk of chunkArticle(article)) {
        await client.query(
          `INSERT INTO fragmento_legal
             (id_articulo, numero_fragmento, texto_fragmento, pagina)
           VALUES ($1, $2, $3, $4)`,
          [articleResult.rows[0].id_articulo, chunk.number, chunk.text, chunk.page]
        );
        fragments += 1;
      }
    }

    await client.query(
      `UPDATE normativa
       SET estado_procesamiento = 'PROCESANDO', error_procesamiento = NULL
       WHERE id_normativa = $1
         AND EXISTS (
           SELECT 1 FROM documento_legal
           WHERE id_documento = $2 AND es_version_actual = TRUE
         )`,
      [normativeId, documentId]
    );
    await client.query(
      `UPDATE documento_legal
       SET estado_procesamiento = 'PROCESANDO', error_procesamiento = NULL
       WHERE id_documento = $1`,
      [documentId]
    );
    await client.query('COMMIT');

    return {
      documentId,
      normativeId,
      articles: articles.length,
      fragments,
      hasLaborContent: fragments > 0,
      estado: 'PROCESANDO',
    };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    if (normativeId) {
      await client
        .query(
          `UPDATE normativa
           SET estado_procesamiento = 'ERROR', error_procesamiento = $2
           WHERE id_normativa = $1
             AND EXISTS (
               SELECT 1 FROM documento_legal
               WHERE id_documento = $3 AND es_version_actual = TRUE
             )`,
          [normativeId, 'Fallo en la extracción o fragmentación del texto normativo', documentId]
        )
        .catch(() => undefined);
      await client
        .query(
          `UPDATE documento_legal
           SET estado_procesamiento = 'ERROR', error_procesamiento = $2
           WHERE id_documento = $1`,
          [documentId, 'Fallo en la extracción o fragmentación del texto normativo']
        )
        .catch(() => undefined);
    }
    console.error('Fallo en la extracción o fragmentación del texto normativo', error);
    throw new Error('Fallo en la extracción o fragmentación del texto normativo');
  } finally {
    client.release();
  }
};

export { MAX_PDF_BYTES, MAX_TOKENS, OVERLAP_TOKENS };
