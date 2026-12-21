# Desarrollo local

Postgres y RustFS (almacenamiento compatible con S3) en contenedores, solo en `127.0.0.1`.

## Requisitos

Docker con Compose, Bun, Node.js y las dependencias instaladas (`bun install`). Puertos libres: 3000, 55460, 55470 y 55471.

## Arranque

```sh
bun run local:setup   # contenedores, bucket privado, migraciones y usuario de prueba
bun run local:dev     # aplicación en http://localhost:3000
```

`local:setup` se puede repetir sin perder datos.

| Servicio      | Dirección                |
| ------------- | ------------------------ |
| Aplicación    | `http://localhost:3000`  |
| Postgres      | `127.0.0.1:55460`        |
| API S3        | `http://127.0.0.1:55470` |
| Consola RustFS | `http://127.0.0.1:55471` |

Las credenciales son literales y solo sirven en local (`compose.yaml`, `scripts/local.ts`).

Los comandos `local:*` imponen estos valores sobre cualquier archivo de entorno y dejan vacíos Supabase, correo, cron y los datos de pago por variables. Para ver instrucciones bancarias en un apartado, agrega un destino en Configuración. `bun run dev` **no** usa este stack: sigue tu propia configuración.

## Usuarios

- Cliente de prueba: `user@gmail.com` / `user123` (`src/modules/auth/services/seed-client.ts`).
- Administrador: regístrate en la aplicación, ejecuta `bun run local:admin tu@correo.com`, inicia sesión y activa el segundo factor (TOTP) en `/seguridad`.

## Otros comandos

| Comando                    | Efecto                                    |
| -------------------------- | ----------------------------------------- |
| `bun run local:up`         | Levanta los contenedores y crea el bucket |
| `bun run local:down`       | Los detiene y conserva los datos          |
| `bun run local:reset --yes` | **Borra** los volúmenes de este proyecto  |
| `bun run local:migrate`    | Aplica migraciones                        |
| `bun run local:seed`       | Crea el usuario de prueba                 |

## Probar el driver S3 contra Supabase

Producción conserva por defecto el driver actual (`STORAGE_DRIVER` sin definir o `supabase`). Para probar el driver S3 usa **solo un proyecto de prueba**:

| Variable               | Valor                                            |
| ---------------------- | ------------------------------------------------ |
| `STORAGE_DRIVER`       | `s3`                                             |
| `S3_ENDPOINT`          | Endpoint S3 del dashboard (Storage, ajustes S3)  |
| `S3_REGION`            | Región que muestra el dashboard                  |
| `S3_BUCKET`            | Bucket privado                                   |
| `S3_ACCESS_KEY_ID`     | Clave de acceso S3                               |
| `S3_SECRET_ACCESS_KEY` | Secreto de esa clave                             |

El endpoint tiene la forma `https://REF.storage.supabase.co/storage/v1/s3`. Las claves S3 **ignoran RLS**: solo en servidor, nunca con prefijo `VITE_`.

`local:dev` no sirve para esto porque fuerza RustFS. Define las variables en el entorno de `bun run dev`, comprobando antes que la base de datos configurada ahí también sea de prueba.

Pendiente de comprobar en Supabase: la subida envía `If-None-Match: *` para no sobrescribir, y su documentación de compatibilidad S3 no lista ese encabezado en `PutObject`. Verifica que una segunda subida con la misma clave sea rechazada.
