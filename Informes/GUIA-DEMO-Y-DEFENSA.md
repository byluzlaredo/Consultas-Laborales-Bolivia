# Guía de demo y defensa del proyecto

Esta guía sirve para preparar la demostración de **Consulta Laboral Bolivia** y responder preguntas sobre su propósito, recorrido, arquitectura, funcionalidades, datos, seguridad, pruebas y limitaciones.

> **Regla para la exposición:** distingue siempre entre lo que está implementado, lo que depende de configuración o datos disponibles y lo que queda como mejora. No presentes una estimación como dictamen legal ni una referencia como fuente oficial verificada si no puedes comprobarla.

## 1. Presentación breve

### Explicación de 30 segundos

> “Consulta Laboral Bolivia es una aplicación web para apoyar consultas sobre temas laborales bolivianos. Integra un chat que consulta un backend conectado con inteligencia artificial y recuperación de normativa disponible, además de módulos para generar borradores de documentos, estimar algunos beneficios laborales y consultar el historial del usuario. La aplicación valida entradas y presenta la información como apoyo orientativo; no sustituye la revisión de una autoridad o profesional.”

### Explicación de 2 minutos

> “La persona inicia sesión y accede a módulos protegidos. En el chat puede hacer una consulta laboral, recibir la respuesta del agente y revisar referencias normativas cuando el backend las devuelve. También puede abrir conversaciones anteriores. En Documentos hay nueve plantillas seleccionables, formularios específicos y una vista previa en vivo; se puede exportar a PDF o DOCX. La ubicación es opcional: se puede intentar detectar o ingresar manualmente el departamento y municipio para el encabezado. En Cálculos laborales se ingresan fechas, causal, los tres últimos salarios y días pendientes de vacaciones; el backend devuelve una estimación desglosada. El Historial reúne conversaciones, cálculos y documentos vinculados al usuario. Los resultados dependen de la información ingresada y de la normativa indexada/configurada, por lo que se presentan con límites claros.”

## 2. Cómo iniciar y recorrer la demo

### Antes de presentar

1. Inicia los servicios de desarrollo según la configuración del proyecto; normalmente `npm run dev`.
2. Comprueba que las bases de datos configuradas estén disponibles y que el backend responda.
3. Confirma que las variables necesarias estén configuradas en `.env` local. No muestres el archivo ni compartas claves durante la demo.
4. Comprueba que el servicio de IA tenga configuración válida y cuota disponible si vas a demostrar el chat.
5. Inicia sesión con una cuenta de prueba. No uses datos personales reales.
6. Ten preparadas una consulta de chat y datos ficticios para documentos y cálculos.
7. Si la lista de conversaciones, las citas o la normativa no tienen contenido, explícalo: son datos reales y dependientes de la configuración, no contenido de demostración inventado.

### Ruta guiada

| Orden | Pantalla | Objetivo que puedes explicar | Evidencia visible |
|---|---|---|---|
| 1 | Inicio de sesión (`/login`) | Acceso a funciones protegidas | Formulario de autenticación |
| 2 | Chat (`/chat`) | **OE8 / RF20:** interacción con el agente | Mensajes, carga, respuesta, conversaciones y caja de consulta |
| 3 | Respuesta del chat | **OE8 / RF21:** presentar respuesta y referencias disponibles | Respuesta, referencias devueltas por backend, copiar y descargar |
| 4 | Documentos (`/documents`) | Generación de borradores laborales | Catálogo de 9 plantillas, búsqueda, filtros, formulario y vista previa |
| 5 | Ubicación del documento | Completar el encabezado de forma opcional | Detección o selección manual de departamento y municipio |
| 6 | Cálculos laborales (`/calculator`) | Estimación de conceptos laborales | Entradas, validación, promedio salarial y desglose |
| 7 | Historial (`/history`) | Consultar información guardada para el usuario | Conversaciones, cálculos y documentos, si ya existen |

### Guion de demo de 5 minutos

1. **Presenta el propósito:** “La aplicación organiza consultas y herramientas laborales en una sola plataforma.”
2. **Abre el chat:** pregunta, por ejemplo, “¿Qué información debería revisar antes de reclamar salarios pendientes?”. Envía solo una vez y muestra el estado de procesamiento.
3. **Explica el resultado:** enseña la respuesta y expande las referencias, si el servidor las devolvió. Aclara que no se inventan citas para completar la pantalla.
4. **Demuestra acciones:** copia o descarga la respuesta. Son acciones sobre el contenido mostrado.
5. **Abre Documentos:** busca una plantilla, selecciona una y explica que la vista previa se actualiza al escribir. No hace falta pulsar un botón para “generar vista previa”.
6. **Enseña ubicación:** explica que solo llena el encabezado. Puedes probar la selección manual sin conceder permiso de ubicación.
7. **Abre Cálculos laborales:** introduce datos de ejemplo, calcula y muestra el desglose. Repite que es una estimación orientativa.
8. **Abre Historial:** muestra los resultados guardados que estén disponibles para la cuenta.
9. **Cierra con límites:** las respuestas dependen de la configuración y las fuentes recuperadas; los documentos son borradores y los cálculos no son liquidaciones oficiales.

## 3. Objetivo Específico 8: módulo de interacción web

### RF20 — Comunicación usuario–agente

**Dónde verlo:** pantalla **Chat** (`/chat`), componente [ChatPage.tsx](./src/pages/user/ChatPage.tsx).

**Flujo real:**

1. La interfaz limpia y valida la consulta; rechaza texto vacío y limita la consulta a 500 caracteres.
2. La pregunta se agrega a la conversación y se muestra el indicador “Consultando la base legal…”.
3. El frontend envía la solicitud a `POST /api/chat/query` con el token de autenticación, el texto, el identificador de conversación cuando corresponde y un `requestId`.
4. El backend procesa la solicitud usando los servicios de chat/IA y recuperación RAG configurados.
5. La respuesta y las citas que el backend entrega se muestran en la conversación.
6. Si la solicitud falla, aparece “Error de comunicación con el servidor” u otro error informativo enviado por la API; el texto de consulta se conserva para permitir reintentar.
7. La lista de conversaciones se vuelve a cargar después de una respuesta guardada.

**Qué puedes mostrar:**

- Mensaje del usuario y respuesta del asistente con estilos distintos.
- Indicador de carga mientras el servidor responde.
- Conversaciones anteriores y acción para iniciar una conversación nueva.
- Continuación dentro de una conversación existente.
- Referencias legales solo cuando fueron recibidas del backend.
- Acciones **Copiar** y **Descargar** en respuestas del asistente.
- Enlaces a Documentos, Cálculos e Historial.

**Qué debes decir si te preguntan por funciones del chat:**

- “La respuesta no está escrita como ejemplo en la interfaz: se solicita al backend.”
- “No hay streaming implementado; se muestra la respuesta cuando llega completa.”
- “No hay botón para cancelar una generación porque el flujo actual no ofrece cancelación.”
- “El envío se realiza con el botón; no afirmo que Enter envíe porque ese atajo no está implementado.”
- “La respuesta puede incluir referencias recuperadas, pero la aplicación no garantiza que el contenido o la interpretación jurídica sean correctos.”

### RF21 — Presentación de resultados

**Respuestas normativas:** aparecen en el chat. Las citas se presentan si el backend las devuelve; no se fabrican referencias. Copiar y descargar están disponibles para la respuesta.

**Cálculos laborales:** se presentan en `/calculator`, no como una tarjeta integrada dentro del chat. El panel incluye promedio, periodo, antigüedad, conceptos, importes, total y avisos devueltos por el motor.

**Documentos:** se crean en `/documents`; la vista previa se actualiza mientras se editan los campos. La descarga genera el PDF o DOCX con la utilidad correspondiente y guarda el contenido en el historial cuando la operación de exportación tiene éxito.

**Historial:** `/history` consulta la API de historial y muestra conversaciones, cálculos y documentos disponibles para la cuenta autenticada. Si está vacío, muestra **“No hay información disponible para mostrar”** en las secciones sin datos.

## 4. Los módulos de la aplicación

### Chat laboral

- **Ruta:** `/chat`
- **Para qué sirve:** formular preguntas laborales y recibir respuestas desde el backend conectado al agente.
- **Datos visibles:** conversación, referencias disponibles, estados de espera y errores.
- **Persistencia:** el sistema tiene endpoints para listar conversaciones y abrir una conversación; el frontend carga esos datos.
- **Acciones disponibles:** iniciar conversación, abrir una anterior, copiar y descargar respuestas.
- **No confundir:** el botón “Descargar” descarga texto de la respuesta; no es una descarga de PDF.

### Documentos laborales

- **Ruta:** `/documents`
- **Catálogo:** 9 plantillas seleccionables: carta de renuncia; solicitudes de vacaciones, permiso laboral, pago de beneficios sociales, certificado de trabajo y pago de finiquito; reclamos por salarios impagos y beneficios sociales; y constancia de trabajo.
- **Funciones:** buscar, filtrar por categoría, seleccionar plantilla, completar campos, validar y ver la vista previa en vivo.
- **Exportación:** PDF o DOCX; cuando se exporta correctamente se intenta guardar el borrador en el historial.
- **Ubicación:** se intenta obtener con geolocalización y geocodificación inversa; también se puede elegir departamento y escribir municipio. Se incorpora al campo de ciudad del encabezado al confirmarla.
- **Alcance de renuncia y finiquito:** la carta de renuncia comunica la decisión de terminar la relación laboral. Para finiquito, el catálogo genera una solicitud de revisión y pago; el cálculo laboral es una estimación orientativa, no una liquidación oficial.
- **Denuncias:** no hay una plantilla de denuncia seleccionable en el catálogo actual. Los reclamos por salarios o beneficios sociales son borradores para solicitar revisión y no equivalen a una denuncia formal presentada ante una autoridad.
- **Importante:** la ubicación del encabezado no determina el lugar de trabajo ni la autoridad competente para presentar un reclamo.
- **Plantillas:** son modelos y borradores; no garantizan validez jurídica, aceptación o resultado favorable.

### Cálculos laborales

- **Ruta:** `/calculator`
- **Entradas:** ingreso, retiro, causal, tres salarios y días de vacaciones pendientes declarados.
- **Validación:** campos obligatorios, fechas reales y ordenadas, salarios positivos y días de vacaciones no negativos.
- **Resultado:** promedio salarial, antigüedad, indemnización, desahucio según la causal interpretada por el motor, aguinaldo proporcional, vacaciones según días declarados, total y avisos disponibles.
- **Implementación matemática:** las funciones están en [benefitsCalculationService.ts](./server/services/benefitsCalculationService.ts).
- **Límite jurídico:** el código contiene reglas y referencias históricas, pero no se verificaron aquí contra fuentes oficiales actuales. No lo llames liquidación definitiva ni afirmes conformidad jurídica ya comprobada.
- **Datos no conocidos por el sistema:** por ejemplo, antecedentes completos, pagos pendientes, bonos, comisiones o vacaciones efectivamente gozadas. El usuario declara los días pendientes; el sistema no los obtiene de un registro laboral.

### Historial

- **Ruta:** `/history`
- **Qué agrupa:** conversaciones, cálculos y documentos disponibles en la API.
- **Acceso:** usa la sesión/token del usuario. No intentes enseñar resultados de otra persona; una demo de aislamiento requiere cuentas y pruebas controladas.
- **Estado vacío:** se informa explícitamente que no hay información para mostrar, sin inventar historial.

### Administración y procesamiento normativo

La aplicación cuenta con pantallas administrativas para usuarios, normativa, carga de documentos y configuración de IA. La ingesta y procesamiento de normativa usa el flujo del servidor y una base vectorial. En producción, el worker de procesamiento legal es un proceso separado y debe desplegarse como worker persistente si se necesita procesamiento automático continuo; no se debe asumir que una pestaña abierta en el navegador mantiene el worker funcionando.

Para desarrollo, el repositorio documenta `npm run worker:legal`. La disponibilidad de embeddings y respuestas depende de la configuración del proveedor, las variables de entorno, la base de datos, el worker y los documentos que hayan sido cargados y procesados.

## 5. Arquitectura: respuesta para preguntas técnicas

### Tecnologías observadas

- **Frontend:** React, TypeScript, Vite, Tailwind CSS y React Router.
- **Backend:** Node.js y Express con TypeScript.
- **Persistencia:** PostgreSQL; el flujo de recuperación normativa usa pgvector.
- **Autenticación:** rutas protegidas en frontend y token enviado al backend; las operaciones administrativas requieren permisos.
- **IA/RAG:** el backend se integra con los servicios de IA configurados, genera o consulta embeddings y recupera fragmentos normativos cuando están disponibles.
- **Documentos:** utilidades del frontend generan PDF/DOCX; la aplicación puede guardar el contenido exportado en el historial.

### Diagrama verbal

```text
Navegador React
    │ token + solicitud HTTP
    ▼
API Express
    ├── Chat y lógica del agente
    ├── Recuperación de fragmentos normativos (RAG / pgvector)
    ├── Cálculos laborales
    ├── Documentos e historial
    └── PostgreSQL
         ▲
         └── Worker de procesamiento de normativa (proceso separado)
```

### Respuestas cortas de arquitectura

**¿Por qué separar frontend y backend?**  
El frontend presenta formularios y resultados; el backend controla autenticación, persistencia, llamadas al proveedor de IA y operaciones que no deben exponer secretos al navegador.

**¿Qué es RAG en este proyecto?**  
Es la recuperación de fragmentos de normativa almacenados/indexados para aportar contexto a la respuesta generada. No equivale por sí sola a validación legal ni garantiza que exista una fuente pertinente para toda consulta.

**¿El navegador llama directamente al proveedor de IA?**  
El flujo de chat inspeccionado envía la consulta a la API del proyecto; las claves y llamadas de proveedor deben mantenerse en el backend.

**¿Por qué se necesitan citas?**  
Permiten ver las referencias que el backend recuperó y devolvió. Si no existen, la interfaz no debe inventarlas.

**¿Por qué el worker está separado?**  
Procesar normativa puede implicar operaciones largas y consumo de embeddings. Un proceso independiente permite que continúe sin depender de que un administrador mantenga abierta una pantalla.

## 6. Seguridad, privacidad y límites

- No mostrar credenciales, tokens, archivos `.env`, claves de IA ni claves de servicio en pantalla, capturas o repositorios públicos.
- Usar una cuenta de prueba y datos ficticios para la presentación.
- Las rutas de usuario requieren autenticación; las consultas y los historiales deben respetar la propiedad del usuario.
- Las operaciones administrativas tienen permisos distintos a los de usuario.
- No afirmar aislamiento entre usuarios como resultado de una prueba de penetración si esa prueba no se ejecutó.
- La geolocalización requiere permiso del navegador; una alternativa manual está disponible.
- El contenido legal, las citas recuperadas y los cálculos requieren revisión humana para decisiones reales.
- Los documentos generados son borradores; no equivalen a documentos emitidos o aprobados por una autoridad.
- No existe streaming/cancelación del chat en el flujo actual.

## 7. Preguntas que podrían hacerte y respuestas preparadas

### Propósito y alcance

**¿Qué problema resuelve la aplicación?**  
Centraliza consultas laborales y herramientas de apoyo —documentos, estimaciones e historial— en una aplicación web autenticada.

**¿Cuál es el objetivo específico que estás mostrando?**  
El Objetivo Específico 8 es el Módulo de Interacción Web. En esta demo me centro en RF20, la comunicación usuario–agente, y RF21, la presentación organizada de respuestas y resultados.

**¿Qué diferencia hay entre RF20 y RF21?**  
RF20 cubre el flujo de consulta y respuesta: validación, envío, espera, recepción y errores. RF21 cubre cómo se organizan los resultados, por ejemplo, respuestas y referencias en el chat, y los cálculos y documentos en sus módulos.

**¿Todo el proyecto se limita al OE8?**  
No. OE8 trata la interacción web; la aplicación también tiene módulos separados de administración normativa, documentos, cálculos e historial.

### Chat e inteligencia artificial

**¿La respuesta es real o está simulada?**  
El frontend envía la consulta al endpoint del backend. La respuesta depende de que el backend, el proveedor de IA y las fuentes configuradas estén disponibles.

**¿Qué ocurre si no hay fuentes?**  
La respuesta dependerá de la lógica del backend y del contexto recuperado. No se debe inventar una cita para llenar la interfaz. Si en la demo no aparecen referencias, se explica que no se recibieron citas para esa respuesta.

**¿El chat transmite texto mientras se genera?**  
No. La interfaz muestra un indicador de carga y presenta la respuesta completa cuando el endpoint responde.

**¿Se puede detener una respuesta?**  
No hay un control de cancelación implementado para el flujo actual.

**¿Puedo enviar con Enter?**  
El flujo que revisamos utiliza el botón de envío. No afirmes que Enter envía la consulta.

**¿Se conserva el contexto?**  
La API admite identificador de conversación y el frontend puede abrir conversaciones existentes. El comportamiento depende de la persistencia y lógica que el backend aplique a esa conversación.

**¿Cómo evita duplicar consultas?**  
La interfaz bloquea envíos concurrentes y envía un identificador de solicitud. No afirmes que esto elimina toda duplicación posible frente a cualquier fallo externo; explica que reduce duplicados/reintentos en el flujo implementado.

**¿Se pueden copiar o descargar las respuestas?**  
Sí. Copiar usa el portapapeles del navegador y Descargar genera un archivo de texto con la respuesta.

**¿Se pueden imprimir las respuestas?**  
No hay una acción de impresión específica en el chat actual.

### Normativa y responsabilidad

**¿La IA reemplaza a un abogado o al Ministerio de Trabajo?**  
No. Es una herramienta informativa que ayuda a organizar consultas; no emite una resolución oficial ni sustituye asesoramiento profesional.

**¿Las fórmulas están legalmente verificadas?**  
No debo afirmar eso. El motor contiene reglas codificadas y referencias, pero no se contrastaron aquí con fuentes oficiales vigentes para certificar su corrección jurídica.

**¿Qué significa una cita mostrada?**  
Que el backend devolvió esa referencia como parte del resultado. No es una certificación independiente de autenticidad, vigencia o interpretación.

**¿Por qué los cálculos son orientativos?**  
Porque dependen de datos declarados, reglas implementadas y antecedentes que el sistema no necesariamente conoce. Una liquidación real puede requerir información y revisión adicional.

### Documentos

**¿Cuántas plantillas hay?**  
Nueve tipos seleccionables: carta de renuncia; cinco solicitudes (vacaciones, permiso laboral, pago de beneficios sociales, certificado de trabajo y pago de finiquito); dos reclamos (salarios impagos y beneficios sociales); y constancia de trabajo.

**¿Se genera una denuncia formal o una liquidación de finiquito?**  
No. El catálogo no incluye una plantilla de denuncia formal. Para finiquito genera una solicitud de revisión y pago; el módulo de cálculos ofrece una estimación orientativa, no una liquidación oficial. Los reclamos laborales disponibles son borradores y no acreditan que se haya presentado una denuncia ante una autoridad.

**¿La vista previa se crea al pulsar un botón?**  
No; se actualiza al seleccionar el tipo y mientras se completan los campos.

**¿Qué hace la ubicación?**  
Intenta obtener municipio/departamento o permite introducirlos manualmente para completar la ciudad del encabezado. No identifica automáticamente el lugar de trabajo ni el de una denuncia.

**¿Qué pasa si se deniega el permiso de ubicación?**  
La aplicación muestra la alternativa manual. La geolocalización es opcional.

**¿Qué formatos se exportan?**  
PDF y DOCX, según las funciones disponibles del módulo.

**¿El documento ya es oficial o está presentado?**  
No. Es un borrador descargable; no se presenta automáticamente ante una empresa o autoridad.

**¿Se guarda todo el contenido del documento en la base de datos?**  
No. Se guardan exclusivamente los datos ingresados por el usuario (CI, fechas, motivos, cargos, empresa) en la columna datos_formulario (JSONB). Con esos datos estructurados y la plantilla asociada (id_tipo), el sistema regenera el documento cuantas veces se necesite para previsualizarlo o exportarlo a PDF y DOCX, evitando duplicar texto estático en la base de datos.

### Cálculos

**¿Qué información se solicita?**  
Fechas de ingreso y retiro, causal, tres salarios y días de vacaciones pendientes declarados.

**¿Por qué se pide vacaciones pendientes?**  
El sistema no tiene un registro fiable de días gozados; necesita que el usuario declare los días que quiere incluir en la estimación.

**¿El cálculo considera todos los conceptos posibles?**  
No. Solo incluye los conceptos que el motor implementa y los datos que recibe; no debe interpretarse como liquidación completa.

**¿Qué pasa si un dato no es válido?**  
La interfaz marca los campos y evita enviar el cálculo; el backend vuelve a validar la entrada.

### Historial, autenticación y datos

**¿Dónde se ven las conversaciones anteriores?**  
En el panel lateral del chat y en Historial.

**¿El historial es simulado?**  
No. El frontend consulta el endpoint del proyecto; las filas visibles dependen de registros existentes para la cuenta.

**¿Un usuario puede ver el historial de otro?**  
El diseño usa autenticación y endpoints del servidor. Para afirmar que el aislamiento se verificó con pruebas, hay que haber ejecutado esas pruebas; no presentes una garantía más amplia que la evidencia disponible.

**¿Qué se guarda de un documento?**  
El módulo intenta guardar el contenido del borrador asociado al usuario cuando se exporta correctamente; no se guarda por cada edición en vivo.

### Despliegue y operación

**¿La demo local equivale a producción?**  
No. Producción requiere desplegar frontend, API, base de datos y servicios auxiliares, configurar secretos de forma segura, HTTPS, copias de seguridad y monitoreo.

**¿Qué mantiene procesando nueva normativa?**  
El worker ejecutado como proceso persistente. En desarrollo se puede iniciar con `npm run worker:legal`; en producción debe configurarse como worker separado o servicio equivalente.

**¿El worker se inicia solo cuando abro la página?**  
No debe asumirse. El worker es independiente del navegador y del servidor web. Hay que desplegarlo y supervisar su proceso.

**¿El procesamiento de normativa puede tener costo?**  
Sí, si llama a un proveedor de embeddings o IA con cuota facturable. Debe revisarse la configuración y el consumo.

**¿Qué falta configurar para que funcione en otro entorno?**  
Variables de entorno del backend, conexión a PostgreSQL/vectorial, credenciales del proveedor, migraciones y almacenamiento requerido, además del despliegue del worker si se necesita procesamiento continuo. Nunca se deben incluir secretos en el frontend.

### Pruebas y calidad

**¿Cómo se verificó?**  
En la última verificación registrada, `npm test` reportó 90 pruebas aprobadas y `npm run build` finalizó correctamente. Vite mostró una advertencia de tamaño del bundle principal. No se debe presentar esa ejecución como prueba de todos los escenarios manuales o de producción.

**¿Se probaron todas las resoluciones móviles?**  
No se ejecutó una validación visual completa en dispositivos reales; no afirmes que cada tamaño fue probado. La interfaz usa estilos responsive, pero eso no sustituye la prueba visual.

**¿Se probó el aislamiento de datos de dos usuarios?**  
No lo afirmes salvo que hayas ejecutado un caso específico con dos cuentas y verificado API/base de datos.

**¿Qué pruebas adicionales recomendarías?**  
Casos de navegador real para envío y error del chat, citas presentes/ausentes, dos usuarios, permisos de geolocalización, exportaciones PDF/DOCX, diferentes tamaños de pantalla y revisión jurídica de cálculos contra fuentes oficiales actuales.

## 8. Funciones implementadas frente a límites pendientes

| Requisito o acción | Estado que puedes explicar |
|---|---|
| Consulta real al endpoint del proyecto | Implementada |
| Indicador de carga | Implementado |
| Validación de consulta vacía/límite | Implementada |
| Conversaciones anteriores y continuación | Integradas con la API disponible |
| Mostrar citas que entrega el backend | Implementado; depende de que la API devuelva citas |
| Copiar respuesta del chat | Implementado |
| Descargar respuesta como texto | Implementado |
| Streaming de respuesta | No implementado |
| Cancelar generación | No implementado |
| Enviar con Enter | No implementado según la pantalla inspeccionada |
| Imprimir respuesta desde el chat | No implementado |
| Tarjetas de cálculo dentro del chat | No implementadas; el cálculo está en su propia ruta |
| Tarjetas de documentos dentro del chat | No implementadas; Documentos es su propio módulo |
| Vista previa en vivo de documentos | Implementada |
| Exportar documento PDF/DOCX | Implementado |
| Geolocalización y alternativa manual | Implementadas para el encabezado del documento |
| Panel de cálculos desglosado | Implementado como estimación orientativa |
| Validación de fórmulas con normativa oficial vigente | Pendiente de verificación jurídica independiente |
| Verificación visual completa en móviles | Pendiente de prueba manual/visual |
| Worker productivo permanente | Requiere despliegue y supervisión separados |

## 9. Frases seguras para responder si no sabes algo

- “Eso no lo comprobé en esta demo; prefiero no afirmarlo sin verificarlo.”
- “La interfaz muestra lo que el backend devuelve; tendría que revisar el registro o la configuración para precisar por qué no aparece.”
- “La función está integrada, pero depende de credenciales, datos y servicios configurados en el entorno.”
- “Ese cálculo refleja las reglas actualmente codificadas; no equivale a una validación jurídica vigente.”
- “Ese requisito queda como mejora pendiente; no quiero presentarlo como implementado.”
- “Puedo explicar el flujo, pero para certificar el comportamiento habría que ejecutar una prueba específica.”

## 10. Checklist final de presentación

- [ ] La app abre y el backend está accesible.
- [ ] Inicié sesión con una cuenta de prueba.
- [ ] No hay secretos ni datos personales reales en pantalla.
- [ ] Tengo una consulta breve preparada.
- [ ] Confirmé si existen conversaciones y referencias para mostrar.
- [ ] Tengo datos ficticios preparados para un documento y un cálculo.
- [ ] Sé explicar que la vista previa del documento es en vivo.
- [ ] Sé explicar la alternativa manual de ubicación.
- [ ] Voy a llamar al cálculo “estimación orientativa”.
- [ ] Voy a aclarar que no se certificó jurídicamente la vigencia de las fórmulas.
- [ ] Sé qué acciones no están implementadas: streaming, cancelar, Enter para enviar e imprimir desde chat.
- [ ] No voy a afirmar que pruebas visuales, jurídicas o de aislamiento se ejecutaron si no tengo evidencia.

## 11. Referencias del código

- Rutas protegidas: [src/routes/AppRouter.tsx](./src/routes/AppRouter.tsx)
- Chat: [src/pages/user/ChatPage.tsx](./src/pages/user/ChatPage.tsx)
- Historial: [src/pages/user/HistoryPage.tsx](./src/pages/user/HistoryPage.tsx)
- Documentos: [src/pages/user/DocumentGeneratorPage.tsx](./src/pages/user/DocumentGeneratorPage.tsx)
- Tipos y validación de documentos: [src/utils/laborDocuments.ts](./src/utils/laborDocuments.ts)
- Ubicación boliviana: [src/utils/boliviaLocation.ts](./src/utils/boliviaLocation.ts)
- Cálculos: [src/pages/user/BenefitsCalculatorPage.tsx](./src/pages/user/BenefitsCalculatorPage.tsx) y [server/services/benefitsCalculationService.ts](./server/services/benefitsCalculationService.ts)
- Navegación del usuario: [src/components/layout/NavbarUser.tsx](./src/components/layout/NavbarUser.tsx)