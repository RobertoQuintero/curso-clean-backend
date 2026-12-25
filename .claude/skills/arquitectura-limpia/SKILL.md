---
name: arquitectura-limpia
description: Crea, amplía y audita proyectos backend y frontend con Arquitectura Limpia organizados por módulo y capa (domain, application, infrastructure, presentation), respetando directorios, nombres de archivo y el objetivo de cada pieza. Úsala al crear un módulo o feature, una entidad, un caso de uso, un repositorio, un servicio, un controlador, un endpoint, una pantalla o un formulario, y al revisar dependencias entre capas o convenciones de arquitectura.
argument-hint: 'módulo o pieza a crear, o "auditar"'
---

# Arquitectura Limpia

Las mismas capas y carpetas sirven para backend y frontend. Cada archivo tiene un único objetivo, un lugar y un nombre. Si una pieza no encaja en la estructura, pregunta antes de inventar una convención.

## Referencias

| Archivo | Cuándo leerlo |
|---------|---------------|
| [references/estructura.md](references/estructura.md) | Siempre: ubicación, nombre y objetivo de cada archivo y directorio |
| [references/plantillas.md](references/plantillas.md) | Al crear o ampliar código. Para frontend, solo las piezas que indique la plantilla de frontend |
| [references/plantillas-frontend.md](references/plantillas-frontend.md) | Al crear o ampliar código de frontend |
| [references/auditoria.md](references/auditoria.md) | Al auditar |

## Antes de empezar

1. Lee las instrucciones del proyecto (`AGENTS.md`, `CLAUDE.md`, `README.md`) y su configuración. **Lo que el proyecto defina prevalece sobre esta skill.**
2. Lee al menos un archivo existente de cada capa que vayas a tocar y replica su estilo. Si rompe una regla de esta skill o del proyecto, no lo copies: avisa.
3. Identifica si trabajas en backend, frontend o ambos, y su stack. En un repositorio con los dos, cada aplicación tiene su propio `src/` y no importa código de la otra. Si la petición no deja claro en cuál trabajar, pregunta.
4. Usa el stack del proyecto. Las plantillas usan TypeScript, Zod y Vitest, con Express 5 en backend y React en frontend. Con otro stack, conserva las capas, el objetivo de cada pieza y la inversión de dependencias; adapta la sintaxis, las extensiones y las herramientas al lenguaje.
5. **Localiza dónde conecta el proyecto sus dependencias** (ver «Punto de composición» en `estructura.md`). Puede ser `app.composition.ts`, un `<modulo>.composition.ts` por módulo u otro lugar: no des por hecho que esos archivos existen ni cambies de un estilo a otro sin que lo pidan.
6. Escribe comentarios, mensajes de error, READMEs y títulos de tests en el idioma del proyecto (español por defecto).

Esta skill no inicia proyectos desde cero. Si al proyecto le falta una pieza común que necesitas (por ejemplo `domain.errors.ts`, `Clock` o `validate-body.ts`), crea solo esa pieza a partir de las plantillas y avisa. Si no hay ninguna base sobre la que trabajar, dilo y pregunta cómo proceder.

## Reglas esenciales

```
presentation ──► application ──► domain ◄── infrastructure
```

1. **Las dependencias apuntan hacia adentro.** El dominio no conoce frameworks, bases de datos ni otras capas.
2. **El contrato va primero y vive en el dominio.** La implementación vive en infraestructura y usa `implements`.
3. **El caso de uso recibe abstracciones por constructor.** Nunca instancia ni importa infraestructura.
4. **Lo externo también se invierte:** reloj, generador de IDs, hash, email… Sin `new Date()` ni `randomUUID()` en dominio o aplicación.
5. **Las implementaciones se eligen fuera de las capas**, en el punto de composición del proyecto o en los tests.
6. **Las reglas de negocio viven en la entidad.** Los esquemas solo validan la forma de los datos.
7. **Los errores de negocio no conocen HTTP.** En backend, presentación los traduce a códigos de estado. En frontend, infraestructura convierte los códigos en errores del dominio y presentación los muestra como mensajes.

## Flujo 1: crear un módulo completo

1. **Aclara lo que falte:** campos y tipos, reglas y normalización, campos únicos, valores por defecto, acciones y endpoints o pantallas. En frontend, también el formato de la API que consume. Pregunta solo lo que no se deduzca de la petición; no inventes reglas de negocio.
2. Crea los archivos en este orden, cada uno con el objetivo que indica `estructura.md`:
   1. Dominio: entidad y contrato de repositorio.
   2. Aplicación: un archivo por acción. Solo las acciones pedidas.
   3. Infraestructura: implementación del contrato (por defecto, en memoria en backend y HTTP en frontend).
   4. Presentación: esquemas, controladores y rutas; en frontend, también componentes.
   5. Conexión en el punto de composición que ya exista: repositorio → servicios → casos de uso → controladores → rutas. Si el proyecto usa composición por módulo, crea `<modulo>/<modulo>.composition.ts` y en la raíz solo monta su router. Si no hay ningún punto de composición, entrega el módulo sin conectar, muestra el código de conexión y pregunta dónde ponerlo.
3. Añade un `README.md` a cada carpeta nueva de `src/`.
4. Crea los tests en espejo: entidad, casos de uso, repositorio y, si existe, composición del módulo.
5. Termina con la [verificación](#verificación).

No dejes en el contrato métodos que ningún caso de uso ni regla de unicidad utilice.

## Flujo 2: añadir una pieza suelta

| Se pide | Archivos que se crean o cambian |
|---------|---------------------------------|
| Caso de uso | `<accion>-<entidad>.use-case.ts` y su test. Si necesita datos nuevos, antes amplía el contrato |
| Método de repositorio | Contrato en `domain` → **todas** las implementaciones → sus tests → los dobles de test que implementan el contrato |
| Otra implementación de repositorio | `<tecnologia>.<entidad>-repository.ts` y su test; cambia solo el punto de composición (el del módulo, si lo tiene). Dominio y aplicación no se tocan |
| Servicio externo | Contrato `<servicio>.service.ts` en `domain/services`, implementación en `infrastructure/services`, inyección, conexión y test. En `shared` si lo usan varios módulos |
| Endpoint (backend) | Caso de uso si no existe → esquema si hay cuerpo → controlador → ruta (y cabecera `Allow`) → conexión |
| Pantalla o formulario (frontend) | Caso de uso si no existe → esquema si hay formulario → controlador → componente → ruta → conexión |
| Campo o regla de entidad | Entidad y test → tipos de entrada del caso de uso → esquema y controlador si llega de fuera → componente si se muestra |
| Error de negocio | Clase en `domain.errors.ts` y su traducción: `error-handler.ts` en backend; `fetch.http-client.ts` y `error-message.ts` en frontend |
| Composición por módulo | Un `<modulo>.composition.ts` y su test por módulo; la raíz se queda con lo compartido y el montaje de routers. El comportamiento no cambia. Ver «Punto de composición» en `estructura.md` |

«Conexión» es el archivo de composición del módulo, si lo tiene; si no, el punto de composición del proyecto.

Cambia solo lo necesario para la pieza pedida.

## Flujo 3: auditar

Sigue `references/auditoria.md`. Es de **solo lectura**: entrega el informe y no corrijas nada hasta que el usuario lo pida.

## Verificación

Ejecuta el chequeo de tipos y los tests del proyecto (`npx tsc` y `npm test` en el stack por defecto). Informa del resultado real; si algo falla, corrígelo o dilo.

- [ ] Cada archivo está en su capa y carpeta, con el nombre según la convención.
- [ ] Cada archivo cumple solo el objetivo que le corresponde.
- [ ] Ninguna capa interna importa de una externa.
- [ ] Contrato en dominio, implementación en infraestructura, inyección por constructor.
- [ ] El módulo está conectado donde el proyecto conecta sus dependencias, o se ha avisado de que falta conectarlo.
- [ ] Si hay composición por módulo, la raíz no importa casos de uso, controladores ni repositorios, y ninguna capa importa un `*.composition.ts`.
- [ ] Cada carpeta nueva de `src/` tiene su `README.md`.
- [ ] Cada archivo de `src/` empieza con un comentario: qué es y qué pasaría sin él.
- [ ] Imports con extensión `.ts` e `import type` donde corresponde.
- [ ] Hay tests en espejo de `src/`, y tipos y tests pasan.
