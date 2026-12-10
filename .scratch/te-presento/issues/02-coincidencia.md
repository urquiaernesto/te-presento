# 02: Elegir una coincidencia útil o cerrar sin propuesta

**Qué construir:** A partir de cinco participantes de ensayo, el agente elige como máximo una pareja y explica en una frase qué oferta responde a qué necesidad.

**Bloqueado por:** Ninguno.

**Estado:** ready-for-agent

- [ ] El modelo recibe identificadores internos, ofertas y necesidades. Los campos de nombre y ubicación permanecen en Supabase.
- [ ] Con la oferta de automatizar cobros, la necesidad de dejar de perseguir facturas y tres aportes ajenos, la selección devuelve los dos participantes pertinentes.
- [ ] Compartir un tema sin una necesidad que la oferta pueda resolver produce un resultado sin coincidencia.
- [ ] El servidor distingue una selección vacía de una falla recuperable del proveedor o de una respuesta con identificadores inválidos.
