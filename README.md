<h1 align="center">Arena Padel</h1>

<p align="center">
  Pádel de dobles en pixel art, en una cancha cubierta de Chacarita.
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

## Un partido en siete puntos

El saque rota entre los cuatro. Gana la primera pareja que llega a siete con dos de ventaja. Si van 6 a 6, el partido sigue.

- **Un jugador** — Tu compañero cubre la otra mitad de la cancha. Elegí un rival o jugá las tres rondas de la Copa Arena.
- **Misma pantalla** — Jueguen juntos contra la CPU o enfréntense con un compañero automático por lado.
- **Dos dispositivos** — Abrí [Salas online](https://padel-rush-arcade.fpiaggio.chatgpt.site/), elegí **Multijugador → Crear sala** y compartí el enlace con tu rival. La invitación dura cinco minutos.

## Tres botones

| Acción | Un jugador | J1 local | J2 local |
| :--- | :--- | :--- | :--- |
| Mover y apuntar | WASD o flechas | WASD | Flechas |
| Golpe | <kbd>Espacio</kbd> | <kbd>F</kbd> | <kbd>K</kbd> |
| Globo | <kbd>Shift</kbd> | <kbd>G</kbd> | <kbd>L</kbd> |
| Turbo | <kbd>Q</kbd> | <kbd>Q</kbd> | <kbd>O</kbd> |

En el celular usá la palanca y los tres botones. También podés tocar la cancha para apuntar y pegar. Activá **Asistido** para que tu jugador vaya a buscar la pelota cuando soltás la palanca.

**Si los dos rivales suben a la red**, tirales un globo. Si se quedan atrás, apuntá hacia la red y soltá rápido una pelota baja para jugar una chiquita. Con una pelota alta cerca de la red, mantené **Golpe** y soltá para rematar. Mientras cargás te movés más lento.

**Turbo** te permite gastar 28 de energía para llegar a una pelota difícil. Si guardás 100, el botón empieza a brillar. Tocá **Super** con la pelota a tu alcance para soltar el golpe especial.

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
| `npm test` | Controles, carga, golpes, desplazamiento, dobles, cámara lenta y archivos estáticos |
| `npm run test:network` | 160 partidos entre clientes simulados con latencia |
| `npm run test:rooms` | Creación, conexión, envío y cierre de una sala con SQLite |
| `npm run test:balance` | Tres perfiles de juego contra tres dificultades |
| `npm run test:reach` | Alcance y devolución según el golpe y la posición rival |

Los [resultados de balance](BALANCE.md) incluyen las semillas y los comandos para repetir las tandas con los mismos parámetros.

</details>
