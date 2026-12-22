import { describe, expect, test } from 'vitest';
import { CryptoIdGenerator } from '../../../../src/shared/infrastructure/services/crypto.id-generator.ts';

const uuidV4Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('CryptoIdGenerator', () => {
  test('genera un UUID v4 válido', () => {
    const generator = new CryptoIdGenerator();

    expect(generator.generate()).toMatch(uuidV4Pattern);
  });

  test('genera ids distintos en cada llamada', () => {
    const generator = new CryptoIdGenerator();

    const ids = new Set(Array.from({ length: 100 }, () => generator.generate()));

    expect(ids.size).toBe(100);
  });
});
