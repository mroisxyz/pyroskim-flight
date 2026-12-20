// Responsive keyboard and optional mouse-yoke flight input handler for PYROSKIM.

import { clamp } from './math.js';

export class FlightInput {
  constructor(canvas, onUserGesture) {
    this.keys = new Set();
    this.mouseYokeEnabled = false;
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDropDown = false;
    this.oneShot = {
      toggleGear: false,
      toggleFlaps: false,
      cycleCamera: false,
      resetSortie: false,
      openHangar: false,
      chooseOption1: false,
      chooseOption2: false,
    };

    window.addEventListener('keydown', (e) => {
      if (onUserGesture) onUserGesture();
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        if (code === 'KeyG') this.oneShot.toggleGear = true;
        if (code === 'KeyB') this.oneShot.toggleFlaps = true;
        if (code === 'KeyC') this.oneShot.cycleCamera = true;
        if (code === 'KeyM') this.mouseYokeEnabled = !this.mouseYokeEnabled;
        if (code === 'KeyR') this.oneShot.resetSortie = true;
        if (code === 'Escape') this.oneShot.openHangar = true;
        if (code === 'Digit1') this.oneShot.chooseOption1 = true;
        if (code === 'Digit2') this.oneShot.chooseOption2 = true;
      }
      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = clamp(((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -1, 1);
      this.mouseY = clamp(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1, -1, 1);
    });

    canvas.addEventListener('mousedown', (e) => {
      if (onUserGesture) onUserGesture();
      if (e.button === 0) this.mouseDropDown = true;
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDropDown = false;
    });
  }

  poll() {
    let pitch = 0;
    let roll = 0;
    let yaw = 0;
    let throttleDelta = 0;

    // Pitch: S / ArrowDown pulls nose UP (+1), W / ArrowUp pushes nose DOWN (-1)
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) pitch += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) pitch -= 1;

    // Roll: D / ArrowRight banks RIGHT (+1), A / ArrowLeft banks LEFT (-1)
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) roll += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) roll -= 1;

    // Rudder yaw
    if (this.keys.has('KeyE')) yaw += 1;
    if (this.keys.has('KeyQ')) yaw -= 1;

    // Throttle control
    if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('Equal')) throttleDelta += 1;
    if (this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.keys.has('Minus')) throttleDelta -= 1;

    if (this.mouseYokeEnabled && pitch === 0 && roll === 0) {
      const dead = 0.08;
      if (Math.abs(this.mouseX) > dead) roll = clamp(this.mouseX * 1.15, -1, 1);
      if (Math.abs(this.mouseY) > dead) pitch = clamp(this.mouseY * 1.15, -1, 1);
    }

    const drop = this.keys.has('Space') || this.mouseDropDown;

    const snap = {
      pitch,
      roll,
      yaw,
      throttleDelta,
      drop,
      toggleGear: this.oneShot.toggleGear,
      toggleFlaps: this.oneShot.toggleFlaps,
      cycleCamera: this.oneShot.cycleCamera,
      resetSortie: this.oneShot.resetSortie,
      openHangar: this.oneShot.openHangar,
      chooseOption1: this.oneShot.chooseOption1,
      chooseOption2: this.oneShot.chooseOption2,
    };

    this.oneShot.toggleGear = false;
    this.oneShot.toggleFlaps = false;
    this.oneShot.cycleCamera = false;
    this.oneShot.resetSortie = false;
    this.oneShot.openHangar = false;
    this.oneShot.chooseOption1 = false;
    this.oneShot.chooseOption2 = false;

    return snap;
  }
}
