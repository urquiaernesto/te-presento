# 01: Inscribirse y conservar el lugar al recargar

**Qué construir:** Cada persona registra su nombre de pila, ubicación, oferta y necesidad desde el teléfono. La ronda espera a cinco participantes distintos.

**Bloqueado por:** Ninguno.

**Estado:** ready-for-agent

- [ ] Supabase conserva los cuatro campos en tablas privadas. Cada teléfono recupera su estado por una sesión privada.
- [ ] Con cuatro inscripciones, todas las sesiones siguen en espera después de una recarga.
- [ ] Un reenvío conserva la inscripción. La quinta inscripción habilita una sola selección, incluso con solicitudes simultáneas. La ronda admite un máximo de cinco personas.
