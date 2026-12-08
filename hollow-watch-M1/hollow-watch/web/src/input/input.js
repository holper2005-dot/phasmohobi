const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Collects keyboard / mouse / touch into one command per simulation tick.
// Look deltas and pulses are consumed by sample(); held state persists.
export class Input {
  constructor() {
    this.kb = { x: 0, z: 0 }; this.touch = { x: 0, z: 0 };
    this.sprintKey = false; this.sprintTouch = false; this.crouch = false;
    this.lookYaw = 0; this.lookPitch = 0; this.interactPulse = false; this.flashPulse = false;
  }
  addLook(dx, dy, sens) { this.lookYaw -= dx * sens; this.lookPitch -= dy * sens; }   // drag right = turn right, drag down = look down
  sample() {
    const cmd = {
      moveX: clamp(this.kb.x + this.touch.x, -1, 1), moveZ: clamp(this.kb.z + this.touch.z, -1, 1),
      lookYaw: this.lookYaw, lookPitch: this.lookPitch,
      sprint: this.sprintKey || this.sprintTouch, crouch: this.crouch,
      interact: this.interactPulse, flashlight: this.flashPulse,
    };
    this.lookYaw = this.lookPitch = 0; this.interactPulse = this.flashPulse = false;
    return cmd;
  }
}
