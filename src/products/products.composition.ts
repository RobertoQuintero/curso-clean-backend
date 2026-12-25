// Composición del módulo de productos: conecta repositorio, casos de uso, controladores y rutas.
// Sin ella, la raíz de la app tendría que conocer todas las piezas internas del módulo.

import type Database from 'better-sqlite3';
import type { IdGenerator } from '../shared/domain/services/id-generator.service.ts';
import { CreateProductUseCase } from './application/use-cases/create-product.use-case.ts';
import { FindAllProductsUseCase } from './application/use-cases/find-all-products.use-case.ts';
import { FindProductByIdUseCase } from './application/use-cases/find-product-by-id.use-case.ts';
import { SqliteProductRepository } from './infrastructure/repositories/sqlite.product-repository.ts';
import { CreateProductController } from './presentation/controllers/create-product.controller.ts';
import { FindAllProductsController } from './presentation/controllers/find-all-products.controller.ts';
import { FindProductByIdController } from './presentation/controllers/find-product-by-id.controller.ts';
import { createProductsRouter } from './presentation/routes/product.routes.ts';

export function createProductsModule(database: Database.Database, idGenerator: IdGenerator) {
  const productRepository = new SqliteProductRepository(database);

  const createProductUseCase = new CreateProductUseCase(productRepository, idGenerator);
  const findProductByIdUseCase = new FindProductByIdUseCase(productRepository);
  const findAllProductsUseCase = new FindAllProductsUseCase(productRepository);

  return createProductsRouter(
    new CreateProductController(createProductUseCase),
    new FindProductByIdController(findProductByIdUseCase),
    new FindAllProductsController(findAllProductsUseCase)
  );
}
