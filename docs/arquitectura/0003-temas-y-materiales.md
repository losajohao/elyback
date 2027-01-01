# ADR 0003: temas y materiales educativos

- Estado: aprobado e implementado.
- Alcance: profesores publican temas y materiales en cursos asignados; alumnos matriculados los consultan.

## Modelo

`Topic` pertenece a una institución, sección y curso, guarda título, descripción opcional y posición, y registra la pertenencia docente que lo creó. El título puede repetirse.

`Material` pertenece a un tema y guarda título, texto opcional, URL opcional, posición y pertenencia docente creadora. Debe incluir texto, URL o ambos. Las URL solo usan HTTP o HTTPS. DTO y base de datos aplican el esquema y sus restricciones.

Ambas tablas tienen `institutionId`, RLS, unicidad `[institutionId, id]` y claves foráneas compuestas con ese identificador y borrado `Restrict`. Los títulos no pueden estar vacíos ni consistir solo en espacios.

## API y permisos

- El profesor puede crear y listar temas en una sección y curso solo si tiene una asignación exacta en ambos.
- El profesor puede añadir y consultar materiales de un tema solo si está asignado a su sección y curso.
- Los profesores asignados al mismo curso comparten temas y pueden añadir materiales.
- El alumno matriculado en una sección consulta sus temas y materiales. La respuesta no revela identificadores internos ni datos de profesores.
- Las rutas personales de aprendizaje requieren una sesión de alumno; las sesiones del personal reciben 403 aunque la persona tenga además el rol `student`.
- Los identificadores de otro colegio se ocultan como 404. Los textos se entregan como texto sin interpretarlos como HTML.
- No hay borradores: los temas y materiales son visibles al guardarse.

## Validación

Los DTO rechazan campos desconocidos. Los títulos admiten hasta 200 caracteres; descripción, 2000; texto, 20000; URL, 2048. Las posiciones admiten enteros entre 0 y 10000. La URL debe empezar con `http://` o `https://`.

Este alcance cubre creación y consulta; no incluye carga de archivos, edición, eliminación, comentarios ni publicación con borradores.
