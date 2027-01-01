# ELY Backend

## Descripción

Backend del Sistema de Gestión Escolar ELY. La aplicación NestJS está inicializada. El modelo multiinstitución está en preparación y su migración todavía no se ha aplicado en Supabase.

## Alcance previsto

El producto prevé gestionar usuarios y roles, instituciones y pertenencias, grados y secciones, cursos y asignaciones de profesores, temas y materiales, tareas y entregas, evaluaciones y calificaciones, archivos y permisos. Estas áreas describen el alcance del sistema; no implican que sus funcionalidades ya estén implementadas.

## Tecnologías y arquitectura

- NestJS y TypeScript.
- PostgreSQL y Prisma ORM.
- Monolito modular con API REST.

Una persona puede pertenecer a varias instituciones y tener varios roles en cada una. El modelo aprobado y sus consecuencias están descritos en [la decisión de arquitectura multiinstitución](docs/arquitectura/0001-multiinstitucion.md).

## Requisitos

- Node.js 24.11.0, según `.node-version`. `package.json` admite Node `>=24.11.0 <25` o `>=26.0.0`.
- npm.
- PostgreSQL 17 local para ejecutar las pruebas e2e.

## Instalación y comandos

Instala las dependencias:

```bash
npm install
```

Los comandos disponibles están declarados en `package.json`:

```bash
npm run start       # iniciar la aplicación
npm run start:dev   # iniciar en modo watch
npm run build       # compilar
npm run lint        # revisar lint sin aplicar cambios
npm test -- --runInBand
```

## Pruebas e2e locales

Las pruebas e2e usan PostgreSQL 17 local y la base `ely_test`. El procedimiento para crearla si falta, sin borrar `ely_db` ni el volumen, está en [.env.example](.env.example). Puedes iniciar el servicio local con `docker compose up -d postgres`.

Define `TEST_DATABASE_URL` en el proceso de Node o en un archivo `.env.test` local, ignorado por Git. Por ejemplo, el archivo debe contener una URL con esta forma y las credenciales locales de PostgreSQL:

```dotenv
TEST_DATABASE_URL="postgresql://ely_user:<contraseña-local>@localhost:5432/ely_test"
```

`npm run db:test:prepare` valida que `TEST_DATABASE_URL` use un host local y apunte exactamente a `ely_test`, comprueba que la base existe y aplica las migraciones pendientes con Prisma. El script toma la URL del proceso o de `.env.test`, configura Prisma para leer solo `.env.test` y no lee `.env`. No crea, borra ni recrea bases.

El comando e2e siempre ejecuta esa preparación antes de Jest. Puedes repetirlo: si no hay migraciones pendientes, no cambia el esquema, el historial ni los archivos del repositorio. Si la preparación falla, Jest no se ejecuta.

Ejecuta:

```bash
npm run test:e2e -- --runInBand
```

La validación ocurre antes de invocar Prisma o abrir una conexión. Solo se admite un host local y la base `ely_test`; nunca se usa una URL remota ni `ely_db`.

## Repositorio relacionado

- Frontend: `elyfront`.

## Documentación

- [Reglas del repositorio y de los agentes](AGENTS.md).
- [ADR 0001: modelo multiinstitución](docs/arquitectura/0001-multiinstitucion.md).
