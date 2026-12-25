# Auditoría

Solo lectura. Las búsquedas señalan **candidatos**: abre cada archivo y confirma antes de informar. Contrasta también con las reglas del propio proyecto, que prevalecen.

Los comandos son para Bash y valen para backend y frontend. Ejecútalos desde la raíz de **cada aplicación**, donde está su `src/`. Si una carpeta no existe, el error de `grep` se puede ignorar. Con otro lenguaje, o con componentes `.vue` o `.svelte`, adapta patrones y extensiones. Los imports con alias (`@/...`) pueden aparecer como librerías: comprueba a qué capa apuntan.

Localiza primero el punto de composición (ver `estructura.md`). Que no exista `app.composition.ts` **no es un hallazgo**; sí lo es que una capa interna elija sus implementaciones. Que no haya `<modulo>.composition.ts` tampoco lo es, salvo que el proyecto lo exija.

## 1. Dependencias entre capas (crítica)

```bash
# Dominio: capas externas, server o cualquier import no relativo
grep -rnE "from ['\"][^'\"]*/(application|infrastructure|presentation|server)/|from ['\"][^.]" src/*/domain --include=*.ts --include=*.tsx

# Aplicación: infraestructura, presentación, server o librerías
grep -rnE "from ['\"][^'\"]*/(infrastructure|presentation|server)/|from ['\"][^.]" src/*/application --include=*.ts --include=*.tsx

# Infraestructura: aplicación o presentación
grep -rnE "from ['\"][^'\"]*/(application|presentation)/" src/*/infrastructure --include=*.ts --include=*.tsx

# Presentación: infraestructura
grep -rnE "from ['\"][^'\"]*/infrastructure/" src/*/presentation --include=*.ts --include=*.tsx

# Capas que importan un archivo de composición
grep -rnE "from ['\"][^'\"]*\.composition(\.ts)?['\"]" src/*/domain src/*/application src/*/infrastructure src/*/presentation --include=*.ts --include=*.tsx

# Tecnología usada sin import, o implementaciones creadas dentro de un caso de uso o entidad
grep -rnE "new Date\(\)|Date\.now\(\)|randomUUID|Math\.random|process\.env|import\.meta\.env|new [A-Za-z]*(Repository|Generator|Clock|Service|Client)\(" src/*/domain src/*/application --include=*.ts --include=*.tsx

# Acceso a datos fuera de infraestructura (sobre todo en frontend)
grep -rnE "\bfetch\(|\baxios\b|XMLHttpRequest|localStorage|sessionStorage|indexedDB" src/*/domain src/*/application src/*/presentation --include=*.ts --include=*.tsx
```

Comprueba también que todo repositorio o servicio de infraestructura use `implements` con un contrato del dominio, que ningún módulo importe infraestructura o presentación de otro, y que frontend y backend no compartan imports.

No son violaciones: `routes/` importando de `server/presentation/http`, el punto de composición (raíz o `<modulo>.composition.ts`) importando de todas las capas, ni el cliente HTTP interno de infraestructura sin contrato.

## 2. Responsabilidad de cada archivo (media)

```bash
# Errores genéricos en dominio, aplicación e infraestructura
grep -rnE "throw new Error\(" src/*/domain src/*/application src/*/infrastructure --include=*.ts --include=*.tsx

# HTTP en dominio o aplicación (en infraestructura solo es válido en los clientes HTTP)
grep -rniE "\.status\(|statusCode|httpStatus|response\.status" src/*/domain src/*/application --include=*.ts --include=*.tsx

# Controladores que conocen el framework
grep -rnE "\b(request|response|req|res)\b|from ['\"](express|react|vue|@angular)" src/*/presentation/controllers --include=*.ts --include=*.tsx

# Rutas o componentes que se saltan el controlador
grep -rnE "UseCase|Repository" src/*/presentation/routes src/*/presentation/components --include=*.ts --include=*.tsx

# Entidades sin constructor privado o sin congelar
grep -rL "private constructor" src/*/domain/entities --include=*.ts
grep -rL "Object.freeze(this)" src/*/domain/entities --include=*.ts

# Entidades, casos de uso e infraestructura sin test en espejo
find src -name '*.ts' | grep -E '/(entities|use-cases|infrastructure)/' | while read -r f; do
  t="tests/${f#src/}"; [ -f "${t%.ts}.test.ts" ] || echo "Sin test: $f"
done
```

Revisa leyendo: reglas de negocio en esquemas, controladores, componentes o rutas; casos de uso con más de un método público; reglas de la entidad repetidas fuera de ella; clases de `domain.errors.ts` sin traducir en presentación.

Si el proyecto usa composición por módulo:

```bash
# La raíz conecta piezas internas de un módulo
grep -nE "from ['\"]\./[^'\"]*/(use-cases|controllers|repositories)/" src/app.composition.ts

# Módulos sin archivo de composición, o con él pero sin test
for d in src/*/; do m=$(basename "$d"); case "$m" in shared|server) continue;; esac
  [ -f "$d$m.composition.ts" ] || { echo "Sin composición: $m"; continue; }
  [ -f "tests/$m/$m.composition.test.ts" ] || echo "Sin test: $d$m.composition.ts"
done
```

Comprueba también que la composición de un módulo no importe piezas internas de otro, no abra conexiones y no contenga reglas de negocio ni endpoints.

## 3. Nombres, sintaxis y documentación (baja)

```bash
# Archivos cuyo nombre no sigue el patrón de su carpeta (no revisa los de la raíz de src)
find src -mindepth 2 \( -name '*.ts' -o -name '*.tsx' \) | grep -vE '/entities/[a-z0-9-]+\.entity\.ts$|/domain/repositories/[a-z0-9-]+\.repository\.ts$|/use-cases/[a-z0-9-]+\.use-case\.ts$|/infrastructure/repositories/[a-z0-9-]+\.[a-z0-9-]+-repository\.ts$|/domain/services/[a-z0-9-]+\.service\.ts$|/infrastructure/services/[a-z0-9-]+\.[a-z0-9-]+\.ts$|/controllers/[a-z0-9-]+\.controller\.ts$|/components/[a-z0-9-]+\.component\.tsx$|/routes/[a-z0-9-]+\.routes\.tsx?$|/schemas/[a-z0-9-]+\.schema\.ts$|/domain/errors/domain\.errors\.ts$|/config/[a-z0-9-]+\.config\.ts$|/http/[a-z0-9-]+\.ts$|^src/[a-z0-9-]+/[a-z0-9-]+\.composition\.ts$'

# Imports relativos sin extensión (solo si el proyecto la exige)
grep -rnE "from ['\"]\.[^'\"]*['\"]" src tests --include=*.ts --include=*.tsx | grep -vE "\.(tsx?|css|json|svg|png)['\"]"

# Sintaxis prohibida: parameter properties, enum, namespace; prefijo I
grep -rnE "constructor\([^)]*(private|public|protected|readonly) |^\s*(export )?(const )?enum |^\s*(export )?namespace |interface I[A-Z][a-z]" src --include=*.ts --include=*.tsx

# Archivos sin comentario de cabecera
find src \( -name '*.ts' -o -name '*.tsx' \) | while read -r f; do
  head -n 1 "$f" | grep -qE '^(//|/\*)' || echo "Sin cabecera: $f"
done

# Carpetas sin README
find src -mindepth 1 -type d | while read -r d; do [ -f "$d/README.md" ] || echo "Sin README: $d"; done
```

No informes de las carpetas que impone el framework (por ejemplo `app/`, `pages/` o `assets/`) por su nombre o por no tener README; revisa solo que no contengan lógica de otras capas. Los parameter properties repartidos en varias líneas no salen en la búsqueda; los detecta el chequeo de tipos si `erasableSyntaxOnly` está activo. Agrupa en una sola entrada las faltas repetidas de READMEs y cabeceras.

## 4. Comprobaciones del proyecto

Ejecuta el chequeo de tipos y los tests, e incluye el resultado.

## Informe

Si hay backend y frontend, separa el informe por aplicación. Ordena por severidad y omite las secciones vacías. No infles la lista: si no hay violaciones críticas, dilo.

```markdown
## Auditoría de arquitectura

Resumen: <n> críticas, <n> medias, <n> bajas. Tipos: <resultado>. Tests: <resultado>.

### Críticas
- `src/orders/application/use-cases/create-order.use-case.ts:4`: importa `InMemoryOrderRepository`.
  Regla: aplicación no depende de infraestructura.
  Corrección: recibir `OrderRepository` por constructor y elegir la implementación en el punto de composición.

### Medias
### Bajas
```

Termina preguntando qué hallazgos quiere corregir el usuario.
