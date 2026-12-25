# Estructura, nombres y objetivos

Organización **por módulo y luego por capa**. `<modulo>` va en plural (`products`) y `<entidad>` en singular (`product`). Crea solo las carpetas que vayan a tener contenido.

Backend y frontend usan **las mismas carpetas**. Lo que solo aplica a uno está marcado con [B] o [F].

## Árbol

```
src/
  main.ts                                   # o la entrada que use el proyecto
  app.composition.ts                        # opcional: ver «Punto de composición»
  shared/                                   # común a varios módulos
    domain/
      errors/domain.errors.ts
      services/<servicio>.service.ts
    infrastructure/
      services/<tecnologia>.<servicio>.ts
    presentation/                           # [F]
      http/error-message.ts
  server/                                   # [B] HTTP común a toda la app
    presentation/
      config/express.config.ts
      http/error-handler.ts
      http/require-json.ts
      http/validate-body.ts
      routes/public.routes.ts
  <modulo>/
    <modulo>.composition.ts                 # opcional: ver «Punto de composición»
    domain/
      entities/<entidad>.entity.ts
      repositories/<entidad>.repository.ts
    application/
      use-cases/<accion>-<entidad>.use-case.ts
    infrastructure/
      repositories/<tecnologia>.<entidad>-repository.ts
    presentation/
      schemas/<accion>-<entidad>.schema.ts
      controllers/<accion>-<entidad>.controller.ts
      components/<nombre>.component.tsx     # [F]
      routes/<entidad>.routes.ts            # .tsx si contiene componentes
tests/
  <modulo>/<capa>/<subcarpeta>/<archivo>.test.ts   # espejo de src/
```

Cada carpeta dentro de `src/` lleva `README.md`, también `shared` y `server` (omitidos en el árbol).

`components/` es la única carpeta que el frontend añade a un módulo, porque en backend no hay equivalente. La extensión de los componentes es la del framework (`.tsx`, `.vue`, `.svelte`…).

## Nombres

Archivos en `kebab-case` con sufijo de tipo separado por punto. Clases e interfaces en `PascalCase`, sin prefijo `I`.

| Pieza | Archivo | Símbolo |
|-------|---------|---------|
| Entidad | `product.entity.ts` | `Product`, `createProductData` (datos de entrada de `create`) |
| Contrato de repositorio | `product.repository.ts` | `ProductRepository` |
| Implementación de repositorio | `in-memory.product-repository.ts` | `InMemoryProductRepository` |
| Repositorio sobre una API [F] | `http.product-repository.ts` | `HttpProductRepository` |
| Caso de uso | `create-product.use-case.ts` | `CreateProductUseCase`, `CreateProductData` (entrada de `execute`) |
| Contrato de servicio | `clock.service.ts` | `Clock` |
| Implementación de servicio | `system.clock.ts` | `SystemClock` |
| Esquema | `create-product.schema.ts` | `createProductSchema`, `CreateProductInput` |
| Controlador | `create-product.controller.ts` | `CreateProductController` |
| Componente [F] | `product-list.component.tsx` | `ProductList` |
| Rutas [B] | `product.routes.ts` | `createProductsRouter` |
| Rutas [F] | `product.routes.tsx` | `createProductsRoutes` |
| Composición de módulo | `products.composition.ts` | `createProductsModule` (función) |
| Errores | `domain.errors.ts` | `ValidationError`, `ConflictError`, `NotFoundError` |
| Test | `<mismo-nombre>.test.ts` | — |

Acciones habituales: `create-product`, `find-product-by-id` (falla si no existe), `find-all-products` (lista, puede ser vacía).

## Objetivo de cada pieza

### Raíz

| Ruta | Objetivo | Sin él | No debe contener |
|------|----------|--------|------------------|
| `main.ts` | Arrancar. [B] Leer el puerto, escuchar y gestionar el fallo de arranque. [F] Montar la aplicación en la página | No habría punto de entrada | Rutas, reglas; tampoco construcción de dependencias si existe otro punto de composición |
| `app.composition.ts` (opcional) | Punto de composición: elige implementaciones y conecta repositorios, servicios, casos de uso, controladores y routers. Si hay composición por módulo, solo crea lo compartido y monta los routers | Cada capa crearía sus dependencias y se acoplaría a ellas | Reglas de negocio, lógica HTTP |
| `<modulo>/<modulo>.composition.ts` (opcional) | Conectar las piezas de un módulo y devolver su router ([F], sus rutas) | `app.composition.ts` crecería con cada caso de uso | Reglas de negocio, lógica HTTP, creación de lo compartido |

#### Punto de composición

Es el lugar donde se eligen las implementaciones y se inyectan. **Su objetivo es obligatorio; el archivo `app.composition.ts`, no.** Búscalo en este orden y usa el primero que exista:

1. `app.composition.ts`, con o sin `<modulo>.composition.ts`, u otro archivo de composición.
2. Un contenedor o módulo de inyección de dependencias (NestJS, Angular, awilix, tsyringe…).
3. [F] Un proveedor o contexto que ya reparta dependencias.
4. El archivo de entrada (`main.ts`, `index.ts`, `server.ts`, `main.tsx`…), si ya crea instancias.

Para localizarlo, busca dónde se hace `new` de los repositorios o dónde se registran. Si no hay ninguno, no lo inventes: muestra el código de conexión y pregunta dónde ponerlo. Si el usuario no tiene preferencia, propón `app.composition.ts`.

##### Composición por módulo

Reparte la conexión cuando un único archivo se vuelve difícil de leer. Si el proyecto ya la usa, síguela también en los módulos nuevos; si no, puedes proponerla, pero no la apliques sin que lo pidan.

- **La raíz** crea lo compartido (conexión a la base de datos, cliente HTTP, reloj, generador de IDs) y monta lo que devuelve cada módulo. No importa casos de uso, controladores ni repositorios.
- **`<modulo>.composition.ts`** exporta una función `create<Modulo>Module` que recibe lo compartido por parámetro, elige el repositorio y conecta el resto. Los servicios se reciben con el tipo de su contrato. No abre conexiones ni crea lo compartido.
- Está en la raíz del módulo, **fuera de las capas**: puede importar de todas las de su módulo, y ninguna capa lo importa. No importa las piezas internas de otro módulo; si necesita algo de él, lo recibe por parámetro.

### `shared/`: lo común a varios módulos

| Ruta | Objetivo | Sin él | No debe contener |
|------|----------|--------|------------------|
| `domain/errors/domain.errors.ts` | Distinguir los fallos de negocio por significado | Se lanzarían `Error` genéricos imposibles de traducir | Códigos HTTP |
| `domain/services/` | Contratos de servicios externos que el negocio necesita (tiempo, IDs) | Dominio y aplicación se acoplarían a APIs concretas y los tests no serían deterministas | Implementaciones |
| `infrastructure/services/` | Implementar esos contratos con una tecnología | Los contratos no tendrían versión real en ejecución | Reglas de negocio |

Un servicio que usa un solo módulo va en `<modulo>/domain/services` y `<modulo>/infrastructure/services`.

[F] `infrastructure/services/fetch.http-client.ts` es un detalle interno que comparten los repositorios HTTP; traduce los códigos de estado a errores del dominio y no necesita contrato.

[F] `presentation/http/error-message.ts` convierte los errores en mensajes para el usuario. Sin él, cada componente decidiría qué mostrar. Es el equivalente de `error-handler.ts`.

### `server/presentation/` [B]: HTTP común

| Ruta | Objetivo | Sin él | No debe contener |
|------|----------|--------|------------------|
| `config/express.config.ts` | Crear y configurar la app: router, 404 y manejador de errores, en ese orden | La configuración se mezclaría con la composición | Rutas de módulos |
| `http/error-handler.ts` | Traducir errores a respuestas HTTP | Cada ruta repetiría la traducción | Decisiones de negocio |
| `http/require-json.ts` | Exigir `application/json` antes de leer el cuerpo | Llegarían formatos no soportados | Validación de campos |
| `http/validate-body.ts` | Aplicar un esquema al cuerpo y dejarlo tipado | Cada ruta validaría a su manera | Esquemas concretos |
| `routes/public.routes.ts` | Rutas públicas que no pertenecen a ningún módulo | Se colarían en un módulo ajeno | Endpoints de negocio |

### `<modulo>/domain/`: qué es válido en el negocio

| Ruta | Objetivo | Sin él | No debe contener |
|------|----------|--------|------------------|
| `entities/` | Normalizar, validar y mantener inmutables los datos. Constructor privado, `static create`, `Object.freeze` | Cada capa repetiría las reglas y circularían datos inválidos | HTTP, persistencia, `new Date()`, generación de IDs |
| `repositories/` | Declarar qué operaciones de consulta y guardado necesita el negocio. Solo interfaces; devuelven `Promise` de entidades | Los casos de uso dependerían de una tecnología | Implementaciones, tipos de un ORM, SQL |

### `<modulo>/application/`: qué hace la aplicación

| Ruta | Objetivo | Sin él | No debe contener |
|------|----------|--------|------------------|
| `use-cases/` | Coordinar una sola acción mediante un único método público `execute` | La secuencia se repartiría entre adaptadores | Reglas propias de la entidad, HTTP, implementaciones concretas |

### `<modulo>/infrastructure/`: con qué tecnología

| Ruta | Objetivo | Sin él | No debe contener |
|------|----------|--------|------------------|
| `repositories/` | Implementar el contrato con una tecnología. [B] Al guardar también protege la unicidad. [F] Llama a la API y convierte las respuestas en entidades | El contrato no tendría implementación real | Reglas de la entidad, casos de uso, HTTP |

### `<modulo>/presentation/`: cómo se comunica con el exterior

| Ruta | Objetivo | Sin él | No debe contener |
|------|----------|--------|------------------|
| `schemas/` | Validar la **forma** del cuerpo o del formulario (presencia y tipos) y derivar su tipo | El caso de uso recibiría datos sin tipar | Reglas de negocio (rangos, formatos, unicidad) |
| `controllers/` | Traducir la entrada validada al caso de uso, campo a campo, en un método `handle` | Las rutas conocerían los casos de uso | `request`, `response`, códigos HTTP, estado visual, reglas |
| `components/` [F] | Mostrar datos, recoger la entrada del usuario y gestionar carga y error; llamar a controladores | El usuario no podría usar el módulo | Casos de uso, repositorios, `fetch`, reglas de negocio |
| `routes/` | [B] Definir endpoints, middlewares y códigos de éxito. [F] Asociar cada URL con su componente y darle sus controladores | El módulo no sería accesible | Llamadas a casos de uso o repositorios, `try/catch` de errores de negocio |

### `tests/`

Refleja la ruta de `src/` para localizar el test de cualquier archivo. Las entidades se prueban directamente; los casos de uso, con un repositorio en memoria o dobles que implementen los contratos, nunca con una base de datos real. La composición de un módulo se prueba en `tests/<modulo>/<modulo>.composition.test.ts` a través de su router, con almacenamiento en memoria.

## Imports permitidos

| Capa | Puede importar de | Nunca importa de |
|------|-------------------|------------------|
| `domain` | `shared/domain` | Otras capas, librerías externas, APIs de Node |
| `application` | `domain`, `shared/domain` | `infrastructure`, `presentation`, frameworks |
| `infrastructure` | `domain`, `shared/domain`, su tecnología | `application`, `presentation` |
| `presentation` | `application`, `domain`, `shared/domain`, `shared/presentation`, `server/presentation/http`, Zod y su framework (Express, React…) | `infrastructure` |
| Punto de composición | Todas (el de un módulo, solo las del suyo y `shared`) | Con composición por módulo, la raíz no importa sus piezas internas |

- [B] `routes/` importa los middlewares comunes de `server/presentation/http`: es presentación usando presentación. `server` no importa de los módulos.
- El frontend no importa código del backend ni al revés: se comunican por HTTP.
- Los alias de rutas (`@/products/...`) siguen las mismas reglas que los imports relativos.
- Un módulo no importa la infraestructura ni la presentación de otro. Si necesita datos de otro módulo, guarda su identificador o define un contrato propio en su dominio.

## Convenciones de TypeScript

- Sigue la configuración del proyecto. Lo siguiente es lo predeterminado.
- Imports relativos con extensión (`.ts`, `.tsx`); `import type` para lo que solo es tipo.
- Con `erasableSyntaxOnly` están prohibidos los parameter properties (`constructor(private repo: X)`), `enum` y `namespace`. Declara campos `private readonly` y asígnalos; para valores cerrados usa un array `as const`.
- Comillas simples, punto y coma, indentación de 2 espacios.
