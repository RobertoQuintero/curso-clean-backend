# Errores del dominio

Aquí se definen los errores del negocio: datos inválidos (ValidationError), conflictos como registros duplicados (ConflictError) y elementos que no existen (NotFoundError).

Existen para distinguir los fallos por su significado sin depender de HTTP ni de terceros. La traducción a códigos HTTP se hace en `server/presentation/http`.
