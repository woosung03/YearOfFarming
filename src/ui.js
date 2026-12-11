// HTML+CSS 오버레이 (design-ui): 입구 · SELECT 하단 안내 · 무대 카드 · 수확 도장 · 헛간 요약 · 전환 덮개(+ 구름)·로드 대기 · 엔딩.
// 도장이 찍히면 document에 'yof:stamp' (detail {month}), 처음으로(R)에서 비우면 'yof:reset' — 밭 입구 팻말(signs.js)이 받는다.
// 도장은 메모리만 (새로고침하면 초기화 — localStorage 미정).
import { CONFIG } from './config.js';
import { MONTHS, ENTRY, ENDING, HINT, LOADING, monthInfo } from './months.js';

const $ = (id) => document.getElementById(id);
const SEAL = CONFIG.hubUi.seal;
const LD = CONFIG.hubUi.load;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * 배치 7 d2 (§12-2 도장 B): SVG 둥근 인장. 거친 가장자리·인주 얼룩 = index.html의 filter #yof-seal-l / -s.
 * big = 카드 인장(겹 원 + 한자 달 + 키워드), 아니면 줄 도장(굵은 원 + "N월"). 기울기는 달마다 (CONFIG.hubUi.seal.rot)
 */
export function sealSVG(month, { big = false, color = SEAL.ink } = {}) {
  const i = CONFIG.layout.months.indexOf(month);
  const rot = SEAL.rot[i] ?? -6;
  const c = esc(color);
  let body;
  if (big) {
    const kw = monthInfo(month)?.keyword ?? '';
    const fs = Math.min(24, 80 / Math.max(2, kw.length)).toFixed(1);
    body = `<circle cx="60" cy="60" r="52" fill="none" stroke="${c}" stroke-width="6"/>`
      + `<circle cx="60" cy="60" r="43" fill="${c}" fill-opacity="0.07" stroke="${c}" stroke-width="1.6"/>`
      + `<text x="60" y="54" text-anchor="middle" font-size="15" font-weight="600" fill="${c}">${esc(SEAL.han[i] ?? `${month}월`)}</text>`
      + `<text x="60" y="80" text-anchor="middle" font-size="${fs}" font-weight="800" fill="${c}">${esc(kw)}</text>`;
  } else {
    const fs = month >= 10 ? 33 : 42;
    body = `<circle cx="60" cy="60" r="50" fill="none" stroke="${c}" stroke-width="9"/>`
      + `<text x="60" y="${month >= 10 ? 72 : 75}" text-anchor="middle" font-size="${fs}" font-weight="800" fill="${c}">${month}월</text>`;
  }
  return `<svg class="ui-seal-svg" viewBox="0 0 120 120" aria-hidden="true" focusable="false" style="--rot:${rot}deg">`
    + `<g filter="url(#yof-seal-${big ? 'l' : 's'})" transform="rotate(${rot} 60 60)">${body}</g></svg>`;
}

export function createUI() {
  const el = {
    entry: $('entry'),
    hint: $('hint'),
    hintTitle: $('hint-title'),
    card: $('card'),
    cardMonth: $('card-month'),
    cardKeyword: $('card-keyword'),
    cardText: $('card-text'),
    cardStage: $('card-stage'),
    cardHint: $('card-hint'),
    cardDesc: $('card-desc'),
    cardAlgo: $('card-algo'),
    cardAlgoName: $('card-algo-name'),
    cardAlgoNote: $('card-algo-note'),
    veil: $('veil'),
    veilClouds: $('veil-clouds'),
    ending: $('ending'),
    endingRestart: $('ending-restart'),
    loading: $('loading'),
    cardBack: $('card-back'),
    cardSeal: $('card-seal'),
    stamps: $('stamps'),
    summary: $('summary'),
    summaryList: $('summary-list'),
    summaryCount: $('summary-count'),
    summaryClose: $('summary-close'),
  };

  $('entry-sub').textContent = ENTRY.sub;
  $('entry-guide').textContent = ENTRY.guide;
  if (ENTRY.guide2) {
    const g2 = document.createElement('p');
    g2.className = 'guide guide2';
    g2.textContent = ENTRY.guide2;
    $('entry-guide').after(g2);
  }
  $('hint-sub').textContent = HINT.sub;
  $('ending-line').textContent = ENDING.line;
  el.endingRestart.textContent = ENDING.restart;

  const stamped = new Set();
  const stampCells = new Map();
  for (const m of CONFIG.layout.months) {
    const cell = document.createElement('li');
    cell.dataset.month = m;
    cell.innerHTML = `<span class="stamp-month">${m}월</span><span class="stamp-mark">${sealSVG(m)}</span>`;
    el.stamps.appendChild(cell);
    stampCells.set(m, cell);
  }

  const listeners = { back: [], stamp: [], restart: [] };
  let cardMonth = null;
  // 찍히는 애니메이션 클래스: 다시 붙여도 재생되도록 리플로 후 추가, 끝나면 제거
  const play = (node) => {
    node.classList.remove('ui-just');
    void node.offsetWidth;
    node.classList.add('ui-just');
    node.addEventListener('animationend', () => node.classList.remove('ui-just'), { once: true });
  };
  // 배치 7 A10: 마우스로 누른 버튼의 포커스를 풀어 다음 무대의 Space·Enter가 그 버튼을 다시 누르지 않게
  const unfocus = (f) => (ev) => { ev.currentTarget.blur(); f(); };
  el.cardBack.addEventListener('click', unfocus(() => listeners.back.forEach((f) => f())));
  el.summaryClose.addEventListener('click', unfocus(() => hideSummary()));
  el.endingRestart.addEventListener('click', unfocus(() => listeners.restart.forEach((f) => f())));

  // 배치 7 A11: 짧은 안내 (무대를 불러오지 못했을 때 등).
  // 배치 7 §12-2 로딩 B: action { label, run } 이 있으면 같은 자리에 "다시 시도" 버튼 (금색 채움) — 누르면 run 후 닫힘
  let toastEl = null, toastText = null, toastBtn = null, toastT = 0, toastRun = null;
  function toast(text, ms = 3200, action = null) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'ui-toast';
      toastEl.setAttribute('role', 'status');
      toastText = document.createElement('p');
      toastBtn = document.createElement('button');
      toastBtn.type = 'button';
      toastBtn.className = 'ui-btn-primary';
      toastBtn.addEventListener('click', unfocus(() => {
        const f = toastRun;
        hideToast();
        f?.();
      }));
      toastEl.append(toastText, toastBtn);
      document.body.appendChild(toastEl);
    }
    toastText.textContent = text;
    toastRun = action?.run ?? null;
    toastBtn.textContent = action?.label ?? '';
    toastEl.classList.toggle('has-action', !!action);
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(hideToast, action ? Math.max(ms, 9000) : ms);
  }
  function hideToast() {
    clearTimeout(toastT);
    toastRun = null;
    toastEl?.classList.remove('show', 'has-action');
  }

  // 배치 7 d1: 첫 로딩 막 (index.html #gate — 인라인 감시 스크립트가 시간 초과·모듈 실패를 맡고, 여기는 진행·실패·닫기)
  const gate = { el: $('gate'), bar: $('gate-bar') };
  $('gate-title').textContent = LOADING.gate;
  $('gate-fail').textContent = LOADING.gateFail;
  $('gate-retry').textContent = LOADING.retry;
  function gateProgress(k) { gate.bar.style.width = `${Math.round(Math.min(1, Math.max(0, k)) * 100)}%`; }
  function gateFail() { gate.el.classList.add('fail'); }
  // 배치 8: 막을 바로 걷지 않고 허브를 holdFrames번 더 그린 뒤 걷음 — 방금 붙은 glb 재질의 첫 컴파일(메인 스레드 멈춤)이
  // 막이 다 덮은 동안 끝나서, 막이 옅어지는 동안 캔버스가 멈추거나 덜 그린 화면이 비치지 않게. (rAF 순서: 이 콜백은 같은 프레임의 렌더 루프 뒤)
  const GT = CONFIG.hubUi.gate;
  function gateDone(instant = false) {
    window.__yofBooted = true;
    gateProgress(1);
    if (instant) { gate.el.classList.add('gone'); return; }
    let n = GT.holdFrames;
    const lift = () => {
      if (n-- > 0) { requestAnimationFrame(lift); return; }
      gate.el.classList.remove('show');
      setTimeout(() => gate.el.classList.add('gone'), 700);
    };
    lift();
  }

  function showEntry() { el.entry.classList.remove('hidden', 'fading'); }
  function fadeEntry() { el.entry.classList.add('fading'); }
  function hideEntry() { el.entry.classList.add('hidden'); }

  const hintMonth = $('hint-month');
  function showHint(month) {
    const info = monthInfo(month);
    hintMonth.textContent = `${info.month}월`;
    el.hintTitle.textContent = info.keyword;
    el.hint.classList.add('show');
  }
  function hideHint() { el.hint.classList.remove('show'); }

  function showCard(month) {
    const info = monthInfo(month);
    el.cardMonth.textContent = `${info.month}월`;
    el.cardKeyword.textContent = info.keyword;
    el.cardText.textContent = info.text;
    el.cardStage.textContent = info.stage;
    el.cardDesc.textContent = info.desc ?? '';
    el.cardHint.textContent = info.hint;
    el.cardAlgoName.textContent = info.algo ?? '';
    el.cardAlgoNote.textContent = info.algoNote ?? '';
    el.cardSeal.innerHTML = sealSVG(month, { big: true });
    el.cardSeal.classList.remove('ui-just');
    el.cardSeal.classList.toggle('on', stamped.has(month));
    cardMonth = month;
    el.card.classList.add('show');
  }
  function hideCard() { el.card.classList.remove('show'); cardMonth = null; }
  function setCardHint(text) { el.cardHint.textContent = text; }

  /** 전환 덮개: a = 0..1, color = CSS 색 (그 달 지평선) · 로드 대기 "…" */
  // 구름 = 덮개 누적 진행(들어감 + 걷힘)만큼 화면 밖으로 커짐 → 짙어질 때도 걷힐 때도 앞으로 뚫고 지나가는 느낌
  const VC = CONFIG.veilClouds;
  const [cFar, cNear] = el.veilClouds.children;
  let veilA = -1, veilC = '', cloudPhase = 0, cloudPrev = 0;
  function setVeil(a, color) {
    if (Math.abs(a - veilA) > 1e-3) {
      el.veil.style.opacity = a.toFixed(3);
      if (a < 1e-3) cloudPhase = 0;
      else cloudPhase += Math.abs(a - Math.max(veilA, 0));
      const o = Math.min(1, a * VC.rise) * VC.opacity;
      el.veilClouds.style.opacity = o.toFixed(3);
      el.veilClouds.style.visibility = o > 1e-3 ? 'visible' : 'hidden';
      cFar.style.transform = `scale(${(1 + VC.grow[0] * cloudPhase).toFixed(3)})`;
      cNear.style.transform = `scale(${(1 + VC.grow[1] * cloudPhase).toFixed(3)})`;
      veilA = a;
    }
    if (color !== veilC) {
      el.veil.style.backgroundColor = color;
      el.veilClouds.style.setProperty('--vc', color);
      el.veilClouds.style.setProperty('--vw', `rgba(255, 255, 255, ${VC.white})`);
      veilC = color;
    }
  }
  // 무대 로드 대기 막 (§12-2 로딩 B): 먹색 막 + 금 고리 + "N월" + "{키워드}로 가는 중" + 진행 막대(진행을 몰라 시간으로 1 − e^(−t/τ))
  const loadMonth = $('loading-month'), loadTitle = $('loading-title'), loadBar = $('loading-bar');
  let loadOn = false, loadFor = null, loadT0 = 0;
  function setLoading(on, month = null) {
    if (on && month !== loadFor) {
      const info = monthInfo(month);
      loadMonth.textContent = info ? `${info.month}월` : '';
      loadTitle.textContent = info ? LOADING.stage(info.keyword) : '';
      loadFor = month;
    }
    if (on !== loadOn) {
      el.loading.classList.toggle('show', on);
      loadOn = on;
      if (on) loadT0 = performance.now();
      else loadFor = null;
    }
    if (on) {
      const t = (performance.now() - loadT0) / 1000;
      loadBar.style.width = `${(LD.max * (1 - Math.exp(-t / LD.tau)) * 100).toFixed(1)}%`;
    }
  }

  function stamp(month) {
    if (stamped.has(month)) return false;
    stamped.add(month);
    const cell = stampCells.get(month);
    if (cell) { cell.classList.add('stamped'); play(cell); }
    if (cardMonth === month) { el.cardSeal.classList.add('on'); play(el.cardSeal); }
    document.dispatchEvent(new CustomEvent('yof:stamp', { detail: { month } }));
    listeners.stamp.forEach((f) => f(month, stamped.size));
    return true;
  }

  /** 엔딩 (d3): 도장 8칸을 차례로 한 번씩 펄스 (start초 뒤부터 step초 간격) */
  function pulseStamps(start, step) {
    CONFIG.layout.months.forEach((m, i) => {
      const cell = stampCells.get(m);
      cell.style.setProperty('--pulse-delay', `${(start + i * step).toFixed(2)}s`);
      cell.classList.remove('ui-pulse');
      void cell.offsetWidth;
      cell.classList.add('ui-pulse');
    });
  }

  /** 처음으로(R): 도장 전부 비움 */
  function resetStamps() {
    stamped.clear();
    for (const cell of stampCells.values()) cell.classList.remove('stamped', 'ui-just', 'ui-pulse');
    el.cardSeal.classList.remove('on', 'ui-just');
    document.dispatchEvent(new CustomEvent('yof:reset'));
  }

  function showEnding() { el.ending.classList.add('show'); }
  function hideEnding() { el.ending.classList.remove('show'); }

  function showSummary() {
    el.summaryList.innerHTML = '';
    MONTHS.forEach((info, i) => {
      const on = stamped.has(info.month);
      const li = document.createElement('li');
      li.className = on ? 'stamped' : '';
      li.style.animationDelay = `${0.05 + i * 0.05}s`;
      li.innerHTML = `<b>${info.month}월</b><span class="kw">${info.keyword}</span>`
        + `<span class="ui-seal${on ? '' : ' off'}">${on ? sealSVG(info.month) : ''}</span>`;
      el.summaryList.appendChild(li);
    });
    el.summaryCount.textContent = `수확 ${stamped.size} / ${MONTHS.length}`;
    el.summary.classList.add('show');
  }
  function hideSummary() { el.summary.classList.remove('show'); }
  function summaryOpen() { return el.summary.classList.contains('show'); }

  return {
    showEntry, fadeEntry, hideEntry, toast, hideToast,
    gateProgress, gateFail, gateDone, pulseStamps,
    showHint, hideHint,
    showCard, hideCard, setCardHint,
    setVeil, setLoading,
    stamp, hasStamp: (m) => stamped.has(m), stampCount: () => stamped.size, resetStamps,
    showEnding, hideEnding,
    showSummary, hideSummary, summaryOpen,
    onBack(f) { listeners.back.push(f); },
    onStamp(f) { listeners.stamp.push(f); },
    onRestart(f) { listeners.restart.push(f); },
  };
}
