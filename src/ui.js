// HTML+CSS 오버레이 (design-ui): 입구 · SELECT 하단 안내 · 작품 카드 · 수확 도장 · 헛간 요약.
// 엔딩은 배치 2.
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
    cardBack: $('card-back'),
    stamps: $('stamps'),
    summary: $('summary'),
    summaryList: $('summary-list'),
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
    el.card.classList.add('show');
  }
  function hideCard() { el.card.classList.remove('show'); }
  function setCardHint(text) { el.cardHint.textContent = text; }

  function stamp(month) {
    if (stamped.has(month)) return false;
    stamped.add(month);
    stampCells.get(month)?.classList.add('stamped');
    listeners.stamp.forEach((f) => f(month, stamped.size));
    return true;
  }

  function showSummary() {
    el.summaryList.innerHTML = '';
    for (const info of MONTHS) {
      const li = document.createElement('li');
      li.className = stamped.has(info.month) ? 'stamped' : '';
      li.innerHTML = `<b>${info.month}월</b> ${info.keyword}<span class="mark">${stamped.has(info.month) ? '수확' : ''}</span>`;
      el.summaryList.appendChild(li);
    }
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
