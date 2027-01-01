# ADR 0002: organización académica

- Estado: aprobado e implementado.
- Alcance: datos académicos por institución y consultas de profesores y alumnos.

## Modelo

- `AcademicYear` guarda un año entre 2000 y 2100, único por colegio.
- `Grade` guarda nombre y posición de orden, únicos por colegio y sin depender de un año.
- `Course` guarda un nombre único por colegio y sin depender de un año.
- `Section` relaciona un año y grado del mismo colegio con un nombre. La combinación colegio, año, grado y nombre es única.
- `TeachingAssignment` relaciona sección, curso y pertenencia docente. Se permiten varios profesores por curso y sección, pero no se repite la misma combinación.
- `Enrollment` relaciona año, sección y pertenencia de alumno. Cada alumno solo puede tener una sección por colegio y año; una clave foránea compuesta asegura que el año coincide con el de la sección.

Todas las tablas incluyen `institutionId`, RLS y claves únicas compuestas por colegio. Las relaciones académicas usan claves foráneas compuestas con `institutionId` y borrado `Restrict`. Los nombres rechazan valores vacíos o compuestos solo por espacios.

## API y permisos

Las rutas viven bajo `/institutions/:institutionId` y verifican el rol de la sesión en esa institución.

- El administrador crea y lista años, grados y cursos; crea secciones y administra sus asignaciones y matrículas.
- El profesor consulta sus asignaciones y los alumnos de secciones donde está asignado.
- El alumno consulta sus matrículas y los cursos asignados a cada sección.
- Las matrículas toman el año de la sección. El usuario o pertenencia consultados se derivan de la sesión para las rutas personales.
- IDs desconocidos o de otro colegio responden 404; el rol incorrecto responde 403. Duplicados responden 409, incluso en inserciones concurrentes.
- Solo se puede asignar una pertenencia docente activa con rol `teacher` y matricular una pertenencia activa con rol `student`.
- Las respuestas de alumnos no incluyen email ni datos de autenticación.

## Límites

Este cambio ofrece creación y consulta. No cubre edición, eliminación, cambios de sección, horarios, contenido académico, evaluaciones ni importaciones.
