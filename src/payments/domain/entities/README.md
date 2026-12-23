# Entidades

Aquí vive la entidad Payment, que normaliza y valida sus datos al crearse y queda inmutable.

Sin ella, cada capa tendría que repetir las reglas de un pago válido (monto positivo, referencia obligatoria, estado permitido).
