# Cómo se calibró Arena Padel

## Devoluciones y movimiento continuo · v12

La versión anterior medía cuánto tardaba un rival en cruzar la cancha. Un jugador podía llegar a tiempo y aun así dar tirones. Ahora también medimos cuánto cambia su velocidad entre fotogramas durante una carrera a velocidad constante, y cuánto se desplaza la pelota al recibir una devolución.

Los clientes envían la hora de simulación de cada posición. El receptor usa la separación entre las muestras originales para suavizar las llegadas irregulares, incluso con paquetes desordenados. En Directa, las posiciones salen como máximo cada 16 ms. Los golpes siguen saliendo al instante y el motor conserva 120 pasos por segundo.

En 480 carreras simuladas, los retrocesos involuntarios durante una carrera pasaron de 43 cuadros a cero. Con 40 ms de ping, variación de ±18 ms por tramo, 10 % de pérdida y 60 cuadros por segundo, el cambio medio de velocidad entre cuadros bajó de 1,954 a 0,070 m/s. En ese caso, la demora media al cruzar el centro subió de 0,5 a 2,7 ms.

### Qué pasa al devolver

Cuando la pelota va al otro lado, el juego ajusta el ritmo previsto del vuelo según la demora de ida y vuelta. La devolución real sigue resolviéndose en el dispositivo que golpea. La corrección visual residual se disipa antes de llegar a la red.

Se probaron 640 devoluciones a 60 cuadros por segundo. La tabla compara el desplazamiento de la pelota en el cuadro en que llega la devolución con el recorrido normal de un cuadro a la misma velocidad. Un valor de 1× equivale a un paso normal. Se informa el percentil 95 de 160 devoluciones por fila.

| Ping | Variación por tramo | v11 | v12 | Mayor paso en los 200 ms posteriores, v12 |
| --- | --- | ---: | ---: | ---: |
| 40 ms | 0 ms | 1,95× | 1,00× | 1,21× |
| 40 ms | ±12 ms | 2,50× | 1,00× | 1,24× |
| 80 ms | ±22 ms | 5,02× | 1,00× | 1,38× |
| 120 ms | ±32 ms | 8,22× | 1,00× | 1,81× |

Con demoras altas todavía puede verse una aceleración breve. Estas pruebas modelan la red y miden distancias dentro del juego. Para reproducirlas, descargá [la versión anterior](https://github.com/franpiaggio/arena-padel/tree/dbfb095bd4968d2eb46c51981c30920223369ada) en una carpeta vecina llamada `v11`.

```sh
node tests/jitter.mjs ../v11/game/engine.js
node tests/returns.mjs ../v11/game/engine.js
node tests/intro.mjs
```

La portada volvió a usar el dibujo original. La prueba de inicio conserva una firma de los personajes y verifica que los cuatro aparezcan en 720 cuadros de juego de fondo.

## Directa y continuidad del golpe · v11

El motor revisa los contactos entre fotogramas y envía el golpe al resolverlo. Si el rival tarda más de 8 ms en confirmar la recepción, también se envía una copia por el canal de movimiento. Las dos llevan el mismo identificador y el receptor aplica la primera una sola vez. Los mensajes atrasados ya no devuelven a un jugador a una posición anterior.

Para cada prueba de movimiento, un jugador cruza el centro de la cancha a 7 m/s. Se mide cuánto más tarde cruza en la simulación rival. Se repiten 80 carreras por escenario con variaciones de hasta 4 ms por tramo. Los valores representan el desfase del movimiento antes de dibujar la pantalla. El ping de la red se mantiene fijo.

| Ping simulado | Posiciones por segundo | Sin compensación | Con compensación |
| --- | ---: | ---: | ---: |
| 20 ms | 60 | 13,3 ms | 4,1 ms |
| 40 ms | 60 | 24,2 ms | 6,1 ms |
| 40 ms | 120 | 24,1 ms | 6,2 ms |
| 80 ms | 60 | 43,4 ms | 12,1 ms |

El movimiento se anticipa hasta 22 cm tras confirmar la dirección. La pelota recupera hasta 41,7 ms de vuelo en el campo de origen antes de llegar a la red. Las voleas muy próximas a la red y el supergolpe conservan su ritmo original.

En la prueba de congestión se simularon 110 ms para el canal ordenado y 10 ms para el rápido. Los 13 golpes llegaron una sola vez en 18 ms. Con 10 a 30 ms de tránsito simulado entre pares, la mediana de entrega fue de 20 ms y el percentil 95 de 28 ms. El resultado real depende de la red y de cada equipo.

Se completaron 1.200 partidos simulados con marcadores coincidentes, 600 por formato. Las pruebas de animación revisan la continuidad de 5.376 poses a 30, 60 y 120 Hz.

```sh
npm test
npm run test:latency
node tests/network.mjs 300 fast
node tests/network.mjs 300
```

## Respuesta online · v10

La ruta directa usa canales de datos WebRTC. El canal de golpes mantiene el orden y confirma los mensajes. El de movimiento prioriza la posición más reciente, hasta unas 60 veces por segundo. Si la pelota ya está al alcance, la entrada del jugador envía la devolución en ese instante. Si se anticipa, el motor conserva la ventana normal de contacto.

Para usar la ruta directa, los dos jugadores tienen que elegirla. Se consulta [STUN de Cloudflare](https://developers.cloudflare.com/realtime/turn/) y la sala intercambia la negociación cifrada con claves efímeras. La IP puede quedar visible para el rival. La opción Servidor de cualquiera de los jugadores evita iniciar WebRTC en ambos clientes. El servidor conserva el código de sala y el control de vencimiento en los dos modos.

### Entrega de un golpe

El banco de pruebas ejecuta dos clientes y el servidor SQLite local. Simula la red y el reloj. Cada fila de HTTP incluye 131 golpes en dos minutos con la misma secuencia de movimientos. El tiempo se mide entre el envío de un golpe y su recepción lógica por el otro cliente, antes del siguiente fotograma.

| Conexión simulada | Media anterior | Media actual | Percentil 95 anterior | Percentil 95 actual |
| --- | ---: | ---: | ---: | ---: |
| 80 ms de ida y vuelta por cliente al servidor | 158,3 ms | 114,5 ms | 217 ms | 146 ms |
| 200 ms de ida y vuelta por cliente al servidor | 404,4 ms | 253,8 ms | 551 ms | 304 ms |

En la prueba directa se fijó un tránsito de **10 a 30 ms de ida entre pares**. De 262 golpes, la mediana de entrega fue de 20 ms y el percentil 95 de 29 ms. La conexión directa solo usó HTTP para mantener la sala durante el juego, unas 0,5 consultas por segundo entre los dos participantes. La distancia y las redes reales de los jugadores pueden cambiar tanto la demora como la ruta disponible.

Se probaron cuatro cortes, dos en pleno envío y dos con pérdida de la confirmación. Los 84 golpes de esas pruebas llegaron una sola vez. También se jugaron 600 partidos con actualizaciones rápidas y 600 con latencia variable, repartidos en partes iguales entre singles y dobles. Los marcadores coincidieron.

### Reproducir las mediciones

Con Node.js 22.13 o superior, desde la raíz del repo, ejecutá las pruebas locales. Para comparar con la versión anterior, pasale a `latency.mjs` la carpeta del [código de v9](https://github.com/franpiaggio/arena-padel/tree/263543b6e6cc862b3a55f43d3017570a3ed7edc7) en lugar del punto. El período de 156 ms fija el mismo tráfico de prueba en ambas versiones. La prueba con 32 ms conserva únicamente la posición más reciente antes de enviar cada consulta HTTP.

```bash
npm test
npm run test:rooms
node tests/latency.mjs . 120 156 80,200
node tests/latency.mjs . 120 32 80,200
node tests/direct.mjs
node tests/network.mjs 300
node tests/network.mjs 300 fast
```

## Singles y dobles · v9

En **Normal**, el perfil intermedio ganó el 53 % de los puntos en singles y el 52 % en dobles. Casi la mitad de los partidos se definieron por la diferencia mínima de dos puntos. La cancha individual mide 7,2 × 20 en el motor y la de dobles 10 × 20. La anchura elegida permite cubrir los laterales en solitario y mantiene el valor de abrir ángulos.

### Dificultad

Porcentaje de victorias del jugador simulado con movimiento manual y golpes variados. Cada celda reúne 300 partidos a siete puntos con dos de ventaja.

| Formato | Perfil | Fácil | Normal | Difícil |
| --- | --- | ---: | ---: | ---: |
| Singles | Nuevo | **58 %** | 6 % | 0 % |
| Singles | Intermedio | 99 % | **59 %** | 6 % |
| Singles | Experto | 100 % | 100 % | **47 %** |
| Dobles | Nuevo | **76 %** | 12 % | 10 % |
| Dobles | Intermedio | 99 % | **57 %** | 28 % |
| Dobles | Experto | 100 % | 95 % | **51 %** |

En Normal, los intercambios del perfil intermedio duraron en promedio 5,43 golpes en singles y 7,11 en dobles. El 47 % y el 48 % de los partidos terminaron por dos puntos, respectivamente. Con movimiento asistido, ese mismo perfil ganó el 59 % de los partidos en ambos formatos.

**El salto a Difícil es pronunciado en singles.** Un intermedio ganó apenas el 6 % y un experto el 47 %. El perfil experto detecta más pelotas, reacciona antes y elige mejor los espacios. Para empezar, conviene elegir Fácil. Los resultados describen a estos perfiles simulados y todavía falta medir cómo juegan personas en pantallas táctiles.

### Cuándo conviene tirar un globo

Cada valor mide cuántas veces la CPU en Normal devolvió el envío en 600 intentos desde posiciones prefijadas. En dobles, los dos defensores ocupan la zona indicada.

| Golpe | Singles | Dobles |
| --- | ---: | ---: |
| Globo con la defensa en la red | 8 % | 51 % |
| Globo con la defensa al fondo | 83 % | 91 % |
| Drive suave a la esquina | 73 % | 83 % |
| Drive fuerte a la esquina | 60 % | 63 % |
| Drive fuerte al centro | 58 % | 70 % |
| Remate desde la red | 70 % | 66 % |
| Súper a la esquina | 17 % | 32 % |

En singles, un rival que sube deja el fondo muy expuesto. Repetir el globo en cualquier situación pierde eficacia porque la CPU ajusta su posición. También se corrigió un caso en el que la CPU seguía esperando una volea después de que la pelota la había sobrepasado.

### Estrategias del perfil intermedio en Normal

| Estrategia | Victorias en singles | Victorias en dobles |
| --- | ---: | ---: |
| Variar según la jugada | 59 % | 57 % |
| Priorizar la carga | 72 % | 67 % |
| Sin apuntar a los costados | 42 % | 52 % |
| Buscar profundidad | 49 % | 49 % |
| Buscar el corto | 31 % | 43 % |
| Repetir globos | 29 % | 39 % |

Cada variante especial usa 180 partidos por celda. Priorizar la carga sigue siendo la estrategia más fuerte de las evaluadas. Al cargar se pierde movilidad. Las estrategias también cambian el uso de energía y la selección de golpes, por lo que las diferencias no se pueden atribuir solamente al apuntado.

### Reproducir la tanda

Se completaron **19.960 partidos** con semillas fijas. Se reutilizan semillas para comparar variantes. El reloj de la física avanza a 120 pasos por segundo.

- **18.360 contra la CPU** sumaron 187.892 puntos y 1.102.757 golpes. Se probaron ambos formatos, tres dificultades, movimiento manual y asistido, cinco estrategias especializadas y una prueba adicional de anticipación al saque.
- **1.000 de singles en la misma pantalla** enfrentaron dos perfiles equivalentes. Quien sacó primero ganó 514. En 432 partidos la diferencia final fue de dos puntos.
- **600 de red**, 300 por formato con latencia simulada, terminaron con los marcadores de los dos clientes sincronizados.
- Por separado se probaron **37.800 envíos** de alcance y devolución. Estas jugadas aisladas quedan fuera del total de partidos.

Ejecutá estos comandos desde la raíz del proyecto con Node.js y Bash.

```bash
for mode in singles doubles; do
  node tests/balance.mjs game/engine.js 300 manual mix "$mode"
  node tests/balance.mjs game/engine.js 300 assist mix "$mode"
  node tests/balance.mjs game/engine.js 120 manual mix "$mode" serveAware
  for policy in neutral lob short deep power; do
    node tests/balance.mjs game/engine.js 180 manual "$policy" "$mode"
  done
  node tests/reachability.mjs game/engine.js 600 "$mode"
done
node tests/singles.mjs 1000
node tests/network.mjs 300
node tests/placement.mjs
```

## Referencias de diseño

- [Federación Internacional de Pádel, reglas](https://www.padelfip.com/wp-content/uploads/2025/12/FIP_Rules-of-Padel.pdf): saque diagonal, pique obligatorio al recibirlo, devolución, pared y límites de la pista. Se mantiene el tanteador arcade, no una simulación íntegra de competición.
- [Game Dynamics in Professional Padel](https://pmc.ncbi.nlm.nih.gov/articles/PMC11359520/): clasificación de golpear en volea, bandeja, remate, paredes, bajada y globo.
- [Premier Padel Italy Major, programa oficial](https://www.bnlitalymajorpremierpadel.com/media/File_pdf/20240617_BIMPP24_Official_Programme.pdf#page=59): utilidad táctica del rebote bajo de la bandeja y la aproximación a la red con la chiquita.
- [Nintendo, consejos para Mario Tennis Aces](https://play.nintendo.com/news-tips/tips-tricks/mario-tennis-aces-tips-tricks/): inspiración de diseño para cargas con coste de movilidad, recompensa por precisión y recursos limitados para ataques o defensa. La implementación, nombres, reglas, gráficos y audio de Arena Padel son propios.

## Historial de dobles · v7 y v8

Estos datos corresponden al [motor anterior](https://github.com/franpiaggio/arena-padel/tree/46c65171d9ac691cfd7a239b10300b5d8410e243).

Se jugaron 2.700 partidos manuales por versión, 1.800 asistidos adicionales en la versión 8 y 1.440 con estrategias especializadas. Las nueve combinaciones manuales usan 300 partidos cada una y las asistidas, 200. Todos finalizan. En v8 esto comprende 5.940 partidos offline (391.203 golpes y 62.999 puntos), más 160 partidos online simulados con latencia y cámara lenta. Ambos clientes coinciden en todos los marcadores.

| Perfil manual | Fácil v7 → v8 | Normal v7 → v8 | Difícil v7 → v8 |
|---|---:|---:|---:|
| Nuevo | 65% → 77% | 13% → 13% | 12% → 7% |
| Intermedio | 98% → 98% | 69% → 71% | 40% → 29% |
| Experto | 100% → 100% | 97% → 96% | 70% → 64% |

La prueba de alcance incluye 600 envíos legales por formación y golpe en cada uno de los tres niveles (19.800 por versión. 39.600 totales). Se distingue el contacto físicamente posible de una devolución exitosa, que incluye errores del rival.

| CPU Normal | Devuelve v7 | Devuelve v8 | Alcance físico v8 |
|---|---:|---:|---:|
| Globo contra dos en la red | 65% | 38% | 47% |
| Globo contra dos al fondo | 78% | 90% | 100% |
| Drive suave a la esquina | 64% | 82% | 100% |
| Drive fuerte a la esquina | 55% | 64% | 95% |
| Súper a la esquina | 30% | 25% | 44% |
| Remate desde red | 59% | 60% | 96% |
| Alta cargada desde fondo | 36% | 89% | 100% |

En Normal, la política intermedia de carga prioritaria gana 81%, la variada 71%, la de globos 47% y la de cortos 43%. La carga agresiva sigue siendo favorable pero no asegura ganar y reduce la movilidad. La CPU cubre más atrás si se repiten globos. En Difícil la política de carga gana 36%. Los perfiles no representan tiempos de reacción medidos en humanos. Queda pendiente confirmar el tacto con jugadores reales.

La energía máxima de 100 activa el aviso visual y sonoro. Un golpe especial confirmado, incluso remoto, aplica una pausa de impacto de 72 ms, velocidad de simulación reducida al 24% y recuperación progresiva durante medio segundo, sin alterar el paso fijo del motor.
