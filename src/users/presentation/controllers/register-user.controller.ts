// Controlador de registro de usuarios: traduce la entrada HTTP ya validada al caso de uso.
// Sin él, las rutas conocerían los detalles del caso de uso.

import type { RegisterUserUseCase } from '../../application/use-cases/register-user.use-case.ts';
import type { RegisterUserInput } from '../schemas/register-user.schema.ts';

export class RegisterUserController {
  private readonly registerUserUseCase: RegisterUserUseCase;

  constructor(registerUserUseCase: RegisterUserUseCase) {
    this.registerUserUseCase = registerUserUseCase;
  }

  async handle(input: RegisterUserInput) {
    return this.registerUserUseCase.execute({name: input.name, email: input.email});
  }
}
