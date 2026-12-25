// Punto de entrada del proceso: crea la app compuesta y la pone a escuchar en el puerto configurado.
// Sin él, la app existiría pero nadie la arrancaría; además evita que los tests abran un puerto al importarla.

import { createApp } from './app.composition.ts';

const port = Number(process.env.PORT ?? 3000);

const server = createApp().listen(port, () => {
  console.log(`API disponible en http://localhost:${port}`);
});

server.on('error', (error) => {
  console.error('No se pudo iniciar el API:', error.message);
  process.exitCode = 1;
});
