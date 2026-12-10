import { STEPS, PART_INFO } from './data.js';
import { createPressView } from './press.js';
import { initSimulator } from './simulator.js';
import { initTour } from './tour.js';

const VIEWS = ['inicio', 'tour', 'simulador', 'prensa'];
const started = {};

function route() {
  const name = (location.hash || '#inicio').slice(1);
  const view = VIEWS.includes(name) ? name : 'inicio';
  VIEWS.forEach((v) => document.getElementById(`view-${v}`).classList.toggle('active', v === view));
  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
  window.scrollTo(0, 0);
  if (!started[view]) {
    started[view] = true;
    if (view === 'inicio') startHero();
    if (view === 'tour') initTour(document.getElementById('tour'));
    if (view === 'simulador') initSimulator();
    if (view === 'prensa') startPress();
  }
}

async function startHero() {
  const v = await createPressView(document.getElementById('hero3d'), { autoRotate: true, zoom: false, ghosts: true, step: 0, camera: [0.52, 0.22, 0.3] });
  let n = 0;
  setInterval(() => { n = n >= 6 ? 0 : n + 1; if (n === 0) v.setStep(0, false); else v.setStep(n); }, 1500);
}

async function startPress() {
  const stage = document.getElementById('pressStage');
  const tip = document.getElementById('partTip');
  const list = document.getElementById('pressSteps');
  const thumb = document.getElementById('guideThumb');
  const view = await createPressView(stage, {
    hover: true, step: 1, ghosts: true, camera: [0.62, 0.26, 0.34],
    onHover(p, x, y) {
      if (!p) { tip.style.opacity = 0; return; }
      tip.innerHTML = `<b>${p.name}</b> · passo ${p.step}<br>${p.desc}`;
      tip.style.left = `${x + 16}px`; tip.style.top = `${y + 12}px`; tip.style.opacity = 1;
    },
  });

  list.innerHTML = STEPS.map((s) => `<li data-n="${s.n}"><span class="n">${s.n}</span><div><b>${s.title}</b><span>${s.text}</span></div></li>`).join('');
  let current = 1;
  const set = (n, animate = true) => {
    current = Math.max(1, Math.min(6, n));
    view.setStep(current, animate);
    list.querySelectorAll('li').forEach((li) => {
      const k = +li.dataset.n;
      li.classList.toggle('active', k === current);
      li.classList.toggle('done', k < current);
    });
    thumb.src = STEPS[current - 1].img;
  };
  list.addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    const n = +li.dataset.n;
    if (n < current) view.setStep(n - 1, false);
    set(n);
  });
  document.getElementById('pressPrev').addEventListener('click', () => { view.setStep(current - 2, false); set(current - 1); });
  document.getElementById('pressNext').addEventListener('click', () => set(current + 1));

  let playing = null;
  const playBtn = document.getElementById('pressPlay');
  playBtn.addEventListener('click', () => {
    if (playing) { clearInterval(playing); playing = null; playBtn.textContent = '▶ Montar tudo'; return; }
    view.setStep(0, false); set(1);
    playBtn.textContent = '■ Parar';
    playing = setInterval(() => {
      if (current >= 6) { clearInterval(playing); playing = null; playBtn.textContent = '▶ Montar tudo'; return; }
      set(current + 1);
    }, 1600);
  });

  const ex = document.getElementById('explode');
  ex.addEventListener('input', () => { view.setExplode(ex.value / 100); document.getElementById('explodeVal').textContent = `${ex.value}%`; });
  document.getElementById('ghostToggle').addEventListener('change', (e) => view.setGhosts(e.target.checked));
  document.getElementById('spinToggle').addEventListener('change', (e) => view.setAutoRotate(e.target.checked));
  set(1, false);
  window.__pressInfo = PART_INFO;
}

window.addEventListener('hashchange', route);
route();
