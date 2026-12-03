// HTML+CSS 오버레이 (design-ui): 입구 · SELECT 하단 안내 · 작품 카드 · 수확 도장 · 헛간 요약.
// 엔딩은 배치 2. 도장이 찍히면 document에 'yof:stamp' (detail {month}) — 밭 입구 팻말(signs.js)이 받는다.
// 도장은 메모리만 (새로고침하면 초기화 — localStorage 미정).
import { CONFIG } from './config.js';
import { MONTHS, monthInfo } from './months.js';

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
    cardAlgo: $('card-algo'),
    cardBack: $('card-back'),
    cardSeal: $('card-seal'),
    stamps: $('stamps'),
    summary: $('summary'),
    summaryList: $('summary-list'),
    summaryCount: $('summary-count'),
    summaryClose: $('summary-close'),
  };

  const stamped = new Set();
  const stampCells = new Map();
  for (const m of CONFIG.layout.months) {
    const cell = document.createElement('li');
    cell.dataset.month = m;
    cell.innerHTML = `<span class="stamp-month">${m}월</span><span class="stamp-mark">수확</span>`;
    el.stamps.appendChild(cell);
    stampCells.set(m, cell);
  }

  const listeners = { back: [], stamp: [] };
  let cardMonth = null;
  // 찍히는 애니메이션 클래스: 다시 붙여도 재생되도록 리플로 후 추가, 끝나면 제거
  const play = (node) => {
    node.classList.remove('ui-just');
    void node.offsetWidth;
    node.classList.add('ui-just');
    node.addEventListener('animationend', () => node.classList.remove('ui-just'), { once: true });
  };
  el.cardBack.addEventListener('click', () => listeners.back.forEach((f) => f()));
  el.summaryClose.addEventListener('click', () => hideSummary());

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
    el.cardHint.textContent = info.hint;
    el.cardAlgo.textContent = info.algo ? `알고리즘 · ${info.algo}` : '';
    el.cardSeal.classList.remove('ui-just');
    el.cardSeal.classList.toggle('on', stamped.has(month));
    cardMonth = month;
    el.card.classList.add('show');
  }
  function hideCard() { el.card.classList.remove('show'); cardMonth = null; }
  function setCardHint(text) { el.cardHint.textContent = text; }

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
    showEntry, fadeEntry, hideEntry,
    showHint, hideHint,
    showCard, hideCard, setCardHint,
    stamp, hasStamp: (m) => stamped.has(m), stampCount: () => stamped.size,
    showSummary, hideSummary, summaryOpen,
    onBack(f) { listeners.back.push(f); },
    onStamp(f) { listeners.stamp.push(f); },
  };
}
