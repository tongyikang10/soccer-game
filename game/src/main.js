// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The match moves between four screens: title, play, paused and full time.
// Space shoots toward the far goal; a click shoots toward the clicked spot.
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_END, EVENT_GOAL } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// A read-only hook for automated play tests: the match state and the current screen.
window.__sunset = {
  world,
  screen: () => currentScreen,
};
let currentScreen = SCREEN_TITLE;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  currentScreen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.resetMatch();
    accumulator = 0;
    currentScreen = SCREEN_PLAY;
    announce('Kick off! Ember Foxes against Harbor Gulls.');
  }

  function endMatch() {
    currentScreen = SCREEN_OVER;
    const s = world.state;
    announce(`Full time. Ember Foxes ${s.scoreRed}, Harbor Gulls ${s.scoreBlue}.`);
  }

  // Actions are taken once per frame, here, and handed to step(): taking them twice
  // would eat the shoot press before the world ever saw it.
  function handleActions(actions) {
    // Space is the shoot key in play, and the start key on the title and full-time
    // screens — the banner tells players to press it, so it must work there.
    if (actions & (ACTION_CONFIRM | ACTION_SHOOT) && (currentScreen === SCREEN_TITLE || currentScreen === SCREEN_OVER)) startMatch();
    else if (actions & ACTION_PAUSE && currentScreen === SCREEN_PLAY) {
      currentScreen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && currentScreen === SCREEN_PAUSED) {
      currentScreen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(actions) {
    const click = input.takeClick();
    let shot = null;
    if (actions & ACTION_SHOOT) {
      if (click) shot = { tx: click.x, ty: click.y };
      else {
        const mouth = world.goalMouth();
        const ball = world.state.ball;
        const aimY = ball.y < mouth.cy ? mouth.bottom - 18 : mouth.top + 18;
        shot = { tx: 2000, ty: aimY };
      }
    }
    const events = world.step(STEP, input.vector(), shot);
    if (events & EVENT_GOAL) announce(world.state.message);
    else if (events & EVENT_END) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (currentScreen === SCREEN_PLAY) {
      while (accumulator >= STEP && currentScreen === SCREEN_PLAY) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, currentScreen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && currentScreen === SCREEN_PLAY) {
      currentScreen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunset Cup. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
