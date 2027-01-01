# ADR 0001: modelo multiinstitución

- Estado: aprobado e implementado.
- Alcance: identidad de personas, instituciones y pertenencias con roles por institución.

## Contexto

ELY es un sistema de gestión escolar. Una persona puede participar en varias instituciones y su rol depende de cada pertenencia. El modelo separa la identidad global de sus datos dentro de una institución.

## Decisión

- `User` representa a una persona y puede tener email opcional.
- `Institution` representa un colegio.
- `Membership` relaciona una persona con un colegio; `MembershipRole` registra sus roles `admin`, `teacher` y `student`.
- `users.is_platform_admin` identifica a los administradores globales de ELY. El comando `platform:admin:create` crea el primer administrador; este crea los colegios.
- Los alumnos inician sesión con código del colegio, usuario y contraseña. El personal inicia sesión con email y contraseña.
- Instituciones y pertenencias pueden estar `active` o `suspended`.
- Las invitaciones quedan fuera de este ADR.

```mermaid
erDiagram
    Institution ||--o{ Membership : incluye
    User ||--o{ Membership : pertenece
    Membership ||--o{ MembershipRole : tiene
    Institution { status active_suspended }
    User { email opcional }
    Membership { status active_suspended }
    MembershipRole { role admin_teacher_student }
```

## Integridad y seguridad

- Las tablas institucionales incluyen `institutionId`; sus claves foráneas compuestas incluyen ese identificador para impedir referencias entre colegios.
- Las tablas nuevas activan Row Level Security (RLS). El backend también filtra cada consulta por institución porque RLS no sustituye la autorización de la aplicación.
- Instituciones y usuarios no se eliminan mientras existan pertenencias. Los roles se eliminan junto con su pertenencia.
- La migración multiinstitución está implementada mediante Prisma.

## Consecuencias

La autenticación y la autorización consideran la identidad y el rol de la persona en el colegio solicitado. Los detalles de organización académica están documentados en [ADR 0002](0002-organizacion-academica.md).
