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
  height: 100%;
  display: grid;
  place-items: safe center;
  overflow: auto;
  background: radial-gradient(ellipse at 50% 30%, #281116e9, #0b0b0bf5 72%);
  padding: clamp(14px, 5vw, 48px);
  font: 16px/1.5 system-ui, sans-serif;
  color: #f1f1f1;
}

.message {
  box-sizing: border-box;
  width: min(100%, 462px);
  border: 1px solid #453035;
  border-radius: 20px;
  background: #191919;
  padding: clamp(18px, 5vw, 30px);
  box-shadow: 0 18px 56px #0009;
}

.screen-icon {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  position: relative;
  border-radius: 12px;
  background: #421d26;
  color: #ff8fa0;
}
.screen-icon::before, .screen-icon::after { content: ""; }
.screen-icon::before { width: 20px; height: 20px; border: 2px solid; border-radius: 50%; }
.screen-icon::after {
  position: absolute;
  top: 14px;
  left: 20px;
  width: 6px;
  height: 7px;
  border-left: 2px solid;
  border-bottom: 2px solid;
}

.product { margin: 11px 0 2px; color: #ff9bab; font-size: 12px; font-weight: 720; }
h1 { margin: 0 0 6px; font-size: clamp(25px, 6vw, 34px); font-weight: 770; letter-spacing: -.04em; line-height: 1.15; }
#window-caption { color: #b7b7b7; font-size: 14px; margin: 0 0 16px; }
dl {
  margin: 0;
  padding: 10px 12px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  border: 1px solid #343434;
  border-radius: 10px;
  background: #232323;
}
dt { color: #aaa; font-size: 12px; }
dd { margin: 1px 0 0; font-size: 18px; font-weight: 730; font-variant-numeric: tabular-nums; }
.next-credit { margin: 14px 0 13px; color: #d3d3d3; font-size: 14px; }
strong { color: #ff9bab; font-variant-numeric: tabular-nums; }
button {
  background: #f1f1f1;
  border: 0;
  border-radius: 99px;
  padding: 7px 14px;
  color: #0f0f0f;
  font: inherit;
  font-size: 13px;
  font-weight: 730;
  cursor: pointer;
}
button:hover { background: #d7d7d7; }
button:focus-visible { outline: 2px solid #ff9bab; outline-offset: 3px; }
`;
