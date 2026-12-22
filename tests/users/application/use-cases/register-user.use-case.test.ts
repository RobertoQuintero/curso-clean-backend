import { describe, expect, test } from 'vitest';
import { RegisterUserUseCase } from '../../../../src/users/application/use-cases/register-user.use-case.ts';
import { InMemoryUserRepository } from '../../../../src/users/infrastructure/repositories/in-memory.user-repository.ts';
import { User } from '../../../../src/users/domain/entities/user.entity.ts';
import type { UserRepository } from '../../../../src/users/domain/repositories/user.repository.ts';
import type { IdGenerator } from '../../../../src/shared/domain/services/id-generator.service.ts';
import {
  ConflictError,
  ValidationError,
} from '../../../../src/shared/domain/errors/domain.errors.ts';

const fixedId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';

// Doble de prueba que implementa el contrato del dominio y devuelve siempre el mismo id.
class FixedIdGenerator implements IdGenerator {
  private readonly id: string;

  constructor(id: string = fixedId) {
    this.id = id;
  }

  generate(): string {
    return this.id;
  }
}

// Doble de prueba que implementa el contrato del dominio y registra las llamadas a save.
class SpyUserRepository implements UserRepository {
  readonly saved: User[] = [];
  private readonly existing: User | undefined;

  constructor(existing?: User) {
    this.existing = existing;
  }

  async findByEmail(email: string): Promise<User | undefined> {
    return this.existing?.email === email ? this.existing : undefined;
  }

  async save(user: User): Promise<void> {
    this.saved.push(user);
  }
}

describe('RegisterUserUseCase', () => {
  test('registra un usuario nuevo y lo devuelve', async () => {
    const repository = new InMemoryUserRepository();
    const useCase = new RegisterUserUseCase(repository, new FixedIdGenerator());

    const user = await useCase.execute({ name: 'Ana', email: 'ana@example.com' });

    expect(user).toBeInstanceOf(User);
    expect(user.name).toBe('Ana');
    expect(user.email).toBe('ana@example.com');
    await expect(repository.findByEmail('ana@example.com')).resolves.toBe(user);
  });

  test('asigna al usuario el id que entrega el generador', async () => {
    const repository = new SpyUserRepository();
    const useCase = new RegisterUserUseCase(repository, new FixedIdGenerator());

    const user = await useCase.execute({ name: 'Ana', email: 'ana@example.com' });

    expect(user.id).toBe(fixedId);
  });

  test('normaliza el nombre y el email antes de guardar', async () => {
    const repository = new InMemoryUserRepository();
    const useCase = new RegisterUserUseCase(repository, new FixedIdGenerator());

    const user = await useCase.execute({ name: '   Ana López   ', email: '  ANA@Example.COM  ' });

    expect(user.name).toBe('Ana López');
    expect(user.email).toBe('ana@example.com');
    await expect(repository.findByEmail('ana@example.com')).resolves.toBe(user);
  });

  test.each(['ana@example.com', 'ANA@example.com', '  Ana@Example.com  '])(
    'rechaza registrar un email ya existente %j',
    async (email) => {
      const repository = new InMemoryUserRepository();
      const useCase = new RegisterUserUseCase(repository, new FixedIdGenerator());
      const original = await useCase.execute({ name: 'Ana', email: 'ana@example.com' });

      await expect(useCase.execute({ name: 'Otra Ana', email })).rejects.toThrow(
        new ConflictError('El email ya está registrado')
      );
      await expect(repository.findByEmail('ana@example.com')).resolves.toBe(original);
    }
  );

  test('no llama a save cuando el email ya está registrado', async () => {
    const repository = new SpyUserRepository(
      User.create({ id: fixedId, name: 'Ana', email: 'ana@example.com' })
    );
    const useCase = new RegisterUserUseCase(repository, new FixedIdGenerator());

    await expect(
      useCase.execute({ name: 'Otra Ana', email: 'ana@example.com' })
    ).rejects.toThrow(new ConflictError('El email ya está registrado'));
    expect(repository.saved).toHaveLength(0);
  });

  test('guarda exactamente el usuario que devuelve', async () => {
    const repository = new SpyUserRepository();
    const useCase = new RegisterUserUseCase(repository, new FixedIdGenerator());

    const user = await useCase.execute({ name: 'Ana', email: 'ana@example.com' });

    expect(repository.saved).toEqual([user]);
    expect(repository.saved[0]).toBe(user);
  });

  test.each([
    ['', 'ana@example.com', 'El nombre es obligatorio.'],
    ['   ', 'ana@example.com', 'El nombre es obligatorio.'],
    ['Ana', 'ana.example.com', 'El email debe de contener una @'],
  ])(
    'propaga el error de validación y no guarda nada (%j, %j)',
    async (name, email, message) => {
      const repository = new SpyUserRepository();
      const useCase = new RegisterUserUseCase(repository, new FixedIdGenerator());

      await expect(useCase.execute({ name, email })).rejects.toThrow(
        new ValidationError(message)
      );
      expect(repository.saved).toHaveLength(0);
    }
  );

  test('rechaza un id inválido del generador y no guarda nada', async () => {
    const repository = new SpyUserRepository();
    const useCase = new RegisterUserUseCase(repository, new FixedIdGenerator('no-es-uuid'));

    await expect(
      useCase.execute({ name: 'Ana', email: 'ana@example.com' })
    ).rejects.toThrow(new ValidationError('El id debe ser un UUID válido.'));
    expect(repository.saved).toHaveLength(0);
  });
});
