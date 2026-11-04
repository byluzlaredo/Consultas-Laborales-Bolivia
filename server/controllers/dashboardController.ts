import type { Request, Response } from 'express';
import { queryDb } from '../database/index.js';

interface DailyActivityRow {
  fecha: string;
  total: number;
}

export const getDashboardActivityController = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [consultations, lastAccesses, documents] = await Promise.all([
      queryDb<DailyActivityRow>(
        `WITH days AS (
           SELECT generate_series(CURRENT_DATE - 13, CURRENT_DATE, INTERVAL '1 day')::DATE AS day
         )
         SELECT TO_CHAR(days.day, 'YYYY-MM-DD') AS fecha, COUNT(consulta.id_consulta)::INTEGER AS total
         FROM days
         LEFT JOIN consulta
           ON consulta.fecha_consulta >= days.day
          AND consulta.fecha_consulta < days.day + INTERVAL '1 day'
         GROUP BY days.day
         ORDER BY days.day`
      ),
      queryDb<DailyActivityRow>(
        `WITH days AS (
           SELECT generate_series(CURRENT_DATE - 13, CURRENT_DATE, INTERVAL '1 day')::DATE AS day
         )
         SELECT TO_CHAR(days.day, 'YYYY-MM-DD') AS fecha, COUNT(usuario.id_usuario)::INTEGER AS total
         FROM days
         LEFT JOIN usuario
           ON usuario.ultimo_acceso >= days.day
          AND usuario.ultimo_acceso < days.day + INTERVAL '1 day'
         GROUP BY days.day
         ORDER BY days.day`
      ),
      queryDb<DailyActivityRow>(
        `WITH days AS (
           SELECT generate_series(CURRENT_DATE - 13, CURRENT_DATE, INTERVAL '1 day')::DATE AS day
         )
         SELECT TO_CHAR(days.day, 'YYYY-MM-DD') AS fecha, COUNT(documento_legal.id_documento)::INTEGER AS total
         FROM days
         LEFT JOIN documento_legal
           ON documento_legal.fecha_creacion >= days.day
          AND documento_legal.fecha_creacion < days.day + INTERVAL '1 day'
         GROUP BY days.day
         ORDER BY days.day`,
        [],
        true
      ),
    ]);

    const countsByDate = (rows: DailyActivityRow[]): Map<string, number> =>
      new Map(rows.map((row) => [row.fecha, Number(row.total)]));
    const accessesByDate = countsByDate(lastAccesses);
    const documentsByDate = countsByDate(documents);
    const days = consultations.map((day) => ({
      fecha: day.fecha,
      consultas: Number(day.total),
      usuariosUltimoAcceso: accessesByDate.get(day.fecha) ?? 0,
      documentosCargados: documentsByDate.get(day.fecha) ?? 0,
    }));

    res.status(200).json({ success: true, data: days });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al obtener la actividad del sistema';
    res.status(500).json({ success: false, message });
  }
};
