const fs = require('fs');
let css = fs.readFileSync('kj-tracker/src/App.css', 'utf-8');

// Replace old dashboard-title rules completely
css = css.replace(/\.dashboard-title \{[\s\S]*?\}/, `.dashboard-title {
  position: absolute; top: 24px; left: 24px; z-index: 1000;
  background: var(--controls-bg); padding: 16px 24px; border-radius: 16px;
  box-shadow: var(--shadow); border: 1px solid var(--controls-border);
  backdrop-filter: blur(12px);
  transition: all 0.3s ease;
  width: max-content;
  max-width: calc(100vw - 400px); /* Keep it from hitting the sidebar (320px + margin) */
}`);

css = css.replace(/@media \(max-width: 768px\) \{[\s\S]*?\.dashboard-title \{[\s\S]*?\}/, `@media (max-width: 768px) {
  .dashboard-title { top: 12px; left: 12px; right: 12px; width: auto; max-width: 100%; padding: 12px; border-radius: 12px; }`);

fs.writeFileSync('kj-tracker/src/App.css', css);
console.log('CSS fixed for perfect title layout!');
