import { processPendingLegalDocuments } from '../modules/processing/legalProcessingService.js';

const configuredPollInterval = process.env.LEGAL_PROCESSING_POLL_INTERVAL_MS;
const pollIntervalMs = configuredPollInterval === undefined ? 30_000 : Number(configuredPollInterval);
if (!Number.isInteger(pollIntervalMs) || pollIntervalMs < 5_000 || pollIntervalMs > 900_000) {
  throw new Error('LEGAL_PROCESSING_POLL_INTERVAL_MS debe estar entre 5000 y 900000 milisegundos.');
}

let stopping = false;

const waitForNextPoll = async (): Promise<void> => {
  await new Promise<void>((resolve) => setTimeout(resolve, pollIntervalMs));
};

const stop = (): void => {
  stopping = true;
  console.log('Se detendrá el trabajador de procesamiento normativo después del ciclo actual.');
};

process.once('SIGINT', stop);
process.once('SIGTERM', stop);

if (!process.env.OPENAI_API_KEY) {
  throw new Error('Configura OPENAI_API_KEY en .env antes de iniciar el trabajador normativo.');
}

console.log(`Trabajador normativo iniciado; intervalo de consulta: ${pollIntervalMs} ms.`);

while (!stopping) {
  try {
    const result = await processPendingLegalDocuments();
    if (result.processed.length > 0 || result.errors.length > 0) {
      console.log('Ciclo de procesamiento normativo finalizado:', {
        procesados: result.processed.length,
        errores: result.errors.length,
      });
    }
  } catch (error) {
    console.error('Falló el ciclo del trabajador de procesamiento normativo:', error);
  }

  if (!stopping) await waitForNextPoll();
}
