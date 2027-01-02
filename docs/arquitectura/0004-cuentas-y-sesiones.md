# ADR 0004: cuentas y sesiones

- Estado: aprobado e implementado.
- Alcance: datos de sesión para el front, cambio y restablecimiento de contraseñas, cierre de sesiones y rechazo de caracteres nulos.

## Datos de sesión

`POST /auth/login/student`, `POST /auth/login/staff` y `GET /auth/me` devuelven la misma identidad, construida en un único lugar (`identityFrom`). Los campos existentes se conservan:

- El personal recibe `institutions` con `{ id, name, code, membershipId, roles }`. Solo aparecen colegios activos con pertenencia activa y los roles `admin` y `teacher`; un colegio sin ninguno de esos roles se omite. Un administrador de ELY sin colegios recibe una lista vacía.
- El alumno mantiene `institution` y añade `name`.

Esta lista sirve para mostrar pantallas; no sustituye a los guards, que comprueban permisos y vigencia de la sesión en la base en cada petición.

## Cambiar la propia contraseña

`POST /auth/password` requiere una sesión de alumno o de personal. Recibe `currentPassword` y `newPassword`.

- La contraseña nueva debe tener al menos 12 caracteres si la cuenta tiene email y 8 si no lo tiene; el máximo es 128. No se recorta ni se transforma.
- Una contraseña actual incorrecta responde 400 sin cambios, para que el front no la confunda con una sesión caducada.
- Al cambiarla se actualiza el hash y se borran las demás sesiones de la persona en la misma transacción, conservando la sesión actual. La respuesta es 204 sin cuerpo.

## Restablecer contraseñas

- `POST /institutions/:institutionId/students/:membershipId/password` lo usa el administrador del colegio. La pertenencia debe pertenecer a ese colegio y tener el rol `student`; si no, 404. La nueva contraseña admite de 8 a 128 caracteres.
- `POST /platform/staff/password` lo usa el administrador de ELY. Recibe `email` (normalizado a minúsculas) y una contraseña de 12 a 128 caracteres. Un email inexistente responde 404.

Los restablecimientos borran todas las sesiones de la persona en la misma transacción y responden 204 sin cuerpo. La contraseña se escribe y las sesiones se borran mediante una única operación compartida, usada también por el cambio propio.

## Motivo de los 409

La contraseña pertenece a la persona, no a un colegio. Restablecer la de un alumno responde 409 sin cambios si la cuenta tiene email, es administradora de ELY o tiene pertenencias en otro colegio. Así un colegio no toma el control de una cuenta que también se usa fuera de él. Restablecer personal responde 409 sin cambios si la cuenta destinataria es administradora de ELY.

## Cierre de sesiones

El cambio propio conserva el token de la sesión actual y revoca los demás. Los restablecimientos revocan todas las sesiones de la cuenta destinataria. Los guards comprueban la sesión en cada petición, por lo que revocar, suspender o retirar un rol tiene efecto inmediato.

## Rechazo de caracteres nulos

Cualquier texto con `\u0000` en el cuerpo o en la consulta responde 400 en toda la API. Un pipe global registrado antes de `ValidationPipe` recorre objetos, listas y claves; un middleware con el mismo helper cubre parámetros de consulta que el controlador no enlaza. No se usan decoradores por campo ni se elimina el carácter en silencio.