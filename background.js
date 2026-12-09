importScripts('history.js');

const YOUTUBE = '*://*.youtube.com/*';
const MUSIC_HOST = 'music.youtube.com';
const MAINTENANCE_ALARM = 'time-control-maintenance';
const STORAGE_KEY = 'yt_limiter_state';
const MAX_RETRY_AGE_MS = 60_000;

const DEFAULT_SETTINGS = {
  limitMinutes: 60,
  trackingWindowMinutes: 1_440,
  blockEnabled: true,
  showBadge: true,
  trackMusic: true
};

let state;
let queued = Promise.resolve();
let badge;
const playingTabs = new Map();

function enqueue(task) {
  const result = queued.then(task);
  queued = result.catch(console.error);
  return result;
}

async function loadState() {
  if (!state) {
    const saved = (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY];
    state = {
      intervals: [],
      totals: {},
      blocked: false,
      clearedAt: 0,
      musicEnabledAt: 0,
      ...saved,
      settings: { ...DEFAULT_SETTINGS, ...saved?.settings }
    };
  }
  return state;
}

function youtubeHost(url) {
  if (!url) return null;
  const { hostname, protocol } = new URL(url);
  if (protocol !== 'https:' && protocol !== 'http:') return null;
  return hostname === 'youtube.com' || hostname.endsWith('.youtube.com') ? hostname : null;
}

function pageStatus(quota, settings, host) {
  const trackingEnabled = host !== MUSIC_HOST || settings.trackMusic;
  return {
    ...quota,
    trackingEnabled,
    isBlocked: trackingEnabled && quota.isBlocked,
    trackingWindowMinutes: settings.trackingWindowMinutes
  };
}

async function notifyTabs() {
  const tabs = await chrome.tabs.query({ url: YOUTUBE });
  for (const tab of tabs) {
    if (tab.frozen) continue;
    chrome.tabs.sendMessage(tab.id, { type: 'STATUS_CHANGED' }, { frameId: 0 }).catch(() => {
      // The tab may be loading or closing.
    });
  }
}

async function updateBadge(quota, settings) {
  const remaining = Math.max(0, Math.ceil((quota.limitMs - quota.watchTimeMs) / MINUTE));
  const text = !settings.showBadge ? '' : quota.isBlocked ? 'LOCK'
    : remaining < 60 ? `${remaining}m` : `${(remaining / 60).toFixed(1)}h`;
  const ratio = quota.watchTimeMs / quota.limitMs;
  const color = quota.isBlocked ? '#DC2626'
    : ratio > 0.85 ? '#EA580C' : ratio > 0.6 ? '#CA8A04' : '#16A34A';
  if (badge?.text === text && badge.color === color) return;
  await chrome.action.setBadgeText({ text });
  await chrome.action.setBadgeBackgroundColor({ color });
  badge = { text, color };
}

function applySettings(current, changes) {
  const settings = { ...current };
  for (const key of ['blockEnabled', 'showBadge', 'trackMusic']) {
    if (typeof changes[key] === 'boolean') settings[key] = changes[key];
  }
  if (Number.isInteger(changes.limitMinutes)) {
    settings.limitMinutes = Math.max(1, Math.min(1_439, changes.limitMinutes));
  }
  if (Number.isInteger(changes.trackingWindowMinutes)) {
    settings.trackingWindowMinutes = Math.max(1, Math.min(MAX_WINDOW_MINUTES, changes.trackingWindowMinutes));
  }
  return settings;
}

async function handleMessage(message, sender = {}) {
  const history = await loadState();
  const now = Date.now();
  const host = youtubeHost(sender.url);
  const fromPopup = sender.url === chrome.runtime.getURL('popup/popup.html');
  const fromPage = host && sender.frameId === 0;
  let save = false;
  let refreshTabs = false;

  if (message.type === 'PLAYBACK') {
    if (!fromPage || !Array.isArray(message.samples)) return;
    if (host !== MUSIC_HOST || history.settings.trackMusic) {
      const { id } = sender.tab;
      if (message.playing && !history.blocked) {
        playingTabs.set(id, { host, at: now });
      } else {
        playingTabs.delete(id);
      }

      if (!history.blocked) {
        const permittedSince = host === MUSIC_HOST ? history.musicEnabledAt : 0;
        const cutoff = Math.max(now - MAX_RETRY_AGE_MS, history.clearedAt, permittedSince);
        for (const sample of message.samples) {
          if (!Number.isFinite(sample?.start) || !Number.isFinite(sample.end)) continue;
          if (sample.end - sample.start > MAX_SAMPLE_MS) continue;
          const start = Math.max(sample.start, cutoff);
          const end = Math.min(sample.end, now);
          if (start < end && recordPlayback(history, start, end)) save = true;
        }
      }
    }
  } else if (message.type === 'UPDATE_SETTINGS') {
    if (!fromPopup) return;
    const updated = applySettings(history.settings, message.settings);
    if (updated.trackMusic !== history.settings.trackMusic) {
      history.musicEnabledAt = now;
      for (const [id, tab] of playingTabs) {
        if (tab.host === MUSIC_HOST) playingTabs.delete(id);
      }
    }
    if (updated.limitMinutes !== history.settings.limitMinutes
      || updated.trackingWindowMinutes !== history.settings.trackingWindowMinutes
      || updated.blockEnabled !== history.settings.blockEnabled) {
      history.blocked = false;
    }
    history.settings = updated;
    save = refreshTabs = true;
  } else if (message.type === 'RESET_HISTORY') {
    if (!fromPopup) return;
    history.intervals = [];
    history.totals = {};
    history.clearedAt = now;
    history.blocked = false;
    save = refreshTabs = true;
  } else if (message.type !== 'MAINTENANCE' && !fromPopup && !fromPage) {
    return;
  }

  if ((save || message.type === 'MAINTENANCE') && pruneHistory(history, now)) save = true;
  const quota = quotaStatus(history, history.settings, now);
  if (history.blocked !== quota.isBlocked) {
    history.blocked = quota.isBlocked;
    save = refreshTabs = true;
  }
  if (save) {
    try {
      await chrome.storage.local.set({ [STORAGE_KEY]: history });
    } catch (error) {
      state = undefined;
      throw error;
    }
  }
  await updateBadge(quota, history.settings);
  // Frozen tabs can delay delivery, so notifications run outside the state queue.
  if (refreshTabs) void notifyTabs().catch(console.error);
  if (fromPage) return pageStatus(quota, history.settings, host);
  if (fromPopup) {
    return {
      ...quota,
      settings: history.settings,
      stats: calendarStats(history.totals, now),
      isPlaying: [...playingTabs.values()].some(tab => now - tab.at < MAX_SAMPLE_MS)
    };
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (!['PLAYBACK', 'GET_STATUS', 'UPDATE_SETTINGS', 'RESET_HISTORY'].includes(message?.type)) return;
  enqueue(() => handleMessage(message, sender)).then(respond, () => respond({ error: 'Could not save or load playback data.' }));
  return true;
});

chrome.tabs.onRemoved.addListener(id => playingTabs.delete(id));
chrome.tabs.onUpdated.addListener((id, change) => {
  if (change.status === 'loading') playingTabs.delete(id);
});

async function startMaintenance() {
  if (!await chrome.alarms.get(MAINTENANCE_ALARM)) {
    await chrome.alarms.create(MAINTENANCE_ALARM, { periodInMinutes: 0.5 });
  }
  await handleMessage({ type: 'MAINTENANCE' });
}

chrome.runtime.onInstalled.addListener(() => enqueue(async () => {
  await chrome.alarms.clearAll();
  await startMaintenance();
}));
chrome.runtime.onStartup.addListener(() => enqueue(startMaintenance));
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === MAINTENANCE_ALARM) enqueue(() => handleMessage({ type: 'MAINTENANCE' }));
});
