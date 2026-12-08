// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh match, steered by a simple autopilot (chase the ball, shoot at the
// far goal when close), so the frame is what a real match looks like and the same seed
// always gives the same frame. The goal scene stages a shot on goal and catches the
// celebration; the end scene plays a whole match through to the whistle.
import { GOAL, PITCH, STEP } from './config.js';
import { EVENT_END, EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 28;
const GOAL_LIMIT_SECONDS = 6;

/** One autopilot decision: where the controlled red player runs, and a shot, if any. */
function autopilot(world) {
  const s = world.state;
  const ctrl = world.controlledPlayer();
  const ball = s.ball;
  const mouth = world.goalMouth();
  const control = { x: 0, y: 0 };
  let shot = null;
  if (!ctrl) return { control, shot };
  const dx = ball.x - ctrl.x;
  const dy = ball.y - ctrl.y;
  const d = Math.hypot(dx, dy);
  if (d > 6) {
    control.x = dx / d;
    control.y = dy / d;
  }
  // Close to the ball and in the attacking half: shoot at the far post.
  if (d < 70 && ball.x > PITCH.x + PITCH.width * 0.55) {
    const aimY = ball.y < PITCH.y + PITCH.height / 2 ? mouth.bottom - 18 : mouth.top + 18;
    shot = { tx: PITCH.x + PITCH.width + 40, ty: aimY };
  }
  return { control, shot };
}

function runSeconds(world, seconds, pilot) {
  const steps = Math.round(seconds / STEP);
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    const { control, shot } = pilot ? autopilot(world) : { control: { x: 0, y: 0 }, shot: null };
    events = world.step(STEP, control, shot);
    if (events & EVENT_END) break;
  }
  return events;
}

export function stageShot(name, world) {
  world.resetMatch();
  if (name === 'play') {
    runSeconds(world, PLAY_SECONDS, true);
    // If the simulation landed mid-celebration, let the whistle blow and the kickoff
    // reset, so this frame shows open play rather than a second GOAL banner.
    let waited = 0;
    while (world.state.phase === 'goal' && waited < 4) {
      runSeconds(world, 0.5, true);
      waited += 0.5;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    // Stage a shot: ball just outside the blue goal, a red forward behind it — close
    // enough that the keeper, however well placed, cannot cover the far post in time.
    const s = world.state;
    const mouth = world.goalMouth();
    s.ball.x = PITCH.x + PITCH.width - 150;
    s.ball.y = mouth.cy;
    s.ball.vx = 0;
    s.ball.vy = 0;
    const forward = s.players.find((p) => p.team === 'red' && p.role === 'forward');
    forward.x = s.ball.x - 60;
    forward.y = s.ball.y;
    let events = 0;
    for (let i = 0; i < Math.round(GOAL_LIMIT_SECONDS / STEP); i += 1) {
      const { control, shot } = autopilot(world);
      events = world.step(STEP, control, shot);
      if (events & EVENT_GOAL) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    runSeconds(world, 400, true);
    return { screen: SCREEN_OVER };
  }
  // Title: the fresh kickoff formation, clock still at 90:00 — stepping would run the
  // match clock down before kick-off.
  return { screen: SCREEN_TITLE };
}
