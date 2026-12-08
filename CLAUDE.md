# CLAUDE.md

Las reglas del proyecto están en `AGENTS.md` (fuente única para todos los agentes). Se importan aquí:

@AGENTS.md

## Instrucciones adicionales para Claude

- Antes de crear un archivo, lee al menos un archivo existente de la misma capa y replica su estructura exacta.
- Al crear un caso de uso o un repositorio, aplica **siempre** inversión de dependencias:
  primero la interfaz en `domain/repositories/`, luego la implementación en `infrastructure/repositories/`,
  y el caso de uso recibe la interfaz por constructor. Si falta el contrato, créalo antes que la implementación.
- Si detectas código existente que rompe la convención, avísalo al usuario en lugar de copiarlo.
- Responde y comenta en español.
