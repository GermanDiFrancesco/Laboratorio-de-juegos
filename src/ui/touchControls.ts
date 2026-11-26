import type { ControlsPreset } from '../model/types';
import type { ButtonName } from '../runtime/behaviors';

const ALL_BUTTONS: ButtonName[] = ['left', 'right', 'up', 'down', 'a', 'b'];

/**
 * Superposición de controles virtuales multitáctiles + soporte de teclado para PC.
 */
export class TouchControlsOverlay {
  readonly root: HTMLElement;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private readonly btnElements = new Map<ButtonName, HTMLElement>();
  private readonly activeSet = new Set<ButtonName>();
  private readonly onButton: (btn: ButtonName, down: boolean) => void;
  private readonly keyHandlerDown: (e: KeyboardEvent) => void;
  private readonly keyHandlerUp: (e: KeyboardEvent) => void;

  constructor(preset: ControlsPreset, onButton: (btn: ButtonName, down: boolean) => void) {
    this.onButton = onButton;
    this.root = document.createElement('div');
    this.root.className = 'touch-controls-layer';

    this.buildLayout(preset);
    this.bindTouch();

    this.keyHandlerDown = (e) => this.handleKey(e, true);
    this.keyHandlerUp = (e) => this.handleKey(e, false);
    window.addEventListener('keydown', this.keyHandlerDown);
    window.addEventListener('keyup', this.keyHandlerUp);
  }

  private buildLayout(preset: ControlsPreset): void {
    if (preset.kind === 'none') return;

    const makeBtn = (btn: ButtonName, label: string, cls = '') => {
      const el = document.createElement('div');
      el.className = `vbtn ${cls}`.trim();
      el.dataset.vbtn = btn;
      el.textContent = label;
      this.btnElements.set(btn, el);
      return el;
    };

    if (preset.kind === 'arrows2') {
      const group = document.createElement('div');
      group.className = `vpad-arrows2 ${preset.axis}`;
      if (preset.axis === 'h') {
        group.append(makeBtn('left', '◀', 'vbtn-dir'), makeBtn('right', '▶', 'vbtn-dir'));
      } else {
        group.append(makeBtn('up', '▲', 'vbtn-dir'), makeBtn('down', '▼', 'vbtn-dir'));
      }
      this.root.appendChild(group);
      return;
    }

    // D-pad + A + B
    const dpad = document.createElement('div');
    dpad.className = 'vpad-dpad';
    dpad.append(
      makeBtn('up', '▲', 'd-up'),
      makeBtn('left', '◀', 'd-left'),
      makeBtn('right', '▶', 'd-right'),
      makeBtn('down', '▼', 'd-down'),
    );

    const actions = document.createElement('div');
    actions.className = 'vpad-actions';
    actions.append(makeBtn('b', 'B', 'vbtn-b'), makeBtn('a', 'A', 'vbtn-a'));

    this.root.append(dpad, actions);
  }

  private bindTouch(): void {
    const syncButtons = () => {
      const next = new Set<ButtonName>();
      for (const pos of this.pointers.values()) {
        for (const [btn, el] of this.btnElements) {
          const r = el.getBoundingClientRect();
          if (pos.x >= r.left && pos.x <= r.right && pos.y >= r.top && pos.y <= r.bottom) {
            next.add(btn);
          }
        }
      }
      for (const b of ALL_BUTTONS) {
        const was = this.activeSet.has(b);
        const now = next.has(b);
        if (was !== now) {
          if (now) this.activeSet.add(b);
          else this.activeSet.delete(b);
          this.btnElements.get(b)?.classList.toggle('pressed', now);
          this.onButton(b, now);
        }
      }
    };

    this.root.addEventListener('pointerdown', (e) => {
      const target = (e.target as HTMLElement | null)?.closest?.('[data-vbtn]');
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      syncButtons();
    });

    window.addEventListener('pointermove', this.onWinMove(syncButtons));
    const end = this.onWinUp(syncButtons);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    this.cleanupExtra = () => {
      window.removeEventListener('pointermove', this.moveFn!);
      window.removeEventListener('pointerup', this.upFn!);
      window.removeEventListener('pointercancel', this.upFn!);
    };
  }

  private moveFn?: (e: PointerEvent) => void;
  private upFn?: (e: PointerEvent) => void;
  private cleanupExtra?: () => void;

  private onWinMove(syncButtons: () => void) {
    this.moveFn = (e: PointerEvent) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      syncButtons();
    };
    return this.moveFn;
  }

  private onWinUp(syncButtons: () => void) {
    this.upFn = (e: PointerEvent) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.delete(e.pointerId);
      syncButtons();
    };
    return this.upFn;
  }

  private handleKey(e: KeyboardEvent, down: boolean): void {
    const map: Record<string, ButtonName> = {
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      ArrowUp: 'up',
      KeyW: 'up',
      ArrowDown: 'down',
      KeyS: 'down',
      KeyZ: 'a',
      Space: 'a',
      KeyX: 'b',
      ShiftLeft: 'b',
    };
    const btn = map[e.code];
    if (!btn) return;
    e.preventDefault();
    this.btnElements.get(btn)?.classList.toggle('pressed', down);
    this.onButton(btn, down);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.keyHandlerDown);
    window.removeEventListener('keyup', this.keyHandlerUp);
    this.cleanupExtra?.();
  }
}
