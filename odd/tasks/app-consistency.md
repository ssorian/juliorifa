# Consistencia y separación de responsabilidades de la app

## Objetivo y autorización

El usuario solicita modularizar arquitectura e interfaz simultáneamente y autoriza un worker por frente. Autoriza explícitamente crear este ODD y comenzar. Este documento es el plan de ejecución y evidencia, no una autorización de commit, despliegue o acceso a datos reales.

## Estado inicial

- Árbol Git limpio antes del trabajo.
- Ya existen módulos funcionales: no reconstruirlos ni moverlos indiscriminadamente.
- CodeGraph identifica StatusPill dentro de PurchaseRows, consumido también por PurchaseFacts y RafflesTable; RaffleEditorPreview duplica su markup.
- Las etiquetas de rifa están duplicadas entre dashboard/lib/admin.ts y dashboard/lib/raffle-editor.ts.

## Alcance inicial y carga de revisión

Primera unidad integrable: separar presentación y catálogo de etiquetas administrativas. Dos tareas paralelas con superficies disjuntas, más integración y verificación. Previsión de 160–300 líneas de diff con pruebas; si aparecen nuevas áreas o se supera sustancialmente esa previsión, registrar y consultar antes de ampliar. No se pretende declarar reorganizada toda la aplicación al cerrar esta unidad: oportunidades restantes se documentan para próximas unidades.

## Contratos y no objetivos

- Conservar textos, clases CSS, fallback de estados desconocidos, props y exportaciones públicas actuales.
- Conservar tratamiento contextual de Terminada, sin inferirlo del estado SQL ni reemplazar la autoridad servidor.
- Compras, sorteo, idempotencia, snapshots, permisos y cachés privadas no cambian.
- Sin rediseño, dependencias, cambios de rutas/generados, CSS global, Auth/MFA, SQL, migraciones, Storage, configuración o DB real.
- No forzar una abstracción cross-app para un componente usado únicamente en dashboard.

## T1 — Componente administrativo de estado

Estado: completada; implementación del worker mvjw1e1j-2-edxf integrada y verificada.
Responsable: worker de interfaz; el padre integra.
Riesgo: refactor de presentación, sin cambios de autorización o negocio.

Extraer StatusPill a dashboard/components/StatusPill.tsx. Migrar imports de PurchaseRows, PurchaseFacts y RafflesTable; reutilizar en RaffleEditorPreview conservando su etiqueta contextual. Mantener exportación compatible de PurchaseRows si existe consumidor fuera de la unidad. Caracterizar markup y clases de estados de compras/rifas, desconocidos y Terminada.

Superficie exclusiva:

- src/modules/dashboard/components/StatusPill.tsx
- src/modules/dashboard/components/StatusPill.test.tsx
- src/modules/dashboard/components/PurchaseRows.tsx
- src/modules/dashboard/components/PurchaseFacts.tsx
- src/modules/dashboard/components/RafflesTable.tsx
- src/modules/dashboard/components/RaffleEditorPreview.tsx

Aceptación: ningún consumidor necesita importar un componente visual desde una tabla de compras; clases y etiquetas previas se conservan; prueba SSR focalizada y tipos pasan.

## T2 — Catálogo canónico de etiquetas de rifa

Estado: completada; implementación del worker mvjw1e2e-3-fhu5 integrada y verificada.
Responsable: worker de arquitectura.
Riesgo: refactor puro de helpers cliente, sin estados persistidos ni reglas de dominio.

Crear catálogo de etiquetas en dashboard/lib/raffle-status.ts. admin.ts y raffle-editor.ts lo consumen manteniendo sus exportaciones/firmas existentes. El resto de etiquetas de compra/inventario de admin.ts permanece intacto. Mantener diferencias contextuales deliberadas; no fusionar textos de compras propios con administrativos.

Superficie exclusiva:

- src/modules/dashboard/lib/raffle-status.ts
- src/modules/dashboard/lib/raffle-status.test.ts
- src/modules/dashboard/lib/admin.ts
- src/modules/dashboard/lib/raffle-editor.ts

Aceptación: una sola definición de etiquetas canónicas de rifa; estados conocidos/desconocidos conservan resultados; pruebas de ambos consumidores y tipos pasan. Los tests existentes .tsx son de solo lectura para este worker.

## T3 — Integración y verificación

Estado: completada para esta primera unidad.
Responsable: padre.

- Leer diff conjunto, comprobar superficies y contratos.
- ASSESS del candidato delegado y seguir su plan; revisión nativa si corresponde según continuación del proveedor.
- Pruebas focalizadas y suite de tests, TypeScript, build, E2E aislado aplicable y git diff --check.
- Refactor puro: caracterización y regresión, sin inventar RED conductual. Si aparece cambio de comportamiento, detener ampliación y usar RED/GREEN aplicable.
- No presentar mocks/PGlite como validación de infraestructura real.

## Evidencia y seguimiento

T2: cuatro archivos de su superficie; caracterización 10/10 y regresión 11/11 (comando focalizado raffle-status.test.ts, admin.test.tsx y raffle-editor.test.tsx), tsc y diff-check con exit 0. Readback del padre confirma catálogo único y conservación de etiquetas de compras/inventario.

T1: seis archivos de su superficie, export compatible y etiquetas/clases contextuales conservadas; 36/36 focales y tipos con exit 0. Padre aplicó formato al test nuevo y una aserción de tipo en lookup del componente para preservar fallback ante claves desconocidas sin infringir lint.

Integración: suite 216/216 (exit 0), focales conjuntas 40/40 (exit 0), TypeScript, ESLint de los diez archivos de código y git diff --check PASS. Build PASS, con advertencias de directivas use-client de dependencias. Logs /tmp/juliorifa-consistency-{tests,build}.log. La suite inicial precedió al ajuste exclusivamente de tipo/formato; la suite final posterior también pasó 216/216 (exit 0), log /tmp/juliorifa-consistency-tests-final.log. TypeScript y formato de archivos nuevos/documento revalidados; primer check de formato del documento falló y se corrigió sin cambios de código.

E2E original interrumpido antes de resultado final, sin proceso restante ni listener en 3212; no se cuenta como PASS ni como fallo funcional. Delegación de verificación por context backstop no pudo ejecutar porque ese worker carecía de bash_background: no lanzó procesos ni cambió archivos. Padre retomó E2E con bash_background, log /tmp/juliorifa-consistency-e2e-resumed.log; finalizó con exit 0 en 3m19s. Verificados overflow desktop/mobile público/cuenta/admin, logout y ausencia de vista privada anterior, image endpoint failures=0 y cero diagnósticos pageerror/hydration. Esta evidencia aislada no acredita infraestructura real ni despliegue.

Revisión nativa: INSPECT seleccionó los cuatro archivos nuevos de código, excluyendo este documento de seguimiento. START devolvió consent-declined-this-candidate, lineage_created=false y sin mutación. No hay aprobación/receipt que afirmar. ASSESS con outcome declined: autoverificación requerida, sin verificador separado; nativeRisk unassessable por declaración de untracked. No se reintenta el consentimiento.

El padre mantiene este documento; los workers no lo editan.

## Ampliación autorizada: pantallas y orquestación

El usuario considera insuficiente T1–T3 y solicita continuar con la separación sustancial de arquitectura e interfaz. Ante una previsión de 820–1.200 líneas de diff (movimientos y pruebas incluidos), elige explícitamente **bloques verificables**: dos workers en paralelo, una pantalla por frente por bloque; verificar antes de continuar. No se autorizan commits ni cambios de negocio. El estado de T1–T3 es una línea base de esta ampliación, no cierre del objetivo global.

La previsión es orientativa: TicketSelection tiene 397 líneas y puede elevarla al mover orquestación con pruebas. Registrar el volumen real; no comprimir código ni omitir pruebas por presupuesto. Cada bloque tiene un límite de responsabilidad y verificación propio.

## T4 — Bloque 1 / Interfaz: shell administrativo

Estado: implementación y caracterización completas (worker mvjy26yj-3-c9im); integración global pendiente. Readback padre confirma gate/hash/fecha/slot intactos. Caracterización antes 5/5 y después 6/6, HTML idéntico en cinco tabs. Tras formato, lint y focales shell+admin 10/10 con exit 0. Volumen reportado 335 líneas de diff antes de formato, contando movimientos/pruebas.
Responsable: worker de interfaz.
Riesgo: navegación hash y presentación; no mover ni cambiar gate de sesión/MFA.

Separar Workspace en Dashboard.tsx de las piezas visuales sidebar, topbar y encabezado. Componentes del shell viven bajo dashboard/components y reciben props explícitas, sin consultar sesión/servidor. Dashboard conserva el gate, Workspace conserva tab/hashchange, creación y decisiones de contenido. No introducir un sistema genérico de layouts ni modificar estilos.

Superficie exclusiva: Dashboard.tsx y nuevos DashboardSidebar.tsx, DashboardTopbar.tsx, DashboardHeading.tsx, DashboardShell.test.tsx en dashboard/components.
Aceptación: markup/clases/textos/enlaces hash iguales; render con varias pestañas, sidebar y encabezados caracterizado; acciones conservadas, sin side effects al renderizar ni auth en componentes de presentación. Tipos y pruebas focales pasan.

## T5 — Bloque 1 / Arquitectura: controlador de detalle de compra

Estado: implementación y pulido completos (workers mvjy270l-4-ni3n y mvjy7063-5-a664). Readback padre confirma separación conservadora y límite de pruebas con hooks sustituidos. Regresión 13/13, prueba explícita hija 4/4 con Winner boleto cero/no-paid/no-match/sin resultado, tipos, lint, formato y diff-check exit 0. Una regresión intermedia de callback cancel desconectado se detectó y corrigió antes de entregar; resultado integrado conserva confirmación y callback.
Responsable: worker de arquitectura.
Riesgo: orquestación asíncrona de UI privada; ownership, MIME, expiración y mutaciones siguen en servicios existentes. No modificar transporte ni reglas de autorización.

Extraer estado, queries, reloj, flags y callbacks de PurchaseDetail a purchases/hooks/usePurchaseDetail.ts (o .tsx solo si imprescindible). PurchaseDetail conserva API, markup y componentes de presentación. El hook conserva orden/ciclo de hooks, partición de caché por userId, condiciones de consultas, ref/guard de upload, manejo de errores, invalidaciones, confirmación de cancelación, clipboard y mensajes. No crear estados de éxito optimistas, reintentos automáticos ni nuevos POST. Mantener limpieza de timers y semántica de refresh tras error.

Superficie exclusiva: purchases/components/PurchaseDetail.tsx; nuevos hooks/usePurchaseDetail.ts, hooks/usePurchaseDetail.test.ts o .tsx; componentes/PurchaseDetail.test.tsx si hace falta caracterizar wrapper SSR. No tocar hooks/servicios existentes ni ProofUpload.
Aceptación: API pública y HTML conservados; componente no mezcla presentación con queries/efectos/mutaciones; pruebas de contrato útiles para loading/error/ownership y manejo de callbacks según harness disponible. No añadir dependencias para probar hooks; usar convenciones de aislamiento existentes o caracterización de componente con transporte reemplazado. Verificar helpers/clipboard/upload y E2E checkout/compra privada.

## T6 — Bloque 1 / Integración

Estado: completada. Suite integrada 223/223, tsc, lint, formato de fuentes nuevas y build PASS; E2E aislado exit 0 en 3m10s, log /tmp/juliorifa-modules-block1-e2e.log, ejecutado después de build. Cero fallos de imagen/pageerror/hydration, overflow desktop/mobile y logout correctos. No acredita infraestructura real. Logs suite/build: /tmp/juliorifa-modules-block1-{tests,build}.log. Nuevo candidato nativo c2fde8b706afb21a878f7a0575d64c520fe7db406b54fb2c006336391f86e00f: consentimiento declinado, sin lineage/aprobación. ASSESS exige autoverificación, sin verificador adicional.
Responsable: padre.

Leer diffs y exports, ASSESS del nuevo candidato delegado y seguir plan. Pruebas focales, suite, tsc, lint de tocados, build y E2E aislado secuencial al build. Conservar diagnósticos. Revisar nativamente si corresponde y no trasladar la declinación anterior a un candidato distinto. Registrar evidencia antes de T7/T8.

### Revisión de presupuesto antes del bloque 2

El proveedor informa 1.323 líneas de diff acumuladas en 18 archivos de código, incluyendo las 219 de la primera unidad. Es mayor al forecast inicial por movimientos y pruebas de caracterización. Comunicado al usuario antes de producir bloque 2; ante nueva previsión de 700–1.100 líneas adicionales, eligió explícitamente continuar **bloque 2 completo** en dos frentes, después de pasar E2E de bloque 1. No recortar pruebas ni comprimir código para ajustar presupuesto.

## T7 — Bloque 2 / Interfaz: secciones de detalle público

Estado: completada e integrada. Worker mvjyf63t-7-9u06 extrae ProductMedia, ProductSummary y ProductAvailability. ProductDetail conserva consulta, derivados y TicketSelection con key. HTML idéntico en activo/cerrado/agotado/pendiente/error-stale/sin imagen. Prueba original intacta. Lint/formato y focales exit 0. Volumen aproximado 414 líneas contando movimientos/pruebas.
Responsable: worker de interfaz.

Separar ProductDetail en secciones visuales de premio/media, resumen y disponibilidad/características según responsabilidades reales; no fragmentar cada div. ProductDetail conserva consulta y salesState, pasando datos ya derivados. Mantener clases, orden, accesibilidad, fallback sin imagen, estados de carga/error/cierre/agotamiento y doble montaje existente de TicketSelection si aplica. Pruebas ProductDetail existentes y caracterización nueva. Superficie: ProductDetail.tsx y componentes nuevos de sus secciones; no TicketSelection ni sus hooks.

## T8 — Bloque 2 / Arquitectura: controlador de selección

Estado: completada e integrada. Worker continuación mvjygber-9-xa7b extrae estado, consultas, refs, derivados y handlers a useTicketSelection.ts; renderer conserva API/JSX y composición. Caracterización previa/posterior y regresiones 15/15 entradas con subprocesses, tipos/lint/formato/diff-check exit 0. Pruebas con hooks sustituidos no acreditan lifecycle; E2E conjunto completado en T9. useCheckoutIntent y helpers intactos. Volumen observado 1.103 líneas de diff incluyendo formato y test, sin eliminar cobertura para reducirlo.
Responsable: worker de arquitectura.

Extraer orquestación de TicketSelection a hook feature-owned manteniendo API y JSX del componente. Delimitar superficie exacta y caracterizar antes de mover. Conservar intención, confirmación explícita, revalidación, exclusiones, límites, guard actual basado en busy de React, payload/clave idempotentes y recuperación readonly sin replay. No tocar servicios, reglas servidor ni storage de intención. Si no es posible aislar sin modificar contratos o mezclar flujos de negocio, detener y acotar con el padre. Pruebas checkout/recovery/reservation-dialog/sales-state y E2E reales aislados obligatorios.

### Discrepancia de criterio detectada en T8

El worker mvjyf670-8-6ye6 se detuvo sin cambios: confirm usa busy de React, no una ref de exclusión síncrona como supuso el padre. Se elige extracción literal (A), continuada como mvjygber-9-xa7b; no se añade un guard nuevo dentro del refactor. Dos invocaciones antes del siguiente render constituyen un riesgo por verificar aparte, no un bug reproducido ni corregido en esta tarea. No duplicar protección de intención/servidor ni atribuir guard al código inexistente.

## T9 — Bloque 2 / Integración y siguiente diagnóstico

Estado: completada para los dos bloques autorizados. Padre revisó código y pruebas de ambas áreas; usuario aceptó explícitamente integrar el volumen real aproximado de 1.517 líneas de bloque 2 antes de iniciar verificación global.

- Suite integrada 225/225, exit 0: /tmp/juliorifa-modules-block2-tests.log.
- TypeScript, ESLint de los ocho archivos del bloque, formato y git diff --check PASS.
- Build exit 0: /tmp/juliorifa-modules-block2-build.log, advertencias use-client de dependencias conservadas.
- E2E ejecutado tras build: exit 0 en 3m11s, /tmp/juliorifa-modules-block2-e2e.log. Imagen failures=0, cero pageerror/hydration, overflow desktop/mobile público/cuenta/admin y logout correctos. Sin infraestructura real ni despliegue acreditados.
- Revisión nativa nuevo candidato 3380aa7dc1ffe7ccdfb52a2edd65112ceb7ef5426e083d94240ba3ece5929b82: 26 archivos de código y 2.838 líneas acumuladas reportadas; consentimiento declinado, lineage_created=false. No se afirma aprobación/receipt. ASSESS final outcome declined exige autoverificación, sin verificador separado; nativeRisk unassessable por untracked. No se reintenta consentimiento.
  Responsable: padre.

Mismos checks de T6 sobre nuevo candidato. Al cerrar, resumir responsabilidades separadas y pendientes reales; no afirmar toda app modularizada. Backlog por contrastar: composición/navegación Public, Purchases administrativo y su diálogo, PaymentMethods; fechas e identidad del comprador compartidas. Evitar reconstruir flujos existentes o extraer indiscriminadamente utilidades con diferencias contextuales.

## Iteración 3 — autorización y alcance

El usuario solicita iterar nuevamente y aprueba explícitamente dos frentes en paralelo con presupuesto estimado de 600–1.150 líneas de diff contando movimientos/formato/pruebas. Baseline T1–T9 ya implementado y verificado (225/225 y E2E completo), sin commits: preservar íntegro. Solo Public y presentación PaymentMethods en esta iteración. Compras administrativas requiere unidad propia por revisión/cancelación y diálogo; BusinessContact ya separado y sin duplicación que justifique incluirlo.

## T10 — Iteración 3 / UI de destinos bancarios

Estado: completada en implementación/revisión y checks locales; integración global en T12. PaymentMethodList/PaymentMethodEditor separados. El padre añadió sentinel stdout al wrapper de caracterización; ver evidencia local debajo.
Responsable: worker UI.
Riesgo: presentación de configuración privada, sin cambiar autorización, snapshots ni validación de servidor.

Separar PaymentMethodList y PaymentMethodEditor de PaymentMethods. La composición mantiene consulta, useAdminAction, estado de edición y operaciones; componentes nuevos reciben datos/callbacks. Conservar labels, patrones, atributos required, tipos de destino, clases/orden/markup, mensajes legacy/inactivos y activación explícita. No tocar BusinessContact, dominio, servicios, CSS ni añadir comportamiento.

Superficie exclusiva:

- src/modules/settings/PaymentMethods.tsx
- src/modules/settings/PaymentMethodList.tsx
- src/modules/settings/PaymentMethodEditor.tsx
- src/modules/settings/PaymentMethods.test.tsx

Aceptación: caracterización previa/posterior de modos lista/nuevo/editar y callbacks; sin invocación de acciones al renderizar; inputs y validación cliente conservados. Usar pruebas de dominio/postgres existentes sin mutarlas. Formato/lint/focales/tipos PASS; E2E de métodos/snapshots del padre complementa pruebas aisladas.

## T11 — Iteración 3 / Controlador de página pública

Estado: completada en implementación/revisión y checks locales; integración global en T12. usePublicPageController extraído; caracterización y checkout-recovery verificados localmente, sin acreditar lifecycle real con mocks.
Responsable: worker arquitectura.
Riesgo: efectos de navegación y recuperación owner-scoped; conservar sus dependencias/cleanup y no crear nuevas mutaciones.

Extraer coordinación de hash/id, offset, queries y recuperación desde Public a usePublicPageController. Public conserva composición/HTML/API. Mantener sesión actual, parámetros checkout, almacenamiento opcional, hashchange/scroll y efectos exactamente; sin reservas automáticas ni replay POST. No duplicar useCheckoutIntent/checkout/recovery ni alterar servicios. checkout-recovery.test.ts contiene una aserción de ubicación textual: actualizar solo esa aserción para seguir al nuevo controlador, preservando contratos ejecutables y demás assertions.

Superficie exclusiva:

- src/modules/raffles/Public.tsx
- src/modules/raffles/hooks/usePublicPageController.ts
- src/modules/raffles/Public.test.tsx
- src/modules/raffles/lib/checkout-recovery.test.ts

Aceptación: componente de composición separado de orquestación; caracterización previa/posterior de render y callbacks/efectos con harness disponible, sin afirmar lifecycle real con mocks. Boleto cero/intención válida, queries, navegación/hash y owner-scoped recovery conservados. Pruebas checkout/recovery, catálogo y detalle existentes sin relajar contratos. Formato/lint/focales/tipos PASS.

## T12 — Iteración 3 / Integración y verificación

Estado: completada. Volumen reportado: 1.079 líneas dentro del presupuesto aprobado de 600–1.150, más sentinel del wrapper de Settings añadido por el padre. Build de iteración 3 con exit 0 observado. Los intentos interrumpidos de suite/E2E no se cuentan como PASS; la ejecución final conjunta terminó con exit 0 en 4m03s.

### Integración final del padre

- Suite completa: 227/227, cero fallos/cancelaciones/skips; exit 0. Log /tmp/juliorifa-modules-iteration3-validation-tests.log.
- E2E aislado posterior al build y a la suite: exit 0. Log /tmp/juliorifa-modules-iteration3-validation-e2e.log. Cero fallos de imágenes y diagnósticos pageerror/hydration; overflow desktop/mobile público/cuenta/admin y logout correctos.
- Tipos, lint y formato de los ocho archivos: exit 0; focales 8/8 exit 0 con sentinel de Settings, como se detalla debajo. Documento formateado y diff-check final verificados por el padre.
- No hay aprobación nativa ni receipt: revisión interrumpida/unavailable sin lineage, ASSESS exige autoverificación. No se atribuye infraestructura real, migraciones, despliegue ni entrega de mensajes a este harness.
- Public conserva composición y su controlador conserva navegación/recuperación; PaymentMethods conserva operaciones y delega solo presentación. Compras administrativas/diálogo, fechas e identidad del comprador siguen pendientes fuera de esta iteración.

Revisión nativa reportada por el padre: START interrumpido; INSPECT sin candidates/lineage; ASSESS con nativeReviewOutcome unavailable exige self-verification, sin verificador separado. No se afirma aprobación ni receipt; esta unidad no ejecutó revisión nativa.

### Checks locales de continuación

Solo se modifica este documento; fuentes/tests y cambios previos preservados. Todos los comandos locales tuvieron timeout de 30 segundos, en foreground; sin suite global, build, E2E, DB, configuración ni acceso a secretos. Resultados observados:

- `node node_modules/typescript/bin/tsc --noEmit`: primera invocación sin salida ni exit visible en el renderer; segunda con sentinel explícito `TSC_EXIT=0`, exit 0 observado. No se atribuye PASS a la primera invocación por sí sola.
- `node node_modules/eslint/bin/eslint.js src/modules/settings/PaymentMethods.tsx src/modules/settings/PaymentMethodList.tsx src/modules/settings/PaymentMethodEditor.tsx src/modules/settings/PaymentMethods.test.tsx src/modules/raffles/Public.tsx src/modules/raffles/Public.test.tsx src/modules/raffles/hooks/usePublicPageController.ts src/modules/raffles/lib/checkout-recovery.test.ts`: `LINT_EXIT=0`, sin diagnósticos.
- `node node_modules/prettier/bin/prettier.cjs --check src/modules/settings/PaymentMethods.tsx src/modules/settings/PaymentMethodList.tsx src/modules/settings/PaymentMethodEditor.tsx src/modules/settings/PaymentMethods.test.tsx src/modules/raffles/Public.tsx src/modules/raffles/Public.test.tsx src/modules/raffles/hooks/usePublicPageController.ts src/modules/raffles/lib/checkout-recovery.test.ts`: los ocho archivos conformes, `FORMAT_EXIT=0`.
- `node --import tsx --test --test-concurrency=2 src/modules/settings/PaymentMethods.test.tsx src/modules/settings/domain.test.ts src/modules/raffles/Public.test.tsx src/modules/raffles/lib/checkout-recovery.test.ts`: 8/8 entradas PASS, sin fallos/cancelaciones/skips, `FOCAL_EXIT=0`. Incluye wrappers aislados de caracterización de Public y PaymentMethods; no equivale a ocho pruebas browser ni demuestra lifecycle real.

Para capturar el estado sin depender de salida vacía, cada comando con sentinel terminó con `; result=$?; printf '\\n<NAME>_EXIT=%s\\n' "$result"; exit "$result"`, usando TSC, LINT, FORMAT o FOCAL respectivamente. No se inventó RED/GREEN: Strict TDD no activado; trabajo exclusivamente de verificación/evidencia pasiva. Estos checks locales no cerraron T12 por sí solos: el cierre incorpora la suite y el E2E finales registrados arriba. Ninguna de estas pruebas acredita infraestructura real.

Responsable: padre.

Leer ambos diffs/tests/exports y comprobar superficies. ASSESS del nuevo candidato y seguir plan; no reutilizar declinación nativa de candidato anterior. Ejecutar suite integrada, tipos, lint/formato de tocados, build y E2E aislado posterior al build. Preservar exit codes/diagnósticos y no reintentar automáticamente ante timeout/fallo. Registrar volumen real y consultar antes de ampliar sustancialmente alcance/presupuesto. Caracterización conservadora, sin RED inventado ni evidencia de infraestructura real. Al cerrar detallar pendientes de compras administrativas y utilidades compartidas sin declarar refactor global terminado.

## Iteración 4 — cierre de compras administrativas

El usuario solicita expresamente terminar compras administrativas y su diálogo pendientes. Dos frentes disjuntos tras una separación mecánica inicial. Previsión 600–1.150 líneas contando movimientos/formato/pruebas, comunicada antes de comenzar; registrar volumen real y desviaciones sin reducir cobertura. Mantener baseline T1–T12 verificado 227/227+E2E sin commit. Sin nuevas features, auth/MFA, servicios, SQL, Storage, configuración, CSS, fixtures ni datos reales.

## T13 — Separación mecánica inicial del diálogo

Estado: completada, worker mvk0s87k-3-jijg. Padre leyó diff/diálogo/test y confirmó API/reexport/key conservados. Caracterización previa/posterior y comparación normalizada de cuerpos/JSX idénticas; tsc/lint/formato/diff-check exit 0 del writer. Preludio 714 líneas contando movimientos y prueba de 302 líneas; no sumar otra vez esas líneas al medir la unidad final. Suite/E2E nuevos pendientes.
Responsable: worker inicial, antes de paralelizar.

Caracterizar tabla/diálogo antes de mover según harness existente. Mover PurchaseDialog y PurchaseRaffleTitle de Purchases.tsx a PurchaseDialog.tsx literalmente, con imports necesarios y props id/onClose idénticas. Purchases importa/reexporta PurchaseDialog para compatibilidad con Overview y conserva key={selected}, selección y query. No extraer todavía controlador ni modificar handlers. Pruebas conservadoras sin RED inventado. Superficie: Purchases.tsx, PurchaseDialog.tsx y PurchaseDialog.test.tsx. Verificar tipos, focales y comparación de JSX/cuerpo normalizado antes/después.

## T14 — UI de tabla, filtros y paginación

Estado: implementación y controles locales completos, worker mvk0x7sj-4-gvap; integración global pendiente en T16. Padre leyó código/renderer/tests y confirmó filtros/reset/paginación/selección conservados. Focales conjuntas 8/8, tipos/lint/formato exit 0 en la continuación local documentada en T16.
Responsable: worker UI.

Separar PurchaseTableView de OrdersTable. La composición conserva query/argumentos/cache, estado de filtros/página/selección y montaje de diálogo. Vista recibe datos/callbacks explícitos; no introducir queries ni inferir autorización. Conservar búsqueda/estado/rifa, reset a página0, page size8, selección por fila/botón, Feedback/Pager/nota, clases/markup/textos. RaffleFilter existente mantiene su comportamiento, no rediseñar. Superficie exclusiva: Purchases.tsx, PurchaseTableView.tsx, PurchaseTableView.test.tsx. No tocar PurchaseRows, PurchaseFacts, diálogo ni servicios.

## T15 — Controlador del diálogo administrativo

Estado: implementación y controles locales completos por worker mvk0x7vy-5-a4oz; integración global pendiente en T16. Padre leyó hook/renderer/tests y confirmó guardas, snapshot/confirmación, payload/status servidor y refresh sin POST preservados. API/reexport/key/query intactos. Test original intacto; focales diálogo/admin/presentación 7/7 exit 0 repetidas por padre. Continuación local conjunta: 8/8 y tipos/lint/formato exit 0. Volumen conjunto final reportado por el padre: 1.144 líneas (270 de diff + 874 nuevas), dentro del forecast 600–1.150; no sumar de nuevo las 714 del preludio.
Responsable: worker arquitectura.

Separar queries/audit/acción, motivo y callbacks del diálogo a useAdminPurchaseDialog. Render en PurchaseDialog conserva API y JSX; mantener PurchaseRaffleTitle como hijo para timing de consulta. Preservar useAdminQuery/useAdminAction actuales y partición identidad sin modificarlos.

Contratos: no acción mientras fetching/busy; aprobar/rechazar exige canReview, proofVerified y motivo no vacío; window.confirm explícita con importe/banco snapshot; mismo POST/credentials/payload; verificar status devuelto antes de limpiar motivo/declarar éxito. Cancelar solo awaiting_proof, confirmación explícita, status cancelled/expired válido y motivo preservado ante error. Refresh sin POST y cierre busy bloqueado; detalles, timeline/contacto/comprobante conservados. No añadir guard/ref/retry ni corregir conductas no autorizadas. Superficie exclusiva: PurchaseDialog.tsx, PurchaseDialog.test.tsx, hooks/useAdminPurchaseDialog.ts. No tocar Purchases ni helpers/servidor/E2E.

## T16 — Verificación y cierre de compras administrativas

Estado: completada para compras administrativas y su diálogo. Padre revisó ambas entregas y sus pruebas, y completó la verificación de este candidato; baseline previo preservado sin commit.

### Evidencia global final

- Job completo build → suite → E2E terminó con exit 0 en 4m02s, propagando BUILD_EXIT=0, SUITE_EXIT=0 y E2E_EXIT=0.
- Build PASS, log /tmp/juliorifa-admin-purchases-build.log; advertencias use-client de dependencias conservadas.
- Suite integrada 229/229, cero fallos/cancelaciones/skips, log /tmp/juliorifa-admin-purchases-tests.log.
- E2E aislado PASS, log /tmp/juliorifa-admin-purchases-e2e.log; image failures=0, sin diagnósticos pageerror/hydration, overflow desktop/mobile público/cuenta/admin y logout correctos. Se mantienen assertions existentes de acciones administrativas, snapshots y comprobantes privados.
- Controles locales tipos/lint/formato exit 0 y focales 8/8 detallados debajo; documento formateado y diff-check final verificados por el padre.
- Nuevo candidato nativo 10be038c480194ae7fe915816989f247ce30d1f2013acf1fa3a7d84d021e9a2d, 40 archivos y 5.062 líneas acumuladas de todas las iteraciones: consentimiento declinado, lineage_created=false. No hay aprobación/receipt. ASSESS outcome declined exige autoverificación, sin verificador separado; nativeRisk unassessable por untracked. No se reintenta consentimiento.

Compras administrativas queda separada en composición OrdersTable, vista PurchaseTableView, renderer PurchaseDialog y hook useAdminPurchaseDialog; API/reexport para Overview y guardas/acciones conservadas. Esta evidencia aislada no acredita infraestructura real, despliegue ni privacidad efectiva del bucket. Sin commits, DB real o cambios de servicios.

### Evidencia de continuación local

Unidad limitada a controles y este ODD: ninguna fuente/test modificada, reglas silenciadas ni retry automático. Comandos en foreground, timeout de 30 segundos por comando, con sentinel y propagación del exit code. Resultados observados:

- `node node_modules/typescript/bin/tsc --noEmit`: `TSC_EXIT=0`, sin diagnósticos.
- `node node_modules/eslint/bin/eslint.js src/modules/dashboard/components/Purchases.tsx src/modules/dashboard/components/PurchaseTableView.tsx src/modules/dashboard/components/PurchaseTableView.test.tsx src/modules/dashboard/components/PurchaseDialog.tsx src/modules/dashboard/components/PurchaseDialog.test.tsx src/modules/dashboard/hooks/useAdminPurchaseDialog.ts`: `LINT_EXIT=0`, sin diagnósticos.
- `node node_modules/prettier/bin/prettier.cjs --check src/modules/dashboard/components/Purchases.tsx src/modules/dashboard/components/PurchaseTableView.tsx src/modules/dashboard/components/PurchaseTableView.test.tsx src/modules/dashboard/components/PurchaseDialog.tsx src/modules/dashboard/components/PurchaseDialog.test.tsx src/modules/dashboard/hooks/useAdminPurchaseDialog.ts`: seis archivos conformes, `FORMAT_EXIT=0`.
- `node --import tsx --test --test-concurrency=2 src/modules/dashboard/components/PurchaseDialog.test.tsx src/modules/dashboard/components/PurchaseTableView.test.tsx src/modules/dashboard/lib/admin.test.tsx src/modules/dashboard/lib/purchase-presentation.test.ts`: 8/8 entradas PASS, cero fallos/cancelaciones/skips, `FOCAL_EXIT=0`.

Cada comando terminó con `; result=$?; printf '\\n<NAME>_EXIT=%s\\n' "$result"; exit "$result"`, con TSC, LINT, FORMAT o FOCAL respectivamente. Caracterización aislada con mocks/hooks sustituidos: no demuestra lifecycle React real, infraestructura, privacidad efectiva del bucket ni despliegue. Refactor puro; Strict TDD no activado, sin RED/GREEN inventados.

Estos controles locales no cerraron T16 por sí solos ni ejecutaron suite/build/E2E. El cierre del padre incorpora la evidencia global final registrada arriba. La revisión nativa quedó declinada, no aprobada; ASSESS mantiene self-verification sin verificador separado. No se inventa RED/GREEN conductual para este refactor conservador.

Responsable: padre.

Leer diffs/contratos y pruebas, ASSESS del candidato nuevo y seguir plan. Focales, suite integrada, tipos, lint/formato de tocados, build y E2E posterior al build. Reutilizar E2E existente de PDF/PNG/descarga privada/rechazo/aprobación/confirmaciones/refresh/estados/responsive sin relajar assertions. Registrar exitcodes/diagnósticos y diferencias entre mocks/lifecycle real e infraestructura. No repetir consentimiento incierto ni trasladar declinaciones de otro candidato. No afirmar cerrada toda modularización: sí esta unidad y sus responsabilidades. Fechas/identidad compartidas quedan fuera de este cierre.

## Iteración 5 — cuatro extracciones y FAQ autorizadas

Tras dos pasadas de auditoría, el usuario pide ejecutar los candidatos concretos y aprueba explícitamente presupuesto revisado de 1.800–3.000 líneas adicionales de diff (movimientos/formato/tests), por bloques verificables. Bloque A: dos workers disjuntos, tabla de rifas+initials y controlador/exportación inventario. Bloque B: editor de rifas con un escritor para evitar solapamiento y corrección textual de FAQ. No activar notificaciones ni modificar auth/caches/servicios/SQL/Storage/config/CSS/infraestructura. Baseline T1–T16 verificado 229/229+E2E, sin commit: preservar íntegro.

No abstraer consulta de sesión entre header y Dashboard: sus gates/limpiezas de caché deliberadamente distintos no justifican unificar seguridad. No fusionar formatos UTC y CDMX. Nada de nuevos guards/retries/features dentro del refactor; si un supuesto de criterio difiere del código, preservar comportamiento y comunicar.

## T17 — Bloque A / Tabla de rifas e iniciales

Estado: implementación y controles locales completos; integración global pendiente en T19. Entregados RaffleTableView y su caracterización, helper initials y prueba, imports/reexport compatibles de PurchaseRows/PurchaseFacts. Readback de código/diffs/tests realizado por el padre: contratos, guards y markup conservados, sin servicios modificados. Controles conjuntos locales detallados en T19.
Responsable: worker UI.

Separar presentación RafflesTable en RaffleTableView; padre conserva filtros/paginación/query/métricas/mutaciones/selecciones y montaje de diálogos. No mover DrawDialog si comparte flujo de sorteo y no es necesario; no tocar reglas sorteo/archivo. Mantener API, markup, clases, texto, ramas completada/sin sorteo y callbacks explícitos. Extraer initials de PurchaseRows a dashboard/lib/initials.ts, misma función/algoritmo y reexport compatible; PurchaseRows/PurchaseFacts consumen helper. No crear avatar genérico ni modificar fechas.

Superficie exclusiva: dashboard/components/RafflesTable.tsx, RaffleTableView.tsx, RaffleTableView.test.tsx, PurchaseRows.tsx, PurchaseFacts.tsx y dashboard/lib/initials.ts, initials.test.ts. Contratos/extracción literal caracterizados antes/después. Sin cambios a componentes editor/inventario ni servicios.

## T18 — Bloque A / Inventario y exportación

Estado: implementación y controles locales completos; integración global pendiente en T19. Entregados renderer InventoryDialog, hook useInventoryDialog y helper CSV con pruebas. Padre leyó código/diffs/tests y confirmó extracción conservadora. Controles locales conjuntos en T19; mocks de hooks/browser no acreditan lifecycle React ni infraestructura real.
Responsable: worker arquitectura.

Separar estado/queries/selección/acciones/export CSV de InventoryDialog a hook useInventoryDialog y helper downloadInventoryCsv según responsabilidad real; renderer mantiene API raffle/onClose y JSX. Presentación InventoryView solo si mejora límite, no cada div. Conservar selección atómica, búsquedas estrictas incluyendo0, página100, estados inmutables, validación parseSelection y contratos de block/unblock/export servidor. CSV viene del servidor, mismo nombre/Blob/descarga/revocación URL y sin PII añadido. No cambiar permisos/transporte/headers/guards/timing ni servicios.

Superficie exclusiva: dashboard/components/InventoryDialog.tsx, InventoryDialog.test.tsx, InventoryView.tsx si se necesita, dashboard/hooks/useInventoryDialog.ts, dashboard/lib/download-inventory-csv.ts y su .test.ts. Caracterización real antes/después con harness actual; mocks no acreditan lifecycle. No tocar RafflesTable ni editor.

## T19 — Bloque A / Integración verificable

Estado: completada. Readback completo del padre y controles locales conjuntos PASS. Job3 build → suite → E2E terminó exit 0 en 3m21s: BUILD_EXIT=0, suite 233/233 con cero fallos/cancelaciones/skips y SUITE_EXIT=0, E2E_EXIT=0. Logs /tmp/juliorifa-rifas-inventory-{build,tests,e2e}.log. Imagen failures=0, sin pageerror/hydration, overflow desktop/mobile y logout correctos. No acredita DB real/privacidad efectiva bucket/despliegue. Baseline previo preservado sin commit; T20/T21 habilitadas tras verificación.
Responsable: padre.

### Continuación local de verificación

Esta unidad modificó exclusivamente este ODD; ninguna fuente/test, proceso ajeno, configuración o servicio alterado. Comandos en foreground con timeout de 30 segundos cada uno, sin retry automático. Cada comando de validación terminó con `; result=$?; printf '\n<NAME>_EXIT=%s\n' "$result"; exit "$result"`, propagando el resultado con TSC, LINT, FORMAT o FOCAL:

- `node node_modules/typescript/bin/tsc --noEmit`: TSC_EXIT=0, sin diagnósticos.
- `node node_modules/eslint/bin/eslint.js src/modules/dashboard/components/{RafflesTable.tsx,RaffleTableView.tsx,RaffleTableView.test.tsx,PurchaseRows.tsx,PurchaseFacts.tsx,InventoryDialog.tsx,InventoryDialog.test.tsx} src/modules/dashboard/lib/{initials.ts,initials.test.ts,download-inventory-csv.ts,download-inventory-csv.test.ts} src/modules/dashboard/hooks/useInventoryDialog.ts`: LINT_EXIT=0, sin diagnósticos en los doce archivos.
- `node node_modules/prettier/bin/prettier.cjs --check src/modules/dashboard/components/{RafflesTable.tsx,RaffleTableView.tsx,RaffleTableView.test.tsx,PurchaseRows.tsx,PurchaseFacts.tsx,InventoryDialog.tsx,InventoryDialog.test.tsx} src/modules/dashboard/lib/{initials.ts,initials.test.ts,download-inventory-csv.ts,download-inventory-csv.test.ts} src/modules/dashboard/hooks/useInventoryDialog.ts`: FORMAT_EXIT=0, doce archivos conformes.
- `node --import tsx --test --test-concurrency=2 src/modules/dashboard/components/RaffleTableView.test.tsx src/modules/dashboard/components/InventoryDialog.test.tsx src/modules/dashboard/lib/initials.test.ts src/modules/dashboard/lib/download-inventory-csv.test.ts src/modules/dashboard/lib/admin.test.tsx src/modules/dashboard/lib/purchase-presentation.test.ts`: FOCAL_EXIT=0, 10/10 entradas, cero fallos/cancelaciones/skips. Caracterizaciones aisladas y stubs no prueban lifecycle React, DB real ni privacidad efectiva del bucket.

Strict TDD no activado: verificación/evidencia pasiva, sin RED/GREEN inventados. ASSESS comunicado por el padre exige self-verification sin verifier adicional; nativeRisk unassessable por untracked. No hay aprobación nativa ni receipt que afirmar en esta unidad; estos controles no cierran T19 por sí solos.

### Volumen incremental: estimación y límite de medición

`wc -l` de los ocho archivos nuevos del bloque da 960 líneas: T17 suma 510 (235 vista + 247 prueba + 8 helper + 20 prueba); T18 suma 450 (283 prueba + 98 hook + 11 helper + 58 prueba). `git diff --numstat` contra HEAD muestra InventoryDialog 26 añadidas/93 eliminadas (119), RafflesTable 205/258 (463), PurchaseRows 7/19 (26), PurchaseFacts 113/21 (134). Estas últimas superficies ya contienen baseline sin commit: sumar todo contra HEAD atribuiría cambios anteriores al bloque A.

Reporte incremental de workers: T17 510 nuevas + 464 diff RafflesTable, más imports/reexport de PurchaseRows/Facts; T18 569 total (=450 nuevas +119 diff). Estimación utilizable: aproximadamente 1.543 líneas más los cambios incrementales pequeños de PurchaseRows/Facts; no sumar otra vez las 960 nuevas ni el baseline. La diferencia 464 reportadas frente a 463 contra HEAD no permite reconstruir un delta exacto sin snapshot previo. Quedan aproximadamente 1.457 líneas menos esos cambios para el techo aprobado de 3.000 de toda la iteración; editor y FAQ aún pendientes. No es garantía de cabida del editor ni razón para recortar cobertura. Medición exacta incremental pendiente del padre si conserva snapshot del inicio de bloque.

Readback completo, ASSESS candidato nuevo y plan; focales/suite/tipos/lint/formato/diff-check, build y E2E posterior a build. Registrar exitcodes y errores reales. No arrancar T20 antes de pasar este bloque. Medir diff final sin sumar dos veces movimientos. Sin aprobación nativa inventada ni trasladar declinaciones previas.

## T20 — Bloque B / Editor y ciclo de imágenes

Estado: implementación y controles locales completos; integración global pendiente T22. Writer entregó RaffleEditor/useRaffleEditor y caracterización literal 8/8, con tsc/lint/formato PASS reportados; volumen 887 líneas de diff. Padre leyó íntegros hook/editor/diff/test y confirmó API, UUID/saved, fallos parciales, orden upload→attach, cleanup de URLs y campos/fechas ISO conservados. Ante fallo de attach el archivo permanece pending y el reintento vuelve a subirlo: conducta original preservada, no corregida. Caracterización aislada con mocks no acredita lifecycle React real; E2E del editor pendiente en T22.
Responsable: un worker, sin escritores paralelos en RaffleEditor.

Extraer orquestación y manejo de imágenes/object URLs a hooks feature-owned; separar secciones formulario/media solo si hay responsabilidad clara. API raffle/onClose y export AdminRaffle compatibles con Dashboard/Overview/RafflesTable. Mantener creación draft con UUID antes de uploads, secuencia create/update/upload/attach y conservación de saved/UUID/pendientes ante fallos parciales. Conservar validación bytes/tipos/límites, imágenes existentes y nuevas, cleanup/revocación en handlers y desmontaje, orden y dependencias de efectos, campos/centavos/fechas/estado/inmutabilidad/busy/preview y errores. No convertir el flujo en transacción ni añadir rollback/retry/borrado. Caracterizar casos de fallo parcial y cleanup antes de mover; E2E obligatorio para editor real.

Superficie exclusiva concretada: dashboard/components/RaffleEditor.tsx, RaffleEditor.test.tsx y dashboard/hooks/useRaffleEditor.ts. Un hook reúne estado/save/archivos/objectURLs acoplados; sin secciones cosméticas ni hook URLs separado. No backend/storage/config/migraciones ni cambio de negocio.

## T21 — Bloque B / FAQ sin promesa de entrega

Estado: implementación y verificación focal completas, worker mvk2hk01-g-yzqt. Padre leyó diff completo: único cambio semántico FAQ; anclas/navegación intactas y Mis apartados continúa texto sin link nuevo. Prueba RED conductual exit 1 con promesa anterior; GREEN 2/2 exit 0 antes/después formato, tsc/lint/formato/diff-check exit 0 reportados. Volumen 50 líneas de diff bruto; no activa servicios ni acredita entrega. Integración global con editor pendiente T22.
Responsable: padre o worker de editor, superficies disjuntas.

Contrastar texto Catalog PublicRules con política vigente; reemplazar solo la promesa de notificaciones automáticas por información honesta de consultar Mis apartados para estado actualizado. No infraestructura/correo/jobs nuevos. Caracterizar texto y enlaces existentes, no rediseñar ni cambiar otras FAQ. Superficies Catalog.tsx y Catalog.test.tsx únicamente.

## T22 — Bloque B / Verificación y cierre

Estado: completada para las cuatro extracciones y la FAQ autorizadas. Padre revisó código/diffs/tests, controles locales y resultado global final. No se afirma aprobación nativa: el consentimiento de este candidato se declinó.

### Resultado global final

- Job4 build → suite → E2E terminó exit 0 en 3m17s, con BUILD_EXIT=0, SUITE_EXIT=0 y E2E_EXIT=0. Logs /tmp/juliorifa-editor-faq-{build,tests,e2e}.log.
- Suite completa: 235/235, cero fallos/cancelaciones/skips.
- Build PASS; advertencias use-client de dependencias conservadas.
- E2E aislado completo PASS: image failures=0, sin pageerror/hydration, overflow desktop/mobile público/cuenta/admin y logout correctos. No acredita infraestructura real, privacidad efectiva de bucket ni despliegue.
- Tipos, lint/formato de cinco archivos finales y focales 10/10 exit 0 detallados debajo. Padre formatea ODD y verifica diff-check final.
- INSPECT seleccionó fuentes nuevas y excluyó este documento de seguimiento. START del nuevo candidato 9391c678c644959535cfa5116bfa6fe8ee64c8c2b5f2c43489ade635c2e586a6 devuelve consentimiento declinado, lineage_created=false y sin mutación. 54 archivos y 7.681 líneas acumuladas de todas las iteraciones, no solo este bloque. No aprobación/receipt; ASSESS outcome declined exige autoverificación sin verifier separado, nativeRisk unassessable por untracked. No se reintenta consentimiento.

Quedan implementadas las cuatro oportunidades concretas: vista de tabla de rifas, controlador de inventario/CSV, ownership de initials y controlador del editor con manejo de imágenes/guardado parcial. FAQ corregida sin infraestructura nueva. Se conserva deliberadamente la separación de políticas de sesión header/Dashboard. No se afirma auditoría exhaustiva ni ausencia de toda futura oportunidad de extracción.
Responsable: padre.

### Continuación local de verificación

Unidad exclusiva de checks y actualización de este ODD; ninguna fuente/test modificada. Sin intervenir procesos ni ejecutar globales, sin retry ni cambio de runner. Cada comando se ejecutó en foreground con prefijo `timeout 30s` y sufijo `; result=$?; printf '\n<NAME>_EXIT=%s\n' "$result"; exit "$result"`, propagando el exit code:

- `node node_modules/typescript/bin/tsc --noEmit`: TSC_EXIT=0, sin diagnósticos.
- `node node_modules/eslint/bin/eslint.js src/modules/dashboard/components/RaffleEditor.tsx src/modules/dashboard/components/RaffleEditor.test.tsx src/modules/dashboard/hooks/useRaffleEditor.ts src/modules/raffles/components/Catalog.tsx src/modules/raffles/components/Catalog.test.tsx`: LINT_EXIT=0, sin diagnósticos.
- `node node_modules/prettier/bin/prettier.cjs --check src/modules/dashboard/components/RaffleEditor.tsx src/modules/dashboard/components/RaffleEditor.test.tsx src/modules/dashboard/hooks/useRaffleEditor.ts src/modules/raffles/components/Catalog.tsx src/modules/raffles/components/Catalog.test.tsx`: FORMAT_EXIT=0, cinco archivos conformes.
- `node --import tsx --test --test-concurrency=2 src/modules/dashboard/components/RaffleEditor.test.tsx src/modules/raffles/components/Catalog.test.tsx src/modules/dashboard/lib/raffle-editor.test.tsx src/modules/dashboard/lib/admin.test.tsx`: FOCAL_EXIT=0, 10/10 entradas PASS, cero fallos/cancelaciones/skips. La caracterización aislada del editor es una entrada del runner, no ocho entradas adicionales que sumar a este total.

Strict TDD no activado para esta unidad pasiva: sin RED/GREEN nuevos. Se conserva la evidencia RED/GREEN reportada del cambio textual T21. Mocks/hooks sustituidos no demuestran lifecycle React, infraestructura real, privacidad efectiva del bucket ni despliegue. Los controles locales no cerraron T22 por sí solos: el cierre incorpora la suite/E2E y resolución nativa final registradas arriba.

Presupuesto estimado de iteración 5: 1.543 del bloque A + 887 editor + 50 FAQ = aproximadamente 2.480 líneas, más delta incremental pequeño de imports/reexport de PurchaseRows/Facts. Dentro del presupuesto estimado autorizado de 1.800–3.000, sin medición incremental exacta ni doble suma del preludio/baseline. Preservar las limitaciones de medición de T19.

Readback invariantes del editor y FAQ, ASSESS plan nuevo candidato, focales/suite/tipos/lint/formato/build/E2E aislado y diff-check. Informar cambios reales/limitaciones y volumen. No afirmar conformidad universal por auditoría acotada ni privacidad real del bucket por mocks. Mantener no implementación de abstracción de sesión con motivo documentado; cerrar solo las extracciones autorizadas con evidencia.
