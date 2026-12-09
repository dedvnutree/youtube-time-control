const TIME_CONTROL_SCREEN_CSS = `
:host {
  all: initial !important;
  position: fixed !important;
  inset: 0 !important;
  z-index: 2147483647 !important;
  pointer-events: auto !important;
}

.limit-screen {
  box-sizing: border-box;
  min-height: 100%;
  display: grid;
  place-items: center;
  background: #102333ef;
  padding: clamp(14px, 5vw, 48px);
  font: 16px/1.5 system-ui, sans-serif;
  color: #17283a;
}

.message {
  box-sizing: border-box;
  width: min(100%, 470px);
  border-left: 6px solid #00919b;
  border-radius: 14px;
  background: #f7fbfd;
  padding: clamp(18px, 5vw, 34px);
  box-shadow: 0 20px 60px #06141c58;
}

.product { margin: 0; color: #00677a; font-size: 13px; font-weight: 720; }
h1 { margin: 6px 0; font-size: clamp(25px, 6vw, 36px); letter-spacing: -.04em; line-height: 1.15; }
#window-caption { color: #506478; margin: 0 0 18px; }

dl {
  margin: 0;
  padding: 10px 0;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  border-block: 1px solid #ccdce5;
}

dt { color: #506478; font-size: 13px; }
dd { margin: 0; font-size: 19px; font-weight: 700; font-variant-numeric: tabular-nums; }
.next-credit { margin: 16px 0 14px; }
strong { color: #00677a; font-variant-numeric: tabular-nums; }
button {
  background: #00677a;
  border: 0;
  border-radius: 7px;
  padding: 7px 12px;
  color: #fff;
  font: inherit;
  font-size: 14px;
  font-weight: 660;
  cursor: pointer;
}
button:hover { background: #005264; }
button:focus-visible { outline: 2px solid #00677a; outline-offset: 3px; }
`;
