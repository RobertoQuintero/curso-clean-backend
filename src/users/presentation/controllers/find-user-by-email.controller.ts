// Controlador de lectura de un usuario por email: entrega el parámetro de la ruta al caso de uso.
// Sin él, las rutas dependerían directamente del caso de uso.

import type { FindUserByEmailUseCase } from '../../application/use-cases/find-user-by-email.use-case.ts';

export class FindUserByEmailController {
  private readonly findUserByEmailUseCase: FindUserByEmailUseCase;

  constructor(findUserByEmailUseCase: FindUserByEmailUseCase) {
    this.findUserByEmailUseCase = findUserByEmailUseCase;
  }

  async handle(input: string) {
    return this.findUserByEmailUseCase.execute(input);
  }
}
