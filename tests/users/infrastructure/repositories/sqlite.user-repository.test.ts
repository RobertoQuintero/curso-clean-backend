import Database from 'better-sqlite3';
import { describe, expect, test } from 'vitest';
import { SqliteUserRepository } from '../../../../src/users/infrastructure/repositories/sqlite.user-repository.ts';
import { User } from '../../../../src/users/domain/entities/user.entity.ts';
import { ConflictError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const anaId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';
const otherId = '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d';

describe('SqliteUserRepository', () => {
  test('devuelve undefined si no existe un usuario con ese email', async () => {
    const repository = new SqliteUserRepository(new Database(':memory:'));

    await expect(repository.findByEmail('ana@example.com')).resolves.toBeUndefined();
  });

  test.each(['user', 'admin', 'sales'] as const)(
    'guarda un usuario con rol %s y lo encuentra por su email',
    async (role) => {
      const repository = new SqliteUserRepository(new Database(':memory:'));
      const user = User.create({ id: anaId, name: 'Ana', email: 'ana@example.com', role });

      await repository.save(user);

      const found = await repository.findByEmail('ana@example.com');
      expect(found).toBeInstanceOf(User);
      expect(found).toEqual(user);
    }
  );

  test('rechaza guardar un email ya registrado y conserva el usuario original', async () => {
    const repository = new SqliteUserRepository(new Database(':memory:'));
    const original = User.create({ id: anaId, name: 'Ana', email: 'ana@example.com' });
    const duplicate = User.create({ id: otherId, name: 'Otra Ana', email: 'ana@example.com' });
    await repository.save(original);

    await expect(repository.save(duplicate)).rejects.toThrow(
      new ConflictError('El email ya está registrado')
    );
    await expect(repository.findByEmail('ana@example.com')).resolves.toEqual(original);
  });

  test('no presenta un id repetido como un conflicto de email', async () => {
    const repository = new SqliteUserRepository(new Database(':memory:'));
    await repository.save(User.create({ id: anaId, name: 'Ana', email: 'ana@example.com' }));

    await expect(
      repository.save(User.create({ id: anaId, name: 'Luis', email: 'luis@example.com' }))
    ).rejects.toMatchObject({ code: 'SQLITE_CONSTRAINT_PRIMARYKEY' });
  });

  test('conserva los usuarios al crear otro repositorio sobre la misma base', async () => {
    const database = new Database(':memory:');
    const user = User.create({ id: anaId, name: 'Ana', email: 'ana@example.com' });
    await new SqliteUserRepository(database).save(user);

    const repository = new SqliteUserRepository(database);

    await expect(repository.findByEmail('ana@example.com')).resolves.toEqual(user);
  });

  test('cada base de datos mantiene su propio almacenamiento', async () => {
    const first = new SqliteUserRepository(new Database(':memory:'));
    const second = new SqliteUserRepository(new Database(':memory:'));

    await first.save(User.create({ id: anaId, name: 'Ana', email: 'ana@example.com' }));

    await expect(second.findByEmail('ana@example.com')).resolves.toBeUndefined();
  });
});
