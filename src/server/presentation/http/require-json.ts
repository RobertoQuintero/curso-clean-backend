// Middleware que comprueba el Content-Type antes de que Express lea el cuerpo.
// Sin él, un cuerpo en otro formato no se leería y el cliente recibiría un error de validación confuso en lugar de un 415.

import type { RequestHandler } from 'express';

export const requireJson: RequestHandler = (request, response, next) => {
  const contentType = request.headers['content-type']
    ?.split(';')[0]
    ?.trim()
    .toLowerCase();
  if (contentType !== 'application/json') {
    response.status(415).json({ error: 'Usa Content-Type: application/json' });
    return;
  }

  next();
};