import Phaser from 'phaser';
import type { InputState, Phase, Vec2 } from '../data';
import {
  isMousePressFiring,
  isMouseReleaseSelecting,
  normalizeDigitalAxes,
  normalizeStickVector,
  RIGHT_STICK_FIRE_THRESHOLD,
  STICK_DEADZONE,
  STICK_MAX_RADIUS,
  TAP_MAX_DRAG_PX,
} from './inputMath';

export interface StickVisualState {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

interface ActiveStick extends StickVisualState {
  pointerId: number;
  startX: number;
  startY: number;
  movedBeyondTap: boolean;
  vecX: number;
  vecY: number;
  magnitude: number;
}

function createEmptyStick(): ActiveStick {
  return {
    active: false,
    pointerId: -1,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
    startX: 0,
    startY: 0,
    movedBeyondTap: false,
    vecX: 0,
    vecY: 0,
    magnitude: 0,
  };
}

export interface InputManagerCallbacks {
  onSquareClickOrTap?: (worldX: number, worldY: number) => void;
  onInputModeChange?: (mode: 'desktop' | 'touch') => void;
  /** While a skill is targeted, every canvas pointer goes here and nowhere else. */
  onTargetPointer?: (
    stage: 'down' | 'move' | 'up',
    pointer: Phaser.Input.Pointer,
    isTouch: boolean,
  ) => void;
  /** In Build Mode nothing fires and a press only places the structure. */
  isBuildMode?: () => boolean;
  /** The mouse wheel over the field, only while playing. */
  onWheel?: (deltaY: number, deltaMode: number) => void;
}

export class InputManager {
  private readonly scene: Phaser.Scene;
  private readonly callbacks: InputManagerCallbacks;
  private keys: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    k1: Phaser.Input.Keyboard.Key;
    k2: Phaser.Input.Keyboard.Key;
    k3: Phaser.Input.Keyboard.Key;
    k4: Phaser.Input.Keyboard.Key;
    q: Phaser.Input.Keyboard.Key;
    e: Phaser.Input.Keyboard.Key;
  } | null = null;

  private inputMode: 'desktop' | 'touch' = 'desktop';
  private phase: Phase = 'day';
  private enabled = true;
  private targeting = false;
  private mouseDown = false;
  private mouseDownScreenX = 0;
  private mouseDownScreenY = 0;
  private mouseDownAtMs = 0;
  /** The current press has fired the gun, so releasing it selects nothing. */
  private mousePressFired = false;

  private readonly leftStick: ActiveStick = createEmptyStick();
  private readonly rightStick: ActiveStick = createEmptyStick();

  constructor(scene: Phaser.Scene, callbacks: InputManagerCallbacks = {}) {
    this.scene = scene;
    this.callbacks = callbacks;

    if (scene.input.keyboard) {
      this.keys = {
        w: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        a: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        s: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        d: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        up: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
        down: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
        left: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        right: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
        k1: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
        k2: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
        k3: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE),
        k4: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR),
        q: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q),
        e: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      };
    }

    scene.input.on('pointerdown', this.handlePointerDown, this);
    scene.input.on('pointermove', this.handlePointerMove, this);
    scene.input.on('pointerup', this.handlePointerUp, this);
    scene.input.on('pointerupoutside', this.handlePointerUp, this);
    // Own listener: Phaser's would also block Ctrl + wheel, the zoom of the browser. Only the
    // canvas is heard, so lists in dialogs over it scroll as usual.
    if (scene.input.mouse) {
      scene.input.mouse.preventDefaultWheel = false;
    }
    scene.game.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  destroy(): void {
    this.scene.game.canvas.removeEventListener('wheel', this.handleWheel);
    this.scene.input.off('pointerdown', this.handlePointerDown, this);
    this.scene.input.off('pointermove', this.handlePointerMove, this);
    this.scene.input.off('pointerup', this.handlePointerUp, this);
    this.scene.input.off('pointerupoutside', this.handlePointerUp, this);
  }

  setPhase(phase: Phase): void {
    if (phase === this.phase) {
      return;
    }
    // A shot held across dusk or dawn must be pressed again. The movement stick carries on.
    this.phase = phase;
    this.mouseDown = false;
    this.resetStick(this.rightStick);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.mouseDown = false;
      this.resetStick(this.leftStick);
      this.resetStick(this.rightStick);
    }
  }

  /** Targeting turns off the sticks and the gun; both need a new press afterwards. */
  setTargeting(targeting: boolean): void {
    this.targeting = targeting;
    this.mouseDown = false;
    this.resetStick(this.leftStick);
    this.resetStick(this.rightStick);
  }

  /** Forgets skill and potion keys pressed while the field stands still. */
  flushKeyPresses(): void {
    if (!this.keys) {
      return;
    }
    const { k1, k2, k3, k4, q, e } = this.keys;
    for (const key of [k1, k2, k3, k4, q, e]) {
      Phaser.Input.Keyboard.JustDown(key);
    }
  }

  /** A skill slot tapped on the HUD never reaches the canvas, but the pointer knows it was touch. */
  adoptPointerMode(): void {
    if (this.scene.input.activePointer?.wasTouch) {
      this.setInputMode('touch');
    }
  }

  getStickVisuals(): { left: StickVisualState; right: StickVisualState } {
    return {
      left: {
        active: this.leftStick.active,
        originX: this.leftStick.originX,
        originY: this.leftStick.originY,
        knobX: this.leftStick.knobX,
        knobY: this.leftStick.knobY,
      },
      right: {
        active: this.rightStick.active,
        originX: this.rightStick.originX,
        originY: this.rightStick.originY,
        knobX: this.rightStick.knobX,
        knobY: this.rightStick.knobY,
      },
    };
  }

  getPointerWorldPosition(): Vec2 | null {
    const pointer = this.scene.input.activePointer;
    if (!pointer) {
      return null;
    }
    const cam = this.scene.cameras.main;
    const worldPoint = cam.getWorldPoint(pointer.x, pointer.y);
    return { x: worldPoint.x, y: worldPoint.y };
  }

  sample(aimOriginX: number, aimOriginY: number): InputState {
    if (!this.enabled) {
      return {
        move: { x: 0, y: 0 },
        aim: { x: 1, y: 0 },
        aimWorld: null,
        hasAimInput: false,
        isFiring: false,
        skillTriggers: [false, false, false, false],
        potionTriggers: { hp: false, mana: false },
        pauseTriggered: false,
        inputMode: this.inputMode,
      };
    }

    let moveX = 0;
    let moveY = 0;
    if (this.keys) {
      if (this.keys.a.isDown || this.keys.left.isDown) moveX -= 1;
      if (this.keys.d.isDown || this.keys.right.isDown) moveX += 1;
      if (this.keys.w.isDown || this.keys.up.isDown) moveY -= 1;
      if (this.keys.s.isDown || this.keys.down.isDown) moveY += 1;
    }
    if (moveX !== 0 || moveY !== 0) {
      this.setInputMode('desktop');
    }

    let move = normalizeDigitalAxes(moveX, moveY);
    let aim: Vec2 = { x: 0, y: 0 };
    let aimWorld: Vec2 | null = null;
    let hasAimInput = false;
    let isFiring = false;
    const isBuildMode = this.callbacks.isBuildMode?.() ?? false;

    if (this.leftStick.active && this.leftStick.magnitude >= STICK_DEADZONE) {
      move = { x: this.leftStick.vecX, y: this.leftStick.vecY };
    }

    if (this.rightStick.active && this.rightStick.magnitude >= STICK_DEADZONE) {
      const len = Math.hypot(this.rightStick.vecX, this.rightStick.vecY) || 1;
      aim = { x: this.rightStick.vecX / len, y: this.rightStick.vecY / len };
      hasAimInput = true;
      isFiring = !isBuildMode && this.rightStick.magnitude >= RIGHT_STICK_FIRE_THRESHOLD;
    } else if (this.inputMode === 'desktop') {
      const worldPtr = this.getPointerWorldPosition();
      if (worldPtr) {
        aimWorld = worldPtr;
        const dx = worldPtr.x - aimOriginX;
        const dy = worldPtr.y - aimOriginY;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          aim = { x: dx / dist, y: dy / dist };
          hasAimInput = true;
        }
      }
      if (this.mouseDown) {
        const heldSec = (performance.now() - this.mouseDownAtMs) / 1000;
        isFiring = isMousePressFiring(this.phase, isBuildMode, heldSec);
        this.mousePressFired ||= isFiring;
      }
    }

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (pad) {
      const gx = pad.axes[0] ?? 0;
      const gy = pad.axes[1] ?? 0;
      if (Math.hypot(gx, gy) >= STICK_DEADZONE) {
        const gMove = normalizeStickVector(gx, gy, 1, STICK_DEADZONE);
        move = { x: gMove.x, y: gMove.y };
      }
      const ax = pad.axes[2] ?? 0;
      const ay = pad.axes[3] ?? 0;
      if (Math.hypot(ax, ay) >= STICK_DEADZONE) {
        const gAim = normalizeStickVector(ax, ay, 1, STICK_DEADZONE);
        const len = Math.hypot(gAim.x, gAim.y) || 1;
        aim = { x: gAim.x / len, y: gAim.y / len };
        hasAimInput = true;
      }
      if (!isBuildMode && (pad.buttons[7]?.pressed ?? false)) {
        isFiring = true;
      }
    }

    const skillTriggers: [boolean, boolean, boolean, boolean] = this.keys
      ? [
          Phaser.Input.Keyboard.JustDown(this.keys.k1),
          Phaser.Input.Keyboard.JustDown(this.keys.k2),
          Phaser.Input.Keyboard.JustDown(this.keys.k3),
          Phaser.Input.Keyboard.JustDown(this.keys.k4),
        ]
      : [false, false, false, false];

    const potionTriggers = this.keys
      ? {
          hp: Phaser.Input.Keyboard.JustDown(this.keys.q),
          mana: Phaser.Input.Keyboard.JustDown(this.keys.e),
        }
      : { hp: false, mana: false };

    return {
      move,
      aim,
      aimWorld,
      hasAimInput,
      isFiring,
      skillTriggers,
      potionTriggers,
      pauseTriggered: false,
      inputMode: this.inputMode,
    };
  }

  private readonly handleWheel = (event: WheelEvent): void => {
    if (event.ctrlKey) {
      return;
    }
    event.preventDefault();
    if (this.enabled && event.deltaY !== 0) {
      this.callbacks.onWheel?.(event.deltaY, event.deltaMode);
    }
  };

  private setInputMode(mode: 'desktop' | 'touch'): void {
    if (this.inputMode === mode) {
      return;
    }
    this.inputMode = mode;
    this.callbacks.onInputModeChange?.(mode);
  }

  private isTouchPointer(pointer: Phaser.Input.Pointer): boolean {
    const evt = pointer.event as PointerEvent | TouchEvent | undefined;
    if (!evt) {
      return false;
    }
    if ('pointerType' in evt) {
      return evt.pointerType === 'touch';
    }
    return 'touches' in evt;
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    if (!this.enabled) {
      return;
    }

    if (this.targeting) {
      const isTouch = this.isTouchPointer(pointer);
      this.setInputMode(isTouch ? 'touch' : 'desktop');
      this.callbacks.onTargetPointer?.('down', pointer, isTouch);
      return;
    }

    if (this.isTouchPointer(pointer)) {
      this.setInputMode('touch');
      const halfW = this.scene.scale.width * 0.5;
      if (pointer.x < halfW && !this.leftStick.active) {
        this.activateStick(this.leftStick, pointer);
      } else if (pointer.x >= halfW && !this.rightStick.active) {
        this.activateStick(this.rightStick, pointer);
      } else if (this.phase === 'day') {
        const worldPoint = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
        this.callbacks.onSquareClickOrTap?.(worldPoint.x, worldPoint.y);
      }
      return;
    }

    this.setInputMode('desktop');
    if (pointer.button === 0 && !this.mouseDown) {
      this.mouseDown = true;
      this.mousePressFired = false;
      this.mouseDownAtMs = pointer.downTime;
      this.mouseDownScreenX = pointer.x;
      this.mouseDownScreenY = pointer.y;
    }
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.enabled) {
      return;
    }
    if (this.targeting) {
      this.callbacks.onTargetPointer?.('move', pointer, this.isTouchPointer(pointer));
      return;
    }
    if (this.leftStick.active && pointer.id === this.leftStick.pointerId) {
      this.updateStick(this.leftStick, pointer);
    } else if (this.rightStick.active && pointer.id === this.rightStick.pointerId) {
      this.updateStick(this.rightStick, pointer);
    }
  }

  private handlePointerUp(pointer: Phaser.Input.Pointer): void {
    if (this.targeting) {
      this.callbacks.onTargetPointer?.('up', pointer, this.isTouchPointer(pointer));
      return;
    }
    if (this.leftStick.active && pointer.id === this.leftStick.pointerId) {
      const wasTap = !this.leftStick.movedBeyondTap;
      this.resetStick(this.leftStick);
      if (this.enabled && this.phase === 'day' && wasTap) {
        const worldPoint = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
        this.callbacks.onSquareClickOrTap?.(worldPoint.x, worldPoint.y);
      }
      return;
    }

    if (this.rightStick.active && pointer.id === this.rightStick.pointerId) {
      const wasTap = !this.rightStick.movedBeyondTap;
      this.resetStick(this.rightStick);
      if (this.enabled && this.phase === 'day' && wasTap) {
        const worldPoint = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
        this.callbacks.onSquareClickOrTap?.(worldPoint.x, worldPoint.y);
      }
      return;
    }

    if (this.mouseDown) {
      this.mouseDown = false;
      const dragDist = Math.hypot(
        pointer.x - this.mouseDownScreenX,
        pointer.y - this.mouseDownScreenY,
      );
      const isSelect = isMouseReleaseSelecting(
        this.phase,
        this.callbacks.isBuildMode?.() ?? false,
        (pointer.upTime - this.mouseDownAtMs) / 1000,
        dragDist,
        this.mousePressFired,
      );
      if (this.enabled && isSelect) {
        const worldPoint = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
        this.callbacks.onSquareClickOrTap?.(worldPoint.x, worldPoint.y);
      }
    }
  }

  private activateStick(stick: ActiveStick, pointer: Phaser.Input.Pointer): void {
    stick.active = true;
    stick.pointerId = pointer.id;
    stick.originX = pointer.x;
    stick.originY = pointer.y;
    stick.knobX = pointer.x;
    stick.knobY = pointer.y;
    stick.startX = pointer.x;
    stick.startY = pointer.y;
    stick.movedBeyondTap = false;
    stick.vecX = 0;
    stick.vecY = 0;
    stick.magnitude = 0;
  }

  private updateStick(stick: ActiveStick, pointer: Phaser.Input.Pointer): void {
    const dx = pointer.x - stick.originX;
    const dy = pointer.y - stick.originY;
    const dist = Math.hypot(dx, dy);
    if (dist > TAP_MAX_DRAG_PX) {
      stick.movedBeyondTap = true;
    }
    const clamped = Math.min(dist, STICK_MAX_RADIUS);
    const angle = Math.atan2(dy, dx);
    stick.knobX = stick.originX + Math.cos(angle) * clamped;
    stick.knobY = stick.originY + Math.sin(angle) * clamped;

    const norm = normalizeStickVector(dx, dy, STICK_MAX_RADIUS, STICK_DEADZONE);
    stick.vecX = norm.x;
    stick.vecY = norm.y;
    stick.magnitude = norm.magnitude;
  }

  private resetStick(stick: ActiveStick): void {
    stick.active = false;
    stick.pointerId = -1;
    stick.vecX = 0;
    stick.vecY = 0;
    stick.magnitude = 0;
    stick.movedBeyondTap = false;
  }
}
