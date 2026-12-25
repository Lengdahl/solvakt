import { $ } from './dom.js';

let muted = false,
  audio;
try {
  muted = localStorage.solvaktMute === '1';
} catch {}

function playTone(f, end, duration, vol = 0.035, type = 'sine') {
  if (!audio || muted) return;
  const node = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime;
  node.type = type;
  node.frequency.setValueAtTime(f, now);
  node.frequency.exponentialRampToValueAtTime(end, now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(vol, now + 0.009);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  node.connect(gain);
  gain.connect(audio.destination);
  node.start();
  node.stop(now + duration + 0.01);
}

function enableAudio() {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch {}
}

function soundIcon() {
  $('sound').innerHTML = '<svg><use href="#' + (muted ? 'soundOff' : 'soundOn') + '"/></svg>';
  $('sound').ariaLabel = muted ? 'Unmute' : 'Mute';
}

function bindSound() {
  soundIcon();
  $('sound').onclick = () => {
    muted = !muted;
    soundIcon();
    try {
      localStorage.solvaktMute = muted ? '1' : '0';
    } catch {}
    enableAudio();
    playTone(460, 740, 0.2);
  };
}

export { bindSound, enableAudio, muted, playTone };
