# GhostTrace

**Sigue la ruta del paquete, salto a salto, hasta el servidor.** Un matamarcianos lateral en el que el fantasma de [Un Fantasma en el Sistema](https://unfantasmaenelsistema.com) acompaña a un paquete de datos desde la red de casa hasta el centro de datos y limpia el malware que hay por el camino. Es un juego propio, pensado para jugar en la tele con un mando.

▶ **Jugar:** https://jpm70.github.io/GhostTrace/
(también desde [GhostJuegos](https://jpm70.github.io/GhostJuegos/), la colección de juegos para la tele)

## La ruta

Antes de cada salto aparece la ruta como si fuera un `traceroute`. Cada salto acaba con un jefe.

| Salto | Dónde | Jefe |
|---|---|---|
| 1 | Red de casa | Router zombi de una botnet |
| 2 | Router Wi-Fi | Intermediario (ataque MITM): solo es vulnerable cuando abre las pinzas |
| 3 | Cable submarino | Hidra DDoS: tres cabezas que disparan a la vez |
| 4 | Nube | Cifrador (ransomware): levanta muros de balas con un hueco |
| 5 | Centro de datos | Rootkit del núcleo, protegido por escudos que giran |

Por el camino aparecen spam, troyanos, gusanos, torretas de botnet, phishing que se lanza contra ti, mineros de criptomonedas, minas rootkit y ventanas de adware que escupen más spam.

Las IP del juego son de redes privadas o de documentación (RFC 1918 y RFC 5737): no son de nadie.

## Cómo se juega

- **Disparo.** Mantén el botón. En Opciones puedes activar el disparo automático, que es cómodo con el mando de la tele.
- **Arma.** Tiene 5 niveles: doble, en abanico, trasero y, en el nivel 5, misiles que persiguen.
- **Cortafuegos.** Escudo corto que se traga las balas. Cada bala tragada carga la barra morada; al llenarla ganas un escaneo. Necesita unos segundos para recargarse.
- **Escaneo.** Es la bomba: borra todas las balas y daña a todo el malware de la pantalla.
- **Objetos.** Si destruyes una formación entera, suelta un objeto: parche (P), salud (+) o escaneo (E).
- **Daño.** Si te dan, pierdes un punto de salud y un nivel de arma.
- **Continuar.** Si pierdes todas las vidas, puedes seguir en el mismo salto con los puntos a cero.
- **Dificultad.** Fácil, Normal o Difícil. Cambia la velocidad de las balas, la cadencia de los ataques y la salud.

## Controles

| Acción | Mando | Teclado | Mando de la tele |
|---|---|---|---|
| Mover | Stick (proporcional) o cruceta | Flechas o WASD | Flechas |
| Disparar | A · RB · RT | Espacio o Z | OK |
| Cortafuegos | B · LB | X | Botón verde |
| Escaneo | X · Y | C o Mayús | Botón rojo |
| Pausa | START | P o Esc | Atrás |
| Salir a GhostJuegos | SELECT | Retroceso | — |

Cualquier mando USB que funcione en GhostJuegos funciona aquí, porque usa su traductor de mandos (`/GhostJuegos/js/mando.js`).

## Técnica

- HTML, CSS y JavaScript ES5 sin dependencias, para que funcione en el navegador de las teles LG con webOS (Chrome 53).
- Lienzo pequeño de 480×270 que el navegador amplía. El pixel art y los fondos de paralaje se dibujan en código al cargar. El texto va en una segunda capa nítida.
- Lógica a 60 pasos por segundo fijos. Las oleadas salen de un generador con semilla fija, así cada salto es siempre igual.
- Música chiptune y efectos originales generados con Web Audio, sin ficheros de sonido.
- Récord, progreso y opciones en `localStorage` del navegador.
- Los personajes, los niveles, los gráficos y la música son propios. No reproduce ningún juego comercial.

Para pruebas: `?salto=1..5` empieza en ese salto, `&jefe=1` va directo al jefe y `?todo=1` abre todos los saltos.

## Licencia

MIT. © 2026 Un Fantasma en el Sistema.
