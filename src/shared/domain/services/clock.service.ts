// Contrato del dominio: entrega la fecha y hora actuales sin depender del reloj del sistema.
// Sin él, dominio y aplicación llamarían a new Date() directamente y los tests no podrían fijar el tiempo.

export interface Clock {
  now(): Date;
}
