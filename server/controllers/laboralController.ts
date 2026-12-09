import type { Request, Response } from 'express';
import { Pool } from 'pg';
import { generarInforme, INVALID_BENEFITS_INPUT_MESSAGE, normalizeBenefitsMotivo, validateBenefitsInput, type BenefitsCalculationOutput } from '../services/benefitsCalculationService';
import { executeBenefitsCalculationTool } from '../services/benefitsCalculationTool';

const pool = new Pool({ connectionString: process.env.DATABASE_SISTEMA_URL || 'postgresql://postgres:postgres@127.0.0.1:55432/db_sistema' });

const getAuthenticatedUserId = (req: Request): number => Number(req.user?.id);

export const createLaborDocument = async (req: Request, res: Response): Promise<void> => {
  const { tipo, titulo, contenido, formato = 'PDF' } = req.body;
  const userId = getAuthenticatedUserId(req);
  if (!userId || !String(tipo ?? '').trim() || !String(titulo ?? '').trim() || !String(contenido ?? '').trim()) {
    res.status(400).json({ success: false, message: 'Complete todos los campos obligatorios para generar el documento' });
    return;
  }
  if (!['PDF', 'DOCX'].includes(String(formato).toUpperCase())) {
    res.status(400).json({ success: false, message: 'Error al procesar el archivo. Intente exportar nuevamente' });
    return;
  }
  try {
    const typeResult = await pool.query<{ id_tipo: number }>('SELECT id_tipo FROM tipo_documento WHERE nombre = $1 LIMIT 1', [String(tipo).trim()]);
    const typeId = typeResult.rows[0]?.id_tipo || (await pool.query<{ id_tipo: number }>('INSERT INTO tipo_documento (nombre) VALUES ($1) RETURNING id_tipo', [String(tipo).trim()])).rows[0].id_tipo;
    const result = await pool.query('INSERT INTO documento_laboral (id_usuario, id_tipo, titulo, contenido, formato) VALUES ($1, $2, $3, $4, $5) RETURNING *', [userId, typeId, String(titulo).trim().slice(0, 255), String(contenido).trim(), String(formato).toUpperCase()]);
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) { console.error('Error al guardar el documento laboral', error); res.status(500).json({ success: false, message: 'Error al procesar el archivo. Intente exportar nuevamente' }); }
};

export const calculateBenefits = async (req: Request, res: Response): Promise<void> => {
  const {
    razonSocial = '',
    actividadEconomica = '',
    domicilioEmpresa = '',
    nombreTrabajador = '',
    ci = '',
    edad,
    estadoCivil = '',
    profesion = '',
    fechaIngreso,
    fechaRetiro,
    motivo,
    salarioMes1,
    salarioMes2,
    salarioMes3,
    diasVacacionesPendientes = 0,
    diasSueldoPendientePago = 0,
    primaLegal = 0,
    deducciones = 0,
  } = req.body;

  const parseNumericField = (val: unknown): number =>
    Number(String(val ?? 0).trim().replace(',', '.'));

  const salarios = [salarioMes1, salarioMes2, salarioMes3].map(parseNumericField);
  const parsedEdad = edad !== undefined && edad !== '' && Number.isFinite(Number(edad)) && Number(edad) >= 0
    ? Math.trunc(Number(edad))
    : undefined;
  const canonicalMotivo = normalizeBenefitsMotivo(motivo) ?? motivo;

  const calculationInput = {
    datosGenerales: {
      razonSocial: String(razonSocial ?? '').trim(),
      actividadEconomica: String(actividadEconomica ?? '').trim(),
      domicilioEmpresa: String(domicilioEmpresa ?? '').trim(),
      nombreTrabajador: String(nombreTrabajador ?? '').trim(),
      ci: String(ci ?? '').trim(),
      edad: parsedEdad,
      estadoCivil: String(estadoCivil ?? '').trim(),
      profesion: String(profesion ?? '').trim(),
    },
    fechaIngreso: String(fechaIngreso ?? ''),
    fechaRetiro: String(fechaRetiro ?? ''),
    motivo: canonicalMotivo,
    salarioMes1: salarios[0],
    salarioMes2: salarios[1],
    salarioMes3: salarios[2],
    diasVacacionesPendientes: parseNumericField(diasVacacionesPendientes),
    diasSueldoPendientePago: parseNumericField(diasSueldoPendientePago),
    primaLegal: parseNumericField(primaLegal),
    deducciones: parseNumericField(deducciones),
  } as const;

  const validation = validateBenefitsInput(calculationInput);
  if (!validation.valid) {
    res.status(400).json({ success: false, message: INVALID_BENEFITS_INPUT_MESSAGE });
    return;
  }

  try {
    // Ejecutar cálculo mediante la herramienta determinista de beneficios laborales bolivianos
    const toolOutput = executeBenefitsCalculationTool({
      datos_generales: {
        razon_social: calculationInput.datosGenerales.razonSocial,
        actividad_economica: calculationInput.datosGenerales.actividadEconomica,
        domicilio_empresa: calculationInput.datosGenerales.domicilioEmpresa,
        nombre_trabajador: calculationInput.datosGenerales.nombreTrabajador,
        ci: calculationInput.datosGenerales.ci,
        ...(parsedEdad !== undefined ? { edad: parsedEdad } : {}),
        estado_civil: calculationInput.datosGenerales.estadoCivil,
        profesion_ocupacion: calculationInput.datosGenerales.profesion,
        fecha_ingreso: calculationInput.fechaIngreso,
        fecha_retiro: calculationInput.fechaRetiro,
        motivo_retiro: calculationInput.motivo,
      },
      liquidacion_promedio_indemnizable: {
        salario_mes_1: calculationInput.salarioMes1,
        salario_mes_2: calculationInput.salarioMes2,
        salario_mes_3: calculationInput.salarioMes3,
      },
      beneficios_sociales: {
        dias_vacaciones_pendientes: calculationInput.diasVacacionesPendientes,
        sueldos_devengados_dias: calculationInput.diasSueldoPendientePago,
        prima_legal_monto: calculationInput.primaLegal,
      },
      deducciones: {
        deducciones_monto: calculationInput.deducciones,
      },
    });

    const resultado = toolOutput.resultado as BenefitsCalculationOutput;
    const informe = generarInforme(resultado);

    res.json({
      success: true,
      data: {
        resultado,
        toolOutput,
        informe,
      },
    });
  } catch (error) {
    console.error('Error en cálculo de beneficios:', error);
    res.status(500).json({ success: false, message: 'Error al procesar la estimación de beneficios' });
  }
};

export const getHistory = async (req: Request, res: Response): Promise<void> => {
  const userId = getAuthenticatedUserId(req);
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    res.status(401).json({ success: false, message: 'Sesión no válida' });
    return;
  }

  try {
    const [documents, chats] = await Promise.all([
      pool.query(
        'SELECT d.id_documento AS id, d.titulo AS title, d.contenido AS content, d.formato, d.fecha_creacion AS created_at FROM documento_laboral AS d WHERE d.id_usuario = $1 ORDER BY d.fecha_creacion DESC',
        [userId]
      ),
      pool.query(
        'SELECT c.id_chat AS id, c.titulo AS title, c.fecha_creacion AS created_at FROM chat AS c WHERE c.id_usuario = $1 ORDER BY c.fecha_creacion DESC',
        [userId]
      ),
    ]);
    res.json({ success: true, data: { documents: documents.rows, chats: chats.rows } });
  } catch (error) {
    console.error('Error al cargar el historial personal', error);
    res.status(500).json({ success: false, message: 'No se pudo cargar el historial.' });
  }
};
