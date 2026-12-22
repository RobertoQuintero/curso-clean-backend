import { describe, expect, test } from 'vitest';
import { InMemoryUserRepository } from '../../../../src/users/infrastructure/repositories/in-memory.user-repository.ts';
import { User } from '../../../../src/users/domain/entities/user.entity.ts';
import { ConflictError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const anaId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const otherId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';

describe('InMemoryUserRepository', () => {
  test('devuelve undefined si no existe un usuario con ese email', async () => {
    const repository = new InMemoryUserRepository();

    await expect(repository.findByEmail('ana@example.com')).resolves.toBeUndefined();
  });

  test('guarda un usuario y lo encuentra por su email', async () => {
    const repository = new InMemoryUserRepository();
    const user = User.create({ id: anaId, name: 'Ana', email: 'ana@example.com' });

    await repository.save(user);

    await expect(repository.findByEmail('ana@example.com')).resolves.toBe(user);
  });

  test('rechaza guardar un email ya registrado y conserva el usuario original', async () => {
    const repository = new InMemoryUserRepository();
    const original = User.create({ id: anaId, name: 'Ana', email: 'ana@example.com' });
    const duplicate = User.create({ id: otherId, name: 'Otra Ana', email: 'ana@example.com' });
    await repository.save(original);

    await expect(repository.save(duplicate)).rejects.toThrow(
      new ConflictError('El email ya está registrado')
    );
    await expect(repository.findByEmail('ana@example.com')).resolves.toBe(original);
  });

  test('cada instancia mantiene su propio almacenamiento', async () => {
    const first = new InMemoryUserRepository();
    const second = new InMemoryUserRepository();

    await first.save(User.create({ id: anaId, name: 'Ana', email: 'ana@example.com' }));

    await expect(second.findByEmail('ana@example.com')).resolves.toBeUndefined();
  });
});
