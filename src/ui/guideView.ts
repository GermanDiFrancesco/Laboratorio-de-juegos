type GuideSectionId = 'start' | 'recipes' | 'tips';

interface GuideSection {
  id: GuideSectionId;
  label: string;
  html: string;
}

function blk(cat: string, text: string, indent = 0): string {
  return `<div class="gblk gblk-${cat}" style="margin-left:${indent * 18}px">${text}</div>`;
}

function stack(...blocks: string[]): string {
  return `<div class="gblk-stack">${blocks.join('')}</div>`;
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'start',
    label: '🚀 Cómo empezar',
    html: `
      <h2>Cómo funciona Laboratorio de Juegos</h2>
      <p>Acá hacés juegos pixel-art súper rápidos: cuando tocás <strong>▶ Jugar</strong>, todos tus bloques se convierten de una vez en código nativo del motor.</p>

      <div class="guide-grid">
        <div class="guide-card">
          <h3>📦 Objetos y copias</h3>
          <p>En la lista de la izquierda creás <strong>tipos de objeto</strong> (por ejemplo <em>Jugador</em>, <em>Moneda</em>, <em>Piso</em>). Dibujás y programás la <em>Moneda</em> <strong>una sola vez</strong> y después la colocás muchas veces en la escena: ¡todas comparten los mismos bloques!</p>
        </div>
        <div class="guide-card">
          <h3>🗺️ Escena</h3>
          <p>Elegí un objeto a la izquierda y tocá el mapa para colocarlo. Podés activar el imán (<code>8px</code> o <code>16px</code>) para alinear paredes y pisos, crear varias escenas/niveles o importar una foto pixelada como fondo.</p>
        </div>
        <div class="guide-card">
          <h3>🎨 Dibujo</h3>
          <p>Editor pixel-art de <code>16×16</code>, <code>32×32</code> o <code>64×64</code> con paleta de 32 colores, balde para rellenar y botón <strong>Espejo</strong> para dibujar personajes simétricos en la mitad de tiempo.</p>
        </div>
        <div class="guide-card">
          <h3>🧩 Código y Comportamientos</h3>
          <p>En el panel izquierdo elegís si un objeto <strong>Es solido</strong> (bloquea el paso) o si ya trae un movimiento listo: <strong>salta y cae</strong> (plataformero) o <strong>4 direcciones</strong> (vista desde arriba).</p>
        </div>
        <div class="guide-card">
          <h3>🔊 Sonidos</h3>
          <p>Creá efectos retro al instante con botones (<em>Moneda, Salto, Disparo, Explosión</em>) o marcá <strong>Repetir en bucle</strong> en una melodía para usarla de música de fondo.</p>
        </div>
        <div class="guide-card">
          <h3>⚙ Ajustes y Controles</h3>
          <p>Desde ⚙ elegís la resolución (<code>160×120</code>, <code>320×240</code> o <code>640×480</code>) y qué botones aparecen en la tablet al jugar: cruceta + A/B, 2 flechas o solo tocar.</p>
        </div>
      </div>
    `,
  },
  {
    id: 'recipes',
    label: '🧪 Recetas prácticas',
    html: `
      <h2>Recetas listas para copiar en tus juegos</h2>
      <p>Cada tarjeta muestra en qué objeto poner los bloques y cómo encastrarlos usando los colores reales del editor.</p>

      <div class="recipes-list">
        <article class="recipe-card">
          <div class="recipe-head">
            <h3>1. Juntar monedas y ver puntos en pantalla</h3>
            <span class="recipe-where">En el objeto: Moneda</span>
          </div>
          <p>Creá una variable global llamada <code>Puntos</code> (en <strong>Variables</strong>) y activá su casilla en <strong>📊 Variables</strong>.</p>
          ${stack(
            blk('events', '💥 al chocar con [Jugador]'),
            blk('variables', 'cambiar [Puntos] en (1)'),
            blk('sound', '🔊 tocar sonido [Moneda]'),
            blk('objects', 'eliminar este objeto'),
          )}
        </article>

        <article class="recipe-card">
          <div class="recipe-head">
            <h3>2. Enemigo que te persigue</h3>
            <span class="recipe-where">En el objeto: Enemigo</span>
          </div>
          <p>Ideal para juegos top-down o fantasmas de laberinto. Usá números chicos como <code>0.7</code> o <code>1</code> en cada cuadro.</p>
          ${stack(
            blk('events', '⏱️ en cada cuadro'),
            blk('motion', 'acercarse (0.8) píxeles hacia [Héroe]'),
          )}
          ${stack(
            blk('events', '💥 al chocar con [Héroe]'),
            blk('sound', '🔊 tocar sonido [Golpe]'),
            blk('control', 'reiniciar esta escena'),
          )}
        </article>

        <article class="recipe-card">
          <div class="recipe-head">
            <h3>3. Disparar proyectiles con el botón A</h3>
            <span class="recipe-where">En Héroe y en Disparo</span>
          </div>
          <p>El Héroe crea un <em>Disparo</em> en su posición; el Disparo arranca con velocidad y se borra al tocar el borde.</p>
          ${stack(
            blk('events', '🎮 al presionar [Botón A] &nbsp;(en Héroe)'),
            blk('objects', 'crear [Disparo] en x: (posición x) y: (posición y)'),
            blk('sound', '🔊 tocar sonido [Disparo]'),
          )}
          ${stack(
            blk('events', '🏁 al iniciar el juego &nbsp;(en Disparo)'),
            blk('motion', 'fijar velocidad x: (220) y: (0)'),
          )}
          ${stack(
            blk('events', '⏱️ en cada cuadro &nbsp;(en Disparo)'),
            blk('control', 'si &lt;¿tocando a [un borde]?&gt; entonces'),
            blk('objects', 'eliminar este objeto', 1),
          )}
        </article>

        <article class="recipe-card">
          <div class="recipe-head">
            <h3>4. Puerta cerrada con llave</h3>
            <span class="recipe-where">En Llave y en Puerta (Es solido ☑)</span>
          </div>
          <p>Como un objeto <strong>sólido</strong> frena al jugador antes de superponerse, en la Puerta comprobamos si el Héroe está cerca (<code>distancia &lt; 22</code>).</p>
          ${stack(
            blk('events', '💥 al chocar con [Héroe] &nbsp;(en Llave)'),
            blk('variables', 'fijar [Llave] a (1)'),
            blk('objects', 'eliminar este objeto'),
          )}
          ${stack(
            blk('events', '⏱️ en cada cuadro &nbsp;(en Puerta)'),
            blk('control', 'si &lt;(distancia a [Héroe]) &lt; (22)&gt; entonces'),
            blk('control', 'si &lt;([Llave]) = (1)&gt; entonces', 1),
            blk('objects', 'eliminar este objeto', 2),
            blk('control', 'si no', 1),
            blk('looks', 'decir ("¡Buscá la llave!") por (0.8) seg', 2),
          )}
        </article>

        <article class="recipe-card">
          <div class="recipe-head">
            <h3>5. Pasar de nivel o ganar</h3>
            <span class="recipe-where">En el objeto: Meta / Escalera</span>
          </div>
          ${stack(
            blk('events', '💥 al chocar con [Jugador]'),
            blk('sound', '🔊 tocar sonido [Victoria]'),
            blk('looks', 'decir ("¡Nivel superado!") por (1) seg'),
            blk('control', 'esperar (0.7) segundos'),
            blk('control', 'ir a escena [Nivel 2]'),
          )}
        </article>

        <article class="recipe-card">
          <div class="recipe-head">
            <h3>6. Crear 50 monedas al instante</h3>
            <span class="recipe-where">En cualquier objeto</span>
          </div>
          <p>A diferencia de Scratch, <code>repetir N veces</code> crea todas de golpe en un solo cuadro sin trabarse.</p>
          ${stack(
            blk('events', '🏁 al iniciar el juego'),
            blk('control', 'repetir (50) veces (al instante)'),
            blk('objects', 'crear [Moneda] en x: (azar 16 y 300) y: (azar 16 y 220)', 1),
          )}
        </article>

        <article class="recipe-card">
          <div class="recipe-head">
            <h3>7. Usar listas y funciones propias</h3>
            <span class="recipe-where">Categorías Listas y Funciones</span>
          </div>
          <p>Creá una función (por ejemplo <code>daño(fuerza)</code> que devuelva un número) para reutilizar cuentas o acciones sin repetir bloques.</p>
          ${stack(
            blk('functions', '⚙️ función [daño] (fuerza)'),
            blk('functions', 'devolver ((parámetro fuerza) × (2))', 1),
          )}
          ${stack(
            blk('lists', 'agregar ("espada") a la lista [mochila]'),
          )}
        </article>
      </div>
    `,
  },
  {
    id: 'tips',
    label: '💡 Trucos y errores',
    html: `
      <h2>Trucos y solución de problemas</h2>

      <div class="guide-grid">
        <div class="guide-card">
          <h3>⚡ Diferencia clave con Scratch</h3>
          <ul>
            <li><strong>repetir N veces</strong> corre todas las vueltas <em>de una sola vez</em> dentro del mismo cuadro.</li>
            <li><strong>por siempre</strong> y <strong>repetir hasta que</strong> esperan al siguiente cuadro en cada vuelta (60 veces por segundo), para que el juego nunca se congele.</li>
            <li>Si hacés un bucle que nunca termina sin esperar, el motor lo frena solo y te avisa qué bloque fue.</li>
          </ul>
        </div>

        <div class="guide-card">
          <h3>🎮 Controles en tablet y en PC</h3>
          <ul>
            <li>En la tablet podés usar la cruceta con un pulgar y saltar/disparar con el botón <strong>A</strong> o <strong>B</strong> con el otro a la vez.</li>
            <li>Si elegís <em>2 flechas horizontales</em> para un plataformero, tocá la mitad derecha de la pantalla para saltar.</li>
            <li>En la PC podés probar con <strong>Flechas / WASD</strong> y <strong>Espacio / Z</strong> (= A), <strong>X</strong> (= B).</li>
          </ul>
        </div>

        <div class="guide-card">
          <h3>📊 Ver variables y 📄 Ver como texto</h3>
          <ul>
            <li>En la pestaña <strong>Código</strong> tocá <strong>📊 Variables</strong> para elegir qué variables globales se muestran arriba a la izquierda al jugar.</li>
            <li>Con <strong>📄 Ver como texto</strong> podés leer todos tus bloques como si fueran un programa escrito en español.</li>
          </ul>
        </div>

        <div class="guide-card">
          <h3>⚠️ Si aparece un cartel rojo</h3>
          <p>El juego no se cuelga: frena solo el script con problemas (por ejemplo dividir por cero o pedir una posición que no existe en una lista) y te da el botón <strong>Ir al bloque</strong> que lo resalta en rojo.</p>
        </div>
      </div>
    `,
  },
];

/**
 * Vista de Guía interactiva con índice izquierdo (usada en la 5ª pestaña y desde Inicio).
 */
export class GuideView {
  readonly root: HTMLElement;
  private activeId: GuideSectionId = 'start';
  private readonly navBtns = new Map<GuideSectionId, HTMLButtonElement>();
  private readonly contentEl: HTMLElement;

  constructor() {
    this.root = document.createElement('div');
    this.root.className = 'guide-view';

    const sidebar = document.createElement('aside');
    sidebar.className = 'guide-sidebar';

    for (const sec of GUIDE_SECTIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'guide-nav-btn';
      btn.textContent = sec.label;
      btn.addEventListener('click', () => this.select(sec.id));
      this.navBtns.set(sec.id, btn);
      sidebar.appendChild(btn);
    }

    this.contentEl = document.createElement('div');
    this.contentEl.className = 'guide-content';

    this.root.append(sidebar, this.contentEl);
    this.select('start');
  }

  select(id: GuideSectionId): void {
    this.activeId = id;
    for (const [secId, btn] of this.navBtns) {
      btn.classList.toggle('active', secId === this.activeId);
    }
    const sec = GUIDE_SECTIONS.find((s) => s.id === id) ?? GUIDE_SECTIONS[0];
    this.contentEl.innerHTML = sec.html;
    this.contentEl.scrollTop = 0;
  }
}
