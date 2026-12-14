# Incidente: personas con dos códigos activos (cierre de la campaña 2026-17)

## Resumen
En el pico de pedidos, la base de datos compartida hizo que `POST /api/asesoras` superara los 8 s. El cliente HTTP reintentó automáticamente, y el servidor procesó las dos solicitudes. Ninguna capa garantizaba "una persona, un código", así que ambas crearon una asesora. Resultado: 61 personas con dos códigos activos (37 + 22 + 2).

## Reconstrucción (documento CC …4471, líneas 01–15)
| Hora | Qué pasa | Línea |
|---|---|---|
| 18:42:03.140 | La API recibe `7f1a`; el SELECT encuentra 0 filas. | 02–03 |
| 18:42:03.150 | El pool está en 20/20 y `7f1a` espera una conexión. | 04 |
| 18:42:11.114 | El cliente agota los 8.000 ms y reintenta solo. | 05–06 |
| 18:42:11.133 | La API recibe `8c2e`; su SELECT también encuentra 0 filas, porque `7f1a` aún no ha insertado. | 07–08 |
| 18:42:12.480 | `7f1a` inserta A-121540 y responde 201 a un cliente que ya se desconectó. | 09–11 |
| 18:42:13.902 | `8c2e` inserta A-121541; la líder solo ve este código. | 12–15 |
| 18:51:22 | La conciliación detecta los dos códigos activos. | 23 |

## Hipótesis descartadas
| Hipótesis | Evidencia | Veredicto |
|---|---|---|
| Doble clic de la líder | Línea 19: el segundo clic se ignora porque el botón está deshabilitado, y `91d0` genera un solo código (20–22). | Descartada |
| Una persona inscrita dos veces en momentos distintos | Los códigos son consecutivos (A-121540/541, A-121502/503; líneas 23–24) y los dos INSERT están a 1,4 s (09 y 12). Hubo un solo intento en la web (línea 01). | Descartada |
| El generador asignó el mismo código a dos personas | Los códigos duplicados son distintos: el problema es una persona con dos códigos, no un código con dos personas. | Descartada |
| El volumen de inscripciones saturó la API | Solo 171 solicitudes en 5 min, unas 0,6 por segundo (línea 26). La latencia sigue a los pedidos: p95 de 640 ms con unos 5.350 pedidos/h y de 9.400 ms con 58.700 pedidos/h. Las franjas no duran lo mismo, por eso comparo por hora. | Descartada: la carga viene de la base compartida |
| La lentitud por sí sola causa duplicados | `91d0` tardó 6,8 s, menos que el timeout, y no duplicó (21). La franja 16–18 tuvo p95 de 2.300 ms y 0 duplicados. Solo hay duplicados en las franjas con p95 cercano o superior a 8.000 ms. | Descartada como causa raíz: la lentitud es la condición |

## Causa raíz
**La regla "una persona (tipo y número de documento) tiene un único código" no estaba garantizada en el servidor ni en la base.** La API verificaba con un SELECT y después hacía el INSERT, en pasos separados, sin transacción ni restricción única (líneas 03, 08, 09 y 12). Cualquier segunda solicitud con el mismo documento que leyera antes del INSERT de la primera creaba otro código.

No todo reintento duplicó: solo aquellos cuyo SELECT llegó antes del INSERT de la primera solicitud (la línea 08 ocurre antes que la 09). Por eso hay menos duplicados que timeouts.

## Capas
| Capa | Falla | Papel |
|---|---|---|
| Servidor y datos | Comprobar y luego insertar, sin atomicidad ni `UNIQUE` sobre el documento | **Causa raíz** |
| Cliente | Reintento automático de un POST no idempotente tras 8 s (05–06) | Desencadenante |
| Infraestructura (base compartida) | Pool agotado en el pico de pedidos (04); p95 por encima del timeout del cliente | Condición |

Quitar solo el reintento del cliente no basta. Dos líderes, dos pestañas o un reintento manual producen la misma carrera, y solo la base puede garantizar la unicidad cuando hay concurrencia.

## Cómo lo previene este corte
| Capa | Medida | Cómo se verifica |
|---|---|---|
| Datos | Restricción `UNIQUE (tipo_documento, numero_documento)` en asesora, y el código sale de una secuencia de PostgreSQL. | Prueba de integración: dos POST simultáneos con el mismo documento dan un 201 y un 409, y queda una sola fila. |
| API | Asesora y cuenta se guardan en una sola transacción. Una violación de unicidad (`23505`) responde 409, nunca 500 ni un segundo código. | La misma prueba, más una que comprueba que si falla la cuenta no queda la asesora. |
| Cliente | Las mutaciones no se reintentan (`mutations.retry: false`) y el botón está deshabilitado mientras se envía. Si se agota el tiempo, se pide a la líder que consulte de nuevo: si la inscripción entró, la consulta le muestra el código. | Prueba de componente con MSW: tras un timeout no sale una segunda solicitud. |
| Rendimiento | Transacción corta, búsqueda por índice y pool dimensionado. Objetivo: p95 ≤ 800 ms a 20 solicitudes por segundo. | Prueba de carga documentada en el README. |

Alternativa descartada: usar `Idempotency-Key`. Haría que el reintento recibiera el mismo 201 en vez de un 409, pero sin la restricción única no protege contra dos líderes distintas. Queda como mejora.

## Otros hallazgos
- **Datos personales en los registros:** el sistema anterior escribe el documento completo (líneas 02, 03, 07, 08, 17, 18, 23, 24 y 28). Eso incumple la Ley 1581 y la sección 6. En este corte, los registros no incluyen cuerpos y el documento solo aparece con sus últimos 4 dígitos.
- **Asesora sin cuenta:** `91d0` inserta la asesora pero no registra un INSERT de cuenta (línea 20). Puede indicar inscripciones sin cuenta de comisiones o escrituras sin transacción. En este corte, la cuenta es obligatoria para una asesora nueva y se guarda en la misma transacción.
- **Trabajo para un cliente que ya se fue:** el servidor sigue procesando aunque el cliente se haya desconectado (línea 11), y ocupa una conexión del pool que nadie espera.