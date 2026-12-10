# Builder Day San Salvador · Presentaciones en el salón

## Problema

Estoy en Builder Day y tengo una necesidad concreta. Puede que alguien en la misma sala sepa ayudarme, pero es difícil descubrir quién si usamos palabras distintas. Antes de compartir mi nombre y dónde estoy, quiero entender por qué valdría la pena hablar y decidir si me interesa.

## Solución

Cinco personas abren el mismo enlace en sus teléfonos y cada una escribe qué ofrece y qué necesita. Cuando llegan las cinco inscripciones, un agente de IA busca la coincidencia más clara entre dos personas. Basta con que la oferta de una pueda resolver una necesidad concreta de la otra. Por ejemplo, «automatizo cobros para pymes» puede ayudar a quien dice «pierdo los viernes persiguiendo facturas».

Si encuentra una coincidencia, el agente propone una sola pareja y explica en una frase por qué tendría sentido conversar. Cada integrante responde por separado. Con dos aceptaciones se concreta la presentación y cada persona descubre el nombre de pila y la ubicación de la otra. Un rechazo o la ausencia de una coincidencia cierran la ronda.

## Historias de usuario

1. Como asistente, quiero entrar desde un enlace en mi teléfono para participar mientras sigo en el salón.
2. Como participante, quiero describir mi oferta y mi necesidad con mis propias palabras para que alguien pueda reconocer una oportunidad concreta.
3. Como participante, quiero indicar mi nombre de pila y dónde encontrarme para que la persona que acepte conocerme pueda acercarse.
4. Como participante, quiero recuperar mi inscripción al recargar la página para conservar mi lugar entre los cinco.
5. Como participante, quiero saber que la ronda espera las demás inscripciones para entender qué sucede después de enviar mis datos.
6. Como persona que busca ayuda, quiero que el agente reconozca una oferta relevante aunque use otro vocabulario, para descubrir a alguien que pueda resolver mi problema.
7. Como persona que ofrece ayuda, quiero conocer la necesidad que motivó la invitación para decidir si puedo aportar algo.
8. Como persona invitada, quiero aceptar o declinar en mi teléfono para decidir por mi cuenta si participo en la presentación.
9. Como persona que ya aceptó, quiero ver que la respuesta de la otra persona sigue pendiente para saber cuándo podré acercarme.
10. Como participante, quiero que mi nombre y ubicación solo se compartan con mi contraparte después de dos aceptaciones para controlar quién puede encontrarme.
11. Como persona presentada, quiero ver el nombre de pila y la ubicación de mi contraparte para empezar la conversación en persona.
12. Como participante que declina, quiero que mi decisión cierre la ronda para dar por terminada la invitación.
13. Como participante que no recibió una propuesta, quiero ver que mi participación terminó para poder volver al encuentro.
14. Como organizador, quiero que una ronda pueda cerrar sin presentación cuando nadie ofrece lo que otra persona necesita, para que la propuesta sea creíble.
15. Como organizador, quiero poder reintentar una selección interrumpida para que las cinco personas conserven sus inscripciones y reciban un único resultado.

## Decisiones de implementación

- **Vercel y Supabase.** Vercel aloja la web móvil y sus operaciones de servidor. Supabase Database conserva las inscripciones, el estado de la ronda, la propuesta y las decisiones. Las tablas son privadas. Las credenciales privilegiadas de Supabase y del proveedor de IA se configuran como secretos de servidor en Vercel.
- **Registrar.** El servidor asocia los cuatro campos a una sesión privada que persiste al recargar. Reenviar el formulario desde la misma sesión conserva una sola inscripción. La ronda admite cinco participantes. Al llegar la quinta inscripción, el servidor reserva una sola selección, incluso si llegan solicitudes simultáneas.
- **Elegir la coincidencia.** El agente recibe identificadores internos, ofertas y necesidades. Los campos de nombre y ubicación quedan en Supabase. El servidor admite una propuesta con dos identificadores distintos de esa ronda y una explicación concreta, o un resultado sin coincidencia. Un fallo del proveedor o una respuesta inválida deja la selección disponible para un reintento controlado.
- **Consultar mi estado.** El servidor identifica a la persona por su sesión. El teléfono consulta cada tres segundos mientras espera. Solo los dos invitados reciben el motivo de la propuesta. Los otros tres reciben el cierre. Antes de la aceptación mutua, la respuesta del servidor omite el nombre y la ubicación de la contraparte.
- **Responder.** Cada invitado puede registrar su propia decisión una vez. Supabase guarda la decisión y la transición de estado de forma atómica. Repetir un toque conserva el resultado. Dos aceptaciones habilitan la presentación solo para la pareja. Un rechazo cierra la ronda sin buscar reemplazo.

## Pruebas de aceptación

El punto de prueba acordado es **la URL publicada en Vercel con cinco sesiones independientes, conectada a Supabase**. Se verifica el comportamiento de la web móvil, del servidor y de la selección de IA a través de lo que ve y recibe cada participante. Para comprobar privacidad se inspeccionan también las respuestas de red. El proyecto parte de documentación y carece de pruebas previas que reutilizar. Cada escenario usa una ronda de ensayo limpia.

| Escenario | Resultado observable |
|---|---|
| Cuatro inscripciones y una recarga | Los cuatro siguen en espera. La recarga conserva el estado de la persona y su lugar. |
| Quinta inscripción con la oferta de automatizar cobros, la necesidad de dejar de perseguir facturas y tres aportes sin relación | Se invita solo a las dos personas pertinentes. Ambas reciben una frase que vincula la oferta con la necesidad. Los otros tres ven el cierre. |
| Cinco personas mencionan el mismo sector y ninguna ofrece ayuda para una necesidad declarada | La ronda cierra sin invitaciones. |
| Solo la primera persona acepta | Su teléfono queda en espera. Las respuestas de red de los cinco teléfonos siguen sin incluir el nombre ni la ubicación de una contraparte. |
| La segunda persona acepta | Cada integrante recibe el nombre y la ubicación de la otra persona. Los otros tres conservan el cierre, incluso tras recargar. |
| Una persona declina mientras la otra acepta | La ronda cierra sin revelar identidades ni proponer otra pareja. |
| Se reenvía la quinta inscripción o se toca dos veces el botón de aceptar | Se conserva una sola pareja. Dos toques de la misma persona cuentan como una aceptación. |
| El proveedor de IA falla y el coordinador reintenta | Las inscripciones se conservan. El error queda distinguido de una ronda sin coincidencia. El reintento puede completar una sola selección. |

**Éxito en el salón.** Después del ensayo técnico, cinco personas prueban una ronda limpia con sus propias ofertas y necesidades. Ernesto observa si las dos personas invitadas aceptan, se encuentran y empiezan a hablar de la necesidad que motivó la presentación. Una ronda sin coincidencia es un resultado válido del producto. La conversación real es la señal de valor buscada.

## Fuera de alcance

La demo cubre una ronda de cinco personas y como máximo una presentación. Quedan fuera las parejas de reemplazo, múltiples salas, un directorio de asistentes, el intercambio de teléfonos o correos, los códigos QR y las notificaciones con Supabase Realtime.

## Notas para la entrega

Ernesto dirige el reto individual. Durante el evento, tres agentes de implementación trabajan en paralelo sobre Supabase, la selección de coincidencias y la web móvil. El coordinador integra y publica en Vercel. La meta es abrir la primera URL al minuto 10, publicar el recorrido integrado al 25, probar con los asistentes entre el 30 y el 38 y entregar al 45. La entrega requiere check-in, app publicada, repositorio público en GitHub y Supabase conectado. El coordinador verifica también la vista previa capturada.
