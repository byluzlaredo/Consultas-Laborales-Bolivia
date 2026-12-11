# Bitácora: cómo se conectó OpenAI al proyecto

## Alcance

Esta bitácora documenta únicamente la configuración de OpenAI y su integración con Consulta Laboral Bolivia. No describe cómo instalar Windows, Node.js, Docker, clonar el repositorio ni preparar el equipo.

## Aclaración: OpenAI no se instala en la computadora

En este proyecto no se instaló un programa local llamado “OpenAI” ni se agregó el paquete npm oficial `openai`. El servidor se conecta a los servicios alojados de OpenAI por HTTPS usando `fetch` y una clave API privada. La IA se ejecuta en OpenAI; el código de la aplicación controla las solicitudes y procesa sus respuestas.

## Bitácora de configuración e integración

### 1. Crear acceso a la API de OpenAI

1. Entrar a [OpenAI Platform](https://platform.openai.com/) con una cuenta.
2. Crear o seleccionar un proyecto para la aplicación.
3. Configurar el acceso a la API y revisar los límites y la facturación disponibles. La suscripción de ChatGPT no incluye automáticamente el consumo de la API.
4. Crear una clave API para el proyecto y guardarla en un lugar seguro. OpenAI muestra la clave al crearla; no se debe compartir ni guardar en el código.

Cada desarrollador o despliegue debe tener su propia clave. La clave personal de una persona no forma parte del repositorio ni de esta bitácora.

### 2. Guardar la clave para el backend

La integración lee la clave desde `OPENAI_API_KEY` en el archivo `.env`, que está excluido de Git:

```env
OPENAI_API_KEY=tu_clave_api
```

La clave se mantiene en el backend. No se debe cambiar a `VITE_OPENAI_API_KEY`, pegar en archivos del frontend, subir a Git ni incluir en capturas o documentos compartidos. Después de cambiar `.env`, se reinicia el backend para que lea la nueva variable.

### 3. Seleccionar los modelos usados

El proyecto separa las llamadas de conversación de la generación de vectores:

```env
OPENAI_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
OPENAI_EMBEDDING_DIMENSIONS=768
```

- `OPENAI_MODEL`: modelo que redacta respuestas del chat.
- `OPENAI_EMBEDDING_MODEL`: modelo que convierte los fragmentos de normativa en vectores.
- `OPENAI_EMBEDDING_DIMENSIONS`: dimensión solicitada para esos vectores. El valor 768 corresponde al esquema vectorial actual; no se debe cambiar sin migrar la base y reindexar los documentos.

Los valores de ejemplo deben confirmarse contra los modelos disponibles para la cuenta y la API al momento de configurar el proyecto. El servidor usa valores predeterminados si algunas variables no están definidas, pero se recomienda declararlas explícitamente en `.env`.

### 4. Conectar el chat

El servicio `server/services/ragChatService.ts` envía las solicitudes al endpoint de OpenAI Chat Completions (`/v1/chat/completions`) con `fetch`. La autorización se realiza en el servidor con `OPENAI_API_KEY`. El nombre del modelo proviene de `OPENAI_MODEL`.

En cada consulta, el backend prepara los mensajes con las instrucciones del asistente y el contenido recuperado por RAG. La respuesta se devuelve al chat y se registra en el historial de la aplicación. La página web no llama directamente a OpenAI ni recibe la clave.

### 5. Conectar embeddings para la búsqueda normativa

El servicio `server/services/openAIEmbeddings.ts` envía los textos al endpoint `/v1/embeddings` usando el modelo y dimensión configurados. Después, el proyecto almacena los vectores en PostgreSQL con pgvector para permitir la búsqueda semántica.

El flujo de normativa que quedó conectado es:

1. El administrador carga un PDF de normativa.
2. El backend guarda el documento y extrae el texto.
3. El texto se separa en artículos y fragmentos.
4. El procesamiento solicita embeddings a OpenAI.
5. Se guardan los embeddings junto con el identificador de modelo.
6. El chat busca fragmentos relevantes y los entrega como contexto al modelo.

OpenAI no carga ni selecciona por sí solo la normativa. El PDF debe estar registrado, procesado, con una versión seleccionada para RAG y en estado de vigencia aplicable. La administración admite PDF y el procesamiento no incluye OCR para archivos escaneados sin texto seleccionable.

El trabajador de procesamiento se ejecuta por separado del servidor web. Cuando se quiere procesar la cola desde una terminal, se inicia con:

```powershell
npm run worker:legal
```

El procesamiento de PDFs genera llamadas de embeddings y puede consumir cuota o producir cargos. Por eso el trabajador no se inicia automáticamente junto con `npm run dev`.

### 6. Configurar los parámetros del chat

La configuración del modelo se divide en dos partes:

- En `.env` se configuran la clave y el nombre del modelo.
- En **Parámetros del modelo de IA**, un administrador puede configurar temperatura, límite máximo de tokens, cantidad máxima de fragmentos RAG y relevancia mínima. Las respuestas se mantienen siempre en extensión detallada; el límite de tokens es un techo técnico, no una cuota. La cantidad de fragmentos es un tope, no una cuota: se recuperan menos fuentes si los resultados restantes no son suficientemente pertinentes.

Todas las respuestas del chat se redactan con el modelo y los parámetros guardados. Las cifras comprobadas y las fuentes recuperadas por el RAG se entregan al modelo como datos; no se devuelven plantillas deterministas como respuesta final.

La página de administración no muestra la clave API y actualmente no permite editar la instrucción base. Las instrucciones predeterminadas siguen definidas en el backend. Si se cambia el modelo o la clave en `.env`, se reinicia el backend.

### 7. Conectar el cálculo laboral como herramienta

Se integró `calculate_bolivian_benefits` como herramienta que el modelo puede solicitar durante una consulta de cálculo. La herramienta no hace que OpenAI calcule por sí mismo los importes: el backend valida y envía los datos al motor determinista `server/services/benefitsCalculationService.ts`, y devuelve al modelo el resultado para que lo explique.

Si faltan datos requeridos, las instrucciones del flujo indican que el asistente debe pedirlos y no inventarlos. Los importes se presentan como estimaciones orientativas, no como una liquidación oficial.

### 8. Verificar que la conexión funcione

1. Confirma que las bases de datos configuradas para el sistema y el vector store estén disponibles.
2. Verifica que `.env` contenga `OPENAI_API_KEY` y que el valor corresponda a una clave activa con acceso y cuota disponibles.
3. Reinicia el backend después de cualquier cambio de variables.
4. Prueba el chat autenticado con una consulta laboral.
5. Para comprobar el RAG, carga y procesa previamente un PDF de prueba y pregunta por un contenido que aparezca en él.
6. Comprueba que las referencias correspondan a los fragmentos recuperados. Si no se alcanza la relevancia mínima, el sistema debe indicar que no encontró contexto aplicable.
7. Para probar embeddings, procesa un documento de prueba y confirma que haya fragmentos y vectores asociados a la versión correcta.
8. Para probar la herramienta de cálculo, solicita un cálculo proporcionando los datos requeridos y verifica que el desglose coincida con el resultado del motor del servidor.

### Evaluación repetible de recuperación RAG

El dataset `server/evaluations/rag-golden.json` contiene preguntas con fuentes esperadas verificadas contra los PDF del repositorio. Antes de ejecutar la evaluación, confirma que cada norma esté cargada, activa, procesada e indexada en la base vectorial, y que la API y las dos bases estén disponibles. Configura credenciales administrativas locales en `.env` y ejecuta:

```powershell
npm run evaluate:rag
```

El script inicia sesión en la API, envía cada pregunta con un `requestId` UUID y compara las citas devueltas con la norma y, cuando se especifica, el artículo esperados. Reporta precisión y cobertura de recuperación. También genera `server/evaluations/rag-evaluation-report.json`, con las respuestas y el texto de los fragmentos recuperados para revisar fidelidad, relevancia y validez jurídica; completa allí la rúbrica experta (escala de 1 a 5), afirmaciones no respaldadas, revisor y fecha. No asigna automáticamente una puntuación de alucinación o relevancia. Puedes cambiar la ruta con `RAG_EVAL_OUTPUT`.

Cada caso crea una interacción nueva en el historial y cada respuesta llama al modelo, por lo que puede consumir cuota. Revisa y limpia el historial de pruebas según las políticas del entorno. El reporte generado no se versiona porque contiene texto de consultas, respuestas y fuentes recuperadas.

Estas métricas evalúan recuperación/citas, no prueban por sí solas que cada afirmación de la respuesta esté sustentada ni que su interpretación jurídica sea correcta. Revisa manualmente cada respuesta contra los fragmentos recuperados y solicita validación profesional para conclusiones legales. El dataset es una base inicial pequeña; amplíalo con preguntas diversas revisadas por una persona experta antes de afirmar calidad general.

Durante el trabajo del proyecto se ejecutaron compilaciones y pruebas unitarias de las piezas modificadas. Estas pruebas no equivalen a certificar una conexión nueva con una cuenta OpenAI ni a validar jurídicamente los cálculos. Una prueba end-to-end con una clave real puede consumir cuota y escribir datos en las bases configuradas.

## Qué quedó implementado

- Conexión privada del backend con OpenAI para chat y embeddings.
- Selección independiente del modelo de chat y del modelo de embeddings por variables de entorno.
- Recuperación semántica con pgvector para proporcionar contexto normativo al chat.
- Procesamiento normativo de PDFs mediante una cola/trabajador explícito.
- Configuración administrativa de parámetros de generación y recuperación.
- Herramienta de cálculo laboral ejecutada por el motor del servidor.
- Respuestas e historial gestionados por la API de la aplicación, sin exponer la clave al navegador.

## Problemas comunes

| Problema | Revisión |
|---|---|
| El servidor indica que falta `OPENAI_API_KEY` | Revisar el `.env` de la raíz, el nombre exacto de la variable y reiniciar el backend. |
| OpenAI responde con error de autorización o cuota | Revisar que la clave siga activa, pertenezca al proyecto correcto y que la API tenga acceso y cuota. |
| El chat responde que no encontró contexto | Verificar que haya PDFs procesados, versión seleccionada, vigencia aplicable y un umbral de relevancia adecuado. |
| Error al generar embeddings | Revisar clave, modelo habilitado, conexión a PostgreSQL y que `OPENAI_EMBEDDING_DIMENSIONS` coincida con la columna vectorial. |
| El chat funciona, pero no cita normativa | La generación de texto y la recuperación RAG son partes diferentes; confirmar primero el procesamiento de documentos y la búsqueda vectorial. |

## Seguridad y costos

- No compartas la clave API ni la guardes en el repositorio.
- Revoca y reemplaza la clave si crees que alguien tuvo acceso.
- Revisa los límites de gasto y uso disponibles en la cuenta de OpenAI.
- Las solicitudes de chat y embeddings pueden generar cargos según el modelo y el volumen.
- Los modelos, precios, permisos y límites disponibles pueden cambiar; verifica la información actual en OpenAI Platform.
