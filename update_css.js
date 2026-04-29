const fs = require('fs');
let css = fs.readFileSync('kj-tracker/src/App.css', 'utf-8');

// Append new styles for OD Flow Lines
const flowLineCSS = `
/* Flow Lines */
.od-flow-line {
  stroke-dasharray: 6 12;
  animation: flowDash 1s linear infinite;
  stroke-linecap: round;
}
@keyframes flowDash {
  to { stroke-dashoffset: -18; }
}

.title-container {
  display: flex;
  gap: 24px;
  align-items: center;
  flex-wrap: wrap;
}
.title-tabs {
  display: flex;
  gap: 8px;
  background: var(--controls-border);
  padding: 4px;
  border-radius: 8px;
}
.title-tab-btn {
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 600;
  transition: all 0.2s;
  box-shadow: none;
}
.title-tab-btn.active {
  background: var(--bg-color);
  color: var(--text-h);
  box-shadow: var(--shadow);
}
.title-tab-btn.inactive {
  background: transparent;
  color: var(--text);
}
`;

if (!css.includes('.od-flow-line')) {
  fs.writeFileSync('kj-tracker/src/App.css', css + '\n' + flowLineCSS);
}
