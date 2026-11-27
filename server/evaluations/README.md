# Evaluación técnica del motor RAG

Ejecutar desde la raíz del proyecto:

```powershell
npm run evaluate:rag
```

El script carga `.env`, inspecciona las bases PostgreSQL de sistema y vectorial, y ejecuta secuencialmente los seis casos de `legal-rag-suite.json` llamando al `askLegalQuestion` de producción. No usa el endpoint del chat, no crea conversaciones y no escribe ni regenera documentos, fragmentos o embeddings. Las llamadas a embeddings y al modelo generativo usan la configuración y las credenciales locales existentes; pueden consumir saldo del proveedor.

Cada ejecución crea un directorio con identificador único bajo `server/evaluations/results/`, con:

- `report.json`: configuración efectiva observada, configuración técnica, cada consulta y respuesta, fragmentos candidatos y finales, contexto exacto, puntajes, tiempos y contadores de uso disponibles.
- `cases.csv`: una fila por consulta, incluyendo contexto, respuesta y estado de revisión.
- `fragments.csv`: una fila por fragmento final recuperado, en orden, con la referencia, el puntaje y el texto.

Para guardar los informes en otra carpeta, definir `RAG_EVAL_DIR` en el entorno antes de ejecutar el comando. No guardar en este directorio claves ni archivos `.env`.

La pertinencia temática, suficiencia jurídica, redundancia, fidelidad y validez legal quedan pendientes de revisión humana. Hasta que se etiqueten resultados relevantes de referencia, el informe no calcula Precision@K, Recall@K, MRR ni porcentajes de pertinencia. El puntaje de similitud no se interpreta como prueba de corrección jurídica. No se calcula costo monetario; el informe conserva los tiempos y los contadores de uso que devuelvan las APIs.

Si una base de datos no está disponible o una consulta falla, el script conserva el error saneado en el reporte, continúa con los demás casos cuando sea posible y termina con código distinto de cero.
