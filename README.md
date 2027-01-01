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

Las pruebas e2e solo aceptan una URL local en `TEST_DATABASE_URL` y una base distinta de `ely_db`. Usa PostgreSQL 17 local y una base llamada `ely_test`. El procedimiento repetible para crearla sin borrar `ely_db` ni el volumen está en [.env.example](.env.example).

Define `TEST_DATABASE_URL` en el proceso de Node o en un archivo `.env.test` local, ignorado por Git. Por ejemplo, el archivo debe contener una URL con esta forma y las credenciales locales de PostgreSQL:

```dotenv
TEST_DATABASE_URL="postgresql://ely_user:<contraseña-local>@localhost:5432/ely_test"
```

Después ejecuta:

```bash
npm run test:e2e -- --runInBand
```

La configuración de pruebas valida la URL antes de importar Prisma y reemplaza `DATABASE_URL` del proceso con el valor validado de `TEST_DATABASE_URL`. No uses una URL remota ni la base `ely_db`.

## Repositorio relacionado

- Frontend: `elyfront`.

## Documentación

- [Reglas del repositorio y de los agentes](AGENTS.md).
- [ADR 0001: modelo multiinstitución](docs/arquitectura/0001-multiinstitucion.md).
