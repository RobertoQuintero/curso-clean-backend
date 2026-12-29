# Servicios del dominio

Aquí se definen los contratos (interfaces) de servicios que el negocio necesita pero que dependen de algo externo, como generar identificadores únicos u obtener la fecha actual.

Existen para invertir la dependencia: el dominio y los casos de uso solo conocen la abstracción, y la implementación concreta vive en `infrastructure` y se inyecta por constructor.
