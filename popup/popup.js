const byId = id => document.getElementById(id);
const activity = byId('activity');
const progress = byId('progress');
const windowWarning = byId('window-warning');
const unlockMessage = byId('unlock-message');
const feedback = byId('feedback');
const forms = [...document.querySelectorAll('form[data-setting]')];
const switches = [...document.querySelectorAll('input[data-setting]')];
const periods = ['day', 'week', 'month', 'year'];
const draftVersions = new Map();

let settings;
let requestVersion = 0;
let changesInFlight = 0;

async function request(message) {
  const result = await chrome.runtime.sendMessage(message);
  if (!result?.settings || result.error) throw new Error('Playback data is unavailable.');
  return result;
}

function render(status) {
  settings = status.settings;
  const { watchTimeMs, limitMs, isPlaying, isBlocked, unlockMs, stats } = status;
  const state = isBlocked ? 'Blocked' : isPlaying ? 'Playing' : 'Idle';
  activity.textContent = state;
  activity.dataset.state = state;
  byId('display-watched-time').textContent = formatPlaybackTime(watchTimeMs);
  byId('display-window-label').textContent = `Past ${formatTrackingWindow(settings.trackingWindowMinutes).full}`;
  byId('current-limit').textContent = `${formatMinutes(settings.limitMinutes)} limit`;
  byId('remaining').textContent = !isBlocked && watchTimeMs < limitMs
    ? `${formatMinutes(Math.ceil((limitMs - watchTimeMs) / 60_000))} left`
    : 'Limit reached';
  progress.value = Math.min(1, watchTimeMs / limitMs);
  unlockMessage.hidden = !isBlocked;
  if (isBlocked) unlockMessage.textContent = `More time in ${formatCountdown(unlockMs)}`;
  windowWarning.hidden = !settings.blockEnabled || settings.limitMinutes <= settings.trackingWindowMinutes;

  for (const form of forms) {
    const key = form.dataset.setting;
    const value = settings[key];
    if (!draftVersions.has(key)) {
      form.elements.hours.value = Math.floor(value / 60);
      form.elements.minutes.value = value % 60;
    }
    for (const preset of form.querySelectorAll('[data-minutes]')) {
      preset.setAttribute('aria-pressed', Number(preset.dataset.minutes) === value);
    }
  }

  for (const control of switches) control.checked = settings[control.dataset.setting];
  for (const period of periods) byId(`stat-${period}`).textContent = formatPlaybackTime(stats[period]);
}

async function refresh() {
  if (changesInFlight) return;
  const version = requestVersion;
  try {
    const status = await request({ type: 'GET_STATUS' });
    if (version === requestVersion) render(status);
  } catch {
    if (!settings) feedback.textContent = 'Could not load playback data.';
  }
}

async function change(message, setting) {
  const version = ++requestVersion;
  const submittedDraft = draftVersions.get(setting);
  changesInFlight++;
  try {
    const status = await request(message);
    if (draftVersions.get(setting) === submittedDraft) draftVersions.delete(setting);
    if (version === requestVersion) {
      render(status);
      feedback.textContent = setting ? 'Saved' : 'History cleared';
    }
  } catch {
    if (version === requestVersion) {
      for (const control of switches) control.checked = Boolean(settings?.[control.dataset.setting]);
      feedback.textContent = 'Could not save your change.';
    }
  } finally {
    changesInFlight--;
  }
}

function saveSetting(key, value) {
  void change({ type: 'UPDATE_SETTINGS', settings: { [key]: value } }, key);
}

for (const form of forms) {
  const key = form.dataset.setting;
  form.addEventListener('input', () => draftVersions.set(key, Symbol()));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const total = form.elements.hours.valueAsNumber * 60 + form.elements.minutes.valueAsNumber;
    if (total >= 1) saveSetting(key, total);
    else feedback.textContent = 'Enter at least one minute.';
  });

  form.addEventListener('click', event => {
    const preset = event.target.closest('button[data-minutes]');
    if (preset) saveSetting(key, Number(preset.dataset.minutes));
  });
}

for (const control of switches) {
  control.addEventListener('change', () => saveSetting(control.dataset.setting, control.checked));
}

byId('reset-history').addEventListener('click', () => {
  if (confirm('Clear playback history and all four statistics?')) void change({ type: 'RESET_HISTORY' });
});

void refresh();
setInterval(refresh, 1000);
