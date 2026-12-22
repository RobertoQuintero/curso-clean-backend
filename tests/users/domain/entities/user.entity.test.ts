import { describe, expect, test } from 'vitest';
import { User } from '../../../../src/users/domain/entities/user.entity.ts';
import { ValidationError } from '../../../../src/shared/domain/errors/domain.errors.ts';

const validId = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';

describe('User Entity', () => {
  test('crea un usuario y normaliza su nombre y email', () => {
    const user = User.create({
      id: validId,
      name: '     Ana López     ',
      email: '    ANA@example.coM   ',
    });

    expect(user).toBeInstanceOf(User);
    expect(user.id).toBe(validId);
    expect(user.name).toBe('Ana López');
    expect(user.email).toBe('ana@example.com');
    expect(user.role).toBe('user');
  });

  test('normaliza el id a minúsculas y sin espacios', () => {
    const user = User.create({
      id: `  ${validId.toUpperCase()}  `,
      name: 'Ana',
      email: 'ana@example.com',
    });

    expect(user.id).toBe(validId);
  });

  test.each([
    '',
    '   ',
    'abc',
    '3f1c2a9e8b4d4c6e9a7b1d2e3f4a5b6c',
    '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6',
    'zzzzzzzz-8b4d-4c6e-9a7b-1d2e3f4a5b6c',
  ])('rechaza el id que no es un UUID válido %j', (id) => {
    expect(() => User.create({ id, name: 'Ana', email: 'ana@example.com' })).toThrow(
      new ValidationError('El id debe ser un UUID válido.')
    );
  });

  test.each(['', '   ', '\t\n'])('rechaza el nombre vacío %j', (name) => {
    expect(() => User.create({ id: validId, name, email: 'ana@example.com' })).toThrow(
      new ValidationError('El nombre es obligatorio.')
    );
  });

  test.each(['', '   ', 'ana.example.com'])(
    'rechaza el email sin @ %j',
    (email) => {
      expect(() => User.create({ id: validId, name: 'Ana', email })).toThrow(
        new ValidationError('El email debe de contener una @')
      );
    }
  );

  test('acepta un email con @ según la regla actual de dominio', () => {
    const user = User.create({ id: validId, name: 'Ana', email: 'A@B' });
    expect(user.email).toBe('a@b');
  });

  test('impide modificar sus datos en ejecución', () => {
    const user = User.create({ id: validId, name: 'Ana', email: 'ana@example.com' });

    expect(Reflect.set(user, 'id', 'otro-id')).toBe(false);
    expect(Reflect.set(user, 'name', 'Pedro')).toBe(false);
    expect(Reflect.set(user, 'email', 'otro@example.com')).toBe(false);
    expect(user.id).toBe(validId);
    expect(user.name).toBe('Ana');
    expect(user.email).toBe('ana@example.com');
  });
});
