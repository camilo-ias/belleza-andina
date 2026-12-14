# Prueba técnica — Desarrollador de Software (full-stack) — DS-FS-20261120-xxdv

## 1. Antes de empezar

- Tienes 120 minutos desde que abres este documento. Registra en DECISIONES.md la hora de inicio, la hora en que terminaste la Parte 1 y la hora de fin.
- Lee todo el enunciado antes de empezar. Las tres partes son obligatorias.
- Tiempo sugerido: Parte 1 30 min · Parte 2 25 min · Parte 3 20 min · DECISIONES.md 12 min.
- Si el tiempo no alcanza, trabaja en este orden: Parte 1, Parte 2, Parte 3. Entrega lo que tengas y explica en DECISIONES.md qué faltó y cómo lo resolverías.
- No se espera: más de un corte vertical; diseño visual propio de alta fidelidad; despliegue en la nube; integración con proveedores reales de autenticación; más endpoints, pantallas o entidades de los indicados.
- Si algo es ambiguo, no preguntes: decide, documenta el supuesto en DECISIONES.md y sigue.
- Se valora la solución más adecuada para el contexto descrito: rendimiento, seguridad, mantenibilidad y buenas prácticas. Que funcione no basta.

## 2. Contexto de negocio

Belleza Andina S.A.S. (empresa ficticia) vende cosméticos por catálogo en Colombia por medio de unas 38.000 asesoras independientes, que hacen pedidos por campaña, revenden y reciben comisiones en una cuenta bancaria o billetera digital. Las líderes de zona inscriben a las asesoras nuevas y gestionan el regreso de las retiradas. La aplicación de inscripción actual, en el último cierre, dejó a varias personas con dos códigos de asesora activos, con pedidos y comisiones repartidos entre ambos. La empresa la reemplazará por un corte vertical nuevo: una API con persistencia propia y una pantalla web para las líderes. Documento, fecha de nacimiento, celular y cuenta de comisiones son datos personales protegidos por la Ley 1581 de 2012.

## 3. Objetivo

Construir el corte de inscripción de asesoras (consulta por documento, inscripción nueva y reingreso, con la cuenta de comisiones), listo para que otro desarrollador lo extienda, y explicar qué falló en la aplicación anterior.

## 4. Datos iniciales y glosario

Estos son los únicos insumos de la prueba. No necesitas buscar información externa.

### 4.1 Datos de ejemplo

Datos iniciales del corte. Cárgalos al iniciar la aplicación (por ejemplo, desde un archivo semilla); los números de documento y de cuenta vienen en claro solo en esta semilla.

```json
{
 "campanaVigente": "2027-01",
 "zonas": ["ANT-03", "ANT-07", "VAL-02", "CUN-11"],
 "asesoras": [
  {"codigo": "A-104233", "tipoDocumento": "CC", "numeroDocumento": "1036654321", "nombres": "Luz Dary", "apellidos": "Restrepo Gil", "fechaNacimiento": "1985-03-14", "celular": "3104567890", "correo": "luzdary.r@correo.co", "zona": "ANT-07", "estado": "ACTIVA", "campanaIngreso": "2019-05", "campanaRetiro": null},
  {"codigo": "A-098112", "tipoDocumento": "CC", "numeroDocumento": "43512987", "nombres": "Gloria Inés", "apellidos": "Arango Mesa", "fechaNacimiento": "1971-08-02", "celular": "3112347781", "correo": null, "zona": "ANT-03", "estado": "RETIRADA", "campanaIngreso": "2017-11", "campanaRetiro": "2026-16"},
  {"codigo": "A-110457", "tipoDocumento": "CC", "numeroDocumento": "1001234567", "nombres": "Yuliana Andrea", "apellidos": "Ospina Ruiz", "fechaNacimiento": "1998-11-23", "celular": "3209876543", "correo": "yuli.ospina@correo.co", "zona": "ANT-07", "estado": "RETIRADA", "campanaIngreso": "2021-02", "campanaRetiro": "2026-17"},
  {"codigo": "A-087301", "tipoDocumento": "CC", "numeroDocumento": "32109876", "nombres": "María Eugenia", "apellidos": "Zapata Londoño", "fechaNacimiento": "1966-05-30", "celular": "3014455667", "correo": null, "zona": "VAL-02", "estado": "RETIRADA", "campanaIngreso": "2014-07", "campanaRetiro": "2025-09"},
  {"codigo": "A-121890", "tipoDocumento": "CE", "numeroDocumento": "7712345", "nombres": "Daniela", "apellidos": "Rivas Pérez", "fechaNacimiento": "1993-01-09", "celular": "3054321098", "correo": "drivas@correo.co", "zona": "CUN-11", "estado": "ACTIVA", "campanaIngreso": "2026-18", "campanaRetiro": null},
  {"codigo": "A-121891", "tipoDocumento": "PPT", "numeroDocumento": "5123456", "nombres": "Andreína Carolina", "apellidos": "Gómez Salas", "fechaNacimiento": "2001-06-17", "celular": "3186655443", "correo": null, "zona": "CUN-11", "estado": "ACTIVA", "campanaIngreso": "2026-18", "campanaRetiro": null}
 ],
 "cuentasComisiones": [
  {"codigoAsesora": "A-104233", "banco": "NEQUI", "tipo": "BILLETERA", "numero": "3104567890", "vigente": true},
  {"codigoAsesora": "A-098112", "banco": "BANCOLOMBIA", "tipo": "AHORROS", "numero": "24518934410", "vigente": true},
  {"codigoAsesora": "A-110457", "banco": "DAVIVIENDA", "tipo": "AHORROS", "numero": "0550488812345", "vigente": true},
  {"codigoAsesora": "A-087301", "banco": "BOGOTA", "tipo": "CORRIENTE", "numero": "987654321", "vigente": true},
  {"codigoAsesora": "A-121890", "banco": "BBVA", "tipo": "AHORROS", "numero": "001302220198765", "vigente": true},
  {"codigoAsesora": "A-121891", "banco": "DAVIPLATA", "tipo": "BILLETERA", "numero": "3186655443", "vigente": true}
 ]
}
```

Métricas del último cierre de inscripciones (cierre de la campaña 2026-17) en la aplicación anterior. La base de datos de inscripciones es la misma que recibe los pedidos de las asesoras.

| Franja horaria | Inscripciones | Pedidos registrados en la misma base | p95 de POST /api/asesoras (ms) | Personas con dos códigos activos |
|---|---|---|---|---|
| 08:00–12:00 | 1.180 | 21.400 | 640 | 0 |
| 12:00–16:00 | 1.420 | 33.900 | 710 | 0 |
| 16:00–18:00 | 1.650 | 41.200 | 2.300 | 0 |
| 18:00–19:00 | 1.940 | 58.700 | 9.400 | 37 |
| 19:00–20:00 | 1.610 | 52.300 | 8.700 | 22 |
| 20:00–24:00 | 1.020 | 19.800 | 1.900 | 2 |

La aplicación anterior usa en el navegador un cliente HTTP con tiempo de espera de 8.000 ms y un reintento automático. Hay 18 cierres de campaña al año.

Registros del navegador y del servidor de la aplicación anterior durante ese cierre (30 líneas):

```text
01 18:42:03.112 [web] POST /api/asesoras inicio intento=1 lider=L-ANT07-03
02 18:42:03.140 [api] req=7f1a POST /api/asesoras doc=CC 1017234471 zona=ANT-07
03 18:42:03.141 [api] req=7f1a SELECT asesora WHERE documento=1017234471 -> 0 filas
04 18:42:03.150 [api] req=7f1a pool de conexiones en uso=20/20 esperando conexión
05 18:42:11.114 [web] POST /api/asesoras sin respuesta tras 8000 ms intento=1
06 18:42:11.115 [web] reintento automático del cliente HTTP intento=2
07 18:42:11.131 [api] req=8c2e POST /api/asesoras doc=CC 1017234471 zona=ANT-07
08 18:42:11.133 [api] req=8c2e SELECT asesora WHERE documento=1017234471 -> 0 filas
09 18:42:12.480 [api] req=7f1a INSERT asesora codigo=A-121540 -> ok
10 18:42:12.482 [api] req=7f1a INSERT cuenta asesora=A-121540 banco=NEQUI -> ok
11 18:42:12.485 [api] req=7f1a 201 en 9345 ms (cliente desconectado)
12 18:42:13.902 [api] req=8c2e INSERT asesora codigo=A-121541 -> ok
13 18:42:13.904 [api] req=8c2e INSERT cuenta asesora=A-121541 banco=NEQUI -> ok
14 18:42:13.906 [api] req=8c2e 201 en 2775 ms
15 18:42:13.950 [web] 201 codigo=A-121541 mostrado a la líder
16 18:43:40.201 [web] POST /api/asesoras inicio intento=1 lider=L-ANT03-01
17 18:43:40.230 [api] req=91d0 POST /api/asesoras doc=CC 43876120 zona=ANT-03
18 18:43:40.231 [api] req=91d0 SELECT asesora WHERE documento=43876120 -> 0 filas
19 18:43:44.880 [web] clic en Inscribir ignorado: botón deshabilitado mientras se envía
20 18:43:47.020 [api] req=91d0 INSERT asesora codigo=A-121555 -> ok
21 18:43:47.025 [api] req=91d0 201 en 6795 ms
22 18:43:47.060 [web] 201 codigo=A-121555 mostrado a la líder
23 18:51:22.317 [api] conciliación: documento 1017234471 con 2 códigos activos (A-121540, A-121541)
24 18:51:22.318 [api] conciliación: documento 1022987310 con 2 códigos activos (A-121502, A-121503)
25 19:05:10.004 [api] métrica p95 POST /api/asesoras ventana 5 min = 9120 ms
26 19:05:10.005 [api] métrica solicitudes POST /api/asesoras ventana 5 min = 171
27 21:30:44.700 [web] POST /api/asesoras inicio intento=1 lider=L-VAL02-02
28 21:30:44.731 [api] req=c3a9 POST /api/asesoras doc=CE 912340 zona=VAL-02
29 21:30:46.410 [api] req=c3a9 201 en 1679 ms
30 21:30:46.430 [web] 201 codigo=A-121788 mostrado a la líder
```

### 4.2 Contrato de API o sistema bajo prueba

La autenticación de las líderes ya existe y no hace parte de este corte. Formato JSON, fechas AAAA-MM-DD.

POST /api/asesoras/consultas

Cuerpo: {"tipoDocumento": "CC" | "CE" | "PPT", "numeroDocumento": "texto"}

Respuestas 200, según el estado de la persona:

```json
{"estado": "NO_REGISTRADA"}
{"estado": "ACTIVA", "codigo": "A-104233", "nombres": "Luz Dary"}
{"estado": "RETIRADA", "codigo": "A-098112", "nombres": "Gloria Inés", "apellidos": "Arango Mesa", "zona": "ANT-03", "celularTerminacion": "7781", "correo": null,
 "cuenta": {"banco": "BANCOLOMBIA", "tipo": "AHORROS", "terminacion": "4410"},
 "campanaRetiro": "2026-16", "puedeReingresar": true, "campanaPosibleReingreso": "2027-01"}
```

400 si el cuerpo está mal formado; 422 si el documento no cumple las reglas de validación.

POST /api/asesoras

Cuerpo: {"tipoDocumento", "numeroDocumento", "nombres", "apellidos", "fechaNacimiento", "celular", "correo", "zona", "cuenta": {"banco", "tipo", "numero"}}

- Asesora nueva: todos los campos son obligatorios, salvo correo.
- Reingreso: fechaNacimiento no se envía; celular, correo y cuenta pueden omitirse y en ese caso se conservan los registrados.
- 201: {"codigo", "estado": "ACTIVA", "reingreso": true | false, "campanaIngreso", "cuenta": {"banco", "tipo", "terminacion"}}
- 409: la persona ya está activa, o es una asesora retirada que todavía no puede reingresar.
- 422: {"errores": [{"campo": "cuenta.numero", "mensaje": "texto para la líder"}]}

Reglas de validación (las mismas en la pantalla y en la API):

- Documento: CC de 6 a 10 dígitos sin cero inicial; CE de 6 a 7 dígitos; PPT de 7 a 10 dígitos.
- Nombres y apellidos: de 2 a 60 caracteres; letras, espacios, tildes, ñ y apóstrofo.
- fechaNacimiento: la persona tiene al menos 18 años el día de la inscripción.
- Celular: 10 dígitos que empiezan por 3. Correo: formato válido cuando se envía.
- Zona: una de las zonas de 4.1.
- Cuenta AHORROS o CORRIENTE: banco BANCOLOMBIA, DAVIVIENDA, BOGOTA o BBVA; número de 9 a 16 dígitos.
- Cuenta BILLETERA: banco NEQUI o DAVIPLATA; número de 10 dígitos que empieza por 3.

### 4.3 Glosario del dominio

- Asesora: vendedora independiente que compra por catálogo y revende; no es empleada de la empresa.
- Código de asesora: identificador A-NNNNNN que se asigna de forma consecutiva a partir del mayor existente. Una persona (tipo y número de documento) tiene un único código durante toda su relación con la empresa; un código nunca se reasigna a otra persona.
- Campaña: periodo comercial de 21 días. Hay 18 campañas por año, identificadas AAAA-CC (de 01 a 18); después de la 2026-18 sigue la 2027-01. La campaña vigente es la que está configurada en el sistema.
- Retiro: una asesora queda RETIRADA cuando no hace pedidos en cuatro campañas seguidas; se registra la campaña de retiro.
- Reingreso: una asesora retirada puede volver a inscribirse a partir de la tercera campaña siguiente a la de su retiro. Recupera su mismo código y su historial, queda ACTIVA y se registra la campaña de reingreso.
- Cuenta de comisiones: cuenta bancaria o billetera digital donde se pagan las comisiones. Una asesora tiene una sola cuenta vigente.
- Líder de zona: empleada que inscribe a las asesoras de su zona desde la oficina de zona.
- Cierre de campaña: último día de una campaña. Ese día las asesoras registran sus pedidos y las líderes inscriben a las asesoras de la campaña siguiente.


## 5. Lo que debes resolver

### 5.1 Parte 1: Corte vertical: API y persistencia (30 min)

Construir desde cero los 2 endpoints y las 2 entidades descritos, con sus reglas de negocio y pruebas.

Implementa los endpoints de 4.2 sobre las entidades Asesora y CuentaComisiones y carga al iniciar los datos de 4.1. La consulta indica el estado de la persona y, si está retirada, si puede reingresar en la campaña vigente y desde qué campaña. La inscripción crea una asesora nueva o registra el reingreso de una retirada según las reglas del glosario, y devuelve los errores de validación por campo. Las pruebas cubren las reglas de negocio con los casos de 4.1.

Entregables de esta parte: código del servidor, pruebas del servidor, README.md.

### 5.2 Parte 2: Corte vertical: interfaz (25 min)

Construir la pantalla y el formulario que consumen tu API, con validación coherente en cliente y servidor, accesibilidad WCAG 2.2 AA y protección de los datos sensibles en ambas capas.

Construye la pantalla Inscripción de asesoras. La líder escribe tipo y número de documento y consulta. Si la persona no está registrada, ve el formulario vacío; si es una retirada que puede reingresar, el formulario se precarga con los datos que devuelve la consulta para que solo confirme o corrija; si está activa o aún no puede reingresar, ve el motivo y no puede inscribir. Al inscribir, ve el código asignado. Cada error se asocia a su campo y se anuncia a lectores de pantalla. La pantalla se usa en computadores compartidos de las oficinas de zona.

Entregables de esta parte: código del cliente, pruebas del cliente.

### 5.3 Parte 3: Incidente, riesgos y extensión (20 min)

Analizar el incidente descrito, que cruza cliente y servidor, registrar los riesgos técnicos y dejar una guía para que un desarrollador junior extienda el corte.

Con las métricas y los registros de 4.1, explica por qué hubo personas con dos códigos activos y qué lo evita en tu corte. INCIDENTE.md: hipótesis descartadas con su evidencia, causa raíz, capa o capas donde está y cómo tu solución la previene. RIESGOS.md: riesgos técnicos del corte con probabilidad, impacto, mitigación y cómo verificarías la mitigación. GUIA-EXTENSION.md: lo que necesita un desarrollador junior para agregar el cambio de la cuenta de comisiones de una asesora activa sin romper lo existente.

Entregables de esta parte: INCIDENTE.md, RIESGOS.md, GUIA-EXTENSION.md.


## 6. Requisitos no funcionales y restricciones

- Rendimiento: POST /api/asesoras con p95 de 800 ms o menos a 20 solicitudes por segundo sostenidas durante un minuto en tu equipo. Documenta cómo lo mediste.
- La base de datos del corte se seguirá compartiendo con el registro de pedidos, que en un cierre recibe hasta 60.000 pedidos por hora.
- Documento y número de cuenta nunca aparecen completos en respuestas, registros (logs), URL ni almacenamiento del navegador; solo los últimos 4 dígitos. El número de cuenta se guarda cifrado y los secretos se leen de variables de entorno.
- La pantalla cumple WCAG 2.2 AA y funciona en Chrome, Edge y Firefox. Mensajes en español.
- Tecnologías de tu elección entre las que usa IAS; base embebida o en contenedor local.

## 7. Verificación y calidad

Tu entrega debe incluir pruebas automatizadas que se ejecuten con un solo comando documentado en el README, y al menos una verificación no funcional: una medición de rendimiento del endpoint más exigido y una revisión automática de accesibilidad de la pantalla. Indica en DECISIONES.md qué probaste, qué no y por qué.

## 8. Registro de decisiones

DECISIONES.md es obligatorio y se evalúa tanto como la solución. Registra cada decisión que tomes, no solo las grandes: tecnología, arquitectura, patrones, diseño, datos, seguridad, rendimiento, pruebas y lo que decidiste no hacer. Para cada una explica qué alternativas consideraste y por qué elegiste la tuya en este contexto. En la sustentación tendrás que defender cada decisión registrada.

```markdown
# Registro de decisiones — DS-FS-20261120-xxdv
Inicio: <hora> · Fin de la Parte 1: <hora> · Fin: <hora>

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|

## Decisiones
### D-01 <Título corto>
- **Tema:** stack | arquitectura | patrón | diseño | datos | seguridad | rendimiento | pruebas | operación | proceso | otro
- **Contexto:** qué problema o restricción obliga a decidir.
- **Alternativas consideradas:** al menos dos, con pros y contras en este contexto.
- **Decisión:** qué elegí.
- **Por qué:** la razón determinante, con datos del enunciado si aplica.
- **Consecuencias y trade-offs:** qué gano, qué sacrifico, qué deuda acepto.
- **Dónde se ve:** archivo, componente, commit o artefacto.

(Una entrada por cada decisión: no solo las grandes. Incluye lo que decidiste no hacer.)

## Lo que dejé fuera y por qué

## Si tuviera más tiempo
```

## 9. Uso de IA

Puedes usar asistentes de IA durante la prueba. No necesitas entregar tus conversaciones con la IA.
Ten presente que la evaluación no termina con la entrega. En una sustentación de 30 minutos, sin asistencia de IA, tendrás que:
- explicar tu solución de memoria y recorrerla sin ayuda;
- defender cada decisión de DECISIONES.md y las alternativas que descartaste;
- adaptar tu solución en vivo a un cambio que se te planteará;
- responder por cualquier parte de lo que entregaste.

Lo que no puedas explicar o defender en la sustentación no cuenta como evidencia, aunque esté en la entrega. Usa la IA como apoyo, pero toma tú cada decisión y asegúrate de entender todo lo que entregas.

## 10. Criterio de completitud

Tu prueba está completa cuando se cumple todo lo siguiente:
- Parte 1: Los endpoints responden según las reglas de negocio y sus pruebas pasan con un solo comando.
- Parte 2: La pantalla y el formulario funcionan contra tu API, la validación es coherente en ambas capas y las pruebas pasan.
- Parte 3: INCIDENTE.md ubica la causa raíz en la capa correcta con evidencia y GUIA-EXTENSION.md permite extender el corte sin ayuda.
- DECISIONES.md registra cada decisión con sus alternativas y las tres horas.

Una parte incompleta se evalúa por lo que muestra; lo que no alcanzaste a hacer se explorará en la sustentación.

## 11. Entrega

Entrega un repositorio Git con commits pequeños y descriptivos (la historia de commits se revisa) y un README con los comandos para instalar, ejecutar y probar.

Archivos obligatorios:
- `README.md`
- `DECISIONES.md`
- `INCIDENTE.md`
- `RIESGOS.md`
- `GUIA-EXTENSION.md`
