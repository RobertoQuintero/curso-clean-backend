// Implementación del reloj con la fecha del sistema (new Date()).
// Sin ella, el contrato Clock no tendría una forma real de obtener la hora en ejecución.

import type { Clock } from '../../domain/services/clock.service.ts';

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
