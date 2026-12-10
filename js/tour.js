// Tour guiado: capítulos curtos, cada um com uma animação do app.
import { STEPS, MSG } from './data.js';
import { createPressView } from './press.js';
import { controllerSVG } from './simulator.js';

const frame = (body, { w = 420, style = '', foot = true } = {}) => `
  <div class="win" style="width:${w}px;${style}">
    <div class="wbar"><div class="l"><img src="assets/icons/settings.png" alt=""></div><img src="assets/icons/move.png" alt="">
      <div class="r"><img src="assets/icons/chevrons-down.png" alt=""><img src="assets/icons/circle-x.png" alt=""></div></div>
    <div class="wbody">${body}</div>
    ${foot ? '<div class="wfoot"><span><img src="assets/icons/trigger-right-pressed.png" alt="">Seleção</span><span><img src="assets/icons/button-y.png" alt="">Fechar</span></div>' : ''}
  </div>`;

const progressBody = (n, msg, tone = '') => `
  <div style="display:flex;align-items:center;gap:10px"><div class="mono" style="font-size:12px;line-height:1.35"><div style="color:var(--text2)">Montagem selecionada</div><b>Mini Arbor Press</b></div>
    <div class="counter ${n > 6 ? 'done' : ''}">${Math.min(n, 6)} de 6</div></div>
  <div class="statusbar ${tone}" style="margin-top:10px">⛶&nbsp; ${msg}</div>
  <div class="stepbox"><small>Passo atual</small>${STEPS[Math.min(n, 6) - 1].text}</div>
  <div class="navrow"><button>‹</button><div class="dots">${[1, 2, 3, 4, 5, 6].map((i) => `<i class="${i < n ? 'done' : i === n ? 'cur' : ''}"></i>`).join('')}</div><button>›</button></div>`;

const guideBody = (n) => `
  <div class="ghead"><span class="i">i</span><div class="mono" style="font-size:12px"><b>Guia Visual</b><div>Resultado esperado para o passo ${n}</div></div></div>
  <div class="gbody"><img src="${STEPS[n - 1].img}" alt="" style="width:170px"><div class="gtip"><small>Dica de montagem</small>${STEPS[n - 1].text}</div></div>`;

export const CHAPTERS = [
  {
    eyebrow: 'Capítulo 1', title: 'Um assistente de montagem que você usa no rosto',
    text: 'A aplicação roda no Meta Quest 3. Você continua vendo a sua mesa e as peças de verdade, e o app coloca janelas e um modelo 3D flutuando à sua frente.',
    bullets: ['<b>Detecção:</b> reconhece objetos e mostra informações sobre eles.', '<b>Montagem:</b> guia a montagem da Mini Prensa, passo a passo.', '<b>IA:</b> olha uma foto do que você fez e diz se o passo está certo.'],
    stage: 'plain', visual: 'press-spin',
  },
  {
    eyebrow: 'Capítulo 2', title: 'Tudo começa no menu inicial',
    text: 'Quando o app abre, aparece o menu inicial. Nele você escolhe o modo. Para abrir esse menu de novo a qualquer momento, clique no joystick esquerdo.',
    bullets: ['O lado verde mostra o modo em uso.', 'Para escolher, aponte o raio do controle direito e aperte o gatilho.'],
    visual: 'modes', preset: 'Abrir o app',
  },
  {
    eyebrow: 'Capítulo 3', title: 'Oito botões controlam tudo',
    text: 'Cada botão tem uma função fixa. Alguns só funcionam em um dos modos, e o app avisa quando um botão não pode ser usado naquele momento.',
    bullets: ['<b>Joystick esquerdo:</b> menu inicial. <b>Y:</b> menu do modo.', '<b>A:</b> instrumentos. <b>Gatilho esquerdo:</b> voz.', '<b>B:</b> avança. <b>X:</b> repete. <b>Joystick direito:</b> captura para a IA.'],
    stage: 'plain', visual: 'controls', preset: 'Abrir o app',
  },
  {
    eyebrow: 'Capítulo 4', title: 'Detecção: o óculos reconhece o que está à sua frente',
    text: 'No modo Detecção, o botão Y abre a escolha do tipo de reconhecimento. O AprilTag lê etiquetas impressas coladas nos objetos. O YOLO reconhece objetos comuns direto pela câmera.',
    bullets: ['AprilTag e YOLO não funcionam ao mesmo tempo.', 'O botão A mostra a lista de instrumentos e as informações de cada um.', 'Segurando o gatilho esquerdo, dá para escolher um instrumento pela voz: “caneca” ou “válvula”.'],
    visual: 'detect', preset: 'Detecção com YOLO',
  },
  {
    eyebrow: 'Capítulo 5', title: 'A IA identifica o objeto por uma foto',
    text: 'Com a identificação por IA ligada, você olha para o objeto e clica no joystick direito. O app tira uma foto, envia para a IA e mostra o que foi reconhecido e a confiança da resposta.',
    bullets: ['Precisa de internet.', 'Enquanto a IA analisa, não dá para começar outra análise.'],
    visual: 'ident', preset: 'Identificar com IA',
  },
  {
    eyebrow: 'Capítulo 6', title: 'Montagem: um passo de cada vez',
    text: 'No modo Montagem, duas janelas ficam lado a lado: o painel de progresso, com o que fazer agora, e o guia visual, com a imagem de como a peça deve ficar.',
    bullets: ['<b>B</b> conclui o passo e avança. <b>X</b> repete o passo.', 'As bolinhas mostram o andamento: verde é feito, amarela é o passo atual.'],
    visual: 'assembly', preset: 'Escolher a montagem',
  },
  {
    eyebrow: 'Capítulo 7', title: 'A IA confere cada passo',
    text: 'Com a montagem assistida ligada, você clica no joystick direito depois de fazer o passo. A IA responde em alguns segundos. Se aprovar, o app já passa para o próximo passo.',
    bullets: ['Se reprovar, corrija o encaixe e capture de novo.', 'Se a peça estiver igual à imagem do guia, você pode avançar com B mesmo assim.', 'Dá para escolher entre dois modelos de IA: GPT-6 Luna Decisions e GPT-5.6 Luna.'],
    visual: 'ai-check', preset: 'Montar com IA',
  },
  {
    eyebrow: 'Capítulo 8', title: 'O guia 3D monta junto com você',
    text: 'Além da imagem, o app mostra um modelo 3D da Mini Prensa no estado do passo atual. Dá para pegar esse modelo com o controle e colocar onde for mais confortável.',
    bullets: ['Aponte para o modelo, segure o gatilho e mova o controle.', 'O modelo usa as mesmas peças da Mini Prensa impressa.'],
    stage: 'plain', visual: 'press-build',
  },
  {
    eyebrow: 'Capítulo 9 · para a equipe técnica', title: 'Como o app decide o que fazer',
    text: 'Os botões passam por um roteador que conhece o modo atual. Ele decide se a ação vale, chama o coordenador de fluxo e os serviços de detecção, montagem e IA.',
    bullets: ['Cena principal: <code>BaseAR.unity</code>, a única do APK.', 'Teclas do Editor imitam os botões do Quest.', 'Ative o “modo dev” no simulador para ver o caminho de cada ação.'],
    stage: 'plain', visual: 'arch',
  },
  {
    eyebrow: 'Pronto', title: 'Agora é com você',
    text: 'Teste os controles no simulador ou explore a Mini Prensa em 3D. No óculos, tudo funciona do mesmo jeito.',
    bullets: [], stage: 'plain', visual: 'press-spin', final: true,
  },
];

const archHTML = `
  <div class="arch">
    <div class="node in"><div class="lbl">Entrada</div><b>QuestInteractionRouter</b>Lê os botões dos controles, a pinça das mãos e as teclas do Editor, e bloqueia o que não vale no modo atual.</div>
    <div class="node core"><div class="lbl">Fluxo</div><b>ARFlowCoordinator</b>Guarda o modo (Detecção ou Montagem) e avisa os menus quando ele muda.</div>
    <div class="node"><div class="lbl">Saída</div><b>HUD</b>Janelas com o mesmo frame: mover, recolher, transparência e fechar.</div>
    <div class="node in"><div class="lbl">Voz</div><b>Whisper → VoiceInstrumentSelector</b>Converte a fala em texto e escolhe o instrumento cadastrado.</div>
    <div class="node core"><div class="lbl">Menus</div><b>DetectionSettingsMenuController</b>Modos de detecção, seleção de montagem, modelo de IA, reiniciar e trocar.</div>
    <div class="node"><div class="lbl">Montagem</div><b>AssemblyRuntimeManager</b>Sequência de passos, avanço, repetição, conclusão e guia 3D.</div>
    <div class="node"><div class="lbl">Percepção</div><b>AprilTag · YOLO (Sentis)</b>Leem a câmera do Quest. Só um fica ligado por vez.</div>
    <div class="node ai"><div class="lbl">IA</div><b>BaseARVlmIntegration</b>Captura a imagem, envia ao serviço e transforma a resposta em aprovado, reprovado, dúvida ou falha.</div>
    <div class="node ai"><div class="lbl">Modelos</div><b>GPT-6 Luna Decisions · GPT-5.6 Luna</b>Escolhidos na seleção de montagem, com a montagem assistida ligada.</div>
  </div>`;

let active = 0;
let timers = [];
let views = {};

function clearTimers() { timers.forEach(clearInterval); timers = []; }

async function mountVisual(ch, stage, idx) {
  clearTimers();
  const v = ch.visual;
  if (v === 'press-spin' || v === 'press-build') {
    if (!views[idx]) views[idx] = createPressView(stage, { autoRotate: true, ghosts: v === 'press-build', step: v === 'press-build' ? 1 : 6, camera: [0.55, 0.24, 0.3] });
    const view = await views[idx];
    if (v === 'press-build') {
      let n = 1;
      timers.push(setInterval(() => { n = n >= 6 ? 1 : n + 1; view.setStep(n === 1 ? 0 : n - 1, false); view.setStep(n); }, 1900));
    }
    return;
  }
  if (v === 'modes') {
    let det = true;
    const draw = () => {
      stage.innerHTML = frame(`
        <div style="font-weight:700;font-size:15px;letter-spacing:2px;margin-bottom:14px"><span style="color:#3ea2e8">◇</span> SELECIONAR O MODO DE OPERAÇÃO</div>
        <div class="switch"><button class="${det ? 'on' : ''}"><b>Detecção</b><small>Identificação de objetos</small></button><div class="knob ${det ? '' : 'right'}"><i></i></div>
        <button class="${det ? '' : 'on'}"><b>Montagem</b><small>Processo guiado</small></button></div>`, { w: 500, style: 'left:50%;top:50%;transform:translate(-50%,-50%)' });
    };
    draw();
    timers.push(setInterval(() => { det = !det; draw(); }, 2200));
    return;
  }
  if (v === 'controls') {
    stage.innerHTML = `<div class="controllers ctrl" style="position:relative;z-index:1;height:100%;background:transparent;border:0;grid-template-columns:1fr 1fr">
      <div class="ctrl-col">${controllerSVG('L')}<h4>ESQUERDO</h4></div><div class="ctrl-col">${controllerSVG('R')}<h4>DIREITO</h4></div>
      <div id="tourCtrlTip" style="position:absolute;left:50%;bottom:18px;transform:translateX(-50%);background:rgba(15,20,26,.92);border:1px solid #3a4655;border-radius:10px;padding:8px 14px;font-size:17px;white-space:nowrap"></div></div>`;
    const seq = [['lstick', 'Joystick esquerdo: menu inicial'], ['Y', 'Y: menu do modo'], ['X', 'X: repete o passo'], ['ltrigger', 'Gatilho esquerdo: voz'],
      ['rtrigger', 'Gatilho direito: seleciona'], ['rstick', 'Joystick direito: captura para a IA'], ['B', 'B: conclui e avança'], ['A', 'A: instrumentos']];
    let i = 0;
    const step = () => {
      stage.querySelectorAll('.press').forEach((g) => g.classList.remove('down'));
      const [b, t] = seq[i % seq.length];
      stage.querySelector(`[data-btn="${b}"]`)?.classList.add('down');
      stage.querySelector('#tourCtrlTip').textContent = t;
      i += 1;
    };
    step();
    timers.push(setInterval(step, 1500));
    return;
  }
  if (v === 'detect') {
    stage.innerHTML = `<div class="yolo-box show" style="z-index:2"><span>chair 88%</span></div>
      ${frame(`<div class="htitle" style="font-size:15px">Modos de detecção</div><div class="hrow" style="background:var(--panel2);padding:5px;border-radius:8px">
        <span class="hbtn" style="flex:1;height:40px;font-size:14px">AprilTag</span><span class="hbtn" style="flex:1;height:40px;font-size:14px;background:transparent">None</span><span class="hbtn on" style="flex:1;height:40px;font-size:14px">YOLO</span></div>`, { w: 300, style: 'left:5%;top:7%;z-index:3' })}`;
    return;
  }
  if (v === 'ident') {
    const draw = (busy) => {
      stage.innerHTML = `<div class="flash ${busy ? 'go' : ''}"></div>${frame(`
        <div class="ghead"><span class="i">i</span><div class="mono" style="font-size:12px"><b>Guia de captura</b><div>Identificação via VLM</div></div></div>
        <div class="chips"><div class="dark"><span>Resultado</span><b>${busy ? '…' : 'Caneca'}</b></div><div class="${busy ? 'dark' : ''}"><span>Confiança</span><b>${busy ? '…' : '91%'}</b></div></div>
        <div class="mono" style="text-align:center;font-size:12px;margin-top:8px;color:var(--text2)">${busy ? 'Analisando a imagem…' : 'Use Menu de detecção > Abrir detalhes.'}</div>`, { w: 320, style: 'left:50%;top:50%;transform:translate(-50%,-50%);z-index:3', foot: false })}`;
    };
    let busy = true; draw(busy);
    timers.push(setInterval(() => { busy = !busy; draw(busy); }, 2000));
    return;
  }
  if (v === 'assembly') {
    let n = 1;
    const draw = () => {
      stage.innerHTML = frame(progressBody(n, MSG.offline), { w: 380, style: 'left:3%;top:9%;z-index:2' })
        + frame(guideBody(n), { w: 380, style: 'right:3%;top:9%;z-index:2' });
    };
    draw();
    timers.push(setInterval(() => { n = n >= 6 ? 1 : n + 1; draw(); }, 2300));
    return;
  }
  if (v === 'ai-check') {
    const seq = [[`Enviando imagem ao GPT-6 Luna Decisions...`, ''], [MSG.validating, ''], [MSG.approved, 'green'], [MSG.capture, ''], [MSG.rejected, 'red'], [MSG.uncertain, 'amber']];
    let i = 0; let n = 3;
    const draw = () => {
      const [m, tone] = seq[i % seq.length];
      if (tone === 'green') n = n >= 6 ? 3 : n + 1;
      stage.innerHTML = `<div class="flash ${i % seq.length === 0 ? 'go' : ''}"></div>` + frame(progressBody(n, m, tone), { w: 420, style: 'left:50%;top:50%;transform:translate(-50%,-50%);z-index:2' });
      i += 1;
    };
    draw();
    timers.push(setInterval(draw, 1700));
    return;
  }
  if (v === 'arch') {
    stage.innerHTML = archHTML;
  }
}

export function initTour(root) {
  root.innerHTML = `<div id="chapters">${CHAPTERS.map((c, i) => `
    <article class="chapter" data-i="${i}">
      <div>
        <div class="eyebrow">${c.eyebrow}</div>
        <h2>${c.title}</h2>
        <p>${c.text}</p>
        ${c.bullets.length ? `<ul>${c.bullets.map((b) => `<li>${b}</li>`).join('')}</ul>` : ''}
        <div class="cta try">
          ${c.preset ? `<a class="btn-ghost" href="#simulador" data-preset="${c.preset}">Experimentar no simulador →</a>` : ''}
          ${c.final ? '<a class="btn-main" href="#simulador">Abrir o simulador</a><a class="btn-ghost" href="#prensa">Ver a Mini Prensa em 3D</a>' : ''}
        </div>
      </div>
      <div class="stage ${c.stage === 'plain' ? 'plain' : ''}"></div>
    </article>`).join('')}</div>
    <nav class="tour-nav">
      <button class="btn-ghost" id="tourPrev">← Anterior</button>
      <div class="tour-dots">${CHAPTERS.map((_, i) => `<button data-go="${i}" aria-label="Capítulo ${i + 1}"></button>`).join('')}</div>
      <span class="tour-count" id="tourCount"></span>
      <button class="btn-main" id="tourNext">Próximo →</button>
    </nav>`;

  const go = (i) => {
    active = Math.max(0, Math.min(CHAPTERS.length - 1, i));
    root.querySelectorAll('.chapter').forEach((el, k) => el.classList.toggle('active', k === active));
    root.querySelectorAll('.tour-dots button').forEach((b, k) => { b.classList.toggle('active', k === active); b.classList.toggle('done', k < active); });
    root.querySelector('#tourCount').textContent = `${active + 1} / ${CHAPTERS.length}`;
    root.querySelector('#tourPrev').disabled = active === 0;
    root.querySelector('#tourNext').style.visibility = active === CHAPTERS.length - 1 ? 'hidden' : 'visible';
    mountVisual(CHAPTERS[active], root.querySelector(`.chapter[data-i="${active}"] .stage`), active);
  };
  root.querySelector('#tourPrev').addEventListener('click', () => go(active - 1));
  root.querySelector('#tourNext').addEventListener('click', () => go(active + 1));
  root.querySelector('.tour-dots').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(+b.dataset.go); });
  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-preset]');
    if (a) setTimeout(() => window.__simPreset?.(a.dataset.preset), 60);
  });
  window.addEventListener('keydown', (e) => {
    if (!document.querySelector('#view-tour').classList.contains('active')) return;
    if (e.key === 'ArrowRight') go(active + 1);
    if (e.key === 'ArrowLeft') go(active - 1);
  });
  go(0);
  return { go, stop: clearTimers };
}
