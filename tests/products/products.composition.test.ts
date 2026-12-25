import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import Database from 'better-sqlite3';
import { Router } from 'express';
import { describe, expect, onTestFinished, test } from 'vitest';
import { createProductsModule } from '../../src/products/products.composition.ts';
import { createExpressApp } from '../../src/server/presentation/config/express.config.ts';

const id = '3f1c2a9e-8b4d-4c6e-9a7b-1d2e3f4a5b6c';

// Levanta el módulo con una base en memoria y un puerto libre; se cierra al terminar el test.
async function startModule(): Promise<string> {
  const database = new Database(':memory:');
  const router = Router();
  router.use('/products', createProductsModule(database, { generate: () => id }));

  const server = await new Promise<Server>((resolve, reject) => {
    const listening = createExpressApp(router).listen(0, '127.0.0.1', () => resolve(listening));
    listening.on('error', reject);
  });

  onTestFinished(async () => {
    await new Promise((resolve) => server.close(resolve));
    database.close();
  });

  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/products`;
}

describe('createProductsModule', () => {
  test('crea un producto, lo encuentra por id y lo incluye en el listado', async () => {
    const url = await startModule();

    const created = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Teclado', amount: 49.9 }),
    });
    expect(created.status).toBe(201);
    const product = await created.json();
    expect(product).toMatchObject({ id, name: 'Teclado', amount: 49.9 });

    const found = await fetch(`${url}/${id}`);
    expect(found.status).toBe(200);
    await expect(found.json()).resolves.toEqual(product);

    const all = await fetch(url);
    expect(all.status).toBe(200);
    await expect(all.json()).resolves.toEqual([product]);
  });
});
