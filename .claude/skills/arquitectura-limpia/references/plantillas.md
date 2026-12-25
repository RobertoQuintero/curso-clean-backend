# Plantillas

> Para frontend, empieza por [plantillas-frontend.md](plantillas-frontend.md), que indica qué piezas se reutilizan de aquí.

Ejemplo completo de un módulo `products`, para backend con TypeScript y Express. Cada bloque va precedido por la ruta de su archivo.

**Cómo adaptarlas:** sustituye `Product` / `product` / `products` por tu entidad y `Producto` por su nombre en español. Los campos (`name`, `sku`, `price`, `status`), sus reglas y sus mensajes son **de ejemplo**: usa los que pida el usuario. Omite lo que no haga falta: sin fechas no hay `Clock`; sin campo único no hay `findBySku` ni comprobación de duplicados. El comentario de cabecera debe explicar el archivo real, no copiarse tal cual.

Contenido: [Dominio](#dominio) · [Aplicación](#aplicación) · [Infraestructura](#infraestructura) · [Presentación](#presentación) · [Conexión](#conexión) · [READMEs](#readmes) · [Tests](#tests) · [Piezas compartidas](#piezas-compartidas)

## Dominio

#### `src/products/domain/entities/product.entity.ts`

```ts
// Entidad del dominio Product: reúne los datos y las reglas que mantienen válido e inmutable cada producto.
// Centraliza esas garantías; sin ella, cada consumidor tendría que repetirlas y podrían circular productos inválidos.

// El constructor privado dirige la creación a create() en TypeScript.
// readonly protege en TypeScript; Object.freeze impide cambios en ejecución.

import { ValidationError } from '../../../shared/domain/errors/domain.errors.ts';

const productStatuses = ['active', 'archived'] as const;
export type ProductStatus = (typeof productStatuses)[number];

// Formato UUID (versiones 1–8, variante RFC 4122/9562) en minúsculas.
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export interface createProductData {
  id: string;
  name: string;
  sku: string;
  price: number;
  status?: ProductStatus;
  createdAt: Date;
}

export class Product {
  readonly id: string;
  readonly name: string;
  readonly sku: string;
  readonly price: number;
  readonly status: ProductStatus;
  readonly createdAt: Date;

  private constructor(product: {
    id: string;
    name: string;
    sku: string;
    price: number;
    status: ProductStatus;
    createdAt: Date;
  }) {
    const { id, name, sku, price, status, createdAt } = product;
    this.id = id;
    this.name = name;
    this.sku = sku;
    this.price = price;
    this.status = status;
    this.createdAt = createdAt;

    Object.freeze(this);
  }

  static create(input: createProductData): Product {
    const { id, name, sku, price, status = 'active', createdAt } = input;
    const cleanId = Product.normalizeId(id);
    const cleanName = name?.trim();
    const cleanSku = sku?.trim().toUpperCase();

    if (!cleanId || !uuidPattern.test(cleanId))
      throw new ValidationError('El id debe ser un UUID válido.');

    if (!cleanName) throw new ValidationError('El nombre es obligatorio.');

    if (!cleanSku) throw new ValidationError('El sku es obligatorio.');

    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0)
      throw new ValidationError('El precio debe ser un número mayor que 0.');

    if (!productStatuses.includes(status))
      throw new ValidationError(`El estado ${status} no es válido.`);

    if (!(createdAt instanceof Date) || Number.isNaN(createdAt.getTime()))
      throw new ValidationError('La fecha de creación no es válida.');

    return new Product({
      id: cleanId,
      name: cleanName,
      sku: cleanSku,
      price,
      status,
      createdAt,
    });
  }

  // Pública para que los casos de uso busquen con el mismo formato que se guarda.
  static normalizeId(id: string) {
    return id?.trim().toLowerCase();
  }
}
```

#### `src/products/domain/repositories/product.repository.ts`

```ts
// Contrato del dominio: define cómo buscar y guardar productos sin elegir una tecnología de almacenamiento.
// Sin él, los casos de uso de productos quedarían acoplados a un repositorio concreto.

import type { Product } from '../entities/product.entity.ts';

export interface ProductRepository {
  findById(id: string): Promise<Product | undefined>;
  findBySku(sku: string): Promise<Product | undefined>;
  findAll(): Promise<Product[]>;
  save(product: Product): Promise<void>;
}
```

## Aplicación

#### `src/products/application/use-cases/create-product.use-case.ts`

```ts
// Caso de uso de aplicación: coordina la creación del producto, la comprobación de sku duplicado y el guardado.
// Hace reutilizable la creación sin conocer HTTP ni el almacenamiento; sin él, esa secuencia se repartiría entre adaptadores.

import type { ProductRepository } from '../../domain/repositories/product.repository.ts';
import { Product, type createProductData } from '../../domain/entities/product.entity.ts';
import type { IdGenerator } from '../../../shared/domain/services/id-generator.service.ts';
import type { Clock } from '../../../shared/domain/services/clock.service.ts';
import { ConflictError } from '../../../shared/domain/errors/domain.errors.ts';

// El id, el estado y la fecha no los aporta quien llama: los deciden el caso de uso y la entidad.
export type CreateProductData = Omit<createProductData, 'id' | 'status' | 'createdAt'>;

export class CreateProductUseCase {
  private readonly repository: ProductRepository;
  private readonly idGenerator: IdGenerator;
  private readonly clock: Clock;

  constructor(repository: ProductRepository, idGenerator: IdGenerator, clock: Clock) {
    this.repository = repository;
    this.idGenerator = idGenerator;
    this.clock = clock;
  }

  async execute(input: CreateProductData): Promise<Product> {
    const product = Product.create({
      ...input,
      id: this.idGenerator.generate(),
      createdAt: this.clock.now(),
    });

    // Se busca con el valor ya normalizado por la entidad.
    if (await this.repository.findBySku(product.sku)) {
      throw new ConflictError('El sku ya está registrado');
    }

    await this.repository.save(product);
    return product;
  }
}
```

#### `src/products/application/use-cases/find-product-by-id.use-case.ts`

```ts
// Caso de uso de aplicación: busca un producto por su id y falla con NotFoundError si no existe.
// Sin él, cada adaptador tendría que normalizar el id y decidir qué hacer cuando el producto no aparece.

import { Product } from '../../domain/entities/product.entity.ts';
import type { ProductRepository } from '../../domain/repositories/product.repository.ts';
import { NotFoundError } from '../../../shared/domain/errors/domain.errors.ts';

export class FindProductByIdUseCase {
  private readonly repository: ProductRepository;

  constructor(repository: ProductRepository) {
    this.repository = repository;
  }

  async execute(id: string): Promise<Product> {
    const product = await this.repository.findById(Product.normalizeId(id));

    if (!product) {
      throw new NotFoundError('Producto no encontrado');
    }

    return product;
  }
}
```

#### `src/products/application/use-cases/find-all-products.use-case.ts`

```ts
// Caso de uso de aplicación: devuelve todos los productos registrados.
// Sin él, la presentación hablaría directamente con el repositorio y se saltaría la capa de aplicación.

import type { Product } from '../../domain/entities/product.entity.ts';
import type { ProductRepository } from '../../domain/repositories/product.repository.ts';

export class FindAllProductsUseCase {
  private readonly repository: ProductRepository;

  constructor(repository: ProductRepository) {
    this.repository = repository;
  }

  async execute(): Promise<Product[]> {
    return this.repository.findAll();
  }
}
```

## Infraestructura

#### `src/products/infrastructure/repositories/in-memory.product-repository.ts`

```ts
// Implementación en memoria del repositorio de productos (Map por id).
// Permite ejecutar la app y los tests sin base de datos; sin ella, el contrato no tendría implementación real.

import { ConflictError } from '../../../shared/domain/errors/domain.errors.ts';
import type { Product } from '../../domain/entities/product.entity.ts';
import type { ProductRepository } from '../../domain/repositories/product.repository.ts';

export class InMemoryProductRepository implements ProductRepository {
  private readonly products = new Map<string, Product>();

  async findById(id: string): Promise<Product | undefined> {
    return this.products.get(id);
  }

  async findBySku(sku: string): Promise<Product | undefined> {
    for (const product of this.products.values()) {
      if (product.sku === sku) return product;
    }
    return undefined;
  }

  async findAll(): Promise<Product[]> {
    return [...this.products.values()];
  }

  async save(product: Product): Promise<void> {
    if (this.products.has(product.id)) {
      throw new ConflictError('El producto ya está registrado');
    }
    if (await this.findBySku(product.sku)) {
      throw new ConflictError('El sku ya está registrado');
    }
    this.products.set(product.id, product);
  }
}
```

`save` solo inserta. Si se pide editar, define antes en el contrato cómo se actualiza (por ejemplo, un método `update`); la entidad es inmutable, así que se crea una nueva con los cambios.

## Presentación

#### `src/products/presentation/schemas/create-product.schema.ts`

```ts
// Esquema zod del cuerpo de POST /products: valida la forma del JSON antes de llegar al controlador.
// Sin él, el caso de uso recibiría datos sin tipar desde HTTP.

import z from 'zod';

export const createProductSchema = z.object(
  {
    name: z.string({ error: 'name debe de ser texto' }),
    sku: z.string({ error: 'sku debe de ser texto' }),
    price: z.number({ error: 'price debe de ser un número' }),
  },
  { error: 'El cuerpo debe de ser un JSON' }
);

export type CreateProductInput = z.infer<typeof createProductSchema>;
```

#### `src/products/presentation/controllers/create-product.controller.ts`

```ts
// Controlador de creación de productos: traduce la entrada HTTP ya validada al caso de uso.
// Sin él, las rutas conocerían los detalles del caso de uso.

import type { CreateProductUseCase } from '../../application/use-cases/create-product.use-case.ts';
import type { CreateProductInput } from '../schemas/create-product.schema.ts';

export class CreateProductController {
  private readonly createProductUseCase: CreateProductUseCase;

  constructor(createProductUseCase: CreateProductUseCase) {
    this.createProductUseCase = createProductUseCase;
  }

  async handle(input: CreateProductInput) {
    return this.createProductUseCase.execute({
      name: input.name,
      sku: input.sku,
      price: input.price,
    });
  }
}
```

#### `src/products/presentation/controllers/find-product-by-id.controller.ts`

```ts
// Controlador de lectura de un producto por id: entrega el parámetro de la ruta al caso de uso.
// Sin él, las rutas dependerían directamente del caso de uso.

import type { FindProductByIdUseCase } from '../../application/use-cases/find-product-by-id.use-case.ts';

export class FindProductByIdController {
  private readonly findProductByIdUseCase: FindProductByIdUseCase;

  constructor(findProductByIdUseCase: FindProductByIdUseCase) {
    this.findProductByIdUseCase = findProductByIdUseCase;
  }

  async handle(id: string) {
    return this.findProductByIdUseCase.execute(id);
  }
}
```

#### `src/products/presentation/controllers/find-all-products.controller.ts`

```ts
// Controlador del listado de productos: invoca el caso de uso que devuelve todos los productos.
// Sin él, las rutas dependerían directamente del caso de uso.

import type { FindAllProductsUseCase } from '../../application/use-cases/find-all-products.use-case.ts';

export class FindAllProductsController {
  private readonly findAllProductsUseCase: FindAllProductsUseCase;

  constructor(findAllProductsUseCase: FindAllProductsUseCase) {
    this.findAllProductsUseCase = findAllProductsUseCase;
  }

  async handle() {
    return this.findAllProductsUseCase.execute();
  }
}
```

#### `src/products/presentation/routes/product.routes.ts`

```ts
// Rutas HTTP de /products: conectan los verbos y middlewares de Express con los controladores de productos.
// Sin ellas, el módulo de productos no sería accesible por HTTP.

import { json, Router } from 'express';
import { requireJson } from '../../../server/presentation/http/require-json.ts';
import { validateBody } from '../../../server/presentation/http/validate-body.ts';
import { createProductSchema } from '../schemas/create-product.schema.ts';
import type { CreateProductController } from '../controllers/create-product.controller.ts';
import type { FindProductByIdController } from '../controllers/find-product-by-id.controller.ts';
import type { FindAllProductsController } from '../controllers/find-all-products.controller.ts';

export function createProductsRouter(
  createProductController: CreateProductController,
  findProductByIdController: FindProductByIdController,
  findAllProductsController: FindAllProductsController
) {
  const router = Router();

  router.post(
    '/',
    requireJson,
    json({ limit: '64kb' }),
    validateBody(createProductSchema),

    async (request, response) => {
      const product = await createProductController.handle(request.body);
      response.status(201).json(product);
    }
  );

  router.get('/', async (_request, response) => {
    const products = await findAllProductsController.handle();
    response.status(200).json(products);
  });

  router.get('/:id', async (request, response) => {
    const product = await findProductByIdController.handle(request.params.id);
    response.status(200).json(product);
  });

  // Allow debe listar los verbos que admite realmente esta ruta.
  router.all('/', (_request, response) => {
    response
      .set('Allow', 'GET, POST')
      .status(405) // method not allowed
      .json({
        error: 'Método no permitido',
      });
  });

  return router;
}
```

Express 5 envía al manejador de errores los rechazos de los handlers `async`, por eso no hay `try/catch`. Con Express 4 hay que pasarlos a `next`.

Si la entidad tiene datos sensibles (por ejemplo, un hash de contraseña), no la devuelvas directamente: responde solo con los campos públicos.

## Conexión

Va donde el proyecto conecte sus dependencias (ver «Punto de composición» en [estructura.md](estructura.md)); puede ser `app.composition.ts` u otro lugar. No reescribas lo existente y coloca cada línea junto a las de su tipo:

```ts
//! Repositorios
const productRepository = new InMemoryProductRepository();

//! Servicios (reutiliza los que ya existan)
const idGenerator = new CryptoIdGenerator();
const clock = new SystemClock();

//! Casos de uso
const createProductUseCase = new CreateProductUseCase(productRepository, idGenerator, clock);
const findProductByIdUseCase = new FindProductByIdUseCase(productRepository);
const findAllProductsUseCase = new FindAllProductsUseCase(productRepository);

//! Controladores
const createProductController = new CreateProductController(createProductUseCase);
const findProductByIdController = new FindProductByIdController(findProductByIdUseCase);
const findAllProductsController = new FindAllProductsController(findAllProductsUseCase);

// Rutas de la app
router.use(
  '/products',
  createProductsRouter(
    createProductController,
    findProductByIdController,
    findAllProductsController
  )
);
```

### Composición por módulo

Si el proyecto la usa, esas líneas van en el archivo del módulo y la raíz solo lo monta:

```ts
router.use('/products', createProductsModule(idGenerator, clock));
```

#### `src/products/products.composition.ts`

```ts
// Composición del módulo de productos: conecta repositorio, casos de uso, controladores y rutas.
// Sin ella, la raíz de la app tendría que conocer todas las piezas internas del módulo.

import type { Clock } from '../shared/domain/services/clock.service.ts';
import type { IdGenerator } from '../shared/domain/services/id-generator.service.ts';
import { CreateProductUseCase } from './application/use-cases/create-product.use-case.ts';
import { FindAllProductsUseCase } from './application/use-cases/find-all-products.use-case.ts';
import { FindProductByIdUseCase } from './application/use-cases/find-product-by-id.use-case.ts';
import { InMemoryProductRepository } from './infrastructure/repositories/in-memory.product-repository.ts';
import { CreateProductController } from './presentation/controllers/create-product.controller.ts';
import { FindAllProductsController } from './presentation/controllers/find-all-products.controller.ts';
import { FindProductByIdController } from './presentation/controllers/find-product-by-id.controller.ts';
import { createProductsRouter } from './presentation/routes/product.routes.ts';

export function createProductsModule(idGenerator: IdGenerator, clock: Clock) {
  const productRepository = new InMemoryProductRepository();

  const createProductUseCase = new CreateProductUseCase(productRepository, idGenerator, clock);
  const findProductByIdUseCase = new FindProductByIdUseCase(productRepository);
  const findAllProductsUseCase = new FindAllProductsUseCase(productRepository);

  return createProductsRouter(
    new CreateProductController(createProductUseCase),
    new FindProductByIdController(findProductByIdUseCase),
    new FindAllProductsController(findAllProductsUseCase)
  );
}
```

Si el repositorio necesita una conexión, la abre la raíz y el módulo la recibe como primer parámetro. Con `better-sqlite3`: `createProductsModule(database: Database.Database, idGenerator: IdGenerator, clock: Clock)`, y dentro `new SqliteProductRepository(database)`. Pasa solo los servicios que el módulo use.

## READMEs

Título `# Nombre` y de 1 a 3 párrafos: qué contiene y **por qué existe**.

#### `src/products/README.md`

```md
# Productos

Módulo que gestiona los productos: su creación y su consulta.

Se organiza por capas para que las reglas del producto no dependan de Express ni del almacenamiento.
```

#### `src/products/domain/README.md`

```md
# Dominio

Esta carpeta reúne la entidad Product y los contratos que el módulo de productos necesita.

Existe para mantener las reglas de los productos independientes de Express, la base de datos o cualquier otra herramienta.
```

#### `src/products/domain/entities/README.md`

```md
# Entidades

Aquí vive la entidad Product, que normaliza y valida sus datos al crearse y queda inmutable.

Sin ella, cada capa tendría que repetir las reglas de un producto válido.
```

#### `src/products/domain/repositories/README.md`

```md
# Repositorios

Aquí se definen las operaciones que el negocio necesita para consultar y guardar productos, sin decir cómo se almacenan.

Son puramente interfaces; las implementaciones concretas viven en infraestructura.
```

#### `src/products/application/README.md`

```md
# Aplicación

Esta carpeta coordina las acciones del módulo de productos usando el dominio y sus contratos.

No conoce HTTP ni la tecnología de almacenamiento: recibe las dependencias por constructor.
```

#### `src/products/application/use-cases/README.md`

```md
# Casos de uso

Cada archivo es una acción del módulo de productos con un único método execute.

Existen para que la secuencia de cada acción sea reutilizable desde cualquier adaptador (HTTP, tests, CLI).
```

#### `src/products/infrastructure/README.md`

```md
# Infraestructura

Esta carpeta contiene las implementaciones concretas de los contratos del dominio de productos.

Aquí sí se pueden usar tecnologías específicas; el resto del módulo solo conoce las interfaces.
```

#### `src/products/infrastructure/repositories/README.md`

```md
# Repositorios (implementaciones)

Implementaciones del contrato ProductRepository, de momento una en memoria.

Permiten cambiar de tecnología sin tocar los casos de uso.
```

#### `src/products/presentation/README.md`

```md
# Presentación

Esta carpeta recibe las peticiones HTTP sobre productos y prepara las respuestas.

Traduce entre Express y los casos de uso; los errores de dominio se convierten en códigos HTTP en el manejador de errores.
```

#### `src/products/presentation/schemas/README.md`

```md
# Esquemas

Esquemas zod que validan la forma del cuerpo de las peticiones antes de llegar al controlador.

Garantizan que los casos de uso reciban datos con los tipos esperados.
```

#### `src/products/presentation/controllers/README.md`

```md
# Controladores

Clases que reciben la entrada ya validada y llaman al caso de uso correspondiente.

Evitan que las rutas conozcan los detalles de los casos de uso.
```

#### `src/products/presentation/routes/README.md`

```md
# Rutas

Define los endpoints de /products y encadena los middlewares de Express con los controladores.

Sin ellas, el módulo de productos no sería accesible por HTTP.
```

## Tests

`test` (no `it`), títulos en español y en presente, `test.each` para variantes, errores verificados con instancia y mensaje exactos, y sin estado compartido entre tests.

#### `tests/products/domain/entities/product.entity.test.ts`

```ts
import { describe, expect, test } from 'vitest';
import { Product, type createProductData } from '../../../../src/products/domain/entities/product.entity.ts';
import { ValidationError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const productId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const fixedDate = new Date('2026-01-15T10:00:00.000Z');

function validData(overrides: Partial<createProductData> = {}): createProductData {
  return {
    id: productId,
    name: 'Teclado',
    sku: 'TEC-001',
    price: 49.9,
    createdAt: fixedDate,
    ...overrides,
  };
}

describe('Product', () => {
  test('crea un producto válido con el estado active por defecto', () => {
    const product = Product.create(validData());

    expect(product).toBeInstanceOf(Product);
    expect(product).toMatchObject({ ...validData(), status: 'active' });
  });

  test('normaliza el id, el nombre y el sku', () => {
    const product = Product.create(
      validData({ id: `  ${productId.toUpperCase()}  `, name: '  Teclado  ', sku: ' tec-001 ' })
    );

    expect(product.id).toBe(productId);
    expect(product.name).toBe('Teclado');
    expect(product.sku).toBe('TEC-001');
  });

  test('es inmutable en ejecución', () => {
    const product = Product.create(validData());

    expect(Reflect.set(product, 'price', 1)).toBe(false);
    expect(product.price).toBe(49.9);
  });

  test.each(['', '   ', 'no-es-uuid'])('rechaza el id inválido %j', (id) => {
    expect(() => Product.create(validData({ id }))).toThrow(
      new ValidationError('El id debe ser un UUID válido.')
    );
  });

  test.each(['', '   '])('rechaza el nombre vacío %j', (name) => {
    expect(() => Product.create(validData({ name }))).toThrow(
      new ValidationError('El nombre es obligatorio.')
    );
  });

  test.each(['', '   '])('rechaza el sku vacío %j', (sku) => {
    expect(() => Product.create(validData({ sku }))).toThrow(
      new ValidationError('El sku es obligatorio.')
    );
  });

  test.each([0, -10, Number.NaN, Number.POSITIVE_INFINITY])(
    'rechaza el precio inválido %s',
    (price) => {
      expect(() => Product.create(validData({ price }))).toThrow(
        new ValidationError('El precio debe ser un número mayor que 0.')
      );
    }
  );

  test('rechaza un estado no permitido', () => {
    expect(() =>
      Product.create(validData({ status: 'borrado' as unknown as 'active' }))
    ).toThrow(new ValidationError('El estado borrado no es válido.'));
  });

  test('rechaza una fecha de creación inválida', () => {
    expect(() => Product.create(validData({ createdAt: new Date('inválida') }))).toThrow(
      new ValidationError('La fecha de creación no es válida.')
    );
  });
});
```

#### `tests/products/application/use-cases/create-product.use-case.test.ts`

```ts
import { describe, expect, test } from 'vitest';
import { CreateProductUseCase } from '../../../../src/products/application/use-cases/create-product.use-case.ts';
import { Product } from '../../../../src/products/domain/entities/product.entity.ts';
import type { ProductRepository } from '../../../../src/products/domain/repositories/product.repository.ts';
import type { IdGenerator } from '../../../../src/shared/domain/services/id-generator.service.ts';
import type { Clock } from '../../../../src/shared/domain/services/clock.service.ts';
import {
  ConflictError,
  ValidationError,
} from '../../../../src/shared/domain/errors/domain.errors.ts';

const fixedId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const existingId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';
const fixedDate = new Date('2026-01-15T10:00:00.000Z');
const validInput = { name: 'Teclado', sku: 'TEC-001', price: 49.9 };

// Doble de prueba que implementa el contrato del dominio y devuelve siempre el mismo id.
class FixedIdGenerator implements IdGenerator {
  generate(): string {
    return fixedId;
  }
}

// Doble de prueba que implementa el contrato del dominio y devuelve siempre la misma fecha.
class FixedClock implements Clock {
  now(): Date {
    return fixedDate;
  }
}

// Doble de prueba que implementa el contrato del dominio y registra las llamadas a save.
class SpyProductRepository implements ProductRepository {
  readonly saved: Product[] = [];
  private readonly existing: Product | undefined;

  constructor(existing?: Product) {
    this.existing = existing;
  }

  async findById(id: string): Promise<Product | undefined> {
    return this.existing?.id === id ? this.existing : undefined;
  }

  async findBySku(sku: string): Promise<Product | undefined> {
    return this.existing?.sku === sku ? this.existing : undefined;
  }

  async findAll(): Promise<Product[]> {
    return this.existing ? [this.existing] : [];
  }

  async save(product: Product): Promise<void> {
    this.saved.push(product);
  }
}

describe('CreateProductUseCase', () => {
  test('crea el producto con el id del generador y la fecha del reloj, y lo guarda', async () => {
    const repository = new SpyProductRepository();
    const useCase = new CreateProductUseCase(repository, new FixedIdGenerator(), new FixedClock());

    const product = await useCase.execute(validInput);

    expect(product).toMatchObject({ ...validInput, id: fixedId, createdAt: fixedDate });
    expect(repository.saved).toEqual([product]);
  });

  test.each(['TEC-001', '  tec-001  '])('rechaza el sku ya existente %j y no guarda', async (sku) => {
    const existing = Product.create({ ...validInput, id: existingId, createdAt: fixedDate });
    const repository = new SpyProductRepository(existing);
    const useCase = new CreateProductUseCase(repository, new FixedIdGenerator(), new FixedClock());

    await expect(useCase.execute({ ...validInput, sku })).rejects.toThrow(
      new ConflictError('El sku ya está registrado')
    );
    expect(repository.saved).toEqual([]);
  });

  test('propaga el error de validación de la entidad y no guarda', async () => {
    const repository = new SpyProductRepository();
    const useCase = new CreateProductUseCase(repository, new FixedIdGenerator(), new FixedClock());

    await expect(useCase.execute({ ...validInput, price: 0 })).rejects.toThrow(
      new ValidationError('El precio debe ser un número mayor que 0.')
    );
    expect(repository.saved).toEqual([]);
  });
});
```

#### `tests/products/application/use-cases/find-product-by-id.use-case.test.ts`

```ts
import { describe, expect, test } from 'vitest';
import { FindProductByIdUseCase } from '../../../../src/products/application/use-cases/find-product-by-id.use-case.ts';
import { InMemoryProductRepository } from '../../../../src/products/infrastructure/repositories/in-memory.product-repository.ts';
import { Product } from '../../../../src/products/domain/entities/product.entity.ts';
import { NotFoundError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const productId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';

describe('FindProductByIdUseCase', () => {
  test.each([productId, `  ${productId.toUpperCase()}  `])(
    'devuelve el producto existente buscado por %j',
    async (id) => {
      const repository = new InMemoryProductRepository();
      const product = Product.create({
        id: productId,
        name: 'Teclado',
        sku: 'TEC-001',
        price: 49.9,
        createdAt: new Date('2026-01-15T10:00:00.000Z'),
      });
      await repository.save(product);
      const useCase = new FindProductByIdUseCase(repository);

      await expect(useCase.execute(id)).resolves.toBe(product);
    }
  );

  test('lanza NotFoundError si el producto no existe', async () => {
    const useCase = new FindProductByIdUseCase(new InMemoryProductRepository());

    await expect(useCase.execute(productId)).rejects.toThrow(
      new NotFoundError('Producto no encontrado')
    );
  });
});
```

#### `tests/products/application/use-cases/find-all-products.use-case.test.ts`

```ts
import { describe, expect, test } from 'vitest';
import { FindAllProductsUseCase } from '../../../../src/products/application/use-cases/find-all-products.use-case.ts';
import { InMemoryProductRepository } from '../../../../src/products/infrastructure/repositories/in-memory.product-repository.ts';
import { Product } from '../../../../src/products/domain/entities/product.entity.ts';

describe('FindAllProductsUseCase', () => {
  test('devuelve una lista vacía si no hay productos', async () => {
    const useCase = new FindAllProductsUseCase(new InMemoryProductRepository());

    await expect(useCase.execute()).resolves.toEqual([]);
  });

  test('devuelve los productos registrados', async () => {
    const repository = new InMemoryProductRepository();
    const product = Product.create({
      id: '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c',
      name: 'Teclado',
      sku: 'TEC-001',
      price: 49.9,
      createdAt: new Date('2026-01-15T10:00:00.000Z'),
    });
    await repository.save(product);
    const useCase = new FindAllProductsUseCase(repository);

    await expect(useCase.execute()).resolves.toEqual([product]);
  });
});
```

#### `tests/products/infrastructure/repositories/in-memory.product-repository.test.ts`

```ts
import { describe, expect, test } from 'vitest';
import { InMemoryProductRepository } from '../../../../src/products/infrastructure/repositories/in-memory.product-repository.ts';
import { Product } from '../../../../src/products/domain/entities/product.entity.ts';
import { ConflictError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const firstId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const secondId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';

function buildProduct(id: string, sku: string): Product {
  return Product.create({
    id,
    name: 'Teclado',
    sku,
    price: 49.9,
    createdAt: new Date('2026-01-15T10:00:00.000Z'),
  });
}

describe('InMemoryProductRepository', () => {
  test('no encuentra productos cuando está vacío', async () => {
    const repository = new InMemoryProductRepository();

    await expect(repository.findById(firstId)).resolves.toBeUndefined();
    await expect(repository.findBySku('TEC-001')).resolves.toBeUndefined();
    await expect(repository.findAll()).resolves.toEqual([]);
  });

  test('guarda un producto y lo encuentra por id, por sku y en el listado', async () => {
    const repository = new InMemoryProductRepository();
    const product = buildProduct(firstId, 'TEC-001');

    await repository.save(product);

    await expect(repository.findById(firstId)).resolves.toBe(product);
    await expect(repository.findBySku('TEC-001')).resolves.toBe(product);
    await expect(repository.findAll()).resolves.toEqual([product]);
  });

  test('rechaza guardar un id ya registrado y conserva el original', async () => {
    const repository = new InMemoryProductRepository();
    const original = buildProduct(firstId, 'TEC-001');
    await repository.save(original);

    await expect(repository.save(buildProduct(firstId, 'TEC-002'))).rejects.toThrow(
      new ConflictError('El producto ya está registrado')
    );
    await expect(repository.findById(firstId)).resolves.toBe(original);
  });

  test('rechaza guardar un sku ya registrado', async () => {
    const repository = new InMemoryProductRepository();
    await repository.save(buildProduct(firstId, 'TEC-001'));

    await expect(repository.save(buildProduct(secondId, 'TEC-001'))).rejects.toThrow(
      new ConflictError('El sku ya está registrado')
    );
    await expect(repository.findById(secondId)).resolves.toBeUndefined();
  });

  test('cada instancia mantiene su propio almacenamiento', async () => {
    const first = new InMemoryProductRepository();
    const second = new InMemoryProductRepository();

    await first.save(buildProduct(firstId, 'TEC-001'));

    await expect(second.findById(firstId)).resolves.toBeUndefined();
  });
});
```

#### `tests/products/products.composition.test.ts`

Solo si el proyecto usa composición por módulo. Comprueba que las piezas están bien conectadas; las reglas ya las cubren los demás tests. Si el módulo recibe una conexión, usa una en memoria (`new Database(':memory:')`) y ciérrala también al terminar.

```ts
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Router } from 'express';
import { describe, expect, onTestFinished, test } from 'vitest';
import { createProductsModule } from '../../src/products/products.composition.ts';
import { createExpressApp } from '../../src/server/presentation/config/express.config.ts';

const id = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const now = new Date('2026-01-15T10:00:00.000Z');

// Levanta el módulo en un puerto libre; se cierra al terminar el test.
async function startModule(): Promise<string> {
  const router = Router();
  router.use('/products', createProductsModule({ generate: () => id }, { now: () => now }));

  const server = await new Promise<Server>((resolve, reject) => {
    const listening = createExpressApp(router).listen(0, '127.0.0.1', () => resolve(listening));
    listening.on('error', reject);
  });

  onTestFinished(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/products`;
}

describe('createProductsModule', () => {
  test('crea un producto, lo encuentra por id y lo incluye en el listado', async () => {
    const url = await startModule();

    const created = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Teclado', sku: 'TEC-001', price: 49.9 }),
    });
    expect(created.status).toBe(201);
    const product = await created.json();
    expect(product).toMatchObject({ id, name: 'Teclado' });

    const found = await fetch(`${url}/${id}`);
    expect(found.status).toBe(200);
    await expect(found.json()).resolves.toEqual(product);

    const all = await fetch(url);
    expect(all.status).toBe(200);
    await expect(all.json()).resolves.toEqual([product]);
  });
});
```

## Piezas compartidas

Úsalas **solo si faltan** en el proyecto. Si ya existen, reutilízalas sin sobrescribirlas.

#### `src/shared/domain/errors/domain.errors.ts`

```ts
// Errores compartidos del dominio: distinguen los fallos de negocio por su significado.
// Sin ellos, presentación no podría saber qué respuesta corresponde a cada fallo.

export class ValidationError extends Error {}
export class ConflictError extends Error {}
export class NotFoundError extends Error {}
```

#### `src/shared/domain/services/clock.service.ts`

```ts
// Contrato del dominio: entrega la fecha y hora actuales sin depender del reloj del sistema.
// Sin él, dominio y aplicación llamarían a new Date() directamente y los tests no podrían fijar el tiempo.

export interface Clock {
  now(): Date;
}
```

#### `src/shared/domain/services/id-generator.service.ts`

```ts
// Contrato del dominio: genera identificadores únicos sin elegir una tecnología concreta.
// Sin él, dominio y aplicación quedarían acoplados a node:crypto u otra librería de generación de IDs.

export interface IdGenerator {
  generate(): string;
}
```

#### `src/shared/infrastructure/services/system.clock.ts`

```ts
// Implementación del reloj con la fecha del sistema (new Date()).
// Sin ella, el contrato Clock no tendría una forma real de obtener la hora en ejecución.

import type { Clock } from '../../domain/services/clock.service.ts';

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
```

#### `src/shared/infrastructure/services/crypto.id-generator.ts`

```ts
// Implementación del generador de IDs con randomUUID de node:crypto (nativo de Node, sin dependencias de terceros).
// Sin ella, el contrato IdGenerator no tendría una forma real de producir UUID en ejecución.

import { randomUUID } from 'node:crypto';
import type { IdGenerator } from '../../domain/services/id-generator.service.ts';

export class CryptoIdGenerator implements IdGenerator {
  generate(): string {
    return randomUUID();
  }
}
```

#### `src/server/presentation/http/require-json.ts`

```ts
// Middleware que comprueba el formato antes de que Express lea el cuerpo.
// Sin él, los formatos no soportados llegarían a la validación como cuerpos vacíos.

import type { RequestHandler } from 'express';

export const requireJson: RequestHandler = (request, response, next) => {
  const contentType = request.headers['content-type']
    ?.split(';')[0]
    ?.trim()
    .toLowerCase();
  if (contentType !== 'application/json') {
    response.status(415).json({ error: 'Usa Content-Type: application/json' });
    return;
  }

  next();
};
```

#### `src/server/presentation/http/validate-body.ts`

```ts
// Middleware que valida el cuerpo con un esquema y lo reemplaza por los datos ya tipados.
// Sin él, cada ruta validaría su entrada de una forma distinta.

import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { ValidationError } from '../../../shared/domain/errors/domain.errors.ts';

export function validateBody(schema: ZodType): RequestHandler {
  return (request, _response, next) => {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      throw new ValidationError(firstIssue?.message ?? 'Cuerpo inválido');
    }

    request.body = result.data;
    next();
  };
}
```

#### `src/server/presentation/http/error-handler.ts`

```ts
// Manejador de errores: traduce los errores de la aplicación a respuestas HTTP.
// Sin él, cada ruta repetiría la traducción y el dominio acabaría conociendo códigos HTTP.

import type { ErrorRequestHandler } from 'express';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../../shared/domain/errors/domain.errors.ts';

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  next,
) => {
  if (response.headersSent) {
    // Si los encabezados ya se han enviado, pasa el error al siguiente middleware.
    next(error);
    return;
  }

  if (error instanceof ValidationError) {
    response.status(400).json({ error: error.message });
    return;
  }

  if (error instanceof ConflictError) {
    response.status(409).json({ error: error.message });
    return;
  }

  if (error instanceof NotFoundError) {
    response.status(404).json({ error: error.message });
    return;
  }

  // Express identifica los errores al leer JSON mediante la propiedad type.
  if (error instanceof Error && 'type' in error) {
    switch (error.type) {
      case 'entity.parse.failed':
        response
          .status(400)
          .json({ error: 'El cuerpo debe contener un objeto JSON válido' });
        return;
      case 'entity.too.large':
        response
          .status(413)
          .json({ error: 'El cuerpo supera el límite de 64 KiB' });
        return;
      case 'charset.unsupported':
      case 'encoding.unsupported':
        response
          .status(415)
          .json({ error: 'Codificación del cuerpo no soportada' });
        return;
    }
  }

  console.error(error);
  response.status(500).json({ error: 'Error interno del servidor' });
};
```

#### `src/server/presentation/config/express.config.ts`

```ts
// Configuración de Express: monta el router, la respuesta 404 y el manejador de errores, en ese orden.
// Sin ella, la configuración HTTP se mezclaría con la composición de dependencias.

import express from 'express';
import type { Router } from 'express';
import { errorHandler } from '../http/error-handler.ts';

export function createExpressApp(router: Router) {
  const app = express();

  app.disable('x-powered-by'); // desactivar el encabezado

  app.use(router);

  app.use((_request, response) => {
    response.status(404).json({
      error: 'Ruta no encontrada',
    });
  });

  app.use(errorHandler);

  return app;
}
```
