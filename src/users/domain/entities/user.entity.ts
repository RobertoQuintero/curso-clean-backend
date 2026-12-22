// Entidad del dominio User: reúne los datos y las reglas que mantienen válido e inmutable cada usuario.
// Centraliza esas garantías; sin ella, cada consumidor tendría que repetirlas y podrían circular datos de negocio inválidos.

// El constructor privado dirige la creación a create() en TypeScript.
// readonly protege en TypeScript; Object.freeze impide cambios en ejecución.

import { ValidationError } from './../../../shared/domain/errors/domain.errors.ts';

const userRoles=["admin","user","sales"] as const;
export type UserRole = (typeof userRoles)[number];

// Formato UUID (versiones 1–8, variante RFC 4122/9562) en minúsculas.
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export interface createUserData {
  id: string;
  name: string;
  email: string;
  role?: UserRole;
}

export class User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: UserRole;

  private constructor(user: { id: string; name: string; email: string; role: UserRole }) {
    const { id, name, email, role } = user;
    this.id = id;
    this.name = name;
    this.email = email;
    this.role = role;

    Object.freeze(this);
  }

  static create(input: createUserData ): User {
    const { id, name, email, role = "user" } = input;
    const cleanId = id?.trim().toLowerCase();
    const cleanName = name?.trim();
    const cleanEmail = User.normalizeEmail(email);

    if (!cleanId || !uuidPattern.test(cleanId))
      throw new ValidationError('El id debe ser un UUID válido.');

    if (!cleanName) throw new ValidationError('El nombre es obligatorio.');

    if (!userRoles.includes(role)) throw new ValidationError(`El rol ${role} no es válido.`);

    if (!cleanEmail?.includes('@'))
      throw new ValidationError('El email debe de contener una @');

    return new User({ id: cleanId, name: cleanName, email: cleanEmail, role });
  }

  static normalizeEmail(email: string) {
    return email?.trim().toLowerCase();
  }
}
