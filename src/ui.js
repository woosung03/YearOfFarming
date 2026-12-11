// HTML+CSS 오버레이 (design-ui): 입구 · SELECT 하단 안내 · 무대 카드 · 수확 도장 · 헛간 요약 · 전환 덮개(+ 구름)·로드 대기 · 엔딩.
// 도장이 찍히면 document에 'yof:stamp' (detail {month}), 처음으로(R)에서 비우면 'yof:reset' — 밭 입구 팻말(signs.js)이 받는다.
// 도장은 메모리만 (새로고침하면 초기화 — localStorage 미정).
import { CONFIG } from './config.js';
import { MONTHS, ENTRY, ENDING, monthInfo } from './months.js';

const $ = (id) => document.getElementById(id);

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
  $('ending-line').textContent = ENDING.line;
  el.endingRestart.textContent = ENDING.restart;

  const stamped = new Set();
  const stampCells = new Map();
  for (const m of CONFIG.layout.months) {
    const cell = document.createElement('li');
    cell.dataset.month = m;
    cell.innerHTML = `<span class="stamp-month">${m}월</span><span class="stamp-mark">수확</span>`;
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

  // 배치 7 A11: 짧은 안내 (무대를 불러오지 못했을 때 등)
  let toastEl = null, toastT = 0;
  function toast(text, ms = 3200) {
    if (!toastEl) {
      toastEl = document.createElement('p');
      toastEl.className = 'ui-toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  function showEntry() { el.entry.classList.remove('hidden', 'fading'); }
  function fadeEntry() { el.entry.classList.add('fading'); }
  function hideEntry() { el.entry.classList.add('hidden'); }

  function showHint(month) {
    const info = monthInfo(month);
    el.hintTitle.textContent = `${info.month}월 · ${info.keyword}`;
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
  function setLoading(on) { el.loading.classList.toggle('show', on); }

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

  /** 처음으로(R): 도장 전부 비움 */
  function resetStamps() {
    stamped.clear();
    for (const cell of stampCells.values()) cell.classList.remove('stamped', 'ui-just');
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
        + `<span class="ui-seal${on ? '' : ' off'}">${on ? '수확' : ''}</span>`;
      el.summaryList.appendChild(li);
    });
    el.summaryCount.textContent = `수확 ${stamped.size} / ${MONTHS.length}`;
    el.summary.classList.add('show');
  }
  function hideSummary() { el.summary.classList.remove('show'); }
  function summaryOpen() { return el.summary.classList.contains('show'); }

  return {
    showEntry, fadeEntry, hideEntry, toast,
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
