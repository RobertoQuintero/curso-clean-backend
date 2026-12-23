# Casos de uso

Cada archivo es una acción del módulo de pagos (crear un pago, buscarlo por id, listarlos) con un único método execute.

Existen para que la secuencia de cada acción sea reutilizable desde cualquier adaptador (HTTP, tests, CLI).
