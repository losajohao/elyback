# ADR 0001: modelo multiinstitución

- Estado: decisión aprobada; modelo y migración en preparación.
- Alcance: pertenencia de personas a instituciones y roles dentro de cada institución.

## Contexto

ELY es un sistema de gestión escolar. Una misma persona puede participar en más de una institución, y su rol depende de la institución. El modelo debe separar la identidad de la persona de sus pertenencias institucionales.

El esquema multiinstitución está en preparación. Su migración todavía no se ha aplicado en Supabase.

## Decisión

- `User` representa a una persona. Su email es opcional, por lo que puede haber alumnos sin email.
- `Institution` representa una institución.
- `Membership` relaciona una persona con una institución. Una persona puede tener pertenencias en varias instituciones.
- `MembershipRole` registra roles de una pertenencia. Una persona puede tener varios roles en una institución.
- Los roles son `admin`, `teacher` y `student`. No existe por ahora un administrador global de ELY ni un rol global equivalente.
- Los estados permitidos para instituciones y pertenencias son `active` y `suspended`.
- Las invitaciones podrían incorporarse después.

```mermaid
erDiagram
    Institution ||--o{ Membership : "incluye"
    User ||--o{ Membership : "pertenece"
    Membership ||--o{ MembershipRole : "tiene"

    Institution {
        status active_suspended
    }
    User {
        email opcional
    }
    Membership {
        status active_suspended
    }
    MembershipRole {
        role admin_teacher_student
    }
```

## Integridad y seguridad

- Las tablas nuevas deben tener Row Level Security (RLS) activado.
- Cada tabla que pertenezca a una institución debe incluir `institutionId`.
- En esas tablas se debe declarar unicidad sobre `[institutionId, id]`. Las relaciones entre tablas institucionales deben usar claves foráneas compuestas que incluyan `institutionId`, para impedir referencias entre instituciones distintas.
- Sin políticas, RLS bloquea el acceso a esas tablas mediante la API pública de Supabase. Normalmente, RLS no limita a un backend conectado como dueño de las tablas. Por ello, el backend debe filtrar siempre cada lectura y escritura por institución; RLS no sustituye esa comprobación.
- No se puede borrar una institución ni un usuario mientras tenga pertenencias (`Restrict`). Al borrar una pertenencia, se eliminan sus filas de roles (`Cascade`).

## Consecuencias

- La autorización y las consultas de datos institucionales deben considerar la pertenencia y los roles del usuario dentro de la institución solicitada.
- El email opcional deja pendiente definir el inicio de sesión para las personas que no tienen email.
- La separación por `institutionId`, las claves compuestas y el filtrado del backend son necesarios para mantener aislados los datos de cada institución.

## Cuestiones pendientes

- Definir cómo inicia sesión una persona sin email.
- Definir quién puede crear instituciones.
- Las invitaciones no forman parte de esta decisión; podrían añadirse después.
