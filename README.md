# Clean Backend

API HTTP de usuarios, productos y pagos, construida con **Arquitectura Limpia** en TypeScript.

Usa Node, Express 5, zod para validar la entrada, SQLite (`better-sqlite3`) para guardar los datos y Vitest para los tests.

## Requisitos

- Node.js 24 o superior. Ejecuta los archivos `.ts` directamente, así que no hay paso de compilación.

## Puesta en marcha

```bash
npm install
npm start
```

El API queda disponible en `http://localhost:3000`. Para usar otro puerto, define la variable de entorno `PORT`:

```bash
PORT=4000 npm start                  # Bash
$env:PORT = 4000; npm start          # PowerShell
```

La base de datos se crea sola en `data/clean-database.db` al arrancar y no se versiona.

## Comandos

| Comando | Qué hace |
|---------|----------|
| `npm start` | Arranca el API |
| `npm run dev` | Arranca el API y lo reinicia al guardar cambios |
| `npm test` | Ejecuta los tests |
| `npm run test:watch` | Ejecuta los tests en modo watch |
| `npm run typecheck` | Comprueba los tipos |

## Endpoints

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/` | Comprueba que el API responde |
| `POST` | `/users` | Registra un usuario |
| `GET` | `/users/:email` | Busca un usuario por email |
| `POST` | `/products` | Crea un producto |
| `GET` | `/products` | Lista los productos |
| `GET` | `/products/:id` | Busca un producto por id |
| `POST` | `/payments` | Crea un pago |
| `GET` | `/payments` | Lista los pagos |
| `GET` | `/payments/:id` | Busca un pago por id |

El API no tiene autenticación.

### Cuerpo de las peticiones

Los `POST` requieren la cabecera `Content-Type: application/json` y admiten hasta 64 KiB. El API genera el `id`.

**`POST /users`**

| Campo | Tipo | Obligatorio | Reglas |
|-------|------|-------------|--------|
| `name` | texto | sí | no vacío |
| `email` | texto | sí | contiene `@` y no está registrado |

**`POST /products`**

| Campo | Tipo | Obligatorio | Reglas |
|-------|------|-------------|--------|
| `name` | texto | sí | no vacío |
| `amount` | número | sí | precio, mayor que 0 |
| `stock` | número | no | entero, 0 o más (0 por defecto) |
| `description` | texto | no | |
| `category` | texto | no | |
| `images` | lista de textos | no | URL `http` o `https` |

**`POST /payments`**

| Campo | Tipo | Obligatorio | Reglas |
|-------|------|-------------|--------|
| `amount` | número | sí | mayor que 0 |
| `reference` | texto | sí | no vacía y no registrada |
| `customerId` | texto | sí | UUID; no se comprueba que el usuario exista |

Los pagos se crean con estado `pending`.

### Ejemplo

Petición a `POST /users`:

```json
{ "name": "Ana", "email": "ana@example.com" }
```

Respuesta `201`:

```json
{
  "id": "0590757d-d1a8-48b5-bf54-dba79133c67a",
  "name": "Ana",
  "email": "ana@example.com",
  "role": "user"
}
```

### Errores

Todos los errores responden con el mismo formato:

```json
{ "error": "El email ya está registrado" }
```

| Código | Cuándo |
|--------|--------|
| `400` | El JSON o alguno de sus datos no es válido |
| `404` | El recurso o la ruta no existe |
| `405` | `/users`, `/products` o `/payments` no admite ese método |
| `409` | El email o la referencia ya está registrado |
| `413` | El cuerpo supera los 64 KiB |
| `415` | El `Content-Type` o la codificación no es compatible |
| `500` | Error interno |

## Arquitectura

El código se organiza por módulo y, dentro de cada uno, por capa:

```
src/
  main.ts               # punto de entrada
  app.composition.ts    # crea lo compartido y monta los módulos
  server/               # configuración de Express y middlewares comunes
  shared/               # errores y servicios compartidos
  users/  products/  payments/
    domain/             # entidades, reglas y contratos
    application/        # casos de uso
    infrastructure/     # repositorios en memoria y SQLite
    presentation/       # controladores, rutas y esquemas
tests/                  # refleja la estructura de src/
```

Las dependencias apuntan siempre hacia el dominio:

```
presentation ──► application ──► domain ◄── infrastructure
```

Cada carpeta dentro de `src/` tiene su propio `README.md` con lo que contiene y por qué existe.

## Contribuir

Antes de cambiar código, lee [AGENTS.md](AGENTS.md): recoge las convenciones, la regla de dependencias y la checklist del proyecto. `npm run typecheck` y `npm test` deben pasar después de cada cambio.
