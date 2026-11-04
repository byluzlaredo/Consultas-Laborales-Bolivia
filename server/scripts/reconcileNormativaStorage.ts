import { queryDb } from '../database/index.js';
import { SupabaseStorageService } from '../modules/normativa/supabaseStorage.service.js';

const pageSize = 1000;
const minimumAgeMs = 24 * 60 * 60 * 1000;
const deleteOrphans = process.argv.includes('--delete');

interface StoredObject {
  path: string;
  updated_at?: string;
}

const listBucketObjects = async (prefix = '', depth = 0): Promise<StoredObject[]> => {
  if (depth > 8) throw new Error('El árbol del bucket excede la profundidad permitida.');
  const found: StoredObject[] = [];

  for (let offset = 0; ; offset += pageSize) {
    const entries = await SupabaseStorageService.listObjects(prefix, pageSize, offset);
    for (const entry of entries) {
      const objectPath = prefix ? `${prefix.replace(/\/+$/, '')}/${entry.name}` : entry.name;
      if (entry.id) {
        found.push({ path: objectPath, updated_at: entry.updated_at });
      } else {
        found.push(...await listBucketObjects(objectPath, depth + 1));
      }
    }
    if (entries.length < pageSize) break;
  }
  return found;
};

const main = async (): Promise<void> => {
  const objects = await listBucketObjects();
  const records = await queryDb<{ storage_path: string }>(
    `SELECT storage_path FROM documento_legal
     WHERE storage_bucket = $1 AND storage_path IS NOT NULL`,
    [SupabaseStorageService.bucket],
    true
  );
  const referencedPaths = new Set(records.map((record) => record.storage_path));
  const orphans = objects.filter((object) => !referencedPaths.has(object.path));
  const cutoff = Date.now() - minimumAgeMs;
  const eligible = orphans.filter((object) => {
    const updatedAt = object.updated_at ? Date.parse(object.updated_at) : Number.NaN;
    return Number.isFinite(updatedAt) && updatedAt < cutoff;
  });

  console.info(`Objetos en bucket: ${objects.length}`);
  console.info(`Objetos sin referencia en PostgreSQL: ${orphans.length}`);
  console.info(`Objetos huérfanos con más de 24 horas: ${eligible.length}`);
  for (const object of orphans) {
    console.info(`${object.path}${eligible.includes(object) ? '' : ' (retenido: reciente o sin fecha)'}`);
  }

  if (deleteOrphans) {
    for (const object of eligible) {
      await SupabaseStorageService.remove(object.path);
      console.info(`Eliminado: ${object.path}`);
    }
  } else if (eligible.length > 0) {
    console.info('Ejecución de solo lectura. Agrega --delete para borrar únicamente los huérfanos elegibles.');
  }
};

main().catch((error: unknown) => {
  console.error('Falló la reconciliación de Supabase Storage:', error);
  process.exitCode = 1;
});
