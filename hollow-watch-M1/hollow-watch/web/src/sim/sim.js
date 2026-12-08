import { DT } from './constants.js';
import { World } from './world.js';
import { Rng } from './rng.js';
import { createPlayer, stepPlayer, NEUTRAL_CMD } from './player.js';

// Pure, DOM-free simulation. Fixed timestep, commands in -> state out.
// Multiplayer plan: the host runs this; clients send commands and receive snapshots.
export class Sim {
  constructor({ level, seed = 1 }) {
    this.world = new World(level);
    this.rng = new Rng(seed);
    this.tick = 0;
    this.players = new Map();
    this.events = [];
  }
  addPlayer(id) {
    if (this.players.has(id)) throw new Error('duplicate player ' + id);
    const p = createPlayer(id, this.world.spawn);
    this.players.set(id, p);
    return p;
  }
  removePlayer(id) { this.players.delete(id); }

  // cmds: Map<playerId, command>. Players are stepped in ascending id order.
  step(cmds) {
    this.events.length = 0;
    const ids = [...this.players.keys()].sort((a, b) => a - b);
    for (const id of ids) {
      stepPlayer(this.players.get(id), (cmds && cmds.get(id)) || NEUTRAL_CMD, this.world, DT, this.events, this.tick);
    }
    this.tick++;
  }
  snapshot() {
    const ids = [...this.players.keys()].sort((a, b) => a - b);
    return { tick: this.tick, players: ids.map(id => ({ ...this.players.get(id) })) };
  }
  // FNV-1a over quantised state, for determinism tests / desync detection.
  hash() {
    let h = 2166136261;
    const mix = v => { h ^= v | 0; h = Math.imul(h, 16777619) >>> 0; };
    mix(this.tick);
    for (const p of this.snapshot().players) {
      for (const k of ['x', 'z', 'yaw', 'pitch', 'vx', 'vz', 'crouchT', 'stamina', 'recoverTimer']) mix(Math.round(p[k] * 1e4));
      mix(p.id); mix(p.exhausted ? 1 : 0); mix(p.sprinting ? 1 : 0); mix(p.flashlightOn ? 1 : 0);
    }
    return h >>> 0;
  }
}
