import { config } from '../../config/index.js';

const requestTimeoutMs = 30_000;
const maxPdfBytes = 20 * 1024 * 1024;

const getStorageConfig = (): { url: string; key: string; bucket: string } => {
  const { url, serviceRoleKey, storageBucket } = config.supabase;
  if (!url || !serviceRoleKey) {
    throw new Error('Supabase Storage no está configurado en el servidor.');
  }
  return { url, key: serviceRoleKey, bucket: storageBucket };
};

const encodeObjectPath = (objectPath: string): string =>
  objectPath.split('/').map(encodeURIComponent).join('/');

const storageRequest = async (
  endpoint: string,
  init: RequestInit
): Promise<Response> => {
  const { url, key } = getStorageConfig();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    const response = await fetch(`${url}/storage/v1${endpoint}`, {
      ...init,
      signal: controller.signal,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        ...init.headers,
      },
    });
    return response;
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Error de red desconocido';
    throw new Error(`No se pudo comunicar con Supabase Storage: ${reason}`);
  } finally {
    clearTimeout(timeout);
  }
};

const getFailureMessage = async (response: Response): Promise<string> => {
  const body = await response.text();
  if (!body) return `Supabase Storage respondió con HTTP ${response.status}.`;

  try {
    const parsed = JSON.parse(body) as { message?: string; error?: string };
    return parsed.message || parsed.error || `Supabase Storage respondió con HTTP ${response.status}.`;
  } catch {
    return `Supabase Storage respondió con HTTP ${response.status}.`;
  }
};

export class SupabaseStorageService {
  static get bucket(): string {
    return config.supabase.storageBucket;
  }

  static async upload(objectPath: string, file: Buffer): Promise<void> {
    const response = await storageRequest(
      `/object/${encodeURIComponent(this.bucket)}/${encodeObjectPath(objectPath)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/pdf',
          'x-upsert': 'false',
        },
        body: new Uint8Array(file),
      }
    );
    if (!response.ok) throw new Error(await getFailureMessage(response));
  }

  static async remove(objectPath: string): Promise<void> {
    const response = await storageRequest(`/object/${encodeURIComponent(this.bucket)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: [objectPath] }),
    });
    if (!response.ok) throw new Error(await getFailureMessage(response));
  }

  static async createSignedUrl(objectPath: string, expiresIn = 300): Promise<string> {
    const response = await storageRequest(
      `/object/sign/${encodeURIComponent(this.bucket)}/${encodeObjectPath(objectPath)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiresIn }),
      }
    );
    if (!response.ok) throw new Error(await getFailureMessage(response));

    const body = (await response.json()) as { signedURL?: string; signedUrl?: string };
    const signedPath = body.signedURL || body.signedUrl;
    if (!signedPath) throw new Error('Supabase Storage no devolvió una URL firmada.');
    return signedPath.startsWith('http') ? signedPath : `${config.supabase.url}/storage/v1${signedPath}`;
  }

  static async download(objectPath: string): Promise<Buffer> {
    const response = await storageRequest(
      `/object/${encodeURIComponent(this.bucket)}/${encodeObjectPath(objectPath)}`,
      { method: 'GET' }
    );
    if (!response.ok) throw new Error(await getFailureMessage(response));

    const declaredLength = response.headers.get('content-length');
    if (declaredLength && Number(declaredLength) > maxPdfBytes) {
      throw new Error('El PDF excede el límite de descarga de 20 MB.');
    }

    if (!response.body) {
      throw new Error('Supabase Storage devolvió un archivo sin contenido.');
    }

    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxPdfBytes) {
          await reader.cancel();
          throw new Error('El PDF excede el límite de descarga de 20 MB.');
        }
        chunks.push(Buffer.from(value));
      }
    } finally {
      reader.releaseLock();
    }

    return Buffer.concat(chunks, totalBytes);
  }

  static async listObjects(
    prefix: string,
    limit: number,
    offset: number
  ): Promise<Array<{ name: string; id: string | null; updated_at?: string }>> {
    const response = await storageRequest(`/object/list/${encodeURIComponent(this.bucket)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prefix,
        limit,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      }),
    });
    if (!response.ok) throw new Error(await getFailureMessage(response));
    const entries = await response.json() as Array<{ name: string; id: string | null; updated_at?: string }>;
    if (!Array.isArray(entries)) throw new Error('Supabase Storage devolvió un listado de objetos inválido.');
    return entries;
  }
}
