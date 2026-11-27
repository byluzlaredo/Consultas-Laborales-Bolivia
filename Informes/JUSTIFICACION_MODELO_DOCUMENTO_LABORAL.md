# Especificación Técnica: Almacenamiento Estructurado de Documentos Laborales

## 1. Principio de Diseño Adoptado
> **Decisión:** En la entidad `DocumentoLaboral` (clase) y en la tabla `documento_laboral` (base de datos relacional) se eliminó el atributo genérico `datos_formulario` y se definieron **columnas específicas tipadas** para cada dato requerido al usuario:
> - Cédula de Identidad (`ci_numero`, `ci_extension`)
> - Datos del solicitante (`nombre_solicitante`, `cargo_solicitante`)
> - Datos del destinatario y empleador (`empresa`, `destinatario`, `cargo_destinatario`, `ciudad`)
> - Fechas clave (`fecha_documento`, `fecha_inicio`, `fecha_fin`)
> - Detalles del trámite (`motivo`, `monto_reclamado`)

Con estos datos tipados y el identificador del tipo de documento (`id_tipo`), el sistema reconstruye y genera el documento dinámicamente tantas veces como se solicite, permitiendo su previsualización y exportación a PDF o DOCX sin guardar texto redundante.

---

## 2. Estructura de la Clase `DocumentoLaboral` (Figura 2.9)

```plantuml
class DocumentoLaboral {
  - id_documento : Integer
  - titulo : String
  - ci_numero : String
  - ci_extension : String
  - nombre_solicitante : String
  - cargo_solicitante : String
  - empresa : String
  - destinatario : String
  - cargo_destinatario : String
  - ciudad : String
  - fecha_documento : Date
  - fecha_inicio : Date
  - fecha_fin : Date
  - motivo : String
  - monto_reclamado : Float
  - formato : String
  - fecha_creacion : DateTime
  + previsualizar() : String
  + exportarPDF() : Byte[]
  + exportarDOCX() : Byte[]
}
```

---

## 3. APÉNDICE F: Diccionario de Datos de la Base de Datos Relacional

### Tabla: `documento_laboral`

| Campo | Tipo de Dato | Clave | Nulo | Descripción |
| :--- | :--- | :---: | :---: | :--- |
| `id_documento` | SERIAL | PK | No | Identificador único del registro de documento laboral. |
| `id_usuario` | INTEGER | FK | No | Usuario propietario que generó el trámite (ref. `usuario.id_usuario`). |
| `id_tipo` | INTEGER | FK | No | Tipo de documento laboral y plantilla base (ref. `tipo_documento.id_tipo`). |
| `titulo` | VARCHAR(255) | - | No | Título o denominación asignada al documento generado. |
| `ci_numero` | VARCHAR(20) | - | Sí | Número de Cédula de Identidad del solicitante. |
| `ci_extension` | VARCHAR(10) | - | Sí | Extensión o departamento de emisión del CI (ej. LP, CB, SC). |
| `nombre_solicitante` | VARCHAR(150) | - | Sí | Nombre completo del trabajador o solicitante. |
| `cargo_solicitante` | VARCHAR(100) | - | Sí | Puesto de trabajo u ocupación laboral del solicitante. |
| `empresa` | VARCHAR(150) | - | Sí | Razón social o nombre de la empresa / institución empleadora. |
| `destinatario` | VARCHAR(150) | - | Sí | Nombre de la autoridad o persona a quien se dirige la nota. |
| `cargo_destinatario` | VARCHAR(100) | - | Sí | Cargo de la autoridad receptora (ej. Gerente de RRHH). |
| `ciudad` | VARCHAR(50) | - | Sí | Municipio o ciudad de emisión (ej. La Paz, Santa Cruz). |
| `fecha_documento` | DATE | - | Sí | Fecha formal consignada en el documento laboral. |
| `fecha_inicio` | DATE | - | Sí | Fecha de ingreso o inicio del periodo solicitado / vacación. |
| `fecha_fin` | DATE | - | Sí | Fecha de conclusión del contrato, retiro o fin de vacaciones. |
| `motivo` | TEXT | - | Sí | Justificación, causa de retiro, permiso o reclamo salarial. |
| `monto_reclamado` | DECIMAL(12,2) | - | Sí | Importe monetario solicitado en reclamos de haberes o finiquito. |
| `formato` | VARCHAR(50) | - | Sí | Extensión o formato de exportación seleccionado (PDF, DOCX). |
| `fecha_creacion` | TIMESTAMP | - | No | Marca temporal de registro (DEFAULT CURRENT_TIMESTAMP). |
