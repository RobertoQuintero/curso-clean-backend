import { describe, expect, test } from 'vitest';
import { SystemClock } from '../../../../src/shared/infrastructure/services/system.clock.ts';

describe('SystemClock', () => {
  test('devuelve la fecha actual del sistema', () => {
    const clock = new SystemClock();
    const before = Date.now();

    const now = clock.now();

    expect(now).toBeInstanceOf(Date);
    expect(now.getTime()).toBeGreaterThanOrEqual(before);
    expect(now.getTime()).toBeLessThanOrEqual(Date.now());
  });

  test('devuelve una instancia nueva en cada llamada', () => {
    const clock = new SystemClock();

    expect(clock.now()).not.toBe(clock.now());
  });
});
