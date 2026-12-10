# 04: Conectar la quinta inscripción con una única presentación en Vercel

**Qué construir:** La URL pública ejecuta el recorrido completo con el modelo real y Supabase conectado.

**Bloqueado por:** 01, 02 y 03.

**Estado:** ready-for-agent

- [ ] Con cinco sesiones independientes y una ronda limpia, la quinta inscripción dispara la selección. Mientras se espera, cada teléfono consulta su estado cada tres segundos.
- [ ] Ante una coincidencia se invita solo a la pareja. Ante una selección vacía la ronda cierra para los cinco.
- [ ] Al reintentar tras un fallo se conservan las inscripciones y se publica como máximo una propuesta.
- [ ] Desde la URL publicada, verificar las respuestas de red con un sí, dos sí y un rechazo. Los secretos del proveedor y de Supabase quedan en el servidor.
