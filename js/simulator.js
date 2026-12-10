// Simulador do app. As regras seguem o comportamento da cena principal:
// menu inicial, modos Detecção/Montagem, bloqueios de cada botão e respostas da IA.
import { STEPS, SEQUENCES, MODELS, INSTRUMENTS, MSG } from './data.js';
import { createPressView } from './press.js';

const $ = (s, r = document) => r.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const S = {
  mode: 'Detecção',
  initialMenu: true,
  detMenu: false,
  instMenu: false,
  listening: false,
  voiceShown: false,
  voiceText: '',
  voiceTone: '',
  voiceHint: true,
  detMethod: 'AprilTag',
  vlmDet: false,
  identBusy: false,
  ident: null,
  instrument: 'caneca',
  asmOptions: false,
  seq: 0,
  pending: null,
  started: false,
  vlmAsm: false,
  model: 0,
  step: 1,
  stepDone: false,
  validated: new Set(),
  completed: false,
  vstate: 'ready',
  chips: null,
  nextAI: 'aprovar',
  voicePick: 'caneca',
};

let ui = {};
let guide3d = null;

// ---------- registro ----------
function log(text, dev = '', kind = '') {
  const li = document.createElement('li');
  li.className = kind;
  li.innerHTML = `${text}${dev ? `<div class="dev">${dev}</div>` : ''}`;
  ui.log.prepend(li);
  while (ui.log.children.length > 40) ui.log.lastChild.remove();
}

let toastTimer;
function toast(text, kind = '') {
  ui.toast.textContent = text;
  ui.toast.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast.className = 'toast'; }, 2600);
}

function flash() {
  ui.flash.classList.remove('go');
  void ui.flash.offsetWidth;
  ui.flash.classList.add('go');
}

// ---------- janelas ----------
function makeWin(cls, { footer = true, closeYLabel = 'Fechar', footIcon = 'button-y' } = {}) {
  const w = document.createElement('div');
  w.className = `win hidden ${cls}`;
  w.innerHTML = `
    <div class="wbar">
      <div class="l"><button data-act="win-tools" title="Ferramentas"><img src="assets/icons/settings.png" alt=""></button>
        <button data-act="win-opacity" title="Transparência" class="eye" hidden><img src="assets/icons/eye.png" alt=""></button></div>
      <img src="assets/icons/move.png" alt="" class="mover" title="Arraste para mover">
      <div class="r"><button data-act="win-collapse" title="Recolher"><img src="assets/icons/chevrons-down.png" alt=""></button>
        <button data-act="win-close" title="Fechar"><img src="assets/icons/circle-x.png" alt=""></button></div>
    </div>
    <div class="wbody"></div>
    ${footer ? `<div class="wfoot"><span><img src="assets/icons/trigger-right-pressed.png" alt="">Seleção</span><span><img src="assets/icons/${footIcon}.png" alt="">${closeYLabel}</span></div>` : ''}`;
  ui.vp.appendChild(w);
  enableDrag(w, $('.wbar', w));
  return w;
}

function enableDrag(win, handle) {
  let start = null;
  handle.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const r = win.getBoundingClientRect();
    const vp = ui.vp.getBoundingClientRect();
    start = { x: e.clientX, y: e.clientY, l: r.left - vp.left, t: r.top - vp.top };
    win.style.transform = 'none';
    win.style.left = `${start.l}px`;
    win.style.top = `${start.t}px`;
    win.style.right = 'auto';
    win.style.bottom = 'auto';
    handle.setPointerCapture(e.pointerId);
    handle.style.cursor = 'grabbing';
  });
  handle.addEventListener('pointermove', (e) => {
    if (!start) return;
    win.style.left = `${start.l + e.clientX - start.x}px`;
    win.style.top = `${start.t + e.clientY - start.y}px`;
  });
  handle.addEventListener('pointerup', () => {
    if (start) log('Você moveu uma janela arrastando pela barra de cima.', 'WorldSpacePanelDragHandle.OnDrag');
    start = null;
    handle.style.cursor = '';
  });
}

function show(win, on) { win.classList.toggle('hidden', !on); }

// ---------- conteúdo das janelas ----------
function renderInitial() {
  const det = S.mode === 'Detecção';
  $('.wbody', ui.wInitial).innerHTML = `
    <div style="font-weight:700;font-size:16px;letter-spacing:2px;margin-bottom:16px;display:flex;align-items:center;gap:10px">
      <span style="color:#3ea2e8">◇</span> SELECIONAR O MODO DE OPERAÇÃO</div>
    <div class="switch">
      <button class="${det ? 'on' : ''}" data-act="mode" data-mode="Detecção"><b>Detecção</b><small>Identificação de objetos</small></button>
      <div class="knob ${det ? '' : 'right'}"><i></i></div>
      <button class="${det ? '' : 'on'}" data-act="mode" data-mode="Montagem"><b>Montagem</b><small>Processo guiado</small></button>
    </div>`;
}

function renderDetect() {
  const m = S.detMethod;
  const vlmOk = S.vlmDet && !S.identBusy;
  $('.wbody', ui.wDetect).innerHTML = `
    <div class="htitle">Modos de detecção</div>
    <div class="hrow" style="background:var(--panel2);padding:5px;border-radius:8px">
      ${['AprilTag', 'None', 'YOLO'].map((x) => `<button class="hbtn ${m === x ? 'on' : ''}" style="flex:1;height:46px;font-size:16px" data-act="det" data-m="${x}">${x}</button>`).join('')}
    </div>
    <div style="background:var(--panel2);border-radius:8px;margin-top:8px;padding:12px 16px;display:flex;gap:14px;align-items:center">
      <button class="toggle ${S.vlmDet ? 'on' : ''}" data-act="vlm-det" aria-label="Ligar IA"></button>
      <div><div style="font-weight:700;font-size:17px">VLM</div><div style="font-weight:700;font-size:11px;letter-spacing:1px;color:var(--text2)">HABILITAR CAPTURA</div></div>
    </div>
    <div class="hrow" style="margin-top:8px">
      <button class="hbtn" style="flex:1;height:46px;font-size:12px" data-act="ident-select" ${vlmOk ? '' : 'disabled'}>Selecionar<br>identificação</button>
      <button class="hbtn" style="flex:1;height:46px;font-size:12px" data-act="ident-cancel" ${S.identBusy ? '' : 'disabled'}>Cancelar<br>análise</button>
    </div>
    <div class="hrow" style="margin-top:7px">
      <button class="hbtn" style="flex:1;height:42px;font-size:12px" data-act="ident-details" ${S.ident ? '' : 'disabled'}>Abrir detalhes</button>
      <button class="hbtn" style="flex:1;height:42px;font-size:12px" data-act="ident-result" ${S.vlmDet ? '' : 'disabled'}>Ver resultado</button>
    </div>`;
}

function renderInstr() {
  const it = INSTRUMENTS[S.instrument];
  $('.wbody', ui.wInstr).innerHTML = `
    <div class="htitle" style="font-size:14px;letter-spacing:2px">Selecionar instrumento</div>
    ${Object.entries(INSTRUMENTS).map(([k, v]) => `<button class="hbtn ${k === S.instrument ? 'on' : ''}" style="width:100%;height:38px;font-size:16px;text-transform:none;margin-bottom:7px" data-act="instr" data-k="${k}">${v.name}</button>`).join('')}
    <div class="htitle" style="font-size:14px;letter-spacing:2px;margin-top:14px">Info do objeto</div>
    <div class="mono" style="font-size:11.5px;line-height:1.45">
      ${[['NOME', it.name], ['DESCRIÇÃO', it.desc], ['ESPECIFICAÇÕES', it.spec], ['ID', it.id]]
    .map(([a, b]) => `<div style="display:flex;gap:10px;padding:5px 0;border-bottom:1px solid #2b3440"><span style="width:96px;flex:none;color:var(--text2)">${a}</span><span>${b}</span></div>`).join('')}
    </div>`;
}

function renderIdent() {
  const r = S.ident;
  const busy = S.identBusy;
  $('.wbody', ui.wIdent).innerHTML = `
    <div class="ghead"><span class="i">i</span><div class="mono" style="font-size:12.5px"><b>Guia de captura</b><div>Identificação via VLM</div></div></div>
    <div class="chips" style="margin-top:10px">
      <div class="dark"><span>Resultado</span><b>${busy ? '…' : r ? INSTRUMENTS[r.k].name : 'indefinido'}</b></div>
      <div class="${busy || !r ? 'dark' : r.c >= 80 ? '' : 'amber'}"><span>Confiança</span><b>${busy ? '…' : r ? `${r.c}%` : '0%'}</b></div>
    </div>
    <div class="mono" style="text-align:center;font-size:12px;margin-top:10px;color:var(--text2)">${busy ? 'Analisando a imagem…' : r ? 'Use Menu de detecção > Abrir detalhes.' : 'Clique o joystick direito para capturar.'}</div>`;
}

function seqStepNumbers() { return SEQUENCES[S.seq].steps; }
function total() { return seqStepNumbers().length; }
function stepData() { return STEPS[seqStepNumbers()[S.step - 1] - 1]; }

function renderAsmSel() {
  const changing = S.pending !== null && S.pending !== S.seq;
  const busy = S.vstate === 'sending' || S.vstate === 'validating';
  $('.wbody', ui.wAsmSel).innerHTML = `
    <div class="htitle">Seleção de montagem</div>
    <div style="background:var(--panel2);border-radius:8px;padding:12px 14px;display:flex;gap:12px;align-items:center">
      <button class="toggle ${S.vlmAsm ? 'on' : ''}" data-act="vlm-asm" aria-label="Montagem assistida"></button>
      <div><div style="font-weight:700;font-size:17px">VLM</div><div style="font-size:12px;color:var(--text2);font-weight:600">montagem assistida ${S.vlmAsm ? 'ativada' : 'desativada'}</div></div>
      ${S.vlmAsm ? `<select class="hsel" data-act="model" style="margin-left:auto" ${busy ? 'disabled' : ''}>${MODELS.map((m, i) => `<option value="${i}" ${i === S.model ? 'selected' : ''}>${m}</option>`).join('')}</select>` : ''}
    </div>
    <div style="background:#2c3a3c;border-radius:8px;margin-top:8px;padding:10px;text-align:center">
      <select class="hsel" data-act="seq" style="width:100%;font-size:17px;background:transparent;text-align:center" ${busy ? 'disabled' : ''}>
        ${SEQUENCES.map((q, i) => `<option value="${i}" style="background:#1b222b" ${i === (S.pending ?? S.seq) ? 'selected' : ''}>${q.name}</option>`).join('')}
      </select>
    </div>
    <div class="hrow" style="margin-top:8px">
      <button class="hbtn" style="flex:1;height:54px;font-size:15px" data-act="asm-start">${changing ? 'Trocar' : 'Continuar'}</button>
      <button class="hbtn" style="flex:1;height:54px;font-size:15px" data-act="asm-restart" ${S.started && !changing && !busy ? '' : 'disabled'}>Reiniciar</button>
      <button class="hbtn" style="flex:1;height:54px;font-size:15px" data-act="asm-cancel" ${changing ? '' : 'disabled'}>Cancelar</button>
    </div>`;
}

function statusInfo() {
  const v = S.vstate;
  if (S.completed) return [MSG.completed, 'green', '✓'];
  if (v === 'sending') return [`Enviando imagem ao ${MODELS[S.model]}...`, '', '⛶'];
  if (v === 'validating') return [MSG.validating, '', '⛶'];
  if (v === 'approved') return [MSG.approved, 'green', '✓'];
  if (v === 'rejected') return [MSG.rejected, 'red', '⛶'];
  if (v === 'uncertain') return [MSG.uncertain, 'amber', '⛶'];
  if (v === 'failed') return [MSG.failed, 'red', '⛶'];
  return [S.vlmAsm ? MSG.capture : MSG.offline, '', '⛶'];
}

function renderProgress() {
  const [msg, tone, icon] = statusInfo();
  const t = total();
  const c = S.chips || { extra: 0, aus: 0, conf: null };
  const confTone = c.conf == null ? 'dark' : c.conf >= 80 ? '' : c.conf >= 50 ? 'amber' : 'red';
  const dots = seqStepNumbers().map((_, i) => {
    const n = i + 1;
    const done = S.validated.has(n) || (S.completed) || (n < S.step);
    const cur = n === S.step && !S.completed;
    return `<i class="${cur ? 'cur' : done ? 'done' : ''}"></i>`;
  }).join('');
  const busy = S.vstate === 'sending' || S.vstate === 'validating';
  $('.wbody', ui.wProgress).innerHTML = `
    <div style="display:flex;align-items:center;gap:12px">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
      <div class="mono" style="font-size:12px;line-height:1.35"><div style="color:var(--text2)">Montagem selecionada</div><b>${SEQUENCES[S.seq].name}</b></div>
      <div class="counter ${S.completed ? 'done' : ''}">${S.step} de ${t}</div>
    </div>
    <div class="statusbar ${tone}" style="margin-top:10px">${icon}&nbsp; ${msg}</div>
    <div class="chips">
      <div class="${c.aus && c.aus > 0 ? '' : ''}"><span>Peças Extras</span><b>${c.extra}</b></div>
      <div class="${c.aus > 0 ? 'amber' : ''}"><span>Peças Ausentes</span><b>${c.aus}</b></div>
      <div class="${confTone}"><span>Confiança</span><b>${c.conf == null ? '–' : `${c.conf}%`}</b></div>
    </div>
    <div class="stepbox"><small>${S.completed ? 'Próximo passo' : 'Passo atual'}</small>${S.completed ? 'Concluir a montagem' : stepData().text}</div>
    <div class="navrow">
      <button data-act="prev" ${S.step <= 1 || busy ? 'disabled' : ''} aria-label="Passo anterior">‹</button>
      <div class="dots">${dots}</div>
      <button data-act="next" ${S.completed || busy ? 'disabled' : ''} aria-label="Próximo passo">›</button>
    </div>`;
}

function renderGuide() {
  const st = stepData();
  $('.wbody', ui.wGuide).innerHTML = `
    <div class="ghead"><span class="i">i</span><div class="mono" style="font-size:12.5px;line-height:1.35"><b>Guia Visual</b><div>Resultado esperado para o passo ${S.step}</div></div></div>
    <div class="gbody"><img src="${st.img}" alt="Resultado esperado do passo"><div class="gtip"><small>Dica de montagem</small>${st.text}</div></div>
    <div class="ghints"><span><i>R</i>Capturar</span><span><i>X</i>Repetir</span><span><i>B</i>Avançar</span></div>`;
}

function renderVoice() {
  ui.voice.classList.toggle('hidden', !(S.listening || S.voiceShown));
  $('.voice-hint', ui.voice).style.display = S.voiceHint && S.listening ? 'flex' : 'none';
  const strip = $('.voice-strip', ui.voice);
  strip.classList.toggle('listening', S.listening);
  strip.style.background = S.voiceTone === 'ok' ? 'var(--green)' : S.voiceTone === 'warn' ? 'var(--amber)' : '';
  $('.vtext', strip).textContent = S.listening ? 'Ouvindo comando...' : S.voiceText || 'Aguardando comando de voz...';
}

function renderState() {
  const rows = [
    ['Modo', S.mode],
    ['Menu inicial', S.initialMenu ? 'aberto' : 'fechado'],
    ['Detecção', S.detMethod],
    ['IA na detecção', S.vlmDet ? 'ligada' : 'desligada'],
    ['Montagem', SEQUENCES[S.seq].name],
    ['Passo', S.completed ? 'concluída' : `${S.step} de ${total()}`],
    ['IA na montagem', S.vlmAsm ? 'ligada' : 'desligada'],
    ['Modelo', S.vlmAsm ? MODELS[S.model] : '—'],
  ];
  ui.state.innerHTML = rows.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('');
}

function render() {
  const det = S.mode === 'Detecção';
  ui.vp.classList.toggle('assembly', !det);
  ui.tag.innerHTML = `VISÃO DO ÓCULOS · <b>${S.mode.toUpperCase()}</b>`;
  ui.reticle.style.display = det && !S.initialMenu ? '' : 'none';
  document.getElementById('reticleText').textContent = S.detMethod === 'None' ? 'Nenhum método de detecção ativo' : `Detectando · ${S.detMethod}`;
  ui.yolo.classList.toggle('show', det && S.detMethod === 'YOLO' && !S.initialMenu);
  ui.chip.style.display = det ? '' : 'none';
  ui.chip.innerHTML = det
    ? `<i style="background:${S.detMethod === 'None' ? 'var(--neutral)' : 'var(--green)'}"></i>${S.detMethod === 'AprilTag' ? 'AprilTag: procurando etiquetas' : S.detMethod === 'YOLO' ? 'YOLO: ligada' : 'Detecção desligada'}`
    : '';

  renderInitial(); show(ui.wInitial, S.initialMenu);
  renderDetect(); show(ui.wDetect, det && S.detMenu);
  renderInstr(); show(ui.wInstr, det && S.instMenu);
  renderIdent(); show(ui.wIdent, det && S.vlmDet && (S.identBusy || S.ident !== null || S.identShown));
  renderAsmSel(); show(ui.wAsmSel, !det && S.asmOptions);
  renderProgress(); show(ui.wProgress, !det);
  renderGuide(); show(ui.wGuide, !det);
  show(ui.wGuide3d, !det);
  if (guide3d && !det) guide3d.setStep(S.completed ? 6 : seqStepNumbers()[S.step - 1]);
  renderVoice();
  renderState();
}

// ---------- botões dos controles ----------
function blocked(msg, dev) { toast(msg, 'warn'); log(msg, dev, 'warn'); }

const INPUT = {
  lstick() {
    if (S.listening) return blocked('Termine o comando de voz antes.', 'Router: bloqueado em VoiceListening');
    S.initialMenu = !S.initialMenu;
    log(S.initialMenu ? 'Menu inicial aberto.' : 'Menu inicial fechado.', `QuestInteractionRouter: LeftHand/thumbstickClicked → OnInitialMenuVisibilityRequested(${S.initialMenu})`);
  },
  Y() {
    if (S.initialMenu) return blocked('Feche o menu inicial primeiro.', 'Router: Y bloqueado com o menu inicial aberto');
    if (S.listening) return blocked('Termine o comando de voz antes.', 'Router: bloqueado em VoiceListening');
    if (S.mode === 'Detecção') {
      S.detMenu = !S.detMenu;
      log(S.detMenu ? 'Abriu os modos de detecção.' : 'Fechou os modos de detecção.', 'Router: LeftHand/secondaryButton → OnToggleDetectionMenuRequested');
    } else {
      S.asmOptions = !S.asmOptions;
      if (!S.asmOptions) S.pending = null;
      log(S.asmOptions ? 'Abriu a seleção de montagem.' : 'Fechou a seleção de montagem.', 'Router: LeftHand/secondaryButton → OnToggleAssemblyOptionsRequested');
    }
  },
  A() {
    if (S.initialMenu) return blocked('Feche o menu inicial primeiro.', 'Router: A bloqueado com o menu inicial aberto');
    if (S.mode !== 'Detecção') return blocked('O botão A não tem função na Montagem.', 'Router: A bloqueado em AppMode.Assembly');
    if (S.listening) return blocked('Termine o comando de voz antes.', 'Router: bloqueado em VoiceListening');
    S.instMenu = !S.instMenu;
    log(S.instMenu ? 'Abriu o menu de instrumentos.' : 'Fechou o menu de instrumentos.', 'Router: RightHand/primaryButton → ARFlowCoordinator.ToggleManualMenu()');
  },
  B() {
    if (S.mode !== 'Montagem') return log('O botão B não faz nada no modo Detecção.', 'Router: B ignorado em AppMode.Detection');
    if (S.initialMenu) return blocked('Feche o menu inicial primeiro.', 'Router: B bloqueado com o menu inicial aberto');
    if (isValidating()) return blocked('Espere a IA terminar a análise.', 'AssemblyRuntimeManager: IsStepValidationInFlight');
    if (S.completed) return log('A montagem já foi concluída.', 'NextStep ignorado: IsAssemblyCompleted');
    next(true);
  },
  X() {
    if (S.mode !== 'Montagem') return log('O botão X não faz nada no modo Detecção.', 'Router: X ignorado em AppMode.Detection');
    if (S.initialMenu) return blocked('Feche o menu inicial primeiro.', 'Router: X bloqueado com o menu inicial aberto');
    if (isValidating()) return blocked('Espere a IA terminar a análise.', 'AssemblyRuntimeManager: IsStepValidationInFlight');
    S.stepDone = false; S.vstate = 'ready'; S.chips = null; S.completed = false; S.validated.delete(S.step);
    log(`Repetindo o passo ${S.step}.`, 'AssemblyRuntimeManager.RepeatCurrentStep()');
  },
  rstick() {
    if (S.listening) return blocked('Termine o comando de voz antes.', 'Router: bloqueado em VoiceListening');
    if (S.initialMenu) return blocked('Feche o menu inicial para capturar.', 'Router: captura bloqueada com o menu inicial aberto');
    if (S.mode === 'Detecção') return identify();
    return validate();
  },
  rtrigger() {
    log('O gatilho direito seleciona o que o raio aponta. Aqui, clique com o mouse nas janelas.', 'Router: Right Trigger Select → UI sob o raio');
  },
};

function isValidating() { return S.vstate === 'sending' || S.vstate === 'validating'; }

function next(manual) {
  S.validated.add(S.step);
  if (S.step >= total()) {
    S.completed = true; S.vstate = 'ready';
    log('Montagem concluída!', manual ? 'AssemblyRuntimeManager.NextStep() → CompleteCurrentStep() (avanço manual)' : 'AdvanceApprovedStep() → OnAssemblyCompleted', 'ok');
    return;
  }
  S.step += 1; S.stepDone = false; S.chips = null;
  if (manual) S.vstate = 'ready';
  log(`${manual ? 'Avançou' : 'A IA aprovou e o app avançou'} para o passo ${S.step}.`, manual ? 'AssemblyRuntimeManager.NextStep() (override manual)' : 'AssemblyRuntimeManager.AdvanceApprovedStep()', 'ok');
}

async function identify() {
  if (S.detMenu) return blocked('Feche a janela de detecção para capturar.', 'Router: captura VLM só com o menu de detecção fechado');
  if (!S.vlmDet) return blocked('A IA está desligada. Ligue em Y › VLM Habilitar captura.', 'BaseARVlmIntegration: Captura ignorada: a VLM experimental está desligada.');
  if (S.identBusy) return blocked('Já existe uma análise em andamento. Aguarde o resultado.', 'BaseARVlmIntegration: IsRunning');
  flash();
  S.identBusy = true; S.ident = null; S.identShown = true; render();
  log('Foto enviada para a IA identificar o objeto.', 'BaseARVlmIntegration.RequestCapture(Identification) → VlmRelayClient');
  await wait(1900);
  if (!S.identBusy) return;
  S.identBusy = false;
  const k = S.instrument;
  S.ident = { k, c: 91 };
  log(`A IA identificou: ${INSTRUMENTS[k].name} (91%).`, 'VlmExperimentController: Success → ShowIdentifiedInstrument', 'ok');
  render();
}

async function validate() {
  if (S.asmOptions) return blocked('Feche as opções com Continuar ou Fechar para capturar.', 'Router: validação bloqueada com a seleção de montagem aberta');
  if (!S.vlmAsm) return blocked('A IA da montagem está desligada. Use B para avançar.', 'Router: validação só com a VLM de montagem ligada');
  if (S.completed) return log('A montagem já foi concluída.', '');
  if (isValidating()) return blocked('Já existe uma validação VLM em andamento.', 'BaseARVlmIntegration: IsAssemblyValidationInFlight');
  flash();
  S.vstate = 'sending'; render();
  log(`Foto do passo ${S.step} enviada para a IA (${MODELS[S.model]}).`, `BaseARVlmIntegration.RequestStepValidation() → backend ${S.model === 0 ? 'Decisions' : 'ChatCompletions'}`);
  await wait(1100);
  if (S.vstate !== 'sending') return;
  S.vstate = 'validating'; render();
  await wait(1000);
  if (S.vstate !== 'validating') return;
  let out = S.nextAI;
  if (out === 'aleatorio') out = ['aprovar', 'aprovar', 'reprovar', 'incerto', 'falha'][Math.floor(Math.random() * 5)];
  if (out === 'aprovar') {
    S.chips = { extra: 0, aus: 0, conf: 93 };
    S.vstate = 'approved';
    next(false);
  } else if (out === 'reprovar') {
    S.chips = { extra: 0, aus: 1, conf: 64 }; S.vstate = 'rejected';
    log('A IA reprovou o passo. Corrija e capture de novo, ou avance com B.', 'VlmStepVerdictOutcome.Incorrect → mantém o passo', 'err');
  } else if (out === 'incerto') {
    S.chips = { extra: 0, aus: 0, conf: 41 }; S.vstate = 'uncertain';
    log('A IA ficou em dúvida. Mostre a peça por outro ângulo.', 'VlmStepVerdictOutcome.Uncertain → mantém o passo', 'warn');
  } else {
    S.chips = null; S.vstate = 'failed';
    log('A análise falhou. Tente capturar de novo.', 'VlmStepVerdictOutcome.Failed', 'err');
  }
  render();
}

// voz (segurar o gatilho esquerdo)
let voiceTimer;
function voiceDown() {
  if (S.mode !== 'Detecção') return blocked('O comando de voz só funciona no modo Detecção.', 'Router: gatilho esquerdo bloqueado em AppMode.Assembly');
  if (S.initialMenu) return blocked('Feche o menu inicial primeiro.', 'Router: push-to-talk bloqueado com o menu inicial aberto');
  if (S.listening) return;
  clearTimeout(voiceTimer);
  S.listening = true; S.voiceShown = true; S.voiceTone = ''; S.detMenu = false;
  log('Ouvindo… segure o gatilho e fale.', 'BaseARVoicePushToTalkInput → VoiceListening');
  render();
}
async function voiceUp() {
  if (!S.listening) return;
  S.listening = false;
  S.voiceText = 'Processando comando...'; render();
  await wait(700);
  const pick = S.voicePick;
  if (pick === 'nada') {
    S.voiceText = 'Comando de voz vazio ou não reconhecido.'; S.voiceTone = 'warn';
    log('O app não entendeu o comando de voz.', 'VoiceInstrumentSelector: commandRejected', 'warn');
  } else {
    S.instrument = pick; S.voiceText = `Selecionado: ${INSTRUMENTS[pick].name}`; S.voiceTone = 'ok'; S.instMenu = true;
    log(`Comando “${pick === 'caneca' ? 'caneca' : 'válvula'}” entendido: ${INSTRUMENTS[pick].name} selecionado.`, `Whisper → VoiceInstrumentSelector.OnVoiceSelect → ARFlowCoordinator.OnManualInstrumentSelected(${INSTRUMENTS[pick].id})`, 'ok');
  }
  render();
  voiceTimer = setTimeout(() => { S.voiceShown = false; S.voiceText = ''; S.voiceTone = ''; render(); }, 5000);
}

function press(btn) {
  const el = ui.ctrl.querySelector(`[data-btn="${btn}"]`);
  if (el) { el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 160); }
  INPUT[btn]();
  render();
}

// ---------- ações nas janelas ----------
function onAction(e) {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;
  const win = t.closest('.win');
  switch (act) {
    case 'mode': {
      const m = t.dataset.mode;
      if (m === S.mode) { S.initialMenu = false; log('Esse modo já estava ativo. O menu só fechou.', 'InitialMenuController: modo já ativo → SetMenuVisibility(false)'); break; }
      S.mode = m; S.initialMenu = false; S.voiceShown = false; S.listening = false;
      S.vstate = isValidating() ? 'ready' : S.vstate;
      if (m === 'Montagem') {
        S.detMenu = false; S.instMenu = false; S.asmOptions = true; S.vlmAsm = false; S.pending = null;
        log('Entrou no modo Montagem. A seleção de montagem abriu sozinha e a IA começou desligada.', 'ARFlowCoordinator.SetAppMode(Assembly) → abre seleção; assemblyValidationEnabled = false');
      } else {
        S.asmOptions = false;
        log('Entrou no modo Detecção.', 'ARFlowCoordinator.SetAppMode(Detection)');
      }
      break;
    }
    case 'det': {
      const m = t.dataset.m;
      const old = S.detMethod; S.detMethod = m;
      const extra = (m === 'YOLO' && old === 'AprilTag') || (m === 'AprilTag' && old === 'YOLO') ? ` ${old} foi desligado.` : '';
      log(m === 'None' ? 'Detecção desligada.' : `Detecção por ${m} ligada.${extra}`, `DetectionSettingsMenuController.ApplyExclusiveDetection(${m})`);
      break;
    }
    case 'vlm-det':
      S.vlmDet = !S.vlmDet;
      if (!S.vlmDet) { S.identBusy = false; S.identShown = false; }
      log(S.vlmDet ? 'Identificação por IA ligada.' : 'Identificação por IA desligada.', 'DetectionSetup.DetectionToggle → BaseARVlmIntegration.SetExperimentalEnabled');
      break;
    case 'ident-select':
      S.detMenu = false; S.identShown = true;
      log('Identificação selecionada. Aponte para o objeto e clique no joystick direito.', 'DetectionSettingsMenuController.BeginVlmFromMenu(Identification) → CloseMenu()');
      break;
    case 'ident-cancel':
      S.identBusy = false;
      log('Análise cancelada.', 'BaseARVlmIntegration.Cancel()', 'warn');
      break;
    case 'ident-details':
      S.detMenu = false; S.instMenu = true; S.instrument = S.ident.k;
      log(`Abrindo as informações de ${INSTRUMENTS[S.ident.k].name}.`, 'BaseARVlmIntegration.ShowIdentifiedInstrument()');
      break;
    case 'ident-result':
      S.detMenu = false; S.identShown = true;
      log('Voltou à tela de detecção com o resultado da IA.', 'CloseMenu(); ARFlowCoordinator.EnterDetectionMode()');
      break;
    case 'instr':
      S.instrument = t.dataset.k;
      log(`Mostrando as informações de ${INSTRUMENTS[S.instrument].name}.`, `InstrumentMenuController.ShowItemDetails(${INSTRUMENTS[S.instrument].id})`);
      break;
    case 'vlm-asm':
      if (isValidating()) return blocked('Espere a análise terminar.', '');
      S.vlmAsm = !S.vlmAsm; S.vstate = 'ready';
      log(S.vlmAsm ? 'Montagem assistida ligada: a IA vai conferir cada passo.' : 'Montagem assistida desligada: avance com B.', `BaseARVlmIntegration.SetAssemblyValidationEnabled(${S.vlmAsm})`);
      break;
    case 'asm-start': {
      const changing = S.pending !== null && S.pending !== S.seq;
      if (changing) {
        S.seq = S.pending; resetSeq();
        log(`Trocou para “${SEQUENCES[S.seq].name}”. A montagem começa no passo 1.`, 'DetectionSettingsMenuController.ConfirmSequenceChange() → InitializeSequence()', 'ok');
      } else {
        log(S.started ? 'Continuando a montagem.' : 'Montagem iniciada.', 'Iniciar/Continuar → CloseMenu()');
      }
      S.pending = null; S.started = true; S.asmOptions = false;
      break;
    }
    case 'asm-restart':
      resetSeq();
      log('Montagem reiniciada no passo 1. Toque em Continuar para fechar a janela.', 'ConfirmSequenceChange() → ResetAssemblySession(); InitializeSequence(sequence)', 'ok');
      break;
    case 'asm-cancel':
      S.pending = null;
      log('Troca cancelada. A montagem atual continua de onde estava.', 'CancelSequenceChange()');
      break;
    case 'prev':
      if (S.step > 1) { S.step -= 1; S.completed = false; S.vstate = 'ready'; S.chips = null; log(`Voltou para o passo ${S.step}.`, 'AssemblyRuntimeManager.PreviousStep()'); }
      break;
    case 'next':
      next(true);
      break;
    case 'win-close':
      closeWin(win);
      break;
    case 'win-collapse':
      win.classList.toggle('collapsed');
      log(win.classList.contains('collapsed') ? 'Janela recolhida.' : 'Janela aberta de novo.', 'WindowBehavior.RecoilButtonClicked()');
      break;
    case 'win-tools': {
      const eye = $('.eye', win); eye.hidden = !eye.hidden;
      log('A engrenagem mostra botões extras, como o da transparência.', 'WindowBehavior.toggletoolsbar()');
      break;
    }
    case 'win-opacity': {
      const o = win.style.opacity === '0.55' ? '1' : '0.55'; win.style.opacity = o;
      log(o === '1' ? 'Janela opaca de novo.' : 'Janela mais transparente.', 'WindowBehavior.ChangeOpacity()');
      break;
    }
    default:
  }
  render();
}

function onChange(e) {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  if (t.dataset.act === 'model') {
    S.model = +t.value;
    log(`Modelo da IA trocado para ${MODELS[S.model]}. A montagem continua no mesmo passo.`, `VlmExperimentController.TrySetAssemblyBackend(${S.model === 0 ? 'Decisions' : 'ChatCompletions'})`, 'warn');
  }
  if (t.dataset.act === 'seq') {
    const v = +t.value;
    S.pending = v === S.seq ? null : v;
    log(v === S.seq ? 'Mantida a montagem atual.' : `“${SEQUENCES[v].name}” escolhida. Toque em Trocar para começar, ou Cancelar.`, 'DetectionSettingsMenuController.RequestSequenceChange()');
  }
  render();
}

function closeWin(win) {
  if (win === ui.wInitial) S.initialMenu = false;
  else if (win === ui.wDetect) S.detMenu = false;
  else if (win === ui.wInstr) S.instMenu = false;
  else if (win === ui.wAsmSel) { S.asmOptions = false; S.pending = null; }
  else if (win === ui.wIdent) { S.identShown = false; S.ident = null; }
  else if (win === ui.wProgress || win === ui.wGuide) { win.classList.add('hidden'); log('Janela fechada. Aperte Y e Continuar para ver de novo.', 'WindowBehavior.CloseButton'); return; }
  log('Janela fechada.', 'WindowBehavior.CloseButton');
}

function resetSeq() {
  S.step = 1; S.stepDone = false; S.validated = new Set(); S.completed = false; S.vstate = 'ready'; S.chips = null;
}

// ---------- desenho dos controles ----------
export function controllerSVG(side) {
  const L = side === 'L';
  const cx = 150; const cy = 150;
  const js = [cx + (L ? -38 : 38), cy - 30];
  const low = [cx + (L ? 34 : -34), cy + 8];
  const up = [cx + (L ? 10 : -10), cy - 52];
  const ids = L ? { trig: 'ltrigger', js: 'lstick', low: 'X', up: 'Y' } : { trig: 'rtrigger', js: 'rstick', low: 'A', up: 'B' };
  return `<svg width="300" height="270" viewBox="0 0 300 270" font-family="Rajdhani">
    <path d="M${cx - 70},${cy - 95} Q${cx},${cy - 175} ${cx + 70},${cy - 95}" fill="none" stroke="#9aa4b0" stroke-width="16" stroke-linecap="round"/>
    <g class="press" data-btn="${ids.trig}"><rect x="${cx - 48}" y="${cy - 124}" width="96" height="28" rx="10" fill="#6b7682"/>
      <text x="${cx}" y="${cy - 105}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">GATILHO</text></g>
    <ellipse cx="${cx}" cy="${cy}" rx="92" ry="98" fill="#d5dbe2" stroke="#9aa4b0" stroke-width="3"/>
    <path d="M${cx - 48},${cy + 70} Q${cx},${cy + 190} ${cx + 48},${cy + 70}" fill="#d5dbe2" stroke="#9aa4b0" stroke-width="3"/>
    <g class="press" data-btn="${ids.js}"><circle cx="${js[0]}" cy="${js[1]}" r="27" fill="#2a3138"/><circle cx="${js[0]}" cy="${js[1]}" r="17" fill="#3f4852"/></g>
    <g class="press" data-btn="${ids.low}"><circle cx="${low[0]}" cy="${low[1]}" r="18" fill="#2a3138"/><text x="${low[0]}" y="${low[1] + 6}" text-anchor="middle" font-size="18" font-weight="700" fill="#fff">${ids.low}</text></g>
    <g class="press" data-btn="${ids.up}"><circle cx="${up[0]}" cy="${up[1]}" r="18" fill="#2a3138"/><text x="${up[0]}" y="${up[1] + 6}" text-anchor="middle" font-size="18" font-weight="700" fill="#fff">${ids.up}</text></g>
  </svg>`;
}

function buildControllers() {
  ui.ctrl.innerHTML = `
    <div class="ctrl-col ctrl">${controllerSVG('L')}<h4>CONTROLE ESQUERDO</h4></div>
    <div class="ctrl-help" id="ctrlHelp">Clique nos botões dos controles.<br><b>Gatilho esquerdo:</b> segure para falar.<br><b>Joystick:</b> clique para apertar.</div>
    <div class="ctrl-col ctrl">${controllerSVG('R')}<h4>CONTROLE DIREITO</h4></div>`;
  const help = {
    lstick: 'Abre e fecha o menu inicial', Y: 'Abre e fecha o menu do modo', X: 'Repete o passo (Montagem)', ltrigger: 'Segure para dar um comando de voz (Detecção)',
    rstick: 'Captura uma imagem para a IA', B: 'Conclui o passo e avança (Montagem)', A: 'Menu de instrumentos (Detecção)', rtrigger: 'Seleciona o que o raio aponta',
  };
  ui.ctrl.querySelectorAll('.press').forEach((g) => {
    const b = g.dataset.btn;
    g.addEventListener('mouseenter', () => { $('#ctrlHelp').innerHTML = `<b>${({ lstick: 'Clique no joystick esquerdo', rstick: 'Clique no joystick direito', ltrigger: 'Gatilho esquerdo', rtrigger: 'Gatilho direito' })[b] || `Botão ${b}`}</b><br>${help[b]}`; });
    if (b === 'ltrigger') {
      g.addEventListener('pointerdown', (e) => { e.preventDefault(); g.classList.add('down'); voiceDown(); });
      const up = () => { g.classList.remove('down'); voiceUp(); };
      g.addEventListener('pointerup', up);
      g.addEventListener('pointerleave', () => { if (S.listening) up(); });
    } else {
      g.addEventListener('click', () => press(b));
    }
  });
}

// ---------- montagem da tela ----------
export async function initSimulator() {
  ui = {
    vp: $('#viewport'), log: $('#log'), state: $('#stateGrid'), toast: $('#toast'), flash: $('#flash'),
    tag: $('#vpTag'), reticle: $('#reticle'), yolo: $('#yoloBox'), ctrl: $('#controllers'),
  };
  ui.chip = document.createElement('div');
  ui.chip.className = 'status-chip';
  Object.assign(ui.chip.style, { position: 'absolute', left: '14px', bottom: '14px', zIndex: 31 });
  ui.vp.appendChild(ui.chip);

  ui.wInitial = makeWin('w-initial', { footIcon: 'button-y' });
  $('.wfoot span:last-child', ui.wInitial).innerHTML = '<span style="font-family:var(--mono);font-size:11px;border:1.5px solid #fff;border-radius:50%;width:17px;height:17px;display:inline-grid;place-items:center">L</span>Fechar';
  ui.wDetect = makeWin('w-detect');
  ui.wInstr = makeWin('w-instr', { footer: false });
  ui.wIdent = makeWin('ident-card', { footer: false });
  ui.wAsmSel = makeWin('w-asmsel');
  ui.wProgress = makeWin('w-progress');
  ui.wGuide = makeWin('w-guide');

  ui.wGuide3d = document.createElement('div');
  ui.wGuide3d.className = 'win w-guide3d hidden';
  ui.wGuide3d.innerHTML = '<span class="g3label">Guia 3D · arraste para mover</span>';
  ui.vp.appendChild(ui.wGuide3d);
  enableDrag(ui.wGuide3d, ui.wGuide3d);

  ui.voice = document.createElement('div');
  ui.voice.className = 'voicebar hidden';
  ui.voice.innerHTML = `
    <div class="voice-hint">Aperte e segure <img src="assets/icons/trigger-right.png" style="width:18px;transform:scaleX(-1)" alt="gatilho esquerdo"> para enviar um comando de voz.
      <button data-act="voice-hide">Não mostrar novamente</button></div>
    <div class="voice-strip"><span style="font-size:10px;font-weight:700;color:#555">MIC</span><span class="mic"></span><b class="vtext">Ouvindo comando...</b>
      <span class="wave">${'<i></i>'.repeat(9)}</span></div>`;
  ui.vp.appendChild(ui.voice);
  ui.voice.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="voice-hide"]')) { S.voiceHint = false; log('O aviso do comando de voz não vai mais aparecer.', 'VoiceFeedbackUI: não mostrar novamente'); render(); }
  });

  ui.vp.addEventListener('click', onAction);
  ui.vp.addEventListener('change', onChange);
  buildControllers();

  // resposta da IA e comando de voz simulados
  const ai = [['aprovar', 'Aprovar'], ['reprovar', 'Reprovar'], ['incerto', 'Em dúvida'], ['falha', 'Falhar'], ['aleatorio', 'Aleatório']];
  $('#aiPick').innerHTML = ai.map(([k, l]) => `<button data-k="${k}" class="${k === S.nextAI ? 'sel' : ''}">${l}</button>`).join('');
  $('#aiPick').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    S.nextAI = b.dataset.k; $('#aiPick').querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
  });
  const vp = [['caneca', '“caneca”'], ['gasvent', '“válvula”'], ['nada', 'algo que o app não entende']];
  $('#voicePick').innerHTML = vp.map(([k, l]) => `<button data-k="${k}" class="${k === S.voicePick ? 'sel' : ''}">${l}</button>`).join('');
  $('#voicePick').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    S.voicePick = b.dataset.k; $('#voicePick').querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
  });

  // atalhos
  const presets = {
    'Abrir o app': () => Object.assign(S, { mode: 'Detecção', initialMenu: true, detMenu: false, instMenu: false, detMethod: 'AprilTag', vlmDet: false, identShown: false, ident: null }),
    'Detecção com YOLO': () => Object.assign(S, { mode: 'Detecção', initialMenu: false, detMenu: true, instMenu: false, detMethod: 'YOLO' }),
    'Identificar com IA': () => Object.assign(S, { mode: 'Detecção', initialMenu: false, detMenu: true, instMenu: false, vlmDet: true }),
    'Escolher a montagem': () => { Object.assign(S, { mode: 'Montagem', initialMenu: false, asmOptions: true, vlmAsm: false, pending: null, started: false, seq: 0 }); resetSeq(); },
    'Montar com IA': () => { Object.assign(S, { mode: 'Montagem', initialMenu: false, asmOptions: false, vlmAsm: true, started: true, seq: 0 }); resetSeq(); S.step = 3; S.validated = new Set([1, 2]); },
    'Montagem concluída': () => { Object.assign(S, { mode: 'Montagem', initialMenu: false, asmOptions: false, started: true, seq: 0 }); resetSeq(); S.step = 6; S.validated = new Set([1, 2, 3, 4, 5, 6]); S.completed = true; },
  };
  $('#presets').innerHTML = Object.keys(presets).map((k) => `<button>${k}</button>`).join('');
  $('#presets').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    presets[b.textContent](); log(`Atalho: ${b.textContent}.`); render();
  });
  window.__simPreset = (name) => { if (presets[name]) { presets[name](); render(); } };

  $('#devToggle').addEventListener('change', (e) => document.body.classList.toggle('devmode', e.target.checked));

  // teclado (mesmas teclas do Editor)
  const keys = { g: 'lstick', tab: 'Y', m: 'A', ' ': 'A', u: 'B', t: 'X', b: 'rstick' };
  window.addEventListener('keydown', (e) => {
    if (!$('#view-simulador').classList.contains('active') || e.target.closest('input,select,textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'v') { if (!e.repeat) voiceDown(); e.preventDefault(); return; }
    if (keys[k]) { e.preventDefault(); if (!e.repeat) press(keys[k]); }
  });
  window.addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'v') voiceUp(); });

  log('Bem-vindo. O app começa com o menu inicial aberto e a detecção por AprilTag ligada.', 'InitialMenuController.Start() → SetMenuVisibility(true); currentDetectionMode = AprilTag');
  render();

  guide3d = await createPressView(ui.wGuide3d, { orbit: false, zoom: false, autoRotate: true, ghosts: false, camera: [0.5, 0.22, 0.28], step: 1 });
  render();
}
