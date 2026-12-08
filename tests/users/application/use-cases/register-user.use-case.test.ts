import { describe, expect, test } from 'vitest';
import { RegisterUserUseCase } from '../../../../src/users/application/use-cases/register-user.use-case.ts';
import { InMemoryUserRepository } from '../../../../src/users/infrastructure/repositories/in-memory.user-repository.ts';
import { User } from '../../../../src/users/domain/entities/user.entity.ts';
import type { UserRepository } from '../../../../src/users/domain/repositories/user.repository.ts';
import {
  ConflictError,
  ValidationError,
} from '../../../../src/shared/domain/errors/domain.errors.ts';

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
    const useCase = new RegisterUserUseCase(repository);

    const user = await useCase.execute('Ana', 'ana@example.com');

    expect(user).toBeInstanceOf(User);
    expect(user.name).toBe('Ana');
    expect(user.email).toBe('ana@example.com');
    await expect(repository.findByEmail('ana@example.com')).resolves.toBe(user);
  });

  test('normaliza el nombre y el email antes de guardar', async () => {
    const repository = new InMemoryUserRepository();
    const useCase = new RegisterUserUseCase(repository);

    const user = await useCase.execute('   Ana López   ', '  ANA@Example.COM  ');

    expect(user.name).toBe('Ana López');
    expect(user.email).toBe('ana@example.com');
    await expect(repository.findByEmail('ana@example.com')).resolves.toBe(user);
  });

  test.each(['ana@example.com', 'ANA@example.com', '  Ana@Example.com  '])(
    'rechaza registrar un email ya existente %j',
    async (email) => {
      const repository = new InMemoryUserRepository();
      const useCase = new RegisterUserUseCase(repository);
      const original = await useCase.execute('Ana', 'ana@example.com');

      await expect(useCase.execute('Otra Ana', email)).rejects.toThrow(
        new ConflictError('El email ya está registrado')
      );
      await expect(repository.findByEmail('ana@example.com')).resolves.toBe(original);
    }
  );

  test('no llama a save cuando el email ya está registrado', async () => {
    const repository = new SpyUserRepository(User.create('Ana', 'ana@example.com'));
    const useCase = new RegisterUserUseCase(repository);

    await expect(useCase.execute('Otra Ana', 'ana@example.com')).rejects.toThrow(
      new ConflictError('El email ya está registrado')
    );
    expect(repository.saved).toHaveLength(0);
  });

  test('guarda exactamente el usuario que devuelve', async () => {
    const repository = new SpyUserRepository();
    const useCase = new RegisterUserUseCase(repository);

    const user = await useCase.execute('Ana', 'ana@example.com');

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
      const useCase = new RegisterUserUseCase(repository);

      await expect(useCase.execute(name, email)).rejects.toThrow(
        new ValidationError(message)
      );
      expect(repository.saved).toHaveLength(0);
    }
  );
});
