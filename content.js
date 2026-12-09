(() => {
  const REPORT_INTERVAL_MS = 2_000;
  const MAX_GAP_MS = 5_000;
  const MAX_PENDING_SAMPLES = 30;
  let playing = false;
  let trackingEnabled = true;
  let isCurrentlyBlocked = false;
  let sampleStart = 0;
  let lastReport = 0;
  let pendingSamples = [];
  let reportPending = false;
  let sendingReport = false;
  let blockData = {};
  let limitScreen;
  let countdownTimer;
  let screenObserver;
  let unlockAt = 0;

  function reportPlayback(active, now = Date.now()) {
    if (playing && now > sampleStart && now - sampleStart <= MAX_GAP_MS) {
      if (pendingSamples.length === MAX_PENDING_SAMPLES) pendingSamples.shift();
      pendingSamples.push({ start: sampleStart, end: now });
    }
    playing = active;
    sampleStart = now;
    lastReport = now;
    reportPending = true;
    void flushReport();
  }

  async function flushReport() {
    if (!reportPending || sendingReport) return;
    sendingReport = true;
    reportPending = false;
    const samples = pendingSamples;
    pendingSamples = [];
    let status;
    try {
      status = await chrome.runtime.sendMessage({ type: 'PLAYBACK', playing, samples });
    } catch {
      // Retry the same intervals on the next tick.
    } finally {
      sendingReport = false;
    }
    if (!status || status.error) {
      pendingSamples = [...samples, ...pendingSamples].slice(-MAX_PENDING_SAMPLES);
      reportPending = true;
      return;
    }
    applyStatus(status);
  }

  function checkPlayback() {
    if (!trackingEnabled || isCurrentlyBlocked) return;
    const active = [...document.querySelectorAll('video, audio')].some(media =>
      !media.paused && !media.ended && !media.seeking && media.readyState >= 3
    );
    const now = Date.now();
    if (active !== playing || (active && now - lastReport >= REPORT_INTERVAL_MS)) {
      reportPlayback(active, now);
    }
  }

  function applyStatus(status) {
    if (!status || status.error) return;
    const wasTracking = trackingEnabled && !isCurrentlyBlocked;
    trackingEnabled = status.trackingEnabled;
    blockData = status;
    unlockAt = Date.now() + status.unlockMs;

    const wasBlocked = isCurrentlyBlocked;
    isCurrentlyBlocked = status.isBlocked;
    if (isCurrentlyBlocked) {
      playing = false;
      stopPlayback();
      renderLimitScreen();
    } else if (wasBlocked) {
      dismissLimitScreen();
    }
    if (!trackingEnabled) playing = false;
    if (!wasTracking && trackingEnabled && !isCurrentlyBlocked) checkPlayback();
  }

  function fetchStatus() {
    chrome.runtime.sendMessage({ type: 'GET_STATUS' }).then(applyStatus).catch(() => {});
  }

  for (const event of ['play', 'playing', 'pause', 'ended', 'waiting', 'seeking', 'seeked', 'emptied', 'timeupdate']) {
    document.addEventListener(event, () => {
      if (isCurrentlyBlocked) {
        if (event === 'play' || event === 'playing') stopPlayback();
      } else {
        checkPlayback();
      }
    }, true);
  }
  window.addEventListener('pagehide', () => {
    if (playing) reportPlayback(false);
  });
  window.addEventListener('pageshow', fetchStatus);
  document.addEventListener('resume', fetchStatus);
  setInterval(() => {
    if (isCurrentlyBlocked) fetchStatus();
    else checkPlayback();
    void flushReport();
  }, REPORT_INTERVAL_MS);

  function stopPlayback() {
    for (const media of document.querySelectorAll('audio,video')) media.pause();
  }

  window.addEventListener('keydown', event => {
    if (!isCurrentlyBlocked || event.target === limitScreen) return;
    if ([' ', 'j', 'k', 'l'].includes(event.key.toLowerCase())) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, { capture: true });

  function mountLimitScreen() {
    const parent = document.documentElement;
    if (!parent || limitScreen) return;
    limitScreen = document.createElement('div');
    limitScreen.id = 'time-control-overlay';
    const root = limitScreen.attachShadow({ mode: 'open' });
    const theme = new CSSStyleSheet();
    theme.replaceSync(TIME_CONTROL_SCREEN_CSS);
    root.adoptedStyleSheets = [theme];
    root.innerHTML = `
      <div class="limit-screen">
        <section class="message" aria-labelledby="heading">
          <span class="screen-icon" aria-hidden="true"></span>
          <p class="product">YouTube Time Control</p>
          <h1 id="heading">Time limit reached</h1>
          <p id="window-caption"></p>
          <dl>
            <div><dt>Played</dt><dd id="stat-watched"></dd></div>
            <div><dt>Limit</dt><dd id="limit-amount"></dd></div>
          </dl>
          <p class="next-credit">More time in <strong id="next-credit"></strong></p>
          <button type="button" id="check-limit">Check again</button>
        </section>
      </div>`;
    root.getElementById('check-limit').addEventListener('click', fetchStatus);
    parent.append(limitScreen);
    screenObserver = new MutationObserver(() => {
      if (limitScreen && !limitScreen.isConnected) parent.append(limitScreen);
    });
    screenObserver.observe(parent, { childList: true });
    countdownTimer = setInterval(renderCountdown, 1000);
  }

  function renderCountdown() {
    const countdown = limitScreen?.shadowRoot.getElementById('next-credit');
    if (countdown) countdown.textContent = formatCountdown(unlockAt - Date.now());
  }

  function renderLimitScreen() {
    mountLimitScreen();
    if (!limitScreen) return;
    const root = limitScreen.shadowRoot;
    root.getElementById('window-caption').textContent =
      `Your playback budget for the past ${formatTrackingWindow(blockData.trackingWindowMinutes).full} is used up.`;
    root.getElementById('stat-watched').textContent = formatPlaybackTime(blockData.watchTimeMs);
    root.getElementById('limit-amount').textContent = formatMinutes(blockData.limitMs / 60_000);
    renderCountdown();
  }

  function dismissLimitScreen() {
    clearInterval(countdownTimer);
    screenObserver?.disconnect();
    limitScreen?.remove();
    limitScreen = undefined;
  }

  chrome.runtime.onMessage.addListener(message => {
    if (message.type === 'STATUS_CHANGED') fetchStatus();
  });

  document.addEventListener('DOMContentLoaded', () => {
    if (isCurrentlyBlocked) renderLimitScreen();
  }, { once: true });
  fetchStatus();
})();
