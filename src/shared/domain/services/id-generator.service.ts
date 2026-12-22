// Contrato del dominio: genera identificadores únicos sin elegir una tecnología concreta.
// Sin él, dominio y aplicación quedarían acoplados a node:crypto u otra librería de generación de IDs.

export interface IdGenerator {
  generate(): string;
}
