import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { Pool, type PoolClient } from 'pg';
import { config } from '../config/index.js';
import { SupabaseStorageService } from '../modules/normativa/supabaseStorage.service.js';

interface NormativaRecord {
  idNormativa: string;
  titulo: string;
  tipo: string | null;
  numero: string | null;
  estado: string;
}

interface DocumentRecord {
  idNormativa: string;
  idDocumento: string;
  nombre: string;
  version: string | null;
  esVersionActual: boolean;
  urlFuente: string | null;
  storageBucket: string | null;
  storagePath: string | null;
}

interface NormativaTarget {
  normativa: NormativaRecord;
  documents: DocumentRecord[];
}

const getNormativa = async (pool: Pool, numero: string): Promise<NormativaRecord[]> => {
  const result = await pool.query<NormativaRecord>(
    `SELECT id_normativa AS "idNormativa", titulo, tipo, numero, estado
     FROM normativa
     WHERE regexp_replace(COALESCE(numero, ''), '[^0-9]', '', 'g') = $1
     ORDER BY id_normativa`,
    [numero]
  );
  return result.rows;
};

const getDocuments = async (pool: Pool, idNormativa: string): Promise<DocumentRecord[]> => {
  const result = await pool.query<DocumentRecord>(
    `SELECT id_normativa AS "idNormativa", id_documento AS "idDocumento", nombre, version,
            es_version_actual AS "esVersionActual", url_fuente AS "urlFuente",
            storage_bucket AS "storageBucket", storage_path AS "storagePath"
     FROM documento_legal
     WHERE id_normativa = $1
     ORDER BY CASE WHEN version ~ '^[0-9]+$' THEN version::INTEGER ELSE 0 END,
              fecha_creacion, id_documento`,
    [idNormativa]
  );
  return result.rows;
};

const sameSnapshot = (
  before: NormativaRecord,
  beforeDocuments: DocumentRecord[],
  after: NormativaRecord,
  afterDocuments: DocumentRecord[]
): boolean =>
  before.idNormativa === after.idNormativa &&
  before.titulo === after.titulo &&
  before.tipo === after.tipo &&
  before.numero === after.numero &&
  JSON.stringify(beforeDocuments) === JSON.stringify(afterDocuments);

const getLockedDocuments = async (
  client: PoolClient,
  idNormativas: string[]
): Promise<DocumentRecord[]> => {
  const result = await client.query<DocumentRecord>(
    `SELECT id_normativa AS "idNormativa", id_documento AS "idDocumento", nombre, version,
            es_version_actual AS "esVersionActual", url_fuente AS "urlFuente",
            storage_bucket AS "storageBucket", storage_path AS "storagePath"
     FROM documento_legal
     WHERE id_normativa = ANY($1::uuid[])
     ORDER BY id_normativa,
              CASE WHEN version ~ '^[0-9]+$' THEN version::INTEGER ELSE 0 END,
              fecha_creacion, id_documento
     FOR UPDATE`,
    [idNormativas]
  );
  return result.rows;
};

const validateStorageReferences = (documents: DocumentRecord[]): string[] => {
  const paths = new Set<string>();

  for (const document of documents) {
    if (document.urlFuente?.startsWith('supabase://') && (!document.storageBucket || !document.storagePath)) {
      throw new Error(
        `La versión ${document.version ?? '(sin número)'} tiene una referencia de Storage incompleta. No se eliminó nada.`
      );
    }

    if (!document.storagePath) continue;
    if (document.storageBucket !== SupabaseStorageService.bucket) {
      throw new Error(
        `La versión ${document.version ?? '(sin número)'} usa el bucket "${document.storageBucket ?? '(vacío)'}", ` +
          `distinto del configurado "${SupabaseStorageService.bucket}". No se eliminó nada.`
      );
    }
    paths.add(document.storagePath);
  }

  return [...paths];
};

const confirmDeletion = async (numero: string): Promise<boolean> => {
  const terminal = createInterface({ input: stdin, output: stdout });
  try {
    const answer = await terminal.question(`Para borrar todo y continuar, escribe ELIMINAR ${numero}: `);
    return answer.trim() === `ELIMINAR ${numero}`;
  } finally {
    terminal.close();
  }
};

const main = async (): Promise<void> => {
  const numero = process.argv[2];
  if (!numero || !/^\d+$/.test(numero)) {
    throw new Error('Indica el número de la normativa, por ejemplo: npm run normativa:delete -- 5516');
  }

  const pool = new Pool({ connectionString: config.database.vectorial });
  try {
    const matches = await getNormativa(pool, numero);
    if (matches.length === 0) {
      console.log(`No se encontró una normativa cuyo número sea ${numero}. No se realizó ningún cambio.`);
      return;
    }

    const targets: NormativaTarget[] = [];
    for (const normativa of matches) {
      targets.push({
        normativa,
        documents: await getDocuments(pool, normativa.idNormativa),
      });
    }
    const allDocuments = targets.flatMap((target) => target.documents);
    const storagePaths = validateStorageReferences(allDocuments);
    if (storagePaths.length > 0 && (!config.supabase.url || !config.supabase.serviceRoleKey)) {
      throw new Error('Supabase Storage no está configurado. No se eliminó nada.');
    }

    console.log(`\nEncontré ${targets.length} registro(s) de la norma ${numero}.`);
    console.log('Se borrarán todos los registros encontrados y todas sus versiones:');
    for (const target of targets) {
      const { normativa, documents } = target;
      console.log(`\n  ${normativa.tipo ?? '(sin tipo)'} ${normativa.numero ?? numero} — ${normativa.estado}`);
      console.log(`  ${normativa.titulo}`);
      if (documents.length === 0) {
        console.log('    Sin versiones registradas');
      }
      for (const document of documents) {
        const current = document.esVersionActual ? ' (seleccionada para RAG)' : '';
        console.log(`    v${document.version ?? '?'}${current}: ${document.nombre}`);
      }
    }
    console.log(`\nTotal de versiones: ${allDocuments.length}`);
    console.log(`  Objetos de Storage que se limpiarán: ${storagePaths.length}`);
    console.log('  Se conservan los PDF locales del proyecto para que puedas volver a cargarlos.\n');

    if (!(await confirmDeletion(numero))) {
      console.log('Confirmación no coincidente. No se realizó ningún cambio.');
      return;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const idsNormativas = targets.map((target) => target.normativa.idNormativa);
      const lockedNormativas = await client.query<NormativaRecord>(
        `SELECT id_normativa AS "idNormativa", titulo, tipo, numero, estado
         FROM normativa
         WHERE id_normativa = ANY($1::uuid[])
           AND regexp_replace(COALESCE(numero, ''), '[^0-9]', '', 'g') = $2
         ORDER BY id_normativa
         FOR UPDATE`,
        [idsNormativas, numero]
      );
      const lockedDocuments = await getLockedDocuments(client, idsNormativas);
      const latestById = new Map(lockedNormativas.rows.map((record) => [record.idNormativa, record]));
      const lockedDocumentsById = new Map<string, DocumentRecord[]>();
      for (const document of lockedDocuments) {
        const records = lockedDocumentsById.get(document.idNormativa) ?? [];
        records.push(document);
        lockedDocumentsById.set(document.idNormativa, records);
      }

      const snapshotsUnchanged = targets.every(({ normativa, documents }) => {
        const latestNormativa = latestById.get(normativa.idNormativa);
        const latestDocuments = lockedDocumentsById.get(normativa.idNormativa) ?? [];
        return latestNormativa && sameSnapshot(normativa, documents, latestNormativa, latestDocuments);
      });
      if (lockedNormativas.rowCount !== targets.length || !snapshotsUnchanged) {
        throw new Error('La normativa o sus versiones cambiaron desde la vista previa. Vuelve a ejecutar el script.');
      }

      const deleted = await client.query(
        'DELETE FROM normativa WHERE id_normativa = ANY($1::uuid[])',
        [idsNormativas]
      );
      if (deleted.rowCount !== targets.length) {
        throw new Error('No se pudieron eliminar todos los registros seleccionados. Se revirtió la operación.');
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    const storageFailures: string[] = [];
    for (const path of storagePaths) {
      try {
        await SupabaseStorageService.remove(path);
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'Error desconocido';
        storageFailures.push(`${path}: ${reason}`);
      }
    }

    if (storageFailures.length > 0) {
      throw new Error(
        `La normativa y sus versiones ya se eliminaron de PostgreSQL, pero no se pudieron borrar estos objetos ` +
          `de Storage:\n${storageFailures.map((failure) => `  - ${failure}`).join('\n')}\n` +
          'El reingreso de la norma está habilitado; limpia esos objetos de Storage manualmente.'
      );
    }

    console.log(`\nNormativa ${numero}: ${targets.length} registro(s) y ${allDocuments.length} versión(es) eliminados.`);
    console.log('Se eliminaron los registros de PostgreSQL y los objetos de Storage.');
  } finally {
    await pool.end();
  }
};

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Error desconocido';
  console.error(`Error: ${message}`);
  process.exitCode = 1;
});
