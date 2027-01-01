// App feel around the existing screens: launch screen, first-run intro, transitions, Android back button, app download.
(() => {
  const APK = 'https://github.com/meerjohn/real-airdrop-intelligenc/releases/download/android-test/RealAirdropIntelligence-test.apk';
  // inside the Android app the page is served from https://localhost with no port
  const native = !!window.Capacitor?.isNativePlatform?.() || (location.hostname === 'localhost' && !location.port && /android/i.test(navigator.userAgent));
  if (native) document.documentElement.classList.add('native');
  const view = document.getElementById('view'), splash = document.getElementById('splash');
  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const standalone = native || matchMedia('(display-mode: standalone)').matches;

  const slides = [['🪂', 'Welcome', 'A community built around verified participation, published rules and records you can check.'],
    ['✅', 'Tasks, games and points', 'Complete daily tasks and play original games. Points are not money and have no cash value.'],
    ['🔐', 'Your wallet stays yours', 'We never ask for your seed phrase, private key, password or one-time code.']];
  function intro() {
    const force = /[?&]intro=1/.test(location.search);
    if (!force && (read('airdrop-intro') || navigator.webdriver)) return;
    let i = 0; const el = document.createElement('div'); el.id = 'intro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    const draw = () => { const [a, h, p] = slides[i]; el.innerHTML = `<div class="isheet"><div class="art3" aria-hidden="true">${a}</div><h2>${h}</h2><p>${p}</p><div class="dots">${slides.map((_, n) => `<i class="${n === i ? 'on' : ''}"></i>`).join('')}</div><button class="btn pri" data-intro="next">${i === slides.length - 1 ? 'Get started' : 'Next'}</button><button class="btn" data-intro="skip">Skip</button></div>`; };
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-intro]'); if (!b) return; if (b.dataset.intro === 'next' && i < slides.length - 1) { i++; return draw(); } write('airdrop-intro', '1'); el.remove(); });
    draw(); document.body.appendChild(el);
  }

  function banner() {
    if (document.body.dataset.route !== 'home' || standalone || view.querySelector('.getapp') || !view.querySelector('.hero2')) return;
    const android = /android/i.test(navigator.userAgent);
    view.querySelector('.hero2').insertAdjacentHTML('beforebegin', `<div class="getapp"><img src="img/icon-192.png" alt=""><div><b>Get the app</b><small>${android ? 'Android test version' : 'Add it to your home screen'}</small></div>${android ? `<a class="btn pri" href="${APK}">Download</a>` : '<a class="btn pri" href="#install">Install</a>'}</div>`);
  }
  // the installed app never asks to be installed
  const tidy = () => { if (!standalone) return; document.querySelectorAll('a[href="#install"]').forEach((a) => (a.closest('#view .row, #view .kv, #view li') || a).remove()); };
  if (standalone) new MutationObserver(tidy).observe(document.getElementById('side'), { childList: true, subtree: true });
  let shown = false;
  new MutationObserver(() => {
    if (!shown && view.querySelector('h1')) { shown = true; setTimeout(() => { splash?.classList.add('done'); intro(); }, navigator.webdriver ? 0 : 900); }
    banner(); tidy();
    if (standalone && location.hash === '#install') location.hash = '#home';
  }).observe(view, { childList: true });

  addEventListener('hashchange', () => { view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); });
  view.addEventListener('animationend', (e) => { if (e.target === view) view.classList.remove('enter'); });
  document.addEventListener('click', (e) => { if (native && e.target.closest('.btn,.bottom a')) navigator.vibrate?.(8); });
  window.Capacitor?.Plugins?.App?.addListener('backButton', () => {
    if (window.BoardRoom?.isOpen()) return window.BoardRoom.close();
    const over = document.querySelector('.mtx [data-shut], .maker [data-x]');
    if (over) return over.click();
    const open = document.getElementById('side')?.classList.contains('open');
    if (open) return document.getElementById('shade').click();
    if (location.hash && location.hash !== '#home') history.back(); else window.Capacitor.Plugins.App.exitApp();
  });
})();
