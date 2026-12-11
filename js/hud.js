// Janelas do HUD no desenho do Figma (página ME3-21), com os textos e as regras do app.
// O simulador e o tour usam as mesmas peças para as telas ficarem iguais nos dois.
import { STEPS, SEQUENCES, MODELS, INSTRUMENTS } from './data.js';

const I = (n) => `assets/icons/${n}.png`;

// Moldura genérica: barra de ferramentas extra (escala, ancoragem, foco, transparência)
// por cima, e a barra superior com funções extras, mover, recolher e fechar.
export function shell({ cls = '', key = '', body = '', foot = '', tools = false, scale = true, style = '' } = {}) {
  return `<div class="win ${cls}" data-win="${key}" style="${style}">
    <div class="wtools" ${tools ? '' : 'hidden'}>
      <button class="tb" data-act="win-scale" title="Escala: segure e arraste" ${scale ? '' : 'disabled'}><img src="${I('minimize-2')}" alt="Escala"></button>
      <button class="tb" data-act="win-anchor" title="Ancoragem"><img src="${I('anchor')}" alt="Ancoragem"></button>
      <button class="tb" data-act="win-focus" title="Foco (experimental)"><img src="${I('locate-fixed')}" alt="Foco"></button>
      <button class="tb" data-act="win-opacity" title="Transparência"><img src="${I('eye')}" alt="Transparência"></button>
    </div>
    <div class="wframe">
      <div class="wbar">
        <button class="cb gear" data-act="win-tools" title="Funções extras"><img src="${I('settings')}" alt="Funções extras"></button>
        <span class="mover" title="Arraste para mover"><img src="${I('move')}" alt="Mover"></span>
        <div class="r">
          <button class="cb chev" data-act="win-collapse" title="Recolher"><img src="${I('chevrons-down')}" alt="Recolher"></button>
          <button class="cb" data-act="win-close" title="Fechar"><img src="${I('circle-x')}" alt="Fechar"></button>
        </div>
      </div>
      <div class="wbody">${body}</div>
      <div class="wfoot" ${foot ? '' : 'hidden'}>${foot}</div>
    </div>
  </div>`;
}

const hint = (icon, label) => `<span><img src="${I(icon)}" alt="">${label}</span>`;
export const FOOT = {
  initial: hint('trigger-right-pressed', 'Seleção') + hint('joystick-left-pressed', 'Fechar'),
  menu: hint('trigger-right-pressed', 'Seleção') + hint('button-y', 'Fechar'),
  capture: hint('btn-r', 'capturar'),
  guide: hint('btn-r', 'Capturar') + hint('btn-x', 'Repetir') + hint('btn-b', 'Avançar'),
};

export const ptitle = (t) => `<div class="ptitle"><img src="${I('title-marker')}" alt="">${t}</div>`;

// ---------- menu inicial ----------
export function bodyInitial(det) {
  return `${ptitle('SELECIONAR O MODO DE OPERAÇÃO')}
    <div class="mswitch ${det ? 'det' : 'asm'}">
      <button class="half l" data-act="mode" data-mode="Detecção"><b>Detecção</b><small>Identificação de objetos</small></button>
      <button class="half r" data-act="mode" data-mode="Montagem"><b>Montagem</b><small>Processo guiado</small></button>
      <span class="onoff l">${det ? 'ON' : 'OFF'}</span><span class="onoff r">${det ? 'OFF' : 'ON'}</span>
      <span class="knob"><i></i></span>
    </div>`;
}

// ---------- menu de detecção ----------
export function bodyDetect({ method, vlm, busy = false, hasResult = false }) {
  const label = { AprilTag: 'AprilTag', None: 'None', YOLO: 'YOLO' };
  return `${ptitle('MODOS DE DETECÇÃO')}
    <div class="seg">${['AprilTag', 'None', 'YOLO'].map((m) => `<button class="${m === method ? 'on' : ''}" data-act="det" data-m="${m}">${label[m]}</button>`).join('')}</div>
    <div class="vcard"><button class="sw ${vlm ? 'on' : ''}" data-act="vlm-det" aria-label="Ligar a VLM"></button>
      <div><b>VLM</b><small>Habilitar captura</small></div></div>
    <div class="vbtns">
      <button class="sbtn" data-act="ident-select" ${vlm && !busy ? '' : 'disabled'}>selecionar identificação</button>
      <button class="sbtn" data-act="ident-cancel" ${vlm && busy ? '' : 'disabled'}>cancelar análise</button>
      <button class="sbtn" data-act="ident-details" ${vlm && !busy && hasResult ? '' : 'disabled'}>abrir detalhes</button>
      <button class="sbtn" data-act="ident-result" ${vlm ? '' : 'disabled'}>ver resultado</button>
    </div>`;
}

// ---------- instrumentos ----------
export function bodyInstr(selected) {
  return `${ptitle('SELECIONAR INSTRUMENTO')}
    <div class="ilist"><div>${Object.entries(INSTRUMENTS).map(([k, v]) => `<button class="irow ${k === selected ? 'on' : ''}" data-act="instr" data-k="${k}">${v.name}</button>`).join('')}</div>
      <span class="iscroll"><i></i></span></div>`;
}

export function bodyInfo(key) {
  const it = INSTRUMENTS[key];
  if (!it) return '';
  return `<div class="ptitle strong">INFO DO OBJETO</div>
    ${[['NOME', it.name], ['DESCRIÇÃO', it.desc], ['ESPECIFICAÇÕES', it.spec], ['ID', it.id]]
    .map(([a, b]) => `<div class="iinfo"><span>${a}</span><b>${b}</b></div>`).join('')}`;
}

// ---------- captura pontual (resultado da IA na detecção) ----------
const SCAN = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="1"/><path d="M18.9 12.5a1 1 0 0 0 0-1C17.5 8.6 15 7 12 7s-5.5 1.6-6.9 4.5a1 1 0 0 0 0 1C6.5 15.4 9 17 12 17s5.5-1.6 6.9-4.5"/></svg>';

export function bodyIdent({ busy, result }) {
  const tone = busy ? 'neutral' : result ? (result.c >= 80 ? 'green' : 'amber') : 'neutral';
  const name = busy ? 'Capturando' : result ? INSTRUMENTS[result.k].name : 'Indefinido';
  const conf = busy ? '—' : result ? `${result.c}%` : '—';
  const note = busy ? 'Capturando imagem...' : result ? 'Encontrado' : 'Nenhum objeto detectado. Realize uma nova captura';
  return `<div class="phead">${SCAN}<div class="mono"><span>Guia de captura</span><b>Captura pontual</b></div></div>
    <div class="track ${tone} ${busy ? 'busy' : ''}"><i></i></div>
    <div class="cards2"><div><span>Resultado</span><b>${name}</b></div><div><span>Confiança</span><b>${conf}</b></div></div>
    <div class="note ${result && !busy ? 'ok' : ''}">${note}</div>
    <button class="bigbtn" data-act="ident-open" ${result && !busy ? '' : 'disabled'}>Abrir detalhes</button>`;
}

// ---------- seleção de montagem ----------
export function bodyAsmSel({ vlm, model, seq, pending, started, busy }) {
  const changing = pending !== null && pending !== undefined && pending !== seq;
  return `${ptitle('SELEÇÃO DE MONTAGEM')}
    <div class="vcard"><button class="sw ${vlm ? 'on' : ''}" data-act="vlm-asm" aria-label="Montagem assistida"></button>
      <div><b>VLM</b><small>montagem assistida ${vlm ? 'ativada' : 'desativada'}</small></div></div>
    ${vlm ? `<div class="dd small"><select data-act="model" ${busy ? 'disabled' : ''} aria-label="Modelo de IA">${MODELS.map((m, i) => `<option value="${i}" ${i === model ? 'selected' : ''}>${m}</option>`).join('')}</select><span class="caret">▲</span></div>` : ''}
    <div class="dd"><select data-act="seq" ${busy ? 'disabled' : ''} aria-label="Montagem">${SEQUENCES.map((q, i) => `<option value="${i}" ${i === (pending ?? seq) ? 'selected' : ''}>${q.name}</option>`).join('')}</select><span class="caret">▲</span></div>
    <div class="bigrow">
      <button class="big" data-act="asm-start" ${busy ? 'disabled' : ''}>${changing ? 'TROCAR' : 'CONTINUAR'}</button>
      <button class="big" data-act="asm-restart" ${started && !changing && !busy ? '' : 'disabled'}>REINICIAR</button>
      <button class="big" data-act="asm-cancel" ${changing ? '' : 'disabled'}>CANCELAR</button>
    </div>`;
}

// ---------- painel de progresso ----------
const WRENCH = `<img src="${I('montagem-selecionada')}" alt="" class="hico">`;
export function bodyProgress({ seqName, step, total, msg, tone = '', chips = null, text, completed = false, busy = false, dots = [] }) {
  const c = chips || { extra: 0, aus: 0, conf: null };
  const allGreen = tone === 'green';
  const icon = completed ? 'ok-circle' : tone === 'green' ? 'ok' : 'captura';
  return `<div class="phead">${WRENCH}<div class="mono"><span>Montagem selecionada</span><b>${seqName}</b></div>
      <div class="counter ${completed ? 'done' : ''}">${step} de ${total}</div></div>
    <div class="sbar ${tone}"><img src="${I(icon)}" alt="">${msg}</div>
    <div class="cards3 ${allGreen ? 'green' : ''}">
      <div class="${!allGreen && c.extra > 0 ? 'red' : ''}"><span>Peças extras</span><b>${c.extra}</b></div>
      <div class="${!allGreen && c.aus > 0 ? 'amber' : ''}"><span>Peças ausentes</span><b>${c.aus}</b></div>
      <div class="${!allGreen && c.conf != null && c.conf < 50 ? 'red' : ''}"><span>Confiança</span><b>${c.conf == null ? '0%' : `${c.conf}%`}</b></div>
    </div>
    <div class="stepcard"><small>${completed ? 'Próximo passo' : 'Passo atual'}</small><p>${text}</p></div>
    <div class="pnav">
      <button data-act="prev" ${step <= 1 || busy ? 'disabled' : ''} aria-label="Passo anterior"><img src="${I('forward')}" alt="" style="transform:scaleX(-1)"></button>
      <div class="dots">${dots.map((d) => `<i class="${d}"></i>`).join('')}</div>
      <button data-act="next" ${completed || busy ? 'disabled' : ''} aria-label="Próximo passo"><img src="${I('forward')}" alt=""></button>
    </div>`;
}

// ---------- guia visual ----------
export function bodyGuide({ step, completed = false }) {
  const st = STEPS[step - 1];
  return `<div class="phead"><img src="${I('guia-visual')}" alt="" class="hico"><div class="mono"><span>Guia Visual</span><b>${completed ? 'Montagem concluída!' : `Resultado esperado para o passo ${step}`}</b></div></div>
    <div class="gbody"><img src="${st.img}" alt="Resultado esperado do passo"><div class="gtip"><small>Dica de montagem</small><p>${st.text}</p></div></div>`;
}

export function dotsFor(total, step, done, completed) {
  return Array.from({ length: total }, (_, i) => {
    const n = i + 1;
    if (completed || done.has(n) || n < step) return 'done';
    return n === step ? 'cur' : '';
  });
}
