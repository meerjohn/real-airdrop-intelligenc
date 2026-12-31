// The app ships the same screens as site/, without the web admin dashboard.
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, 'www');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(__dirname, '../site'), out, { recursive: true, filter: (f) => !/[\\/]admin\.(html|js|css)$/.test(f) });
