// Simulador do app. As regras seguem o comportamento da cena principal:
// menu inicial, modos Detecção/Montagem, bloqueios de cada botão e respostas da IA.
import { STEPS, SEQUENCES, MODELS, INSTRUMENTS, MSG } from './data.js';
import { createPressView } from './press.js';
import { shell, FOOT, bodyInitial, bodyDetect, bodyInstr, bodyInfo, bodyIdent, bodyAsmSel, bodyProgress, bodyGuide, dotsFor } from './hud.js';

const $ = (s, r = document) => r.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const S = {
  mode: 'Detecção',
  initialMenu: true,
  detMenu: false,
  instMenu: false,
  listening: false,      // gatilho esquerdo segurado
  voiceOpen: false,      // barra de voz na tela
  voiceRecording: false, // gravando o comando
  voiceState: 'waiting',
  voiceText: '',
  voiceTone: '',
  voiceHint: true,
  detMethod: 'AprilTag',
  vlmDet: false,
  identBusy: false,
  ident: null,
  instrument: null,
  panelsReady: false,  // a seleção de montagem já fechou: progresso e guia podem aparecer
  progressClosed: false,
  guideClosed: false,
  identShown: false,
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
function makeWin(cls, { foot = '', scale = true } = {}) {
  const holder = document.createElement('div');
  holder.innerHTML = shell({ cls: `${cls} hidden`, foot, scale });
  const w = holder.firstElementChild;
  ui.vp.appendChild(w);
  enableDrag(w, $('.wbar', w));
  enableScale(w);
  return w;
}

// Escala: segurar o botão e arrastar para fora aumenta, para dentro diminui (WindowBehavior + ResizeWindowOnDrag)
function enableScale(win) {
  const btn = $('[data-act="win-scale"]', win);
  let start = null;
  btn.addEventListener('pointerdown', (e) => {
    if (btn.disabled) return;
    e.preventDefault();
    start = { x: e.clientX, y: e.clientY, s: Number(win.style.getPropertyValue('--s') || 1) };
    btn.setPointerCapture(e.pointerId); btn.classList.add('scaling');
  });
  btn.addEventListener('pointermove', (e) => {
    if (!start) return;
    const d = (e.clientX - start.x) - (e.clientY - start.y);
    const v = Math.max(0.75, Math.min(1.3, start.s + d / 400));
    win.style.setProperty('--s', v.toFixed(3));
  });
  btn.addEventListener('pointerup', () => {
    if (!start) return;
    const v = Number(win.style.getPropertyValue('--s') || 1);
    btn.classList.remove('scaling');
    if (Math.abs(v - start.s) < 0.01) log('Escala: segure o botão e arraste para fora para aumentar, ou para dentro para diminuir.', 'ResizeWindowOnDrag');
    else log(`Janela em ${Math.round(v * 100)}% do tamanho.`, 'ResizeWindowOnDrag.OnDrag → limites mínimo e máximo do frame');
    start = null;
  });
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
    if (start) log(win.classList.contains('anchored') ? 'Janela ancorada movida para outro lugar fixo.' : 'Você moveu a janela arrastando pela barra de cima.', 'WorldSpacePanelDragHandle.OnDrag');
    start = null;
    handle.style.cursor = '';
  });
}

function show(win, on) { win.classList.toggle('hidden', !on); }

// ---------- conteúdo das janelas ----------
function renderInitial() { $('.wbody', ui.wInitial).innerHTML = bodyInitial(S.mode === 'Detecção'); }
function renderDetect() { $('.wbody', ui.wDetect).innerHTML = bodyDetect({ method: S.detMethod, vlm: S.vlmDet, busy: S.identBusy, hasResult: !!S.ident }); }
function renderInstr() {
  $('.wbody', ui.wInstr).innerHTML = bodyInstr(S.instrument);
  $('.wbody', ui.wInfo).innerHTML = bodyInfo(S.instrument);
}
function renderIdent() { $('.wbody', ui.wIdent).innerHTML = bodyIdent({ busy: S.identBusy, result: S.ident }); }

function seqStepNumbers() { return SEQUENCES[S.seq].steps; }
function total() { return seqStepNumbers().length; }
function stepData() { return STEPS[seqStepNumbers()[S.step - 1] - 1]; }

function renderAsmSel() {
  $('.wbody', ui.wAsmSel).innerHTML = bodyAsmSel({ vlm: S.vlmAsm, model: S.model, seq: S.seq, pending: S.pending, started: S.started, busy: isValidating() });
}

function statusInfo() {
  const v = S.vstate;
  if (S.completed) return [MSG.completed, 'green'];
  if (v === 'sending') return [`Enviando imagem ao ${MODELS[S.model]}...`, ''];
  if (v === 'validating') return [MSG.validating, ''];
  if (v === 'approved') return [MSG.approved, 'green'];
  if (v === 'rejected') return [MSG.rejected, 'red'];
  if (v === 'uncertain') return [MSG.uncertain, 'amber'];
  if (v === 'failed') return [MSG.failed, 'red'];
  return [S.vlmAsm ? MSG.capture : MSG.offline, ''];
}

function renderProgress() {
  const [msg, tone] = statusInfo();
  $('.wbody', ui.wProgress).innerHTML = bodyProgress({
    seqName: SEQUENCES[S.seq].name, step: S.step, total: total(), msg, tone, chips: S.chips,
    text: S.completed ? 'Todos os passos foram realizados. A montagem foi finalizada.' : stepData().text,
    completed: S.completed, busy: isValidating(), dots: dotsFor(total(), S.step, S.validated, S.completed),
  });
}

function renderGuide() {
  $('.wbody', ui.wGuide).innerHTML = bodyGuide({ step: seqStepNumbers()[S.step - 1], completed: S.completed });
}

function renderVoice() {
  ui.voice.classList.toggle('hidden', !S.voiceOpen);
  $('.voice-hint', ui.voice).style.display = S.voiceOpen && S.voiceState === 'waiting' && S.voiceHint ? 'flex' : 'none';
  const strip = $('.voice-strip', ui.voice);
  strip.classList.toggle('listening', S.voiceState === 'listening');
  strip.dataset.tone = S.voiceTone;
  $('.vtext', strip).textContent = S.voiceText;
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
  const home = S.initialMenu;
  ui.vp.classList.toggle('assembly', !det);
  ui.tag.innerHTML = `VISÃO DO ÓCULOS · <b>${home ? 'MENU INICIAL' : S.mode.toUpperCase()}</b>`;
  // com o menu inicial aberto, só ele fica na visão (InitialMenuController.SetMenuVisibility)
  // no menu de instrumentos e gravando voz, o overlay de detecção sai da visão (ApplyInstrumentMenuRoots / ApplyVoiceListeningRoots)
  const overlay = det && !home && !S.instMenu && !S.voiceRecording;
  ui.reticle.style.display = overlay ? '' : 'none';
  document.getElementById('reticleText').textContent = S.detMethod === 'None' ? 'Nenhum método de detecção ativo' : `Detectando · ${S.detMethod}`;
  ui.yolo.classList.toggle('show', overlay && S.detMethod === 'YOLO');

  renderInitial(); show(ui.wInitial, home);
  renderDetect(); show(ui.wDetect, !home && det && S.detMenu);
  renderInstr(); show(ui.wInstr, !home && det && S.instMenu); show(ui.wInfo, !home && det && S.instMenu && !!S.instrument);
  renderIdent(); show(ui.wIdent, !home && det && S.identShown);
  renderAsmSel(); show(ui.wAsmSel, !home && !det && S.asmOptions);
  // progresso e guia só existem com a seleção de montagem fechada (ME3-21 §4.2)
  const panels = !home && !det && !S.asmOptions && S.panelsReady && !S.progressClosed;
  renderProgress(); show(ui.wProgress, panels);
  renderGuide(); show(ui.wGuide, panels && !S.guideClosed);
  show(ui.wGuide3d, panels);
  if (guide3d && panels) guide3d.setStep(S.completed ? 6 : seqStepNumbers()[S.step - 1]);
  renderVoice();
  renderState();
}

// Ações que mexem na hierarquia de janelas
function openHome() {
  S.initialMenu = true;
  closeVoice();
  S.detMenu = false; S.instMenu = false; S.identShown = false;
  if (S.asmOptions) { S.asmOptions = false; S.pending = null; }
}
function closeHome() {
  S.initialMenu = false;
  // na Montagem, volta para a seleção se ela ainda não foi fechada; senão, para o progresso
  if (S.mode === 'Montagem' && !S.panelsReady) S.asmOptions = true;
}
function closeAsmOptions() {
  S.asmOptions = false; S.pending = null;
  S.panelsReady = true; S.progressClosed = false; S.guideClosed = false;
}

// ---------- botões dos controles ----------
function blocked(msg, dev) { toast(msg, 'warn'); log(msg, dev, 'warn'); }

const INPUT = {
  lstick() {
    if (S.listening) return blocked('Termine o comando de voz antes.', 'InitialMenuController: abertura bloqueada durante a gravação de voz');
    if (S.initialMenu) {
      closeHome();
      log(S.mode === 'Montagem' && S.asmOptions ? 'Menu inicial fechado. A seleção de montagem voltou.' : 'Menu inicial fechado.', 'QuestInteractionRouter: LeftHand/thumbstickClicked → SetMenuVisibility(false)');
    } else {
      openHome();
      log('Menu inicial aberto. As outras janelas fecharam.', 'SetMenuVisibility(true): esconde overlay de detecção, instrumentos, painéis da montagem e fecha o menu de opções');
    }
  },
  Y() {
    if (S.initialMenu) return blocked('Feche o menu inicial primeiro.', 'Router: Y bloqueado com o menu inicial aberto');
    if (S.listening) return blocked('Termine o comando de voz antes.', 'DetectionSettingsMenuController: menu bloqueado no modo de voz');
    if (S.mode === 'Detecção') {
      if (S.instMenu) return blocked('Feche o menu de instrumentos primeiro (botão A).', 'Hierarquia ME3-21 §4.2: Y só abre a partir de Observando');
      S.detMenu = !S.detMenu;
      if (S.detMenu) { closeVoice(); S.identShown = false; }
      log(S.detMenu ? 'Abriu os modos de detecção.' : 'Fechou os modos de detecção.', 'Router: LeftHand/secondaryButton → DetectionSettingsMenuController.ToggleMenu()');
    } else if (S.asmOptions) {
      closeAsmOptions();
      log('Fechou a seleção de montagem. O painel de progresso e o guia voltaram.', 'HideMenu(): IsAssemblyOptionsOpen = false → AssemblyProgressHud.SetWindowActive(true)');
    } else {
      S.asmOptions = true;
      log('Abriu a seleção de montagem. O progresso e o guia saem da visão enquanto ela estiver aberta.', 'ToggleMenu(): IsAssemblyOptionsOpen = true');
    }
  },
  A() {
    if (S.initialMenu) return blocked('Feche o menu inicial primeiro.', 'Router: A bloqueado com o menu inicial aberto');
    if (S.mode !== 'Detecção') return blocked('O botão A não tem função na Montagem.', 'Router: A bloqueado em AppMode.Assembly');
    if (S.listening) return blocked('Termine o comando de voz antes.', 'Router: bloqueado em VoiceListening');
    if (S.detMenu) return blocked('Feche o menu de detecção primeiro (botão Y).', 'ARFlowCoordinator.ToggleManualMenu(): ignorado com o menu de detecção aberto');
    S.instMenu = !S.instMenu;
    if (S.instMenu) { closeVoice(); S.identShown = false; }
    log(S.instMenu ? 'Abriu o menu de instrumentos.' : 'Fechou o menu de instrumentos.', 'Router: RightHand/primaryButton → ARFlowCoordinator.ToggleManualMenu()');
  },
  B() {
    if (S.mode !== 'Montagem') return log('O botão B não faz nada no modo Detecção.', 'Router: B ignorado em AppMode.Detection');
    if (S.initialMenu) return blocked('Feche o menu inicial primeiro.', 'Router: B bloqueado com o menu inicial aberto');
    if (S.asmOptions) return blocked('Feche a seleção de montagem primeiro.', 'Router: Next Step bloqueado com as opções abertas');
    if (isValidating()) return blocked('Espere a IA terminar a análise.', 'AssemblyRuntimeManager: IsStepValidationInFlight');
    if (S.completed) return log('A montagem já foi concluída.', 'NextStep ignorado: IsAssemblyCompleted');
    next(true);
  },
  X() {
    if (S.mode !== 'Montagem') return log('O botão X não faz nada no modo Detecção.', 'Router: X ignorado em AppMode.Detection');
    if (S.initialMenu) return blocked('Feche o menu inicial primeiro.', 'Router: X bloqueado com o menu inicial aberto');
    if (S.asmOptions) return blocked('Feche a seleção de montagem primeiro.', 'Router: Repeat Step bloqueado com as opções abertas');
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
  S.step += 1; S.stepDone = false;
  // no avanço manual o painel limpa; na aprovação da IA, os números do veredito continuam na tela
  if (manual) { S.vstate = 'ready'; S.chips = null; }
  log(`${manual ? 'Avançou' : 'A IA aprovou e o app avançou'} para o passo ${S.step}.`, manual ? 'AssemblyRuntimeManager.NextStep() (override manual)' : 'AssemblyRuntimeManager.AdvanceApprovedStep()', 'ok');
}

async function identify() {
  if (S.detMenu) return blocked('Feche as opções com Continuar ou Fechar para capturar.', 'Router.RequestVlmCapture: IsDetectionMenuOpen');
  if (S.instMenu) return blocked('Feche os menus e selecione Montagem ou Detecção para capturar.', 'Router.RequestVlmCapture: CanRequestOnDemandAnalysis = false');
  if (!S.vlmDet) return blocked('A IA está desligada. Ligue em Y › VLM Habilitar captura.', 'BaseARVlmIntegration: Captura ignorada: a VLM experimental está desligada.');
  if (S.identBusy) return blocked('Já existe uma análise em andamento. Aguarde o resultado.', 'BaseARVlmIntegration: IsRunning');
  flash();
  S.identBusy = true; S.ident = null; S.identShown = true; closeVoice(); render();
  log('Foto enviada para a IA identificar o objeto.', 'BaseARVlmIntegration.RequestCapture(Identification) → VlmRelayClient');
  await wait(1900);
  if (!S.identBusy) return;
  S.identBusy = false;
  const k = S.voicePick === 'gasvent' ? 'gasvent' : 'caneca';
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

// voz: o primeiro toque no gatilho esquerdo só abre a barra; com a barra aberta, segurar grava
let voiceTimer;
function closeVoice() { clearTimeout(voiceTimer); S.voiceOpen = false; S.voiceRecording = false; }
function voiceAutoClose() { clearTimeout(voiceTimer); voiceTimer = setTimeout(() => { closeVoice(); render(); }, 5000); }
function setVoice(state, text, tone = '') { S.voiceOpen = true; S.voiceState = state; S.voiceText = text; S.voiceTone = tone; }

function voiceDown() {
  if (S.mode !== 'Detecção') return blocked('O comando de voz só funciona no modo Detecção.', 'Router: gatilho esquerdo bloqueado em AppMode.Assembly');
  if (S.initialMenu) return blocked('Feche o menu inicial primeiro.', 'Router: push-to-talk bloqueado com o menu inicial aberto');
  if (S.detMenu) return blocked('Feche o menu de detecção primeiro (botão Y).', 'Hierarquia ME3-21 §4.2: voz só a partir de Observando');
  if (S.listening) return;
  S.listening = true;
  if (!S.voiceOpen) {
    setVoice('waiting', 'Aguardando comando de voz...');
    voiceAutoClose();
    log('A barra de voz abriu. Agora segure o gatilho esquerdo e fale.', 'BaseARVoicePushToTalkInput.StartPtt → VoiceFeedbackUI.OpenVoiceBar() (ainda não grava)');
    render();
    return;
  }
  clearTimeout(voiceTimer);
  S.voiceRecording = true; S.detMenu = false;
  setVoice('listening', 'Ouvindo comando de voz...');
  log('Ouvindo… fale o nome do instrumento e solte o gatilho.', 'BaseARWhisperVoiceRecognizer.BeginPushToTalk → VoiceFeedbackUI.ShowRecordingStarted');
  render();
}

async function voiceUp() {
  if (!S.listening) return;
  S.listening = false;
  if (!S.voiceRecording) { render(); return; }
  S.voiceRecording = false;
  setVoice('processing', 'Processando voz...');
  log('Processando o que foi falado.', 'BaseARWhisperVoiceRecognizer.EndPushToTalk → VoiceFeedbackUI.ShowProcessing');
  render();
  await wait(900);
  if (!S.voiceOpen || S.voiceState !== 'processing') return;
  const pick = S.voicePick;
  if (pick === 'nada') {
    setVoice('result', 'Comando não reconhecido', 'red'); voiceAutoClose();
    log('O app não entendeu o nome do instrumento.', 'VoiceInstrumentSelector → VoiceFeedbackUI.ShowCommandRejected', 'warn');
  } else if (pick === 'ambiguo') {
    setVoice('result', 'Comando ambíguo', 'amber'); voiceAutoClose();
    log('O que foi falado serve para mais de um instrumento.', 'VoiceInstrumentSelector → VoiceFeedbackUI.ShowCommandAmbiguous', 'warn');
  } else {
    const wasOpen = S.instMenu;
    const it = INSTRUMENTS[pick];
    S.instrument = pick; S.instMenu = true; S.detMenu = false; S.identShown = false;
    if (wasOpen) { setVoice('result', `Selecionado: ${it.name}`, 'green'); voiceAutoClose(); } else closeVoice();
    log(`Comando entendido: ${it.name}. O menu de instrumentos mostra as informações dele.`,
      `VoiceInstrumentSelector.OnVoiceSelect → InstrumentMenuController.ShowItemDetails(${it.id})${wasOpen ? '' : ' → SelectionMode.InstrumentMenu fecha a barra de voz'}`, 'ok');
  }
  render();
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
      if (m === S.mode) { closeHome(); log('Esse modo já estava ativo. O menu só fechou.', 'InitialMenuController: modo já ativo → SetMenuVisibility(false)'); break; }
      S.mode = m; S.initialMenu = false; closeVoice(); S.listening = false;
      S.detMenu = false; S.instMenu = false; S.identShown = false;
      S.vstate = isValidating() ? 'ready' : S.vstate;
      if (m === 'Montagem') {
        S.asmOptions = true; S.panelsReady = false; S.vlmAsm = false; S.pending = null;
        log('Entrou no modo Montagem. Só a seleção de montagem abre; o progresso e o guia aparecem depois de Continuar.', 'OnAppModeChanged(Assembly) → ToggleMenu(); AssemblyProgressHud oculto até a seleção fechar');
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
      S.detMenu = false;
      log('Identificação selecionada. Aponte para o objeto e clique no joystick direito.', 'DetectionSettingsMenuController.BeginVlmFromMenu(Identification) → CloseMenu()');
      break;
    case 'ident-cancel':
      S.identBusy = false;
      log('Análise cancelada.', 'BaseARVlmIntegration.Cancel()', 'warn');
      break;
    case 'ident-details':
    case 'ident-open':
      if (!S.ident) break;
      S.detMenu = false; S.identShown = false; S.instMenu = true; S.instrument = S.ident.k;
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
      if (isValidating()) return blocked('Espere a análise terminar.', 'DetectionSettingsMenuController: troca bloqueada durante a validação');
      const changing = S.pending !== null && S.pending !== S.seq;
      if (changing) {
        S.seq = S.pending; resetSeq();
        log(`Trocou para “${SEQUENCES[S.seq].name}”. A montagem começa no passo 1.`, 'DetectionSettingsMenuController.ConfirmSequenceChange() → InitializeSequence()', 'ok');
      } else {
        log(S.started ? 'Continuando a montagem.' : 'Montagem iniciada.', 'Iniciar/Continuar → CloseMenu()');
      }
      S.started = true; closeAsmOptions();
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
    case 'win-collapse': {
      const c = win.classList.toggle('collapsed');
      const sc = $('[data-act="win-scale"]', win);
      if (!sc.dataset.fixed) sc.disabled = c;
      log(c ? 'Janela recolhida: só a barra de cima fica na visão.' : 'Janela aberta de novo.', 'WindowBehavior.RecoilButtonClicked()');
      return;
    }
    case 'win-tools': {
      const bar = $('.wtools', win); bar.hidden = !bar.hidden;
      log(bar.hidden ? 'Funções extras escondidas.' : 'Funções extras: escala, ancoragem, foco e transparência.', 'WindowBehavior.toggletoolsbar()');
      return;
    }
    case 'win-scale':
      return;
    case 'win-anchor': {
      const on = win.classList.toggle('anchored'); t.classList.toggle('on', on);
      if (!on) { win.classList.remove('focused'); $('[data-act="win-focus"]', win).classList.remove('on'); }
      log(on ? 'Janela ancorada: fica fixa nesse lugar, mesmo se você virar a cabeça.' : 'Ancoragem desligada: a janela volta a acompanhar a sua cabeça.', 'WindowBehavior: anchorButton');
      return;
    }
    case 'win-focus': {
      if (!win.classList.contains('anchored')) return blocked('O foco só funciona com a ancoragem ligada.', 'ME3-21 §4.4: foco só faz sentido com ancoragem');
      const on = win.classList.toggle('focused'); t.classList.toggle('on', on);
      log(on ? 'Foco ligado (experimental): a janela vira para você de onde você estiver.' : 'Foco desligado.', 'WindowBehavior: focusButton');
      return;
    }
    case 'win-opacity': {
      const a = win.style.getPropertyValue('--alpha') === '0.71' ? '1' : '0.71';
      win.style.setProperty('--alpha', a); t.classList.toggle('on', a !== '1');
      log(a === '1' ? 'Transparência desligada.' : 'Janela mais transparente para ver o que está atrás.', 'WindowBehavior.ChangeOpacity(): 2 passos');
      return;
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
  if (win === ui.wInitial) {
    closeHome();
    return log('Menu inicial fechado.', 'InitialMenuController: botão fechar do frame → SetMenuVisibility(false)');
  }
  if (win === ui.wDetect) S.detMenu = false;
  else if (win === ui.wInstr) S.instMenu = false;
  else if (win === ui.wInfo) S.instrument = null;
  else if (win === ui.wIdent) S.identShown = false;
  else if (win === ui.wAsmSel) {
    closeAsmOptions();
    return log('Seleção de montagem fechada. O painel de progresso e o guia voltaram.', 'HideMenu() → AssemblyProgressHud.SetWindowActive(true)');
  } else if (win === ui.wProgress) {
    S.progressClosed = true;
    return log('Painel de progresso fechado. O guia visual fecha junto. Aperte Y e Continuar para ver de novo.', 'AssemblyProgressHud: CloseButton → SetWindowActive(false); AssemblyStepGuideHud acompanha');
  } else if (win === ui.wGuide) {
    S.guideClosed = true;
    return log('Guia visual fechado. Ele volta quando a seleção de montagem fechar de novo.', 'WindowBehavior.CloseButton');
  }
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
    <div class="ctrl-help" id="ctrlHelp">Clique nos botões dos controles.<br><b>Gatilho esquerdo:</b> aperte uma vez e depois segure para falar.<br><b>Joystick:</b> clique para apertar.</div>
    <div class="ctrl-col ctrl">${controllerSVG('R')}<h4>CONTROLE DIREITO</h4></div>`;
  const help = {
    lstick: 'Abre e fecha o menu inicial', Y: 'Abre e fecha o menu do modo', X: 'Repete o passo (Montagem)', ltrigger: 'Aperte para abrir a barra de voz; depois segure para falar (Detecção)',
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
  ui.wInitial = makeWin('w-initial', { foot: FOOT.initial });
  ui.wDetect = makeWin('w-detect', { foot: FOOT.menu });
  ui.wInstr = makeWin('w-instr');
  ui.wInfo = makeWin('w-info');
  ui.wIdent = makeWin('w-ident', { foot: FOOT.capture });
  ui.wAsmSel = makeWin('w-asmsel', { foot: FOOT.menu });
  // os painéis da montagem não mudam de tamanho (ME3-35: SetScaleEnabled(false))
  ui.wProgress = makeWin('w-progress', { scale: false });
  ui.wGuide = makeWin('w-guide', { foot: FOOT.guide, scale: false });
  [ui.wProgress, ui.wGuide].forEach((w) => { $('[data-act="win-scale"]', w).dataset.fixed = '1'; });

  ui.wGuide3d = document.createElement('div');
  ui.wGuide3d.className = 'win w-guide3d hidden';
  ui.wGuide3d.innerHTML = '<span class="g3label">Guia 3D · arraste para mover</span>';
  ui.vp.appendChild(ui.wGuide3d);
  enableDrag(ui.wGuide3d, ui.wGuide3d);

  ui.voice = document.createElement('div');
  ui.voice.className = 'voicebar hidden';
  ui.voice.innerHTML = `
    <div class="voice-hint"><span>Aperte e segure</span><img src="assets/icons/lt.png" alt="gatilho esquerdo"><span>para enviar um comando de voz.</span>
      <button data-act="voice-hide">Não mostrar novamente</button><button class="vclose" data-act="voice-close" aria-label="Fechar aviso"><img src="assets/icons/close-red.png" alt=""></button></div>
    <div class="voice-strip"><span class="miclbl">MIC</span><span class="mic"></span><b class="vtext"></b>
      <span class="wave">${'<i></i>'.repeat(13)}</span></div>`;
  ui.vp.appendChild(ui.voice);
  ui.voice.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    S.voiceHint = false;
    if (t.dataset.act === 'voice-hide') log('O aviso do comando de voz não aparece mais até fechar o app.', 'VoiceFeedbackUI.SuppressHintForSession');
    else log('Aviso do comando de voz fechado.', 'VoiceFeedbackUI.DismissHint');
    render();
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
  const vp = [['caneca', '“caneca”'], ['gasvent', '“válvula”'], ['ambiguo', 'algo que serve para os dois'], ['nada', 'algo que o app não entende']];
  $('#voicePick').innerHTML = vp.map(([k, l]) => `<button data-k="${k}" class="${k === S.voicePick ? 'sel' : ''}">${l}</button>`).join('');
  $('#voicePick').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    S.voicePick = b.dataset.k; $('#voicePick').querySelectorAll('button').forEach((x) => x.classList.toggle('sel', x === b));
  });

  // atalhos
  const base = () => {
    closeVoice();
    Object.assign(S, { initialMenu: false, detMenu: false, instMenu: false, identShown: false, identBusy: false, asmOptions: false, pending: null, progressClosed: false, guideClosed: false });
  };
  const presets = {
    'Abrir o app': () => { base(); Object.assign(S, { mode: 'Detecção', initialMenu: true, detMethod: 'AprilTag', vlmDet: false, ident: null, instrument: null, panelsReady: false, started: false }); },
    'Detecção com YOLO': () => { base(); Object.assign(S, { mode: 'Detecção', detMenu: true, detMethod: 'YOLO' }); },
    'Identificar com IA': () => { base(); Object.assign(S, { mode: 'Detecção', vlmDet: true, identShown: true, ident: { k: 'caneca', c: 91 } }); },
    'Escolher a montagem': () => { base(); Object.assign(S, { mode: 'Montagem', asmOptions: true, panelsReady: false, vlmAsm: false, started: false, seq: 0 }); resetSeq(); },
    'Montagem iniciada': () => { base(); Object.assign(S, { mode: 'Montagem', panelsReady: true, vlmAsm: false, started: true, seq: 0 }); resetSeq(); },
    'Montar com IA': () => { base(); Object.assign(S, { mode: 'Montagem', panelsReady: true, vlmAsm: true, started: true, seq: 0 }); resetSeq(); S.step = 3; S.validated = new Set([1, 2]); },
    'Montagem concluída': () => { base(); Object.assign(S, { mode: 'Montagem', panelsReady: true, started: true, seq: 0 }); resetSeq(); S.step = 6; S.validated = new Set([1, 2, 3, 4, 5, 6]); S.completed = true; },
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
