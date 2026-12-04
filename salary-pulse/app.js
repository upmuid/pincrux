(() => {
  'use strict';

  const STORAGE_KEY = 'sellery-config-v1';
  const DEFAULTS = {
    monthlySalary: 3500000,
    payday: 25,
    workDays: 22,
    workStart: '09:00',
    workEnd: '18:00'
  };

  const ITEMS = [
    { emoji: '☕', name: '아메리카노', price: 2000, unit: '잔' },
    { emoji: '🥐', name: '소금빵', price: 3000, unit: '개' },
    { emoji: '🍱', name: '숙수돈가', price: 10000, unit: '인분' },
    { emoji: '🍜', name: '성화', price: 16000, unit: '인분' },
    { emoji: '🍗', name: '치킨', price: 22000, unit: '마리' },
    { emoji: '🎬', name: '영화 + 팝콘', price: 35000, unit: '회' },
    { emoji: '🥩', name: '한우 오마카세 런치', price: 89000, unit: '인분' },
    { emoji: '👟', name: '러닝화', price: 139000, unit: '켤레' },
    { emoji: '✈️', name: '제주도 왕복 항공권', price: 180000, unit: '회' },
    { emoji: '🎧', name: '에어팟 프로', price: 329000, unit: '개' },
    { emoji: '🎮', name: '게임 콘솔', price: 550000, unit: '대' },
    { emoji: '🏨', name: '호캉스 스위트 1박', price: 450000, unit: '박' },
    { emoji: '📱', name: '최신 스마트폰', price: 1500000, unit: '대' }
  ];

  const $ = (id) => document.getElementById(id);

  function loadConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return { ...DEFAULTS, ...saved };
    } catch {
      return { ...DEFAULTS };
    }
  }

  let config = loadConfig();
  let simActive = false;
  let simBaseMs = 14 * 3600 * 1000 + 30 * 60 * 1000;
  let simStartedAt = Date.now();
  let itemNodes = [];

  function saveConfig() { localStorage.setItem(STORAGE_KEY, JSON.stringify(config)); }
  function toMsOfDay(hhmm) { const [h, m] = String(hhmm || '09:00').split(':').map(Number); return ((h || 0) * 60 + (m || 0)) * 60 * 1000; }
  function formatWon(n) { return '₩' + Math.max(0, Math.floor(n)).toLocaleString('ko-KR'); }
  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(totalSec / 3600), m = Math.floor((totalSec % 3600) / 60), s = totalSec % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }
  function getCheerQuote(hour, state) {
    if (state === 'before') return '출근 전이에요. 시뮬레이션을 켜면 실시간 계산을 미리 볼 수 있어요.';
    if (state === 'after') return '오늘 근무 완료! 이번 달 누적 급여가 착실하게 쌓였습니다.';
    if (hour < 11) return '오전 집중 타임 — 첫 커피 값은 이미 벌고 있어요.';
    if (hour < 14) return '점심 지나고 오후 돌입! 차곡차곡 쌓이는 중.';
    if (hour < 17) return '오후 피크 타임. 지금 이 순간에도 1초마다 잔고가 늘어나고 있어요.';
    return '퇴근이 코앞이에요. 오늘 마지막 한 걸음만 버텨봅시다!';
  }
  function getPaydayDday(now) {
    const target = new Date(now.getFullYear(), now.getMonth(), config.payday);
    const todayZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (target < todayZero) target.setMonth(target.getMonth() + 1);
    const diffDays = Math.round((target - todayZero) / 86400000);
    return diffDays === 0 ? '월급날 D-DAY 🎉' : `월급날 D-${diffDays}`;
  }
  function getEffectiveNow() {
    const real = new Date();
    if (!simActive) return real;
    const elapsed = Date.now() - simStartedAt;
    const ms = (simBaseMs + elapsed) % 86400000;
    const d = new Date(real); d.setHours(0, 0, 0, 0); d.setMilliseconds(ms);
    return d;
  }

  function buildItemList() {
    const list = $('item-list');
    list.textContent = '';
    itemNodes = ITEMS.map((item) => {
      const li = document.createElement('li');
      li.className = 'item-row';
      li.innerHTML = `<div class="item-top"><div class="item-left"><span class="item-emoji"></span><div><div class="item-name"></div><div class="item-price mono"></div></div></div><div class="item-right"><div class="item-count mono"></div><div class="item-next mono"></div></div></div><div class="item-bar-track"><div class="item-bar-fill"></div></div>`;
      li.querySelector('.item-emoji').textContent = item.emoji;
      li.querySelector('.item-name').textContent = item.name;
      li.querySelector('.item-price').textContent = `${formatWon(item.price)} / ${item.unit}`;
      const fillEl = li.querySelector('.item-bar-fill');
      const flowSec = Math.max(0.75, Math.min(4.5, 0.75 + Math.log10(item.price / 2000) * 1.25));
      fillEl.style.setProperty('--flow-dur', `${flowSec.toFixed(2)}s`);
      list.appendChild(li);
      return {
        count: li.querySelector('.item-count'),
        next: li.querySelector('.item-next'),
        fill: fillEl,
        lastCount: null,
        lastNext: null,
        lastWidth: null
      };
    });
  }

  function renderItemList(amount) {
    ITEMS.forEach((item, i) => {
      const n = itemNodes[i];
      const count = Math.floor(amount / item.price);
      const remainder = amount % item.price;
      const pct = Math.min(100, (remainder / item.price) * 100);
      const remainWon = item.price - remainder;
      const countText = `${count.toLocaleString('ko-KR')}${item.unit}`;
      const nextText = `다음 ${item.unit}까지 ${formatWon(remainWon)}`;
      const width = `${pct.toFixed(4)}%`;
      if (n.lastCount !== countText) {
        n.count.textContent = countText;
        n.count.classList.toggle('zero', count === 0);
        n.lastCount = countText;
      }
      if (n.lastNext !== nextText) { n.next.textContent = nextText; n.lastNext = nextText; }
      if (n.lastWidth !== width) { n.fill.style.width = width; n.lastWidth = width; }
    });
  }

  function getLastPayday(now, payday) {
    const y = now.getFullYear();
    const m = now.getMonth();
    const daysInThisMonth = new Date(y, m + 1, 0).getDate();
    const thisMonthPayday = new Date(y, m, Math.min(payday, daysInThisMonth));
    const todayZero = new Date(y, m, now.getDate());
    if (todayZero >= thisMonthPayday) return thisMonthPayday;
    const daysInPrevMonth = new Date(y, m, 0).getDate();
    return new Date(y, m - 1, Math.min(payday, daysInPrevMonth));
  }

  function render() {
    const now = getEffectiveNow();
    const startMs = toMsOfDay(config.workStart);
    let endMs = toMsOfDay(config.workEnd);
    if (endMs <= startMs) endMs += 86400000;
    const currentMs = (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()) * 1000 + now.getMilliseconds();
    const durationMs = endMs - startMs;
    const elapsedMs = Math.min(Math.max(currentMs - startMs, 0), durationMs);
    const progress = elapsedMs / durationMs;
    const dailyBy30 = config.monthlySalary / 30;
    const perSecond = dailyBy30 / (durationMs / 1000);
    const todayEarned = dailyBy30 * progress;
    const todayZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const lastPayday = getLastPayday(now, config.payday);
    const daysSincePayday = Math.max(0, Math.round((todayZero - lastPayday) / 86400000));
    const monthAccumulated = Math.min(config.monthlySalary, daysSincePayday * dailyBy30 + todayEarned);
    const state = currentMs < startMs ? 'before' : currentMs >= endMs ? 'after' : 'working';
    const pill = $('live-pill'), statusText = $('live-status-text');
    if (state === 'working') { pill.classList.remove('idle'); statusText.textContent = simActive ? '시뮬레이션 중' : '근무 중'; }
    else if (state === 'before') { pill.classList.add('idle'); statusText.textContent = '출근 전'; }
    else { pill.classList.add('idle'); statusText.textContent = '퇴근 완료'; }
    // Hero ticker (today earned with smooth .00)
    const intPart = Math.floor(todayEarned), decPart = (todayEarned - intPart).toFixed(2).slice(1);
    $('month-int').textContent = formatWon(intPart);
    $('month-dec').textContent = decPart;
    $('today-earned').textContent = formatWon(monthAccumulated);
    $('per-second-rate').textContent = `+₩${perSecond.toFixed(2)} / 초`;
    $('workday-pct').textContent = `오늘 근무 ${(progress * 100).toFixed(1)}%`;
    $('workday-progress-fill').style.width = `${(progress * 100).toFixed(2)}%`;
    if (state === 'working') $('time-to-leave').textContent = `퇴근까지 ${formatDuration(endMs - currentMs)}`;
    else if (state === 'before') $('time-to-leave').textContent = `출근까지 ${formatDuration(startMs - currentMs)}`;
    else $('time-to-leave').textContent = '퇴근 완료 ✓';
    $('payday-dday').textContent = getPaydayDday(now);
    $('cheer-quote').textContent = getCheerQuote(now.getHours(), state);
    if (simActive) $('sim-time-label').textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    renderItemList(todayEarned);
  }

  $('btn-sim-toggle').addEventListener('click', () => { simActive = !simActive; $('btn-sim-toggle').classList.toggle('active', simActive); $('btn-sim-toggle').setAttribute('aria-pressed', String(simActive)); $('sim-bar').classList.toggle('hidden', !simActive); $('mode-indicator').textContent = simActive ? '시뮬레이션 미리보기' : '실시간 급여 계산기'; if (simActive) { simBaseMs = Number($('sim-slider').value) * 60 * 1000; simStartedAt = Date.now(); } render(); });
  $('sim-slider').addEventListener('input', (e) => { simBaseMs = Number(e.target.value) * 60 * 1000; simStartedAt = Date.now(); render(); });
  function setBossMode(on) { $('boss-view').classList.toggle('hidden', !on); $('boss-view').setAttribute('aria-hidden', String(!on)); }
  $('btn-boss-key').addEventListener('click', () => setBossMode(true));
  $('btn-exit-boss').addEventListener('click', () => setBossMode(false));
  function openSettings() { $('monthlySalary').value = config.monthlySalary; $('payday').value = config.payday; $('workDays').value = config.workDays; $('workStart').value = config.workStart; $('workEnd').value = config.workEnd; $('salary-modal').classList.remove('hidden'); }
  function closeSettings() { $('salary-modal').classList.add('hidden'); }
  $('btn-open-settings').addEventListener('click', openSettings);
  $('btn-close-modal').addEventListener('click', closeSettings);
  $('modal-backdrop').addEventListener('click', closeSettings);
  document.querySelectorAll('[data-presets="salary"] .preset-chip').forEach((btn) => { btn.addEventListener('click', () => { $('monthlySalary').value = btn.dataset.val; }); });
  document.querySelectorAll('[data-presets="hours"] .preset-chip').forEach((btn) => { btn.addEventListener('click', () => { $('workStart').value = btn.dataset.start; $('workEnd').value = btn.dataset.end; }); });
  $('salary-form').addEventListener('submit', (e) => { e.preventDefault(); config = { monthlySalary: Math.max(100000, Number($('monthlySalary').value) || DEFAULTS.monthlySalary), payday: Math.min(31, Math.max(1, Number($('payday').value) || DEFAULTS.payday)), workDays: Math.min(31, Math.max(1, Number($('workDays').value) || DEFAULTS.workDays)), workStart: $('workStart').value || DEFAULTS.workStart, workEnd: $('workEnd').value || DEFAULTS.workEnd }; saveConfig(); closeSettings(); render(); });
  $('btn-reset-salary').addEventListener('click', () => { config = { ...DEFAULTS }; saveConfig(); openSettings(); render(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const bossOpen = !$('boss-view').classList.contains('hidden'); if (bossOpen) setBossMode(false); else if (!$('salary-modal').classList.contains('hidden')) closeSettings(); else setBossMode(true); } });

  buildItemList();
  function tick() {
    render();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();