# AGENTS.md

Guía para cualquier agente de IA (y persona) que trabaje en este repositorio.
Backend en **TypeScript + Node ≥ 24** construido con **Arquitectura Limpia**. Tests con **Vitest**.

> Antes de crear cualquier archivo, revisa los archivos existentes de la misma capa y replica su convención
> (nombre, ubicación, imports, comentarios, estilo). Si algo nuevo no encaja en la convención, pregunta antes de inventar una.

## Comandos

```bash
npm test              # vitest run
npm run test:watch    # vitest en modo watch
npx tsc               # chequeo de tipos (noEmit); el script "typecheck" aún es un placeholder
```

Después de cada cambio: `npx tsc` y `npm test` deben pasar.

## Estructura del proyecto

Organización **por módulo (feature) y luego por capa**:

```
src/
  app.composition.ts                 # raíz: crea lo compartido y monta el router de cada módulo
  shared/
    domain/
      errors/domain.errors.ts          # ValidationError, ConflictError
  <modulo>/                            # p. ej. users
    <modulo>.composition.ts            # conecta las piezas del módulo y devuelve su router
    domain/
      entities/<entidad>.entity.ts
      repositories/<entidad>.repository.ts          # SOLO interfaces (contratos)
    application/
      use-cases/<accion>-<entidad>.use-case.ts
    infrastructure/
      repositories/<tecnologia>.<entidad>-repository.ts   # implementaciones concretas
    presentation/                      # controladores / rutas (HTTP, etc.)
tests/
  <modulo>/<capa>/<subcarpeta>/<archivo>.test.ts    # espejo exacto de src/
```

- **Cada carpeta nueva lleva un `README.md`** en español con un título `# Nombre` y 1–3 párrafos explicando qué contiene y *por qué existe*.
- Lo que sea común a varios módulos va en `src/shared/<capa>/...`.

## Regla de dependencias (obligatoria)

Las dependencias solo apuntan **hacia adentro**:

```
presentation ──► application ──► domain ◄── infrastructure
```

| Capa | Puede importar de | NUNCA importa de |
|------|-------------------|------------------|
| `domain` | `shared/domain` | application, infrastructure, presentation, librerías externas (Express, ORM, etc.) |
| `application` | `domain`, `shared/domain` | infrastructure, presentation |
| `infrastructure` | `domain`, `shared/domain` | application, presentation |
| `presentation` | `application`, `domain`, `shared` | (la infraestructura solo se conecta en la composición/raíz) |

Los archivos `*.composition.ts` están fuera de las capas: son los únicos que pueden importar de todas ellas, y **ninguna capa los importa**.
Las piezas nuevas de un módulo se conectan en su `<modulo>.composition.ts`; `app.composition.ts` solo cambia al añadir un módulo o un servicio compartido.

## Inversión de dependencias (SIEMPRE en casos de uso y repositorios)

Esta regla no es opcional. Cada vez que se cree o modifique un caso de uso o un repositorio:

1. **El contrato vive en el dominio.** Todo repositorio se define primero como `interface` en
   `src/<modulo>/domain/repositories/<entidad>.repository.ts`. Sin prefijo `I` (`UserRepository`, no `IUserRepository`).
   Los métodos son `async` y devuelven `Promise<...>`; usan entidades del dominio, nunca tipos de una tecnología.
2. **La implementación vive en infraestructura** y usa `implements`:
   `export class InMemoryUserRepository implements UserRepository`.
3. **El caso de uso depende de la abstracción, no de la implementación.**
   - Importa el contrato con `import type { UserRepository } ...`.
   - Lo recibe por **constructor** (inyección de dependencias).
   - **Nunca** hace `new InMemoryUserRepository()` ni importa nada de `infrastructure/`.
4. **La conexión concreta (composición)** se hace fuera de las capas: en `<modulo>.composition.ts`, en `app.composition.ts` o en los tests.
5. Cualquier otro servicio externo que necesite un caso de uso (hash de contraseñas, envío de emails, reloj, generador de IDs…)
   sigue el mismo patrón: interfaz en `domain`, implementación en `infrastructure`, inyección por constructor.

Plantilla de caso de uso:

```ts
// Caso de uso de aplicación: <qué coordina>.
// <Por qué existe / qué pasaría sin él>.

import type { UserRepository } from '../../domain/repositories/user.repository.ts';
import { User } from '../../domain/entities/user.entity.ts';
import { ConflictError } from '../../../shared/domain/errors/domain.errors.ts';

export class RegisterUserUseCase {
  private readonly repository: UserRepository;

  constructor(repository: UserRepository) {
    this.repository = repository;
  }

  async execute(name: string, email: string): Promise<User> {
    // ...
  }
}
```

## Convenciones de código

### Nombres de archivos y clases

| Elemento | Archivo | Clase / símbolo |
|----------|---------|-----------------|
| Entidad | `user.entity.ts` | `User` |
| Contrato de repositorio | `user.repository.ts` | `interface UserRepository` |
| Implementación de repositorio | `in-memory.user-repository.ts` | `InMemoryUserRepository` |
| Caso de uso | `register-user.use-case.ts` | `RegisterUserUseCase` (método público único `execute`) |
| Composición de módulo | `users.composition.ts` | `createUsersModule` (función) |
| Errores de dominio | `domain.errors.ts` | `ValidationError`, `ConflictError` |
| Test | `<mismo-nombre>.test.ts` | — |

Archivos en `kebab-case` con sufijo por tipo separado por punto; clases en `PascalCase`.

### TypeScript (ver `tsconfig.json`)

- `strict`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`.
- **Imports relativos con extensión `.ts`** (`'../entities/user.entity.ts'`). No usar `.js` ni omitir la extensión.
- Usa `import type` para lo que solo se usa como tipo (interfaces de repositorio, tipos).
- **Prohibido por `erasableSyntaxOnly`:** parameter properties (`constructor(private repo: X)`), `enum`, `namespace`.
  Declara el campo `private readonly` explícitamente y asígnalo en el constructor.
- ESM (`"type": "module"`). Comillas simples, punto y coma, indentación de 2 espacios.

### Entidades

- Constructor `private` + fábrica `static create(...)` que normaliza (trim, lowercase…) y valida.
- Propiedades `readonly` y `Object.freeze(this)` en el constructor.
- Las reglas inválidas lanzan `ValidationError` con mensaje en español.

### Errores

- Usa los errores de `src/shared/domain/errors/domain.errors.ts`; no lances `Error` genérico desde dominio/aplicación.
- Si necesitas un nuevo tipo de error de negocio, añádelo a ese archivo (`export class XError extends Error {}`).
- La traducción a códigos HTTP se hace en `presentation`, nunca en dominio.

### Comentarios

- Todo archivo de `src/` empieza con un comentario breve en **español**: qué es y por qué existe (qué pasaría sin él).
- Los mensajes de error y los textos de los tests también van en español.

## Tests

- Ubicación: `tests/` refleja la ruta de `src/` (p. ej. `src/users/domain/entities/user.entity.ts` →
  `tests/users/domain/entities/user.entity.test.ts`). Imports con ruta relativa a `src/` y extensión `.ts`.
- `import { describe, expect, test } from 'vitest';` — usa `test` (no `it`).
- `describe('<NombreDeLaClase>', ...)`; los títulos de `test` en español y en presente (`'crea un usuario...'`, `'rechaza el email...'`).
- Usa `test.each` para variantes de un mismo caso.
- Los errores se verifican con la instancia y mensaje exactos: `toThrow(new ValidationError('...'))`.
- **Casos de uso:** se prueban inyectando un repositorio en memoria o un doble de prueba que implemente la interfaz del dominio,
  nunca una base de datos real.
- Cada test crea sus propias instancias (sin estado compartido entre tests).

## Checklist antes de terminar

- [ ] El archivo está en la capa y carpeta correctas, con el nombre según la convención.
- [ ] Si se creó una carpeta nueva, tiene su `README.md`.
- [ ] Ninguna capa interna importa de una externa.
- [ ] Casos de uso y repositorios aplican inversión de dependencias (interfaz en dominio, implementación en infraestructura, inyección por constructor).
- [ ] Imports con extensión `.ts` e `import type` donde corresponde.
- [ ] Comentario de cabecera en español.
- [ ] Hay tests en `tests/` espejo de `src/`, y `npx tsc` + `npm test` pasan.
