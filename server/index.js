const { createApp } = require('./app');
createApp().then((s) => s.listen(process.env.PORT || 3000, () => console.log('listening on ' + (process.env.PORT || 3000)))).catch((e) => { console.error(e.message); process.exit(1); });
