// Esquema zod del cuerpo de POST /payments: valida la forma del JSON antes de llegar al controlador.
// Sin él, el caso de uso recibiría datos sin tipar desde HTTP.

import z from 'zod';

export const createPaymentSchema = z.object(
  {
    amount: z.number({ error: 'amount debe de ser un número' }),
    reference: z.string({ error: 'reference debe de ser texto' }),
    customerId: z.string({ error: 'customerId debe de ser texto' }),
  },
  { error: 'El cuerpo debe de ser un JSON' }
);

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
