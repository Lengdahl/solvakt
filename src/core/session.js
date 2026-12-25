// Only one run can be active. A paused or level-up screen holds on to it.
let mode = 'menu',
  game = null;

function setRun(run) {
  game = run;
}

function changeMode(next) {
  mode = next;
}

function hint(message, time = 3) {
  game.hintText = message;
  game.hint = time;
}

export { changeMode, game, hint, mode, setRun };
