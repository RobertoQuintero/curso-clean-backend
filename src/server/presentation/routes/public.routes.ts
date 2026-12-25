// Rutas HTTP públicas: responden en la raíz del API y no pertenecen a ningún módulo.
// Sin ellas, GET / devolvería un 404 y no habría una forma sencilla de comprobar que el API responde.

import { Router } from 'express';

export function createPublicRouter() {
  const router = Router();

  router.get('/', (_request, response) => {
    response.json({
      message: 'Hola Mundo!',
    });
  });

  return router;
}
