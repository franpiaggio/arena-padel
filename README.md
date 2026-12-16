<h1 align="center">Arena Padel</h1>

<p align="center">
  Pádel arcade en pixel art. Singles y dobles en una cancha cubierta de Chacarita.
</p>

<p align="center">
  <strong><a href="https://franpiaggio.github.io/arena-padel/">▶ Jugar en el navegador</a></strong>
  &nbsp; · &nbsp;
  <a href="https://padel-rush-arcade.fpiaggio.chatgpt.site/">Salas online</a>
  &nbsp; · &nbsp;
  <a href="BALANCE.md">Simulaciones</a>
</p>

<a href="https://franpiaggio.github.io/arena-padel/">
  <img src="docs/partido.png" width="100%" alt="Un supergolpe cruza la red en Arena Padel Dorrego con el partido 5 a 4.">
</a>

## Jugá a siete puntos

Elegí **Singles · 1 vs 1** para cubrir vos solo una cancha más angosta o **Dobles · 2 vs 2** para jugar en pareja. El saque rota entre los jugadores y se hace en diagonal. Para ganar necesitás llegar a siete con dos de ventaja.

- **Jugar vs CPU** — Arrancá con un toque. Por defecto jugás dobles en nivel Difícil. En **Ajustes** podés cambiar el formato, la dificultad y el movimiento. El navegador recuerda tu selección.
- **Copa Arena** — Ganá tres partidos seguidos en singles o dobles. La dificultad sube en cada ronda.
- **Multijugador → Misma pantalla** — En singles, J1 juega abajo y J2 arriba. En dobles pueden jugar juntos contra la CPU o enfrentarse con un compañero automático por lado.
- **Dos dispositivos** — Abrí [Salas online](https://padel-rush-arcade.fpiaggio.chatgpt.site/#multijugador), elegí **Crear sala** y seleccioná el formato. Tocá **Compartir sala** para enviar el enlace o **Copiar enlace** para pegarlo en un chat. Tu rival entra con el código ya cargado. La invitación dura cinco minutos.

## Cómo bajar la demora online

El juego intenta conectarse por **Directa** de forma predeterminada. Podés cambiarla en **Ajustes de conexión** al crear una sala o unirte. Cada navegador recuerda tu elección.

- **Directa** intenta unir a los dos navegadores por WebRTC. Conviene para jugar con amigos. Tu rival puede conocer tu dirección IP. No se pide acceso a la cámara ni al micrófono.
- **Servidor** mantiene la IP oculta para el rival. Si cualquiera de los dos elige esta opción, el juego evita iniciar la conexión directa. También se usa automáticamente cuando la red bloquea WebRTC o se corta la comunicación entre jugadores.

Junto a la energía se ve la latencia. En **Pausa** podés consultar la conexión activa. En Directa, los milisegundos miden la ida y vuelta hasta tu rival. En Servidor, miden la ida y vuelta de tu dispositivo al servidor. La entrega del golpe en la otra pantalla también depende de la red del rival.

En Directa, el motor procesa los contactos a 120 pasos por segundo aunque la pantalla dibuje a 60. El juego usa el tiempo medido para estimar dónde está el rival durante una carrera y sincronizar la pelota antes de la red. La [comparativa de latencia](BALANCE.md) detalla los límites y las pruebas.

## Tres botones

| Acción | Un jugador | J1 local | J2 local |
| :--- | :--- | :--- | :--- |
| Mover y apuntar | WASD o flechas | WASD | Flechas |
| Golpe | <kbd>Espacio</kbd> | <kbd>F</kbd> | <kbd>K</kbd> |
| Globo | <kbd>Shift</kbd> | <kbd>G</kbd> | <kbd>L</kbd> |
| Dash / Super | <kbd>Q</kbd> | <kbd>Q</kbd> | <kbd>O</kbd> |

En el celular usá la palanca y los tres botones. También podés tocar la cancha para apuntar y pegar. Activá **Asistido** para que tu jugador vaya a buscar la pelota cuando soltás la palanca.

**Apuntá al soltar Golpe.** Mientras cargás, la marca en la cancha rival te muestra dónde puede picar la pelota. Izquierda y derecha eligen el lado. Hacia la red jugás profundo y hacia tu pared de fondo jugás corto. Combiná ambas direcciones para buscar una esquina. Si soltás en neutro, el juego elige por vos.

Si el rival sube a la red, probá un globo. Si se queda atrás, un toque rápido hacia tu fondo con pelota baja hace una chiquita. Cerca de la red, cargá una pelota alta para rematar. Mientras cargás te movés más lento.

**Dash** cuesta 28 de energía y te ayuda a llegar a la pelota. Con 100, el botón cambia a **Super** y parpadea. Podés tocar hasta 430 ms antes del impacto. El botón se pone verde mientras espera el contacto. Si la pelota queda fuera de alcance, conservás la energía.

## Correrlo en tu máquina

Con Node.js 18 o superior, desde la raíz del repo, ejecutá `npm start` y abrí [127.0.0.1:8080](http://127.0.0.1:8080/). El juego usa módulos de JavaScript, Canvas 2D y Web Audio. No hace falta instalar paquetes ni compilar.

<details>
<summary><strong>Probar las salas en dos pestañas</strong></summary>

GitHub Pages sirve el juego estático. El botón de salas abre la edición con servidor. Para probar el intercambio de mensajes localmente, usá Node.js 22.13 o superior y ejecutá `npm run start:rooms` en lugar de `npm start`.

Abrí dos pestañas en la misma dirección. Creá una sala en la primera e ingresá el código en la segunda. El servidor de desarrollo escucha en la interfaz local y guarda las salas en SQLite en memoria. Al cerrarlo se borran.

</details>

<details>
<summary><strong>Motor y pruebas</strong></summary>

El [motor](game/engine.js) avanza 120 veces por segundo. La [escena](game/scene.js) dibuja la cancha y los jugadores. El [reloj de los supergolpes](game/cinematic.js) desacelera el partido sin cambiar el paso de la física.

| Comando | Qué comprueba |
| --- | --- |
| `npm test` | Controles, carga, golpes, desplazamiento, singles, dobles, cámara lenta y archivos estáticos |
| `npm run test:latency` | Demora con ambas rutas, pérdida de confirmación y caída en mitad de un golpe (Node.js 22.13+) |
| `npm run test:network` | 160 partidos por formato entre clientes simulados con latencia |
| `npm run test:rooms` | Creación, conexión, envío y cierre de una sala con SQLite |
| `npm run test:balance` | Tres perfiles de juego contra tres dificultades en dobles |
| `npm run test:singles` | La misma prueba de dificultad en singles |
| `npm run test:reach` | Alcance y devolución según el golpe y la posición rival |

Los [resultados de balance](BALANCE.md) incluyen las semillas y los comandos para repetir las tandas con los mismos parámetros.

</details>
