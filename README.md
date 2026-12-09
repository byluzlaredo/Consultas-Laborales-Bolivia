# Consulta Laboral Bolivia

Aplicación web con autenticación, registro y recuperación de contraseña para la plataforma Consulta Laboral Bolivia.

## Tecnologías

- React + Vite + TypeScript
- Tailwind CSS
- Express + Node.js
- PostgreSQL / pgvector
- OpenAI API (chat y embeddings)

## Scripts

```bash
npm install
docker compose up -d
npm run dev
npm run build
```

En Windows, también puedes iniciar Docker, las bases de datos, el frontend y el backend con:

```powershell
.\start-project.ps1
```

`npm run dev` inicia Vite y la API Express al mismo tiempo. PostgreSQL debe estar ejecutándose con Docker Compose; la API utiliza los puertos `55432` y `55433` para sus bases de datos.

## Gestión de normativa jurídica

La gestión de documentos conserva el PostgreSQL y la autenticación JWT actuales. El contenido de los PDF se almacena en un bucket privado de Supabase Storage; los metadatos y rutas de objetos permanecen en la base `db_vectorial` configurada por `DATABASE_VECTORIAL_URL`. Para usar Supabase PostgreSQL, configura esa variable con la cadena de conexión PostgreSQL del proyecto. El servidor no usa Supabase Auth ni reemplaza el JWT existente.

### Configuración del servidor

Configura en `.env` (no en variables `VITE_*`):

- `SUPABASE_URL`: URL del proyecto Supabase.
- `SUPABASE_SERVICE_ROLE_KEY`: clave de servicio, solo en el backend. No la publiques ni la uses en el frontend.
- `SUPABASE_STORAGE_BUCKET`: nombre del bucket privado; debe coincidir con `normativa-laboral-private` o con el nombre configurado en la base.
- `DATABASE_VECTORIAL_URL`: conexión PostgreSQL a la base que contiene `normativa`, `documento_legal` y las tablas RAG.

`.env.example` contiene nombres y valores vacíos para credenciales. Si el valor de contraseña que antes aparecía ahí se utilizó en algún entorno, rótalo antes de desplegar.

### Migraciones y bucket

1. Haz una copia de seguridad de `db_vectorial`.
2. Ejecuta `migrations/001_normativa_storage_versioning.sql` una vez contra `DATABASE_VECTORIAL_URL`. Es aditiva: conserva tablas y versiones previas, separa vigencia de procesamiento y activa RLS sin políticas de acceso directo.
3. En el SQL Editor del proyecto Supabase, ejecuta `migrations/002_supabase_storage_bucket.sql`. Crea/actualiza el bucket privado con límite de 20 MB y MIME permitido `application/pdf`; deliberadamente no permite lecturas o escrituras directas desde clientes anónimos o autenticados.
4. Ejecuta `migrations/003_legal_processing_worker.sql` una vez contra `DATABASE_VECTORIAL_URL`. Añade el estado del trabajo, los intentos y los tiempos necesarios para recuperar tareas interrumpidas.
5. Ejecuta `migrations/006_normativa_upload_deduplication.sql` una vez contra `DATABASE_VECTORIAL_URL`. Guarda el SHA-256 de cada PDF y evita registrar el mismo archivo dos veces.
6. Reinicia el backend tras configurar las variables. Las operaciones de gestión requieren el JWT de la aplicación y rol `ADMINISTRADOR`. El backend usa la clave de servicio únicamente para Storage y entrega URLs firmadas de corta duración a usuarios autenticados.

El backend accede a PostgreSQL mediante `pg` y la conexión de `DATABASE_VECTORIAL_URL`; no hay acceso a tablas expuesto directamente al navegador. Si se usa Supabase PostgreSQL, el rol de esa conexión debe poder modificar el esquema y ser propietario de las tablas (o tener permisos equivalentes), dado que RLS está habilitado sin políticas de acceso público.

### Uso y procesamiento RAG

Un administrador puede cargar PDF, buscar y filtrar normas, editar metadatos, actualizar la vigencia, consultar el historial y registrar versiones. Las cargas nuevas se rechazan si ya existe el mismo tipo y número de norma o el mismo archivo SHA-256; para actualizar un documento usa **Agregar versión**, que conserva las versiones anteriores. La nueva versión queda pendiente y no cambia la versión fuente del RAG por sí sola. La acción **Seleccionar para RAG** cambia explícitamente la versión fuente; después debe ejecutarse **Procesar**. El RAG solo recupera fragmentos de versiones seleccionadas, procesadas y con vigencia `ACTIVO`.

El trabajador RF08/RF09 funciona como un proceso separado del servidor web: no requiere que un administrador mantenga abierta la interfaz. Configura `OPENAI_API_KEY`, confirma que las migraciones 001 y 003 estén aplicadas y ejecuta:

```powershell
npm run worker:legal
```

El trabajador consulta cada `LEGAL_PROCESSING_POLL_INTERVAL_MS` milisegundos (30 segundos por defecto), reclama trabajos con bloqueo transaccional, procesa una sola vez cada versión actual y limita los intentos automáticos a tres. Un trabajo interrumpido puede recuperarse cuando su bloqueo supera 15 minutos. El endpoint administrativo **Procesar** usa el mismo mecanismo de reclamación; **Reintentar** reinicia el contador de intentos del documento actual.

El procesamiento genera llamadas reales al endpoint de embeddings de OpenAI y puede consumir cuota/créditos. Por ese motivo el trabajador no se inicia automáticamente junto con `npm run dev`: ejecútalo de forma explícita cuando quieras procesar documentos. En producción, despliega `npm run worker:legal` como proceso de trabajo persistente, separado del servidor HTTP. El tamaño de vector configurado (`OPENAI_EMBEDDING_DIMENSIONS`, por defecto 768) debe coincidir con `embedding vector(768)` en `schema_vectorial.sql`; cambiarlo requiere una migración y reindexación coordinada. La búsqueda RAG filtra por `modelo_embedding` igual al modelo configurado, de modo que no compara vectores de proveedores/modelos diferentes que compartan la columna. La migración 003 crea el índice HNSW específico para `text-embedding-3-small`; si cambias ese modelo, crea el índice HNSW parcial equivalente para el nuevo nombre de modelo durante la reindexación.

En **Parámetros del modelo de IA**, un administrador puede guardar temperatura, límite de salida, cantidad máxima de fragmentos y umbral de similitud. La cantidad es un tope: el RAG puede enviar menos fuentes cuando los demás resultados no alcanzan la relevancia necesaria. El modelo y la clave de OpenAI se configuran en `.env`; la página administrativa no expone la clave ni permite editar la instrucción base. Para `gpt-4o-mini` se admiten de 1 a 16384 tokens de salida; para `gpt-6-luna`, de 1 a 128000, según la [documentación oficial del modelo](https://developers.openai.com/api/docs/models/gpt-6-luna). GPT-6 Luna usa Chat Completions con `reasoning_effort: none` para habilitar la temperatura configurable. Ejecuta las migraciones 004 y 005 en `db_sistema`; la 005 añade el umbral, las referencias JSON de respuestas y la clave idempotente de consultas. La guía [Bitácora de configuración e integración de OpenAI](./docs/BITACORA_PUESTA_EN_MARCHA_IA_OPENAI.md) explica cómo se conectó OpenAI con el proyecto.

El chat valida la consulta en frontend y backend, normaliza caracteres de control y limita el texto a 500 caracteres. El backend limita a 10 consultas por usuario por minuto y devuelve `429` con `Retry-After` si se supera el límite (límite en memoria por instancia). La recuperación productiva es semántica con pgvector y un umbral de similitud coseno configurable entre 0 y 1; el umbral no garantiza exactitud jurídica. Si no hay fragmentos que lo superen, se devuelve el mensaje de falta de contexto y no se sustituye por búsqueda lexical. Pregunta, respuesta, citas y referencias quedan en la base de datos. Cada envío tiene una clave UUID para que un reintento tras perder la respuesta no duplique una interacción. El historial y los reintentos se limitan al propietario autenticado.

## Cálculos laborales

La sección **Cálculos laborales** valida las fechas, tres salarios y días de vacaciones, presenta el promedio salarial y envía la solicitud al endpoint autenticado existente. El backend valida de nuevo los datos y calcula el desglose en memoria; los datos ni el resultado se guardan como un registro de cálculo. Si el usuario exporta un documento laboral que incluye esos datos, el documento sí puede guardarse en el historial de documentos. Las fórmulas están centralizadas en `server/services/benefitsCalculationService.ts`; los cálculos no constituyen una liquidación oficial. Aunque el motor contiene referencias a normas laborales bolivianas, las fórmulas y criterios no han sido contrastados aquí con fuentes oficiales vigentes; verifica la normativa y las circunstancias individuales con el Ministerio de Trabajo o un profesional competente antes de tomar decisiones.

## Borradores de documentos laborales

En **Documentos**, los usuarios autenticados disponen de nueve modelos orientativos: renuncia, vacaciones, permiso, solicitud de pago de beneficios sociales, certificado de trabajo, reclamo por salarios impagos, reclamo por beneficios sociales, constancia laboral y solicitud de finiquito. El catálogo permite buscar y filtrar; cada tarjeta explica para qué sirve y cada formulario actualiza una vista previa en vivo. Los modelos que admiten motivo ofrecen opciones predefinidas y texto personalizado. Hay tres estilos de redacción por documento (cordial, formal y directo); la versión seleccionada aparece en el borrador y en el nombre del archivo. Los campos opcionales de contacto se pueden desplegar para reducir el alto del formulario en móviles. Se puede editar la vista previa para ese documento, sin alterar la plantilla base. PDF y DOCX se descargan y guardan en el historial; en teléfonos, los controles de guardado permanecen accesibles en la parte inferior. La interfaz se adapta a pantallas pequeñas y evita que el texto largo de la vista previa desborde su panel. El formulario valida el carnet boliviano con número base, complemento opcional y extensión departamental; el departamento del encabezado se puede escribir, detectar o seleccionar manualmente. Los modelos son orientativos, no son formatos oficiales y no sustituyen la revisión de la normativa vigente o de un profesional.

La extracción conserva los títulos de artículos en cada fragmento y evita asignar páginas calculadas sin evidencia fiable. Los PDF escaneados sin capa de texto fallan con el error de extracción; OCR no está habilitado en este proyecto.

Si una operación de base de datos falla después de subir el PDF, el backend intenta eliminar el objeto como compensación. Si Storage también falla al eliminarlo, ejecuta primero la reconciliación en modo de solo lectura:

```powershell
npm run normativa:reconcile-storage
```

Revisa los objetos listados y, solo después de comprobarlos, elimina huérfanos con más de 24 horas:

```powershell
npm run normativa:reconcile-storage -- --delete
```

El comando no elimina nada sin `--delete`.

## Variables de entorno

Crea un archivo `.env` con las siguientes variables:

```env
PORT=3001
DATABASE_SISTEMA_URL=postgresql://postgres:replace-with-local-password@localhost:5432/db_sistema
DATABASE_VECTORIAL_URL=postgresql://postgres:replace-with-local-password@localhost:5432/db_vectorial
OPENAI_API_KEY=tu_clave_api
OPENAI_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
OPENAI_EMBEDDING_DIMENSIONS=768
```
# Consultas-Laborales-Bolivia
