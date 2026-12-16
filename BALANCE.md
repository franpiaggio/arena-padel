# Cómo se calibró Arena Padel

En dificultad Normal, la CPU devolvió un **38 %** de los globos con ambos jugadores en la red y un **90 %** con ambos al fondo. Cada medición reúne 600 envíos controlados. Las cifras describen simulaciones del motor, no partidas de personas.

## Repetir las pruebas

El motor usa un paso fijo de 1/120 s. Los perfiles reaccionan con demora, se mueven en la cancha y a veces leen mal la trayectoria. Las pruebas usan semillas fijas definidas en [balance.mjs](tests/balance.mjs), [reachability.mjs](tests/reachability.mjs) y [network.mjs](tests/network.mjs). Todos los comandos se ejecutan desde la raíz del proyecto.

```sh
node tests/balance.mjs game/engine.js 300 manual
node tests/balance.mjs game/engine.js 200 assist
node tests/balance.mjs game/engine.js 160 manual power
node tests/balance.mjs game/engine.js 160 manual lob
node tests/balance.mjs game/engine.js 160 manual short
node tests/reachability.mjs game/engine.js 600
node tests/network.mjs 160
```

Este repositorio incluye el motor de la versión 8. Los datos de la versión 7 se conservan como referencia histórica.

## Partidos y alcance

Se jugaron 2.700 partidos manuales por versión, 1.800 asistidos adicionales en la versión 8 y 1.440 con estrategias especializadas. Las nueve combinaciones manuales usan 300 partidos cada una; las asistidas, 200. Todos finalizan. En v8 esto comprende 5.940 partidos offline (391.203 golpes y 62.999 puntos), más 160 partidos online simulados con latencia y cámara lenta; ambos clientes concilian todos los marcadores.

| Perfil manual | Fácil v7 → v8 | Normal v7 → v8 | Difícil v7 → v8 |
|---|---:|---:|---:|
| Nuevo | 65% → 77% | 13% → 13% | 12% → 7% |
| Intermedio | 98% → 98% | 69% → 71% | 40% → 29% |
| Experto | 100% → 100% | 97% → 96% | 70% → 64% |

La prueba de alcance incluye 600 envíos legales por formación y golpe en cada uno de los tres niveles (19.800 por versión; 39.600 totales). Se distingue el contacto físicamente posible de una devolución exitosa, que incluye errores del rival.

| CPU Normal | Devuelve v7 | Devuelve v8 | Alcance físico v8 |
|---|---:|---:|---:|
| Globo contra dos en la red | 65% | 38% | 47% |
| Globo contra dos al fondo | 78% | 90% | 100% |
| Drive suave a la esquina | 64% | 82% | 100% |
| Drive fuerte a la esquina | 55% | 64% | 95% |
| Súper a la esquina | 30% | 25% | 44% |
| Remate desde red | 59% | 60% | 96% |
| Alta cargada desde fondo | 36% | 89% | 100% |

En Normal, la política intermedia de carga prioritaria gana 81%, la variada 71%, la de globos 47% y la de cortos 43%. La carga agresiva sigue siendo favorable pero no asegura ganar; tiene coste de movimiento. La CPU cubre más atrás si se repiten globos. En Difícil la política de carga gana 36%. Los perfiles no representan tiempos de reacción medidos en humanos; queda pendiente confirmar el tacto con jugadores reales.

La energía máxima de 100 activa el aviso visual y sonoro. Un golpe especial confirmado, incluso remoto, aplica una pausa de impacto de 72 ms, velocidad de simulación reducida al 24% y recuperación progresiva durante medio segundo, sin alterar el paso fijo del motor.

## Referencias de diseño

- [Federación Internacional de Pádel, reglas](https://www.padelfip.com/wp-content/uploads/2025/12/FIP_Rules-of-Padel.pdf): saque diagonal, pique obligatorio al recibirlo, devolución, pared y límites de la pista. Se mantiene el tanteador arcade, no una simulación íntegra de competición.
- [Game Dynamics in Professional Padel](https://pmc.ncbi.nlm.nih.gov/articles/PMC11359520/): clasificación de golpear en volea, bandeja, remate, paredes, bajada y globo.
- [Premier Padel Italy Major, programa oficial](https://www.bnlitalymajorpremierpadel.com/media/File_pdf/20240617_BIMPP24_Official_Programme.pdf#page=59): utilidad táctica del rebote bajo de la bandeja y la aproximación a la red con la chiquita.
- [Nintendo, consejos para Mario Tennis Aces](https://play.nintendo.com/news-tips/tips-tricks/mario-tennis-aces-tips-tricks/): inspiración de diseño para cargas con coste de movilidad, recompensa por precisión y recursos limitados para ataques o defensa. La implementación, nombres, reglas, gráficos y audio de Arena Padel son propios.
