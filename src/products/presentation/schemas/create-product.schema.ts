// Esquema zod del cuerpo de POST /products: valida la forma del JSON antes de llegar al controlador.
// Sin él, el caso de uso recibiría datos sin tipar desde HTTP.

import z from 'zod';

export const createProductSchema = z.object(
  {
    name: z.string({ error: 'name debe de ser texto' }),
    amount: z.number({ error: 'amount debe de ser un número' }),
    stock: z.number({ error: 'stock debe de ser un número' }).optional(),
    description: z.string({ error: 'description debe de ser texto' }).optional(),
    category: z.string({ error: 'category debe de ser texto' }).optional(),
    images: z
      .array(z.string({ error: 'cada elemento de images debe de ser texto' }), {
        error: 'images debe de ser una lista',
      })
      .optional(),
  },
  { error: 'El cuerpo debe de ser un JSON' }
);

export type CreateProductInput = z.infer<typeof createProductSchema>;
