# ADR 0005: tareas, entregas y notas

- Estado: aprobado e implementado.
- Alcance: el profesor crea tareas y las califica; el alumno entrega texto o un enlace y consulta su nota.

## Reglas acordadas

- La nota es un entero de 0 a 20, igual para todos los colegios.
- Se aceptan entregas después de la fecha límite y se marcan como tardías.
- El alumno puede reemplazar su entrega hasta que tenga nota. Solo se conserva la última.
- El profesor puede corregir una nota ya puesta. La entrega no se reabre.

## Modelo

`Task` pertenece a una institución, sección y curso, y guarda título, descripción opcional, fecha límite y el profesor que la creó.

`Submission` es la entrega vigente de un alumno: una por tarea, garantizada por `[institutionId, taskId, studentMembershipId]`. Guarda texto, enlace o ambos, la fecha de entrega y, si está calificada, nota, comentario, fecha y profesor. La base comprueba el rango de la nota y que esos datos estén completos. Ser tardía no se guarda: se calcula comparando la entrega con la fecha límite.

Ambas tablas tienen RLS y claves foráneas compuestas con `institutionId`, igual que el resto.

## API y permisos

Todas las rutas empiezan por `/institutions/:institutionId`.

| Ruta | Quién | Uso |
|---|---|---|
| `POST` y `GET teaching/sections/:sectionId/courses/:courseId/tasks` | Profesor asignado | Crear y listar tareas |
| `GET teaching/tasks/:taskId/submissions` | Profesor asignado | Alumnos de la sección con su entrega o sin ella |
| `PUT teaching/submissions/:submissionId/grade` | Profesor asignado | Calificar o corregir la nota |
| `GET learning/sections/:sectionId/courses/:courseId/tasks` | Alumno matriculado | Tareas con su propia entrega |
| `PUT learning/tasks/:taskId/submission` | Alumno matriculado | Entregar o reemplazar |

Los profesores asignados al mismo curso comparten tareas y notas. Un alumno solo recibe su entrega. Los recursos ajenos responden 404. `CourseAccessRepository` comprueba la asignación y la matrícula para temas, materiales y tareas.

## Cambios simultáneos

- Al calificar se envía `submittedAt`, la fecha de la entrega que el profesor leyó. Si el alumno la cambió entretanto, responde 409 y no se guarda la nota.
- El reemplazo exige que no haya nota en la misma instrucción que actualiza la fila. Una entrega calificada responde 409.

## Fechas

`dueAt` debe incluir zona horaria y ser futura al crear la tarea. Se guarda como instante; cada navegador la muestra en su hora local.

## Fuera de alcance

Archivos adjuntos, edición o borrado de tareas, historial de entregas, promedios y escalas por colegio.
