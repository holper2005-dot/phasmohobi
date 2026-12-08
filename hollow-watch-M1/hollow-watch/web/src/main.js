import { Sim } from './sim/sim.js';
import { DT } from './sim/constants.js';
import { eyeHeight } from './sim/player.js';
import { LEVEL_TEST } from './game/levelTest.js';
import { LocalSession } from './game/session.js';
import { Renderer } from './engine/renderer.js';
import { Input } from './input/input.js';
import { bindKeyboard } from './input/keyboard.js';
import { bindTouch } from './input/touch.js';

const params = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);

function fail(e) { console.error(e); const el = $('err'); el.textContent = String(e && e.message || e); el.style.display = 'flex'; }
addEventListener('error', e => fail(e.error || e.message));

try {
  const level = LEVEL_TEST;
  const sim = new Sim({ level, seed: parseInt(params.get('seed') || '12345', 10) });
  sim.addPlayer(1);
  const session = new LocalSession(sim, 1);
  const input = new Input();
  const canvas = $('game');
  bindKeyboard(input, canvas, v => $('btn-crouch').classList.toggle('on', v));
  bindTouch(input);
  const renderer = new Renderer(canvas, level, { scale: parseFloat(params.get('scale') || '1') });

  const started = () => {
    $('start').style.display = 'none';
    const el = document.documentElement;
    try { el.requestFullscreen && el.requestFullscreen().catch(() => {}); } catch (_) {}
    try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (_) {}
  };
  if (params.has('test')) $('start').style.display = 'none'; else $('start').addEventListener('pointerdown', started, { once: true });
  if (params.has('debug') || params.has('test')) $('debug').style.display = 'block';
  if (params.has('test') || params.has('debug')) window.__game = { sim, session, input, renderer };

  let acc = 0, last = performance.now(), fpsT = last, fpsN = 0, fps = 0;
  function frame(now) {
    acc += Math.min(0.25, (now - last) / 1000); last = now;
    while (acc >= DT) { session.tick(input.sample()); acc -= DT; }
    const a = acc / DT, p = session.local, pr = session.prev;
    renderer.render({
      eye: [pr.x + (p.x - pr.x) * a, pr.eye + (eyeHeight(p) - pr.eye) * a, pr.z + (p.z - pr.z) * a],
      yaw: p.yaw, pitch: p.pitch, flashlightOn: p.flashlightOn,
    }, now / 1000);
    const fill = $('stamina-fill'); fill.style.width = (p.stamina * 100).toFixed(0) + '%'; fill.classList.toggle('exhausted', p.exhausted);
    fpsN++; if (now - fpsT > 500) { fps = fpsN * 1000 / (now - fpsT); fpsN = 0; fpsT = now;
      $('debug').textContent = `fps ${fps.toFixed(0)}  tick ${sim.tick}  pos ${p.x.toFixed(2)},${p.z.toFixed(2)}  stamina ${p.stamina.toFixed(2)}`; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
} catch (e) { fail(e); }
