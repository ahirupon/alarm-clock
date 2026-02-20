// ===== Alarm Clock App =====

// --- State ---
let alarms = JSON.parse(localStorage.getItem('alarms') || '[]');
let activeAudioCtx = null;
let ringingAlarmId = null;
let checkInterval = null;

// --- DOM References ---
const hourHand = document.getElementById('hour-hand');
const minuteHand = document.getElementById('minute-hand');
const secondHand = document.getElementById('second-hand');
const digitalTime = document.getElementById('digital-time');
const digitalAmpm = document.getElementById('digital-ampm');
const dateDisplay = document.getElementById('date-display');
const hourMarksContainer = document.getElementById('hour-marks');
const alarmsList = document.getElementById('alarms-list');
const noAlarms = document.getElementById('no-alarms');
const alarmHoursInput = document.getElementById('alarm-hours');
const alarmMinutesInput = document.getElementById('alarm-minutes');
const alarmLabelInput = document.getElementById('alarm-label');
const addAlarmBtn = document.getElementById('add-alarm-btn');
const alarmModal = document.getElementById('alarm-modal');
const modalAlarmTime = document.getElementById('modal-alarm-time');
const modalAlarmLabel = document.getElementById('modal-alarm-label');
const snoozeBtn = document.getElementById('snooze-btn');
const stopBtn = document.getElementById('stop-btn');
const dayBtns = document.querySelectorAll('.day-btn');

// --- Generate Hour Marks ---
function generateHourMarks() {
  const radius = 98; // distance from center
  for (let i = 0; i < 60; i++) {
    const mark = document.createElement('div');
    mark.classList.add('hour-mark');
    const isMajor = i % 5 === 0;
    if (isMajor) mark.classList.add('major');
    const angle = (i / 60) * 360 - 90;
    const rad = (angle * Math.PI) / 180;
    const x = 110 + radius * Math.cos(rad);
    const y = 110 + radius * Math.sin(rad);
    mark.style.left = `${x}px`;
    mark.style.top = `${y}px`;
    mark.style.transform = `translate(-50%, -50%) rotate(${angle + 90}deg)`;
    hourMarksContainer.appendChild(mark);
  }
}

// --- Clock Update ---
const DAY_NAMES_JA = ['日', '月', '火', '水', '木', '金', '土'];
const MONTH_NAMES_JA = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

function updateClock() {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const ms = now.getMilliseconds();

  // Analog
  const secondDeg = (seconds + ms / 1000) * 6;
  const minuteDeg = (minutes + seconds / 60) * 6;
  const hourDeg = ((hours % 12) + minutes / 60) * 30;

  hourHand.style.transform = `translateX(-50%) rotate(${hourDeg}deg)`;
  minuteHand.style.transform = `translateX(-50%) rotate(${minuteDeg}deg)`;
  secondHand.style.transform = `translateX(-50%) rotate(${secondDeg}deg)`;

  // Digital
  const h12 = hours % 12 || 12;
  const ampm = hours < 12 ? 'AM' : 'PM';
  digitalTime.textContent = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  digitalAmpm.textContent = ampm;

  // Date
  const dayName = DAY_NAMES_JA[now.getDay()];
  const month = MONTH_NAMES_JA[now.getMonth()];
  const date = now.getDate();
  const year = now.getFullYear();
  dateDisplay.textContent = `${year}年 ${month}${date}日 (${dayName})`;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

// --- Alarm Check ---
function checkAlarms() {
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentSecond = now.getSeconds();
  const currentDay = now.getDay();

  if (ringingAlarmId !== null) return; // Already ringing

  for (const alarm of alarms) {
    if (!alarm.enabled) continue;

    // Check time match (within first second of the minute)
    if (alarm.hour === currentHour && alarm.minute === currentMinute && currentSecond === 0) {
      // Check day
      if (alarm.days.length === 0 || alarm.days.includes(currentDay)) {
        triggerAlarm(alarm);
        return;
      }
    }
  }
}

// --- Audio: Web Audio API beep ---
function playAlarmSound() {
  stopAlarmSound();
  activeAudioCtx = new (window.AudioContext || window.webkitAudioContext)();

  function beepPattern() {
    if (!activeAudioCtx) return;
    const frequencies = [880, 1100, 880, 1320];
    let time = activeAudioCtx.currentTime;
    frequencies.forEach((freq, i) => {
      const osc = activeAudioCtx.createOscillator();
      const gain = activeAudioCtx.createGain();
      osc.connect(gain);
      gain.connect(activeAudioCtx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time + i * 0.18);
      gain.gain.setValueAtTime(0, time + i * 0.18);
      gain.gain.linearRampToValueAtTime(0.4, time + i * 0.18 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, time + i * 0.18 + 0.16);
      osc.start(time + i * 0.18);
      osc.stop(time + i * 0.18 + 0.16);
    });
    setTimeout(() => {
      if (activeAudioCtx) beepPattern();
    }, 1200);
  }

  beepPattern();
}

function stopAlarmSound() {
  if (activeAudioCtx) {
    activeAudioCtx.close().catch(() => { });
    activeAudioCtx = null;
  }
}

// --- Trigger Alarm ---
function triggerAlarm(alarm) {
  ringingAlarmId = alarm.id;
  modalAlarmTime.textContent = `${pad(alarm.hour)}:${pad(alarm.minute)}`;
  modalAlarmLabel.textContent = alarm.label || '';
  alarmModal.classList.add('show');
  playAlarmSound();
}

function dismissAlarm(snooze = false) {
  stopAlarmSound();
  alarmModal.classList.remove('show');

  if (snooze && ringingAlarmId !== null) {
    // Schedule snooze: add 5 minutes
    const now = new Date();
    now.setMinutes(now.getMinutes() + 5);
    const snoozeAlarm = {
      id: Date.now(),
      hour: now.getHours(),
      minute: now.getMinutes(),
      label: '💤 スヌーズ',
      days: [],
      enabled: true,
      isSnooze: true,
    };
    alarms.push(snoozeAlarm);
    saveAlarms();
    renderAlarms();
  }

  ringingAlarmId = null;
}

stopBtn.addEventListener('click', () => dismissAlarm(false));
snoozeBtn.addEventListener('click', () => dismissAlarm(true));

// --- Selected Days State ---
let selectedDays = [];

dayBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const day = parseInt(btn.dataset.day);
    if (selectedDays.includes(day)) {
      selectedDays = selectedDays.filter(d => d !== day);
      btn.classList.remove('active');
    } else {
      selectedDays.push(day);
      btn.classList.add('active');
    }
  });
});

// --- Add Alarm ---
addAlarmBtn.addEventListener('click', () => {
  let hour = parseInt(alarmHoursInput.value);
  let minute = parseInt(alarmMinutesInput.value);

  if (isNaN(hour) || hour < 0 || hour > 23) {
    hour = 7;
    alarmHoursInput.value = 7;
  }
  if (isNaN(minute) || minute < 0 || minute > 59) {
    minute = 0;
    alarmMinutesInput.value = 0;
  }

  const alarm = {
    id: Date.now(),
    hour,
    minute,
    label: alarmLabelInput.value.trim(),
    days: [...selectedDays],
    enabled: true,
    isSnooze: false,
  };

  alarms.push(alarm);
  saveAlarms();
  renderAlarms();

  // Reset form
  alarmLabelInput.value = '';
  selectedDays = [];
  dayBtns.forEach(btn => btn.classList.remove('active'));

  // Flash feedback
  addAlarmBtn.style.background = 'linear-gradient(135deg, #66bb6a, #81c784)';
  addAlarmBtn.textContent = '✓ 追加しました！';
  setTimeout(() => {
    addAlarmBtn.style.background = '';
    addAlarmBtn.innerHTML = '<span class="add-btn-icon">＋</span><span>アラームを追加</span>';
  }, 1200);
});

// Input validation — clamp on change
alarmHoursInput.addEventListener('change', () => {
  let v = parseInt(alarmHoursInput.value);
  if (isNaN(v) || v < 0) v = 0;
  if (v > 23) v = 23;
  alarmHoursInput.value = v;
});

alarmMinutesInput.addEventListener('change', () => {
  let v = parseInt(alarmMinutesInput.value);
  if (isNaN(v) || v < 0) v = 0;
  if (v > 59) v = 59;
  alarmMinutesInput.value = v;
});

// --- Save / Load ---
function saveAlarms() {
  localStorage.setItem('alarms', JSON.stringify(alarms));
}

// --- Render Alarms ---
const DAY_LABELS = ['日', '月', '火', '水', '木', '金', '土'];

function renderAlarms() {
  // Clear existing alarm items (preserve no-alarms div)
  const items = alarmsList.querySelectorAll('.alarm-item');
  items.forEach(item => item.remove());

  if (alarms.length === 0) {
    noAlarms.style.display = 'flex';
    return;
  }
  noAlarms.style.display = 'none';

  // Sort by time
  const sorted = [...alarms].sort((a, b) =>
    (a.hour * 60 + a.minute) - (b.hour * 60 + b.minute)
  );

  sorted.forEach(alarm => {
    const item = document.createElement('div');
    item.classList.add('alarm-item');
    item.classList.add(alarm.enabled ? 'active-alarm' : 'inactive-alarm');
    item.dataset.id = alarm.id;

    const daysLabel = alarm.days.length === 0
      ? (alarm.isSnooze ? '' : '一回のみ')
      : alarm.days.map(d => DAY_LABELS[d]).join(' ');

    item.innerHTML = `
      <div class="alarm-left">
        <div class="alarm-time-display">${pad(alarm.hour)}:${pad(alarm.minute)}</div>
        <div class="alarm-info">
          ${alarm.label ? `<span class="alarm-label-tag">${escapeHtml(alarm.label)}</span>` : ''}
          ${daysLabel ? `<span class="alarm-days-tag">${daysLabel}</span>` : ''}
        </div>
      </div>
      <div class="alarm-right">
        <label class="toggle" title="有効/無効">
          <input type="checkbox" ${alarm.enabled ? 'checked' : ''} data-id="${alarm.id}" class="toggle-checkbox" />
          <span class="toggle-slider"></span>
        </label>
        <button class="delete-btn" data-id="${alarm.id}" title="削除">✕</button>
      </div>
    `;

    alarmsList.appendChild(item);
  });

  // Attach events
  alarmsList.querySelectorAll('.toggle-checkbox').forEach(cb => {
    cb.addEventListener('change', (e) => {
      const id = parseInt(e.target.dataset.id);
      const alarm = alarms.find(a => a.id === id);
      if (alarm) {
        alarm.enabled = e.target.checked;
        saveAlarms();
        const item = alarmsList.querySelector(`.alarm-item[data-id="${id}"]`);
        if (item) {
          item.classList.toggle('active-alarm', alarm.enabled);
          item.classList.toggle('inactive-alarm', !alarm.enabled);
        }
      }
    });
  });

  alarmsList.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const id = parseInt(e.currentTarget.dataset.id);
      alarms = alarms.filter(a => a.id !== id);
      saveAlarms();
      renderAlarms();
    });
  });
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// --- Init ---
generateHourMarks();
renderAlarms();
updateClock();

// Smooth clock update
function clockLoop() {
  updateClock();
  requestAnimationFrame(clockLoop);
}
clockLoop();

// Check alarms every second
setInterval(checkAlarms, 1000);

// ===== Smart Alarm Feature =====

const smartHoursInput = document.getElementById('smart-hours');
const smartMinutesInput = document.getElementById('smart-minutes');
const smartPreview = document.getElementById('smart-preview');
const smartAlarmBtn = document.getElementById('smart-alarm-btn');

let smartInterval = 5;  // minutes between alarms
let smartCount = 3;     // number of alarms to set
let selectedSmartDays = [];  // selected days of week for smart alarms

// --- Smart day buttons ---
document.querySelectorAll('[data-smart-day]').forEach(btn => {
  btn.addEventListener('click', () => {
    const day = parseInt(btn.dataset.smartDay);
    if (selectedSmartDays.includes(day)) {
      selectedSmartDays = selectedSmartDays.filter(d => d !== day);
      btn.classList.remove('active');
    } else {
      selectedSmartDays.push(day);
      btn.classList.add('active');
    }
  });
});

// --- Option button selection ---
function setupSmartOptionGroup(selector, onSelect) {
  document.querySelectorAll(selector).forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll(selector).forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      onSelect(btn);
      updateSmartPreview();
    });
  });
}

setupSmartOptionGroup('[data-interval]', btn => {
  smartInterval = parseInt(btn.dataset.interval);
});

setupSmartOptionGroup('[data-count]', btn => {
  smartCount = parseInt(btn.dataset.count);
});

// --- Compute alarm times ---
function computeSmartAlarmTimes(targetHour, targetMinute, intervalMin, count) {
  const times = [];
  const targetTotalMin = targetHour * 60 + targetMinute;
  for (let i = count - 1; i >= 0; i--) {
    let totalMin = targetTotalMin - i * intervalMin;
    // wrap around midnight
    totalMin = ((totalMin % 1440) + 1440) % 1440;
    times.push({ hour: Math.floor(totalMin / 60), minute: totalMin % 60 });
  }
  return times;
}

// --- Preview ---
function updateSmartPreview() {
  let h = parseInt(smartHoursInput.value);
  let m = parseInt(smartMinutesInput.value);
  if (isNaN(h) || h < 0 || h > 23) h = 7;
  if (isNaN(m) || m < 0 || m > 59) m = 0;

  const times = computeSmartAlarmTimes(h, m, smartInterval, smartCount);
  smartPreview.innerHTML = '';

  times.forEach((t, idx) => {
    const chip = document.createElement('div');
    const isTarget = idx === times.length - 1;
    chip.classList.add('preview-chip');
    if (isTarget) chip.classList.add('chip-target');
    chip.innerHTML = `${isTarget ? '🌅 ' : '⏰ '}<span>${pad(t.hour)}:${pad(t.minute)}</span>`;
    smartPreview.appendChild(chip);
  });
}

// Validate and clamp smart inputs
smartHoursInput.addEventListener('change', () => {
  let v = parseInt(smartHoursInput.value);
  if (isNaN(v) || v < 0) v = 0;
  if (v > 23) v = 23;
  smartHoursInput.value = v;
  updateSmartPreview();
});

smartMinutesInput.addEventListener('change', () => {
  let v = parseInt(smartMinutesInput.value);
  if (isNaN(v) || v < 0) v = 0;
  if (v > 59) v = 59;
  smartMinutesInput.value = v;
  updateSmartPreview();
});

smartHoursInput.addEventListener('input', updateSmartPreview);
smartMinutesInput.addEventListener('input', updateSmartPreview);

// --- Set Smart Alarms ---
smartAlarmBtn.addEventListener('click', () => {
  let h = parseInt(smartHoursInput.value);
  let m = parseInt(smartMinutesInput.value);
  if (isNaN(h) || h < 0 || h > 23) { h = 7; smartHoursInput.value = 7; }
  if (isNaN(m) || m < 0 || m > 59) { m = 0; smartMinutesInput.value = 0; }

  const times = computeSmartAlarmTimes(h, m, smartInterval, smartCount);

  times.forEach((t, idx) => {
    const isTarget = idx === times.length - 1;
    const label = isTarget
      ? '🌅 起床'
      : `${smartInterval}分前 (${idx + 1}/${times.length - 1})`;

    alarms.push({
      id: Date.now() + idx,
      hour: t.hour,
      minute: t.minute,
      label,
      days: [...selectedSmartDays],
      enabled: true,
      isSnooze: false,
    });
  });

  saveAlarms();
  renderAlarms();

  // Feedback
  const originalHTML = smartAlarmBtn.innerHTML;
  smartAlarmBtn.style.background = 'linear-gradient(135deg, #66bb6a, #81c784)';
  smartAlarmBtn.innerHTML = `<span class="add-btn-icon">✓</span><span>${times.length}件のアラームをセットしました！</span>`;
  smartAlarmBtn.disabled = true;
  setTimeout(() => {
    smartAlarmBtn.style.background = '';
    smartAlarmBtn.innerHTML = originalHTML;
    smartAlarmBtn.disabled = false;
  }, 2000);
});

// Init preview on load
updateSmartPreview();
