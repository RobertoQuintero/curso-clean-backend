// Caso de uso de aplicación: coordina la creación del usuario, la comprobación de duplicados por email y el guardado.
// Hace reutilizable el registro sin conocer HTTP ni el almacenamiento concreto; sin él, esa secuencia se repartiría entre adaptadores.

import type { UserRepository } from '../../domain/repositories/user.repository.ts';
import { User, type createUserData } from '../../domain/entities/user.entity.ts';
import type { IdGenerator } from '../../../shared/domain/services/id-generator.service.ts';
import { ConflictError } from '../../../shared/domain/errors/domain.errors.ts';

// El id no lo aporta quien llama: lo genera el caso de uso.
export type RegisterUserData = Omit<createUserData, 'id'>;

export class RegisterUserUseCase {
  private readonly repository: UserRepository;
  private readonly idGenerator: IdGenerator;

  constructor(repository: UserRepository, idGenerator: IdGenerator) {
    this.repository = repository;
    this.idGenerator = idGenerator;
  }

  async execute(input: RegisterUserData): Promise<User> {
    const user = User.create({ ...input, id: this.idGenerator.generate() });

    if (await this.repository.findByEmail(user.email)) {
      throw new ConflictError('El email ya está registrado');
    }

    await this.repository.save(user);
    return user;
  }
}
