// Composición del módulo de pagos: conecta repositorio, casos de uso, controladores y rutas.
// Sin ella, la raíz de la app tendría que conocer todas las piezas internas del módulo.

import type Database from 'better-sqlite3';
import type { Clock } from '../shared/domain/services/clock.service.ts';
import type { IdGenerator } from '../shared/domain/services/id-generator.service.ts';
import { CreatePaymentUseCase } from './application/use-cases/create-payment.use-case.ts';
import { FindAllPaymentsUseCase } from './application/use-cases/find-all-payments.use-case.ts';
import { FindPaymentByIdUseCase } from './application/use-cases/find-payment-by-id.use-case.ts';
import { SqlitePaymentRepository } from './infrastructure/repositories/sqlite.payment-repository.ts';
import { CreatePaymentController } from './presentation/controllers/create-payment.controller.ts';
import { FindAllPaymentsController } from './presentation/controllers/find-all-payments.controller.ts';
import { FindPaymentByIdController } from './presentation/controllers/find-payment-by-id.controller.ts';
import { createPaymentsRouter } from './presentation/routes/payment.routes.ts';

export function createPaymentsModule(
  database: Database.Database,
  idGenerator: IdGenerator,
  clock: Clock
) {
  const paymentRepository = new SqlitePaymentRepository(database);

  const createPaymentUseCase = new CreatePaymentUseCase(paymentRepository, idGenerator, clock);
  const findPaymentByIdUseCase = new FindPaymentByIdUseCase(paymentRepository);
  const findAllPaymentsUseCase = new FindAllPaymentsUseCase(paymentRepository);

  return createPaymentsRouter(
    new CreatePaymentController(createPaymentUseCase),
    new FindPaymentByIdController(findPaymentByIdUseCase),
    new FindAllPaymentsController(findAllPaymentsUseCase)
  );
}
