# Builder Day en 45 minutos

**Objetivo.** Publicar una app móvil, probar una ronda con cinco personas y entregar el proyecto. El cronómetro empieza en el evento. Ernesto dirige la ronda y observa si las dos personas invitadas llegan a conversar.

## Reparto

| Responsable | Trabajo en paralelo | Entrega para integrar |
|---|---|---|
| Agente 1 · Supabase | Usar Supabase Database para guardar participantes, propuesta y decisiones. Implementar en el servidor el registro, la consulta del estado personal y la respuesta a la invitación. | Min 18. Una recarga conserva el lugar. La quinta inscripción habilita una sola selección. Supabase registra las respuestas de forma atómica. |
| Agente 2 · Coincidencias | Implementar la selección como una función del mismo servidor. Recibe cinco identificadores internos con ofertas y necesidades. Consulta al modelo y valida que devuelva dos participantes distintos de la ronda y un motivo concreto, o ninguna pareja. | Min 15. Función lista para que la invoque el agente 1. Al min 22 ya probó una coincidencia en un sentido, cinco personas con un tema en común y un fallo del proveedor. |
| Agente 3 · Web móvil | Construir el formulario de nombre de pila, ubicación, oferta y necesidad. Implementar espera, invitación, decisión y resultado. Empezar con respuestas de prueba según el contrato acordado. | Min 18. Flujo navegable en un teléfono. Al min 25 usa las operaciones reales y actualiza el estado cada tres segundos mientras hay algo pendiente. |
| Ernesto + agente coordinador · Integración y entrega | Ernesto hace el check-in, habilita los accesos y convoca a cinco personas para el minuto 30. El coordinador crea el proyecto web, conecta el repositorio público, configura el despliegue y reúne los tres trabajos. | Min 10. Primera URL pública abierta en un teléfono. Min 25. Versión integrada publicada. Min 45. Entrega verificada. |

## Acuerdo de los primeros cuatro minutos

Publicar una sola app web en Vercel con rutas de servidor. Supabase Database es la fuente de verdad. Solo el servidor accede a las tablas privadas y a la clave del modelo. Cada teléfono recibe una sesión privada que persiste al recargar. El servidor identifica al participante por esa sesión.

- **Registrar.** Guarda los cuatro campos y devuelve el estado propio. Un reenvío desde la misma sesión conserva la inscripción. Al completar cinco, el servidor reserva la selección para evitar propuestas duplicadas.
- **Consultar mi estado.** La pareja recibe el motivo de la propuesta. Los otros tres reciben el cierre de su participación. Solo después de dos aceptaciones el servidor devuelve a cada integrante el nombre y la ubicación de su contraparte.
- **Responder.** Cada integrante puede aceptar o declinar por separado. Un toque repetido conserva la decisión. Un rechazo cierra la ronda y una selección sin coincidencia también la cierra. Si falla el modelo, el coordinador puede reintentar la selección de esa ronda sin duplicar propuestas.

## Reloj de integración

| Minuto | Qué tiene que suceder |
|---|---|
| 0–4 | Hacer check-in. Confirmar acceso a Supabase, proveedor de IA, GitHub y Vercel. Fijar las tres operaciones y el formato de la función de coincidencias. Distribuir módulos para que cada agente edite sus propios archivos. |
| 4–18 | Los tres agentes construyen en paralelo. El coordinador publica una primera versión, verifica conectividad con Supabase y configura los secretos del servidor. Ernesto confirma quiénes probarán la demo. |
| 18–25 | Integrar selección, persistencia y web móvil. Publicar y recorrer la URL con cinco sesiones de ensayo. Inspeccionar la respuesta del servidor antes del segundo «sí» y desde una tercera sesión para comprobar quién recibe los datos. |
| 25–30 | Comprobar rechazo y ausencia de coincidencia con datos de ensayo. Si el disparo automático sigue fallando, el coordinador inicia la selección desde el servidor una vez que estén las cinco inscripciones. Preparar una ronda limpia para el público. |
| 30–38 | Compartir el enlace con las cinco personas. Cada una escribe qué ofrece y qué necesita. Si hay propuesta y ambos aceptan, observar si se encuentran y empiezan a conversar sobre esa necesidad. |
| 38–45 | Corregir solo fallas que bloqueen el recorrido o la entrega. Verificar desde otro teléfono la URL pública, el repositorio público, la conexión con Supabase y la vista previa capturada al entregar. |

**Si el reloj aprieta.** Compartir la URL directamente y conservar la consulta periódica. El QR, Realtime y el pulido visual quedan fuera del camino crítico. Si las ofertas reales no encajan, la ronda termina sin presentación y ese es el resultado de la prueba.
