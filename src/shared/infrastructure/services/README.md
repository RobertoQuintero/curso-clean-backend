# Servicios de infraestructura

Implementaciones concretas de los servicios del dominio (`shared/domain/services`), como un generador de UUID basado en `node:crypto` y el reloj del sistema.

Se conectan en la raíz de composición de la app; los casos de uso nunca las importan directamente.
