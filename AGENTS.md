# AGENTS.md — ELY Backend

## 1. Propósito del proyecto

Este repositorio contiene el backend del Sistema de Gestión Escolar ELY.

El sistema permitirá gestionar:

- Usuarios y roles: administrador, profesor y alumno.
- Instituciones y pertenencias de usuarios a una o más instituciones.
- Grados y secciones.
- Cursos y asignaciones de profesores.
- Temas y materiales educativos.
- Tareas y entregas.
- Evaluaciones y calificaciones.
- Archivos y permisos.

## 2. Arquitectura

- Backend: NestJS.
- Lenguaje: TypeScript.
- Base de datos: PostgreSQL.
- ORM: Prisma.
- Arquitectura inicial: monolito modular.
- API: REST.

No implementar microservicios sin una decisión arquitectónica documentada.

## 3. Reglas de desarrollo

- Mantener código modular, limpio y reutilizable.
- Utilizar TypeScript con tipado estricto.
- Separar controladores, servicios y acceso a datos.
- Validar los datos recibidos por la API.
- Gestionar errores de manera consistente.
- No duplicar lógica de negocio.
- No introducir dependencias sin justificar su necesidad.

## 4. Base de datos

- Prisma será responsable del esquema y las migraciones.
- El acceso a datos se hace con el ORM de Prisma (`prisma.db.orm`), relaciones y `db.transaction`. Solo se permite SQL directo cuando el ORM no pueda expresar la consulta, con un comentario que explique el motivo.
- El modelo multiinstitución aprobado está documentado en [docs/arquitectura/0001-multiinstitucion.md](docs/arquitectura/0001-multiinstitucion.md).
- No modificar la base de datos manualmente para cambios estructurales.
- Toda modificación del esquema debe incluir su migración.
- Proteger las relaciones y restricciones de integridad.

## 5. Seguridad

- Implementar autenticación y autorización.
- Aplicar permisos según los roles.
- No exponer contraseñas, tokens ni información sensible.
- Validar y sanitizar las entradas.

## 6. Trabajo de los agentes

- Leer este archivo antes de modificar código.
- Revisar la documentación existente antes de implementar.
- No sobrescribir trabajo de otros agentes.
- No modificar archivos fuera del alcance de la tarea.
- Ejecutar las pruebas correspondientes.
- Documentar decisiones técnicas importantes.
- No inventar requisitos: consultar cuando falte información.

## 7. Restricciones

- No implementar funcionalidades no solicitadas.
- No eliminar código sin justificarlo.
- No realizar cambios destructivos en la base de datos sin autorización.
- No hacer commits ni push sin autorización expresa del usuario.

## 8. Calidad

- El código debe ser mantenible y testeable.
- Los nombres de variables, clases y métodos deben ser descriptivos.
- Las funcionalidades nuevas deben incluir pruebas cuando corresponda.
