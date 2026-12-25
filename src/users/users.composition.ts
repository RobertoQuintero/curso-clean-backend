// Composición del módulo de usuarios: conecta repositorio, casos de uso, controladores y rutas.
// Sin ella, la raíz de la app tendría que conocer todas las piezas internas del módulo.

import type Database from 'better-sqlite3';
import type { IdGenerator } from '../shared/domain/services/id-generator.service.ts';
import { FindUserByEmailUseCase } from './application/use-cases/find-user-by-email.use-case.ts';
import { RegisterUserUseCase } from './application/use-cases/register-user.use-case.ts';
import { SqliteUserRepository } from './infrastructure/repositories/sqlite.user-repository.ts';
import { FindUserByEmailController } from './presentation/controllers/find-user-by-email.controller.ts';
import { RegisterUserController } from './presentation/controllers/register-user.controller.ts';
import { createUsersRouter } from './presentation/routes/user.routes.ts';

export function createUsersModule(database: Database.Database, idGenerator: IdGenerator) {
  const userRepository = new SqliteUserRepository(database);

  const registerUserUseCase = new RegisterUserUseCase(userRepository, idGenerator);
  const findUserByEmailUseCase = new FindUserByEmailUseCase(userRepository);

  return createUsersRouter(
    new RegisterUserController(registerUserUseCase),
    new FindUserByEmailController(findUserByEmailUseCase)
  );
}
