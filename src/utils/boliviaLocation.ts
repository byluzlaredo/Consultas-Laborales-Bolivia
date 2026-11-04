import { DEPARTAMENTOS_BOLIVIA, type DepartamentoBolivia } from '../types/auth';

export interface BoliviaLocation {
  department: DepartamentoBolivia;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export const confirmManualBoliviaLocation = (
  department: string
): BoliviaLocation | null => {
  const validDepartment = DEPARTAMENTOS_BOLIVIA.find((candidate) => candidate === department);
  return validDepartment ? { department: validDepartment } : null;
};

export const formatBoliviaLocationForHeading = (location: BoliviaLocation): string => location.department;

export type CurrentPositionProvider = Pick<Geolocation, 'getCurrentPosition'>;
export type ReverseGeocoder = (coordinates: Coordinates) => Promise<BoliviaLocation>;

const normalize = (value: string): string => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase('es')
  .replace(/\b(departamento|department|departament|province|provincia)\b/g, '')
  .replace(/^\s*de\s+/, '')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

export const parseBoliviaLocation = (address: Record<string, unknown>): BoliviaLocation => {
  const departmentValue = [address.state, address.province, address.region]
    .find((value): value is string => typeof value === 'string' && value.trim().length > 0);
  const department = departmentValue
    ? DEPARTAMENTOS_BOLIVIA.find((candidate) => normalize(candidate) === normalize(departmentValue))
    : undefined;
  if (!department) {
    throw new Error('No se pudo determinar el departamento de tu ubicación.');
  }
  return { department };
};

export const reverseGeocodeBolivia = async (
  coordinates: Coordinates,
  fetcher: typeof fetch = fetch
): Promise<BoliviaLocation> => {
  const query = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    countrycodes: 'bo',
    'accept-language': 'es',
    lat: String(coordinates.latitude),
    lon: String(coordinates.longitude),
  });
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetcher(`https://nominatim.openstreetmap.org/reverse?${query}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('El servicio de geocodificación no está disponible.');
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || !('address' in data)
      || !data.address || typeof data.address !== 'object') {
      throw new Error('No se pudo determinar el departamento de tu ubicación.');
    }
    return parseBoliviaLocation(data.address as Record<string, unknown>);
  } finally {
    globalThis.clearTimeout(timeout);
  }
};

export const detectBoliviaLocation = async (
  geolocation: CurrentPositionProvider | undefined,
  reverseGeocoder: ReverseGeocoder = reverseGeocodeBolivia
): Promise<BoliviaLocation> => {
  if (!geolocation) throw new Error('Este navegador no admite la detección de ubicación.');

  const coordinates = await new Promise<Coordinates>((resolve, reject) => {
    geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      (error) => reject(new Error(
        error.code === 1
          ? 'No se concedió permiso para acceder a la ubicación.'
          : 'No se pudo obtener tu ubicación actual.'
      )),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
    );
  });
  return reverseGeocoder(coordinates);
};
