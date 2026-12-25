# Plantillas de frontend

El módulo `products` en un frontend, con las mismas capas y carpetas que en backend. Ejemplo con TypeScript, React y React Router; solo `components/` y `routes/` dependen del framework.

**Con otro framework** (Vue, Angular, Svelte, Next…): conserva dominio, aplicación, infraestructura, esquemas y controladores; escribe componentes y rutas con sus herramientas. Si el framework impone su carpeta de rutas (por ejemplo `app/` o `pages/`), sus archivos solo importan y muestran los componentes del módulo.

**Reglas propias del frontend**

- El frontend no importa código del backend: se comunican por HTTP y cada uno tiene su propio `src/` y su propio dominio.
- `fetch`, axios, `localStorage` y similares solo aparecen en infraestructura.
- El backend es la autoridad: el frontend valida para ayudar al usuario, pero la unicidad, el id y las fechas los decide la API.
- Los componentes llaman a controladores; nunca a casos de uso, repositorios o `fetch`.
- Si el proyecto ya tiene cliente HTTP, gestor de estado o librería de formularios, úsalos en la capa que corresponde en lugar de añadir otros.

**Reutiliza de [plantillas.md](plantillas.md):** la entidad, los errores de dominio, `find-all-products.use-case.ts`, `find-all-products.controller.ts`, `create-product.controller.ts` y los READMEs (cambia las menciones a Express y a la base de datos). Lo que cambia está aquí.

## Dominio

#### `src/products/domain/repositories/product.repository.ts`

```ts
// Contrato del dominio: define qué operaciones sobre productos necesita la interfaz, sin decir de dónde salen los datos.
// Sin él, los casos de uso quedarían acoplados a una API concreta.

import type { Product, createProductData } from '../entities/product.entity.ts';

// El id, el estado y la fecha los asigna la API.
export type NewProductData = Omit<createProductData, 'id' | 'status' | 'createdAt'>;

export interface ProductRepository {
  findAll(): Promise<Product[]>;
  create(data: NewProductData): Promise<Product>;
}
```

En `src/shared/domain/errors/domain.errors.ts` añade, si falta, el error para los fallos de conexión:

```ts
export class ServiceUnavailableError extends Error {}
```

## Aplicación

#### `src/products/application/use-cases/create-product.use-case.ts`

```ts
// Caso de uso de aplicación: solicita la creación de un producto a través del contrato del dominio.
// Sin él, los componentes hablarían directamente con el repositorio y se saltarían la capa de aplicación.

import type { Product } from '../../domain/entities/product.entity.ts';
import type { NewProductData, ProductRepository } from '../../domain/repositories/product.repository.ts';

export class CreateProductUseCase {
  private readonly repository: ProductRepository;

  constructor(repository: ProductRepository) {
    this.repository = repository;
  }

  async execute(input: NewProductData): Promise<Product> {
    return this.repository.create(input);
  }
}
```

## Infraestructura

#### `src/shared/infrastructure/services/fetch.http-client.ts`

```ts
// Cliente HTTP basado en fetch: envía peticiones y traduce los códigos de estado a errores del dominio.
// Sin él, cada repositorio repetiría esa traducción y los códigos HTTP llegarían a los componentes.

import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '../../domain/errors/domain.errors.ts';

export class FetchHttpClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;

  // La función flecha evita que fetch pierda su contexto en el navegador.
  constructor(baseUrl: string, fetchFn: typeof fetch = (input, init) => fetch(input, init)) {
    this.baseUrl = baseUrl;
    this.fetchFn = fetchFn;
  }

  async get<T>(path: string): Promise<T> {
    return this.request<T>(path);
  }

  async post<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}${path}`, init);
    } catch {
      throw new ServiceUnavailableError('No se pudo conectar con el servidor');
    }

    if (!response.ok) throw await this.toDomainError(response);

    return (await response.json()) as T;
  }

  private async toDomainError(response: Response): Promise<Error> {
    const body = (await response.json().catch(() => undefined)) as { error?: string } | undefined;

    switch (response.status) {
      case 400:
        return new ValidationError(body?.error ?? 'Datos inválidos');
      case 404:
        return new NotFoundError(body?.error ?? 'Recurso no encontrado');
      case 409:
        return new ConflictError(body?.error ?? 'El recurso ya existe');
      default:
        return new ServiceUnavailableError('El servidor no pudo procesar la petición');
    }
  }
}
```

Es un detalle interno de infraestructura: solo lo usan los repositorios, por eso no necesita contrato en el dominio. Adapta `body.error` al formato de error de la API.

#### `src/products/infrastructure/repositories/http.product-repository.ts`

```ts
// Implementación del repositorio de productos sobre la API HTTP.
// Sin ella, el contrato no tendría datos reales; convierte cada respuesta en una entidad válida del dominio.

import type { FetchHttpClient } from '../../../shared/infrastructure/services/fetch.http-client.ts';
import { Product, type createProductData } from '../../domain/entities/product.entity.ts';
import type { NewProductData, ProductRepository } from '../../domain/repositories/product.repository.ts';

// Forma del JSON de la API: las fechas viajan como texto.
type ProductResponse = Omit<createProductData, 'createdAt'> & { createdAt: string };

export class HttpProductRepository implements ProductRepository {
  private readonly httpClient: FetchHttpClient;

  constructor(httpClient: FetchHttpClient) {
    this.httpClient = httpClient;
  }

  async findAll(): Promise<Product[]> {
    const products = await this.httpClient.get<ProductResponse[]>('/products');
    return products.map((product) => this.toEntity(product));
  }

  async create(data: NewProductData): Promise<Product> {
    return this.toEntity(await this.httpClient.post<ProductResponse>('/products', data));
  }

  private toEntity(product: ProductResponse): Product {
    return Product.create({ ...product, createdAt: new Date(product.createdAt) });
  }
}
```

## Presentación

#### `src/shared/presentation/http/error-message.ts`

```ts
// Traduce los errores de la aplicación a mensajes para el usuario.
// Sin él, cada componente decidiría qué mostrar y podrían filtrarse detalles técnicos.

import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '../../domain/errors/domain.errors.ts';

const domainErrors = [ConflictError, NotFoundError, ServiceUnavailableError, ValidationError];

export function toErrorMessage(error: unknown): string {
  if (error instanceof Error && domainErrors.some((type) => error instanceof type)) {
    return error.message;
  }

  console.error(error);
  return 'Ha ocurrido un error inesperado';
}
```

#### `src/products/presentation/schemas/create-product.schema.ts`

```ts
// Esquema zod del formulario de creación: convierte los textos del formulario en datos tipados.
// Sin él, el controlador recibiría valores sin tipar desde el navegador.

import z from 'zod';

export const createProductSchema = z.object({
  name: z.string({ error: 'El nombre debe ser texto' }),
  sku: z.string({ error: 'El sku debe ser texto' }),
  price: z.coerce.number({ error: 'El precio debe ser un número' }),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
```

#### `src/products/presentation/components/product-list.component.tsx`

```tsx
// Componente que muestra el listado de productos y sus estados de carga y error.
// Sin él, el usuario no podría consultar los productos.

import { useEffect, useState } from 'react';
import { toErrorMessage } from '../../../shared/presentation/http/error-message.ts';
import type { Product } from '../../domain/entities/product.entity.ts';
import type { FindAllProductsController } from '../controllers/find-all-products.controller.ts';

interface ProductListProps {
  findAllProductsController: FindAllProductsController;
}

export function ProductList({ findAllProductsController }: ProductListProps) {
  const [products, setProducts] = useState<Product[]>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    // Ignora la respuesta si el componente ya no está en pantalla.
    let active = true;

    findAllProductsController.handle().then(
      (result) => active && setProducts(result),
      (reason) => active && setError(toErrorMessage(reason))
    );

    return () => {
      active = false;
    };
  }, [findAllProductsController]);

  if (error) return <p role="alert">{error}</p>;
  if (!products) return <p>Cargando productos…</p>;
  if (products.length === 0) return <p>No hay productos</p>;

  return (
    <ul>
      {products.map((product) => (
        <li key={product.id}>
          {product.name} ({product.sku}): {product.price}
        </li>
      ))}
    </ul>
  );
}
```

#### `src/products/presentation/components/create-product-form.component.tsx`

```tsx
// Formulario de creación de productos: recoge los datos, los valida con el esquema y llama al controlador.
// Sin él, el usuario no podría crear productos.

import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { toErrorMessage } from '../../../shared/presentation/http/error-message.ts';
import type { CreateProductController } from '../controllers/create-product.controller.ts';
import { createProductSchema } from '../schemas/create-product.schema.ts';

interface CreateProductFormProps {
  createProductController: CreateProductController;
}

export function CreateProductForm({ createProductController }: CreateProductFormProps) {
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);

    const result = createProductSchema.safeParse(
      Object.fromEntries(new FormData(event.currentTarget))
    );
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? 'Datos inválidos');
      return;
    }

    setSending(true);
    try {
      await createProductController.handle(result.data);
      await navigate('/products');
    } catch (reason) {
      setError(toErrorMessage(reason));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Nombre <input name="name" required />
      </label>
      <label>
        Sku <input name="sku" required />
      </label>
      <label>
        Precio <input name="price" inputMode="decimal" required />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={sending}>
        Crear producto
      </button>
    </form>
  );
}
```

#### `src/products/presentation/routes/product.routes.tsx`

```tsx
// Rutas de navegación de /products: conectan cada URL con su componente y le entregan su controlador.
// Sin ellas, las pantallas del módulo no serían accesibles.

import type { RouteObject } from 'react-router';
import { CreateProductForm } from '../components/create-product-form.component.tsx';
import { ProductList } from '../components/product-list.component.tsx';
import type { CreateProductController } from '../controllers/create-product.controller.ts';
import type { FindAllProductsController } from '../controllers/find-all-products.controller.ts';

export function createProductsRoutes(
  createProductController: CreateProductController,
  findAllProductsController: FindAllProductsController
): RouteObject[] {
  return [
    {
      path: '/products',
      element: <ProductList findAllProductsController={findAllProductsController} />,
    },
    {
      path: '/products/new',
      element: <CreateProductForm createProductController={createProductController} />,
    },
  ];
}
```

#### `src/products/presentation/components/README.md`

```md
# Componentes

Pantallas y formularios del módulo de productos.

Existen para separar lo que ve el usuario de las acciones: reciben controladores y no conocen los casos de uso ni la API.
```

## Conexión

Va donde el proyecto conecte sus dependencias (ver «Punto de composición» en [estructura.md](estructura.md)). Crea las instancias una sola vez, fuera de los componentes; si se crean en cada render, los efectos se repiten.

```ts
const httpClient = new FetchHttpClient(apiUrl);
const productRepository = new HttpProductRepository(httpClient);

const createProductController = new CreateProductController(
  new CreateProductUseCase(productRepository)
);
const findAllProductsController = new FindAllProductsController(
  new FindAllProductsUseCase(productRepository)
);

const router = createBrowserRouter([
  ...createProductsRoutes(createProductController, findAllProductsController),
]);
```

`apiUrl` sale de la configuración del proyecto (por ejemplo, `import.meta.env.VITE_API_URL` en Vite). Las variables públicas del frontend las puede leer cualquiera: no pongas secretos en ellas.

Si el proyecto usa composición por módulo, cada módulo conecta sus piezas en `src/products/products.composition.ts` y devuelve sus rutas; la raíz crea el cliente HTTP y las reúne:

```ts
export function createProductsModule(httpClient: FetchHttpClient) {
  const productRepository = new HttpProductRepository(httpClient);

  return createProductsRoutes(
    new CreateProductController(new CreateProductUseCase(productRepository)),
    new FindAllProductsController(new FindAllProductsUseCase(productRepository))
  );
}
```

```ts
const router = createBrowserRouter([...createProductsModule(httpClient)]);
```

## Tests

La entidad se prueba igual que en backend. Los casos de uso se prueban con un doble del contrato; los repositorios HTTP, con un `fetch` falso, nunca contra la API real. Prueba los componentes si el proyecto ya tiene herramientas para ello, pasándoles controladores construidos con dobles.

#### `tests/products/application/use-cases/create-product.use-case.test.ts`

```ts
import { describe, expect, test } from 'vitest';
import { CreateProductUseCase } from '../../../../src/products/application/use-cases/create-product.use-case.ts';
import { Product } from '../../../../src/products/domain/entities/product.entity.ts';
import type {
  NewProductData,
  ProductRepository,
} from '../../../../src/products/domain/repositories/product.repository.ts';

const validInput = { name: 'Teclado', sku: 'TEC-001', price: 49.9 };

// Doble de prueba que implementa el contrato del dominio y registra las llamadas a create.
class SpyProductRepository implements ProductRepository {
  readonly created: NewProductData[] = [];

  async findAll(): Promise<Product[]> {
    return [];
  }

  async create(data: NewProductData): Promise<Product> {
    this.created.push(data);
    return Product.create({
      ...data,
      id: '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c',
      createdAt: new Date('2026-01-15T10:00:00.000Z'),
    });
  }
}

describe('CreateProductUseCase', () => {
  test('solicita la creación y devuelve el producto creado', async () => {
    const repository = new SpyProductRepository();
    const useCase = new CreateProductUseCase(repository);

    const product = await useCase.execute(validInput);

    expect(product).toBeInstanceOf(Product);
    expect(repository.created).toEqual([validInput]);
  });
});
```

#### `tests/products/infrastructure/repositories/http.product-repository.test.ts`

```ts
import { describe, expect, test } from 'vitest';
import { HttpProductRepository } from '../../../../src/products/infrastructure/repositories/http.product-repository.ts';
import { Product } from '../../../../src/products/domain/entities/product.entity.ts';
import { FetchHttpClient } from '../../../../src/shared/infrastructure/services/fetch.http-client.ts';

const productResponse = {
  id: '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c',
  name: 'Teclado',
  sku: 'TEC-001',
  price: 49.9,
  status: 'active',
  createdAt: '2026-01-15T10:00:00.000Z',
};

describe('HttpProductRepository', () => {
  test('convierte la respuesta de la API en entidades', async () => {
    const client = new FetchHttpClient('/api', async () => Response.json([productResponse]));

    const [product] = await new HttpProductRepository(client).findAll();

    expect(product).toBeInstanceOf(Product);
    expect(product?.createdAt).toEqual(new Date(productResponse.createdAt));
  });

  test('envía los datos del producto a la API', async () => {
    const calls: [unknown, RequestInit | undefined][] = [];
    const client = new FetchHttpClient('/api', async (input, init) => {
      calls.push([input, init]);
      return Response.json(productResponse, { status: 201 });
    });
    const data = { name: 'Teclado', sku: 'TEC-001', price: 49.9 };

    const product = await new HttpProductRepository(client).create(data);

    expect(product.id).toBe(productResponse.id);
    expect(calls[0]?.[0]).toBe('/api/products');
    expect(calls[0]?.[1]).toMatchObject({ method: 'POST', body: JSON.stringify(data) });
  });
});
```

#### `tests/shared/infrastructure/services/fetch.http-client.test.ts`

```ts
import { describe, expect, test } from 'vitest';
import { FetchHttpClient } from '../../../../src/shared/infrastructure/services/fetch.http-client.ts';
import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '../../../../src/shared/domain/errors/domain.errors.ts';

describe('FetchHttpClient', () => {
  test.each([
    [400, ValidationError],
    [404, NotFoundError],
    [409, ConflictError],
  ])('traduce el estado %i al error de dominio con el mensaje de la API', async (status, type) => {
    const client = new FetchHttpClient('/api', async () =>
      Response.json({ error: 'Mensaje de la API' }, { status })
    );

    const promise = client.get('/products');

    await expect(promise).rejects.toBeInstanceOf(type);
    await expect(promise).rejects.toThrow('Mensaje de la API');
  });

  test('oculta el detalle de los errores internos del servidor', async () => {
    const client = new FetchHttpClient('/api', async () => new Response('traza', { status: 500 }));

    await expect(client.get('/products')).rejects.toThrow(
      new ServiceUnavailableError('El servidor no pudo procesar la petición')
    );
  });

  test('lanza ServiceUnavailableError si falla la conexión', async () => {
    const client = new FetchHttpClient('/api', async () => {
      throw new TypeError('Failed to fetch');
    });

    await expect(client.get('/products')).rejects.toThrow(
      new ServiceUnavailableError('No se pudo conectar con el servidor')
    );
  });
});
```
