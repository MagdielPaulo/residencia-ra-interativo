// Tour guiado: capítulos curtos, cada um com uma animação do app.
import { STEPS, MSG } from './data.js';
import { createPressView } from './press.js';
import { controllerSVG } from './simulator.js';
import { shell, FOOT, bodyInitial, bodyDetect, bodyIdent, bodyAsmSel, bodyProgress, bodyGuide, dotsFor } from './hud.js';

// As cenas do tour são desenhadas em 1000×620 e encolhidas para caber no palco.
const scene = (html) => `<div class="tscene">${html}</div>`;
const at = (left, top, width, extra = '') => `left:${left}px;top:${top}px;width:${width}px;${extra}`;

const progress = (n, msg, tone = '', chips = null) => bodyProgress({
  seqName: 'Mini Arbor Press', step: Math.min(n, 6), total: 6, msg, tone, chips,
  text: n > 6 ? 'Todos os passos foram realizados. A montagem foi finalizada.' : STEPS[n - 1].text,
  completed: n > 6, dots: dotsFor(6, Math.min(n, 6), new Set(), n > 6),
});

export const CHAPTERS = [
  {
    eyebrow: 'Capítulo 1', title: 'Um assistente de montagem que você usa no rosto',
    text: 'A aplicação roda no Meta Quest 3. Você continua vendo a sua mesa e as peças de verdade, e o app coloca janelas e um modelo 3D flutuando à sua frente.',
    bullets: ['<b>Detecção:</b> reconhece objetos e mostra informações sobre eles.', '<b>Montagem:</b> guia a montagem da Mini Prensa, passo a passo.', '<b>IA:</b> olha uma foto do que você fez e diz se o passo está certo.'],
    stage: 'plain', visual: 'press-spin',
  },
  {
    eyebrow: 'Capítulo 2', title: 'Tudo começa no menu inicial',
    text: 'Quando o app abre, só o menu inicial aparece. Nele você escolhe o modo. Para voltar a ele a qualquer momento, clique no joystick esquerdo: o menu inicial abre e as outras janelas fecham.',
    bullets: ['O lado verde mostra o modo em uso.', 'Para escolher, aponte o raio do controle direito e aperte o gatilho.', 'Escolher o modo que já está ativo só fecha o menu.'],
    visual: 'modes', preset: 'Abrir o app',
  },
  {
    eyebrow: 'Capítulo 3', title: 'Todas as janelas têm os mesmos controles',
    text: 'A barra de cima de cada janela funciona como uma barra de tarefas. A engrenagem mostra mais quatro botões, logo acima da janela.',
    bullets: ['<b>Escala:</b> segure e arraste para aumentar ou diminuir. <b>Ancoragem:</b> fixa a janela no lugar.', '<b>Foco:</b> com a ancoragem ligada, a janela vira para você. <b>Transparência:</b> deixa ver o que está atrás.', '<b>Mover</b> pelo centro da barra, <b>recolher</b> e <b>fechar</b> à direita.'],
    visual: 'frame', preset: 'Detecção com YOLO',
  },
  {
    eyebrow: 'Capítulo 4', title: 'Oito botões controlam tudo',
    text: 'Cada botão tem uma função fixa. Alguns só funcionam em um dos modos, e o app avisa quando um botão não pode ser usado naquele momento.',
    bullets: ['<b>Joystick esquerdo:</b> menu inicial. <b>Y:</b> menu do modo.', '<b>A:</b> instrumentos. <b>Gatilho esquerdo:</b> voz.', '<b>B:</b> avança. <b>X:</b> repete. <b>Joystick direito:</b> captura para a IA.'],
    stage: 'plain', visual: 'controls', preset: 'Abrir o app',
  },
  {
    eyebrow: 'Capítulo 5', title: 'Detecção: uma janela de cada vez',
    text: 'No modo Detecção, o Y abre os modos de detecção. O AprilTag lê etiquetas impressas coladas nos objetos. O YOLO reconhece objetos comuns direto pela câmera.',
    bullets: ['AprilTag e YOLO não funcionam ao mesmo tempo.', 'Com os modos de detecção abertos, o A não abre os instrumentos. Feche um menu antes de abrir outro.', 'Pela voz: aperte o gatilho esquerdo para abrir a barra, depois segure e diga “caneca” ou “válvula”.'],
    visual: 'detect', preset: 'Detecção com YOLO',
  },
  {
    eyebrow: 'Capítulo 6', title: 'A IA identifica o objeto por uma foto',
    text: 'Com a VLM ligada e os menus fechados, você olha para o objeto e clica no joystick direito. O app tira uma foto, envia para a IA e mostra o que foi reconhecido e a confiança da resposta.',
    bullets: ['Precisa de internet.', 'Enquanto a IA analisa, não dá para começar outra análise.', '<b>Abrir detalhes</b> mostra as informações do instrumento encontrado.'],
    visual: 'ident', preset: 'Identificar com IA',
  },
  {
    eyebrow: 'Capítulo 7', title: 'Montagem: primeiro a seleção, depois os passos',
    text: 'Ao entrar na Montagem, abre só a seleção de montagem. Depois de Continuar, ela fecha e aparecem, lado a lado, o painel de progresso e o guia visual.',
    bullets: ['O Y abre a seleção de novo. Enquanto ela estiver aberta, o progresso e o guia saem da visão.', '<b>B</b> conclui o passo e avança. <b>X</b> repete o passo.', 'As bolinhas mostram o andamento: verde é feito, amarela é o passo atual.'],
    visual: 'assembly', preset: 'Escolher a montagem',
  },
  {
    eyebrow: 'Capítulo 8', title: 'A IA confere cada passo',
    text: 'Com a montagem assistida ligada, você clica no joystick direito depois de fazer o passo. A IA responde em alguns segundos. Se aprovar, o app já passa para o próximo passo.',
    bullets: ['Se reprovar, corrija o encaixe e capture de novo.', 'Se a peça estiver igual à imagem do guia, você pode avançar com B mesmo assim.', 'Dá para escolher entre dois modelos de IA: GPT-6 Luna Decisions e GPT-5.6 Luna.'],
    visual: 'ai-check', preset: 'Montar com IA',
  },
  {
    eyebrow: 'Capítulo 9', title: 'O guia 3D monta junto com você',
    text: 'Além da imagem, o app mostra um modelo 3D da Mini Prensa no estado do passo atual, com as porcas e os parafusos de cada passo. Dá para pegar esse modelo com o controle e colocar onde for mais confortável.',
    bullets: ['Aponte para o modelo, segure o gatilho e mova o controle.', 'Passo 1: duas porcas. Passo 4: quatro parafusos da tampa. Passo 5: parafuso central. Passo 6: o último parafuso.'],
    stage: 'plain', visual: 'press-build',
  },
  {
    eyebrow: 'Capítulo 10 · para a equipe técnica', title: 'Como o app decide o que fazer',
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
  const fit = () => { const sc = stage.querySelector('.tscene'); if (sc) sc.style.setProperty('--k', String(stage.clientWidth / 1000)); };
  if (v === 'modes') {
    let det = true;
    const draw = () => {
      stage.innerHTML = scene(shell({ body: bodyInitial(det), foot: FOOT.initial, style: at(260, 210, 480) }));
      fit();
    };
    draw();
    timers.push(setInterval(() => { det = !det; draw(); }, 2200));
    return;
  }
  if (v === 'frame') {
    const tips = [
      ['[data-act="win-tools"]', 'Engrenagem: mostra ou esconde as funções extras'],
      ['[data-act="win-scale"]', 'Escala: segure e arraste para mudar o tamanho'],
      ['[data-act="win-anchor"]', 'Ancoragem: a janela fica fixa nesse lugar'],
      ['[data-act="win-focus"]', 'Foco: com a ancoragem, a janela vira para você'],
      ['[data-act="win-opacity"]', 'Transparência: deixa ver o que está atrás'],
      ['.mover', 'Mover: arraste pelo centro da barra'],
      ['[data-act="win-collapse"]', 'Recolher: deixa só a barra de cima'],
      ['[data-act="win-close"]', 'Fechar: fecha a janela'],
    ];
    stage.innerHTML = scene(`${shell({ body: bodyDetect({ method: 'YOLO', vlm: true }), foot: FOOT.menu, tools: true, style: at(300, 110, 400) })}
      <div class="tcap" id="frameTip"></div>`);
    fit();
    let i = 0;
    const step = () => {
      stage.querySelectorAll('.tpulse').forEach((el) => el.classList.remove('tpulse'));
      const [sel, txt] = tips[i % tips.length];
      stage.querySelector(sel)?.classList.add('tpulse');
      stage.querySelector('#frameTip').textContent = txt;
      i += 1;
    };
    step();
    timers.push(setInterval(step, 1700));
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
    stage.innerHTML = scene(`<div class="yolo-box show" style="left:60px;top:300px;width:230px;height:280px"><span>chair 88%</span></div>
      ${shell({ body: bodyDetect({ method: 'YOLO', vlm: false }), foot: FOOT.menu, style: at(330, 150, 400) })}
      <div class="tcap warn">Com este menu aberto, o A não abre os instrumentos</div>`);
    fit();
    return;
  }
  if (v === 'ident') {
    const draw = (busy) => {
      stage.innerHTML = scene(`<div class="flash ${busy ? 'go' : ''}"></div>
        ${shell({ body: bodyIdent({ busy, result: busy ? null : { k: 'caneca', c: 91 } }), foot: FOOT.capture, style: at(300, 140, 400) })}`);
      fit();
    };
    let busy = true; draw(busy);
    timers.push(setInterval(() => { busy = !busy; draw(busy); }, 2200));
    return;
  }
  if (v === 'assembly') {
    // 0: só a seleção · 1..6: progresso + guia
    let n = 0;
    const draw = () => {
      if (n === 0) {
        stage.innerHTML = scene(`${shell({ body: bodyAsmSel({ vlm: false, model: 0, seq: 0, pending: null, started: false, busy: false }), foot: FOOT.menu, style: at(290, 150, 420) })}
          <div class="tcap">Ao entrar na Montagem, só a seleção aparece. Toque em Continuar.</div>`);
      } else {
        stage.innerHTML = scene(shell({ body: progress(n, MSG.offline), scale: false, style: at(40, 90, 440) })
          + shell({ body: bodyGuide({ step: n }), foot: FOOT.guide, scale: false, style: at(520, 90, 440) })
          + '<div class="tcap">Depois de Continuar: progresso e guia, lado a lado</div>');
      }
      fit();
    };
    draw();
    timers.push(setInterval(() => { n = n >= 6 ? 0 : n + 1; draw(); }, 2300));
    return;
  }
  if (v === 'ai-check') {
    const seq = [[`Enviando imagem ao GPT-6 Luna Decisions...`, ''], [MSG.validating, ''], [MSG.approved, 'green'], [MSG.capture, ''], [MSG.rejected, 'red'], [MSG.uncertain, 'amber']];
    let i = 0; let n = 3;
    const draw = () => {
      const [m, tone] = seq[i % seq.length];
      if (tone === 'green') n = n >= 6 ? 3 : n + 1;
      const chips = tone === 'green' ? { extra: 0, aus: 0, conf: 99 } : tone === 'red' ? { extra: 0, aus: 1, conf: 64 } : tone === 'amber' ? { extra: 0, aus: 0, conf: 41 } : null;
      stage.innerHTML = scene(`<div class="flash ${i % seq.length === 0 ? 'go' : ''}"></div>${shell({ body: progress(n, m, tone, chips), scale: false, style: at(280, 120, 440) })}`);
      fit();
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
