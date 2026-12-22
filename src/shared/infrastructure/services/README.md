# Servicios de infraestructura

Implementaciones concretas de los servicios del dominio (`shared/domain/services`), por ejemplo un generador de UUID basado en `node:crypto`.

Se conectan en la raíz de composición de la app; los casos de uso nunca las importan directamente.
