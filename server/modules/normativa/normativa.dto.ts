export type NormativaTipo =
  | 'Ley'
  | 'Decreto Supremo'
  | 'Resolución Ministerial'
  | 'Código'
  | 'Decreto Ley'
  | 'Jurisprudencia'
  | 'Instructivo';

// DTO para carga de normativa
export interface UploadNormativaDto {
  titulo: string;
  tipo: NormativaTipo;
  numero: string;
  fuente: string;
  fecha_publicacion: string; // YYYY-MM-DD
}

// DTO para actualizar normativa
export interface UpdateNormativaDto {
  titulo?: string;
  tipo?: NormativaTipo;
  numero?: string;
  fuente?: string;
  fecha_publicacion?: string;
  estado?: 'ACTIVO' | 'DEROGADA' | 'MODIFICADA' | 'INACTIVO';
}

// DTO para cambiar estado
export interface ChangeStatusDto {
  estado: 'ACTIVO' | 'DEROGADA' | 'MODIFICADA' | 'INACTIVO';
  errorMessage?: string;
}

// Response de normativa
export interface NormativaResponse {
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
  version: number;
  cantidad_versiones?: number;
  activa: boolean;
}

// Response de versión
export interface VersionResponse {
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
