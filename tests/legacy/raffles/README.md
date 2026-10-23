# Archivo de pruebas del demo retirado

Estos módulos conservan únicamente el modelo, fixtures, inventario, persistencia
local y cálculo financiero del antiguo demo. No son servicios de producción ni
validan autorización, pagos reales, PostgreSQL o Storage privado. No activar este
demo, importar sus módulos desde `src` ni migrar/borrar datos del navegador.

`finance.ts` usa unidades monetarias históricas del demo; no reemplaza
`src/modules/dashboard/services/finance-domain.ts` ni su repositorio.
La presentación vigente tiene su prueba independiente en
`src/modules/dashboard/lib/presentation-parity.test.ts`: fixture propia en
centavos, sin imports del demo. Conserva exactamente las expectativas SSR del
gráfico, validación de imágenes y navegación del parity original.

## Ledger de assertions conservadas

| Grupo original                                                     | Destino                     | Sitios assert antes/después | Ejecuciones antes/después |
| ------------------------------------------------------------------ | --------------------------- | --------------------------- | ------------------------- |
| model: estados, liberación, pago, shuffle                          | model.test.ts               | 13 / 13                     | 13 / 13                   |
| storage: compatibilidad, seis rechazos, JSON, escrituras obsoletas | storage.test.ts             | 9 / 9                       | 14 / 14                   |
| parity: rangos, inventario, CSV, validación                        | parity.test.ts              | 16 / 16                     | 21 / 21                   |
| parity: finanzas, fechas y serie diaria                            | parity.test.ts              | 15 / 15                     | 15 / 15                   |
| parity: límites de imágenes                                        | presentation-parity.test.ts | 3 / 3                       | 3 / 3                     |
| parity: títulos SSR del gráfico                                    | presentation-parity.test.ts | 3 / 3                       | 3 / 3                     |
| parity: rutas y pestañas                                           | presentation-parity.test.ts | 5 / 5                       | 5 / 5                     |
| Total                                                              |                             | 64 / 64                     | 74 / 74                   |

Los dos bucles de seis casos ejecutan una assertion por caso. Los archivos usan
assertions de nivel superior: pasar de tres wrappers a cuatro al separar parity
no agrega cobertura conductual y no representa pruebas de navegador.

## Verificación focal

```sh
node --import tsx --test tests/legacy/raffles/model.test.ts tests/legacy/raffles/storage.test.ts tests/legacy/raffles/parity.test.ts src/modules/dashboard/lib/presentation-parity.test.ts
```

Los cinco módulos originales, sus tres tests y el hook sin consumidores
`useStore.ts` fueron retirados de `src` tras revisar los destinos y referencias.
La suite descubre estas pruebas directamente bajo `tests`: no se mantienen
wrappers duplicados en las rutas antiguas. La búsqueda textual de referencias
no prueba ausencia universal de usos dinámicos; tipos, build y pruebas de la
aplicación complementan esa comprobación.
