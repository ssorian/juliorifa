# Limpieza del demo local retirado

## Objetivo y autorización

El usuario autoriza limpiar el candidato legado/demo identificado en la auditoría final. Tras explicar una previsión de 1.400–1.800 líneas de diff bruto (movimientos contabilizados como eliminación/adición), elige explícitamente reubicar el legado y retirar el hook sin uso **conservando toda la cobertura**. No autoriza commits, despliegue, DB ni cambios de negocio.

Baseline actual: refactors T1–T22 de app-consistency.md completos, 235/235 + build/E2E PASS, sin commit. Preservar íntegro; esta evidencia no acredita la limpieza nueva.

## Evidencia de consumidores y decisiones

Explorer contrastó imports/reexports/literales actuales: useStore no tiene consumidor runtime; usa modelo/seed y persistencia local, con clave nova-react-demo-v1. Modelo/assets, storage y management forman una cadena demo retirada. dashboard/lib/finance.ts depende de tipos del modelo y solo lo consume parity.test.ts; NO es services/finance-domain.ts ni finance-repository.ts que alimentan producción. Padre confirmó useStore/parity en disco y que el ODD existente sí está presente (el explorer no lo localizó).

- Sacar modelo/fixtures/utilidades del demo de src a tests/legacy/raffles.
- Eliminar useStore sin consumidor, sin migrar/borrar localStorage de navegadores ni agregar cleanup en la app.
- Mantener las pruebas históricas y sus assertions, sin presentarlas como cobertura del backend vigente.
- Parity mezcla modelo/finanzas demo con RevenueChart, validateImageFile y navegación actuales: conservar esas assertions como test de presentación actual independiente del modelo demo.
- No modificar servicios actuales, Auth/MFA, DB, migraciones, Storage real, CSS, configuración, dependencias ni comportamiento visible.

## T1 — Reubicar harness y separar cobertura vigente

Estado: movimiento y retirada completados. Writer preparó cinco módulos, tres tests legacy, README y test de presentación actual; el padre revisó destinos/ledger/referencias y retiró los nueve originales autorizados. README declara retirada efectiva, no staging.
Responsable: un writer prepara destinos/tests; el padre retira los nueve originales y valida después. Sin paralelismo sobre movimientos acoplados.

Ajuste de ejecución: el entorno del writer prohíbe eliminar archivos. Se elige A: copia/adapta destinos bajo tests/legacy/raffles y test actual, ejecuta caracterización antes y focales destino, conserva originales hasta revisión padre. La ruta correcta de paridad histórica es tests/legacy/raffles/parity.test.ts; la variante tests/legacy/parity.test.ts del encargo inicial fue un error del padre y no autoriza superficie nueva. No se elude la prohibición del writer. Retirada final y verificación sin pruebas duplicadas pertenecen al padre.

Reubicar estos módulos a tests/legacy/raffles con imports locales coherentes:

- src/modules/raffles/model.ts → model.ts
- src/modules/raffles/assets.ts → assets.ts
- src/modules/raffles/lib/management.ts → management.ts
- src/modules/raffles/lib/storage.ts → storage.ts
- src/modules/dashboard/lib/finance.ts → finance.ts (solo legacy)

Reubicar pruebas sin perder assertions:

- src/modules/raffles/model.test.ts → tests/legacy/raffles/model.test.ts
- src/modules/raffles/lib/storage.test.ts → tests/legacy/raffles/storage.test.ts
- src/modules/raffles/lib/parity.test.ts → separar parte modelo/gestión/finanzas en tests/legacy/raffles/parity.test.ts; assertions actuales de RevenueChart, validateImageFile y publicRoute/adminTab en src/modules/dashboard/lib/presentation-parity.test.ts con fixture mínima propia, sin depender del modelo demo.

Eliminar src/modules/raffles/hooks/useStore.ts tras confirmar nuevamente ausencia de consumidores. No eliminar funciones/imágenes/validación/navegación vigentes que aparezcan en parity ni pruebas anteriores del refactor. No crear fachadas src que reimporten tests ni volver a acoplar producción al demo.

Añadir tests/legacy/raffles/README.md que explique archivo histórico, diferencia con negocio actual y comandos explícitos de pruebas. Puede añadir tests/legacy/raffles/boundary.test.ts para comprobar que src no depende de ese harness/paths retirados; no escanear node_modules ni secretos. No afirmar que una comprobación textual prueba ausencia universal de usos dinámicos.

Aceptación: src sin cadena demo/hook inalcanzable; pruebas históricas y actuales conservadas, con ledger de assertions trasladadas por grupo; cero dependencia de producción a tests/legacy. Checks previos y posteriores observados; refactor estructural sin RED conductual inventado. Si aparece consumidor productivo no detectado, detener y conservarlo hasta resolver. No borrar tests para que compile ni actualizar snapshots históricos.

Superficies exactas de writer: los nueve archivos antiguos listados (cinco módulos, tres tests y un hook), tests/legacy/raffles/** y nuevo src/modules/dashboard/lib/presentation-parity.test.ts. No editar otros archivos sin consultar. El padre mantiene este ODD.

## T2 — Integración y verificación

Estado: completada. Readback de matriz/imports/destinos y comparación AST de assertions contra HEAD completos; locales, controles estructurales, build, suite y E2E PASS. Revisión nativa declinada, no aprobada.
Responsable: padre; unidad delegada limitada a comprobaciones locales/estructurales y este ODD.

Readback matriz final/imports/movimientos y ledger de assertions; confirmar services/finance-domain y repositorio intactos. ASSESS candidato delegado y seguir plan, sin trasladar declinaciones de candidatos anteriores. Focales antiguas antes/movidas después y actuales de presentación, suite completa con discovery src/scripts/tests, tsc/lint/formato de tocados, build y E2E aislado posterior al build. Mantener exitcodes y diagnósticos; no retry automático ante fallo/timeout. Revisar nativamente con scope explícito cuando corresponda; no inventar aprobación/receipt. Registrar volumen real contando moves una sola vez como diff bruto. No confundir pruebas demo/fixture/PGlite con infraestructura real.

## Evidencia

Auditoría read-only y aprobación de alcance completadas. Worker inicial mvk91b2x-k-xnaj no modificó archivos ni ejecutó pruebas: detectó ruta contradictoria y restricción de eliminación. Padre corrigió ruta y delegó preparación sin borrados como mvk92q7u-l-hfjk; posteriormente retiró los originales. La unidad T2 no modificó fuentes, tests ni README.

### Locales posteriores a la retirada — observados en T2

Cada comando se ejecutó una vez en primer plano, con timeout de 30 segundos, sin reintentos:

| Comando                                                                                                                                                                                      | Resultado                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `node node_modules/typescript/bin/tsc --noEmit`                                                                                                                                              | exit 0, sin diagnósticos                                      |
| `node node_modules/eslint/bin/eslint.js tests/legacy/raffles src/modules/dashboard/lib/presentation-parity.test.ts`                                                                          | exit 0, sin diagnósticos                                      |
| `node node_modules/prettier/bin/prettier.cjs --check tests/legacy/raffles src/modules/dashboard/lib/presentation-parity.test.ts`                                                             | exit 0, todos los archivos coinciden                          |
| `node --import tsx --test tests/legacy/raffles/model.test.ts tests/legacy/raffles/storage.test.ts tests/legacy/raffles/parity.test.ts src/modules/dashboard/lib/presentation-parity.test.ts` | exit 0, cuatro archivos PASS, cero fallos/skips; 364 ms total |
| `git diff --exit-code -- src/modules/dashboard/services/finance-domain.ts src/modules/dashboard/services/finance-repository.ts`                                                              | exit 0, ambos servicios actuales sin cambios                  |
| `git diff --check`                                                                                                                                                                           | exit 0; no inspecciona el ODD untracked                       |

Comprobación estructural read-only mediante Node y AST TypeScript: recorrió únicamente archivos JS/TS de `src`, `scripts` y `tests`, excluyendo `tests/legacy`; inspeccionó 8.739 literales en 291 archivos. Resolvió rutas relativas y alias `@/`, contrastó los nueve paths retirados (con/sin extensión) y referencias desde `src` a `tests/legacy`. Resultado: cero referencias detectadas, nueve originales ausentes y ambos servicios financieros actuales presentes. No quedan wrappers antiguos en esas rutas. No prueba ausencia universal de referencias calculadas/dinámicas, otros alias ni contenido fuera del alcance inspeccionado.

Ledger leído en README y contrastado previamente por el padre: model 13, storage 14, gestión 21, finanzas 15, imágenes 3, SSR 3, navegación 5: 74 → 74 ejecuciones y 64 → 64 sitios. Esta unidad no rehízo el conteo contra HEAD ni atribuye cobertura nueva al cuarto wrapper. Refactor estructural: strict TDD no activado; no se inventa RED conductual.

### Cierre final del padre

- Comparación AST contra los tres tests originales en HEAD y los cuatro tests destino: multiconjunto de las **64 expresiones assert idéntico (64/64)**, no solo mismo recuento. Se conservan las 74 ejecuciones derivadas de sus bucles. No se atribuye cobertura conductual adicional al cuarto wrapper.
- Medición exacta de esta limpieza: 774 líneas añadidas en diez archivos destino (incluido README) y 811 retiradas de los nueve originales, **1.585 líneas de diff bruto** dentro de las 1.400–1.800 autorizadas. No incluye ni vuelve a contar el baseline de refactors anteriores o este ODD de seguimiento.
- Job5 build → suite completa → E2E finalizó exit 0 en 3m55s, con BUILD_EXIT=0, SUITE_EXIT=0 y E2E_EXIT=0. Logs /tmp/juliorifa-legacy-cleanup-{build,tests,e2e}.log.
- Suite 236/236, cero fallos/cancelaciones/skips. El incremento de un wrapper por split de parity no implica nuevas assertions.
- E2E aislado PASS: image failures=0, sin pageerror/hydration, overflow desktop/mobile público/cuenta/admin y logout correctos. Advertencias use-client de dependencias en build conservadas.
- INSPECT seleccionó fuentes nuevas y tests legacy, excluyendo documentos de seguimiento y README de la captura de código. START para el nuevo candidato 30e8323efee9468e2e66f08f54c4efa3f27348e09a4ce30138d130cd886fb3bc devolvió consentimiento declinado y lineage_created=false; no aprobación ni receipt. 72 archivos y 9.223 líneas acumuladas de todas las iteraciones, no tamaño de esta limpieza. ASSESS outcome declined exige self-verification sin verifier adicional, nativeRisk unassessable por untracked; no se reintenta consentimiento.
- Padre formatea README/ODD y verifica diff-check final. Sin DB, secretos, servicios, configuración, infraestructura real ni datos de navegador modificados; sin commits/push.
