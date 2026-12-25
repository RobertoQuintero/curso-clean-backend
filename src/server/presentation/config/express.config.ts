// Configuración de Express: monta el router recibido, la respuesta 404 y el manejador de errores.
// Sin ella, la composición raíz tendría que conocer los detalles y el orden de los middlewares de Express.

import express from 'express';
import type { Router } from 'express';
import { errorHandler } from '../http/error-handler.ts';

export function createExpressApp(router: Router) {
  const app = express();

  app.disable('x-powered-by'); // desactivar el encabezado

  app.use(router);

  app.use((_request, response) => {
    response.status(404).json({
      error: 'Ruta no encontrada',
    });
  });

  app.use(errorHandler);

  return app;
}
