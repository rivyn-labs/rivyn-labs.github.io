/**
 * Rivyn — Marketing Website JavaScript
 * Handles theming, product tour tabs, FAQ accordion, the demo booking
 * modal, and the scroll story.
 */

(function () {
  'use strict';

  // 1. Theme Management (Synced with console app)
  const themeToggle = document.getElementById('btnThemeToggle');
  
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('rivyn-theme', theme);
    } catch (e) {
      console.warn('Storage blocked');
    }
  }

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'light' ? 'dark' : 'light';
      applyTheme(next);
    });
  }

  // 2. Interactive Product Tour Tabs
  const tourTabs = document.querySelectorAll('.tour-tab');
  const tourPanels = document.querySelectorAll('.tour-content-panel');

  tourTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetId = tab.getAttribute('data-tab');

      tourTabs.forEach(t => t.classList.remove('active'));
      tourPanels.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const activePanel = document.getElementById(targetId);
      if (activePanel) {
        activePanel.classList.add('active');
      }
    });
  });

  // 3. FAQ Accordion
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(item => {
    const trigger = item.querySelector('.faq-trigger');
    if (trigger) {
      trigger.addEventListener('click', () => {
        const isOpen = item.classList.contains('open');
        faqItems.forEach(i => i.classList.remove('open'));
        if (!isOpen) {
          item.classList.add('open');
        }
      });
    }
  });

  // 4. Demo Booking Modal
  const modalBackdrop = document.getElementById('demoModal');
  const openModalBtns = document.querySelectorAll('.js-open-demo-modal');
  const closeModalBtn = document.getElementById('btnCloseDemoModal');
  const demoForm = document.getElementById('demoForm');
  const demoSuccessMsg = document.getElementById('demoSuccessMsg');
  const CONTACT_EMAIL = 'rivyn.de@gmail.com';

  function openModal() {
    if (modalBackdrop) {
      modalBackdrop.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeModal() {
    if (modalBackdrop) {
      modalBackdrop.classList.remove('open');
      document.body.style.overflow = '';
      if (demoForm) demoForm.style.display = 'block';
      if (demoSuccessMsg) demoSuccessMsg.style.display = 'none';
    }
  }

  openModalBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openModal();
    });
  });

  if (closeModalBtn) {
    closeModalBtn.addEventListener('click', closeModal);
  }

  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) {
        closeModal();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalBackdrop && modalBackdrop.classList.contains('open')) {
      closeModal();
    }
  });

  if (demoForm) {
    demoForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const emailInput = document.getElementById('demoEmail');
      const email = emailInput ? emailInput.value : '';

      // There is no backend for this form yet, so it opens the visitor's
      // email app with the request written out. Nothing is sent silently.
      const field = (id) => {
        const el = document.getElementById(id);
        return el ? el.value.trim() : '';
      };
      const volume = document.getElementById('demoVolume');
      const body = [
        'Name: ' + field('demoName'),
        'Email: ' + email,
        'Daily log volume: ' + (volume ? volume.options[volume.selectedIndex].text : ''),
        '',
        field('demoMessage')
      ].join('\n');
      window.location.href = 'mailto:' + CONTACT_EMAIL +
        '?subject=' + encodeURIComponent('Rivyn walkthrough request') +
        '&body=' + encodeURIComponent(body);

      demoForm.style.display = 'none';
      if (demoSuccessMsg) {
        demoSuccessMsg.style.display = 'block';
        const userEmailSpan = document.getElementById('userEmailConfirm');
        if (userEmailSpan) {
          userEmailSpan.textContent = email || 'your email';
        }
      }
    });
  }

})();

/**
 * Page motion. Plain JavaScript and one canvas, no libraries.
 *
 *  - Headlines rise in word by word; blocks and cards fade up in sequence.
 *  - Numbers count up, the log-format strip scrolls, cards light up under
 *    the cursor, and a chapter rail on the right follows the scroll.
 *  - A fixed canvas tells the story: drifting points and real log lines
 *    (noise) -> a flowing ribbon (pattern) -> clusters tied to the incident
 *    card (incident) -> a calm ribbon behind the rest of the page.
 *
 * With prefers-reduced-motion everything is shown at once and the canvas
 * only redraws when the page scrolls.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var mq = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
  var reduceMotion = mq('(prefers-reduced-motion: reduce)');
  var finePointer = mq('(hover: hover) and (pointer: fine)');
  var slice = function (list) { return [].slice.call(list); };

  function smooth(x) {
    x = x < 0 ? 0 : x > 1 ? 1 : x;
    return x * x * (3 - 2 * x);
  }

  // --- 1. Headlines: split into words ---------------------------------------
  function splitWords(el) {
    var count = 0;
    (function walk(node) {
      slice(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            var outer = document.createElement('span');
            var inner = document.createElement('span');
            outer.className = 'w';
            inner.textContent = part;
            inner.style.transitionDelay = (count++ * 0.045).toFixed(3) + 's';
            outer.appendChild(inner);
            frag.appendChild(outer);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') {
          walk(child);
        }
      });
    })(el);
    el.classList.add('split');
  }

  // --- 2. Count-up numbers ---------------------------------------------------
  var NUMBER = /\d[\d,]*(?:\.\d+)?/g;
  function countUp(el) {
    var text = el.textContent;
    var found = text.match(NUMBER);
    if (!found) return;
    var start = performance.now();
    var duration = 1500;
    (function tick(now) {
      var k = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - k, 3);
      var i = 0;
      el.textContent = text.replace(NUMBER, function () {
        var raw = found[i++];
        var decimals = (raw.split('.')[1] || '').length;
        var value = parseFloat(raw.replace(/,/g, '')) * eased;
        return raw.indexOf(',') > -1
          ? Number(value.toFixed(decimals)).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
          : value.toFixed(decimals);
      });
      if (k < 1) requestAnimationFrame(tick); else el.textContent = text;
    })(start);
  }

  // --- 3. Reveal on scroll ---------------------------------------------------
  var TITLE_SELECTOR = '.story-title, .section-title, .bottom-cta-title';
  var CARD_SELECTOR = '.metric-card, .arch-card, .comparison-grid > *, .faq-grid > *, ' +
    '.tour-wrapper, .benchmark-table-wrapper, .benchmark-table-wrapper tbody tr, .dialect-strip, .bottom-cta';
  var canReveal = 'IntersectionObserver' in window && !reduceMotion;

  if (canReveal) {
    root.classList.add('has-reveal');
    slice(document.querySelectorAll(TITLE_SELECTOR)).forEach(splitWords);

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        io.unobserve(el);
        el.classList.add('is-in');
        slice(el.querySelectorAll('.metric-val')).forEach(countUp);
        if (el.classList.contains('split')) return;
        // Afterwards drop the reveal classes, so the element's own hover
        // transitions are fast again.
        setTimeout(function () {
          el.classList.remove('reveal', 'is-in');
          el.style.transitionDelay = '';
        }, 1200 + (parseFloat(el.style.transitionDelay) || 0) * 1000);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    slice(document.querySelectorAll('.reveal, .section-head, ' + TITLE_SELECTOR + ', ' + CARD_SELECTOR)).forEach(function (el) {
      if (el.matches(CARD_SELECTOR) && el.parentElement) {
        var index = [].indexOf.call(el.parentElement.children, el);
        el.style.transitionDelay = (Math.min(index, 7) * 0.07).toFixed(2) + 's';
      }
      el.classList.add('reveal');
      io.observe(el);
    });
  }

  // --- 4. Log-format strip scrolls sideways ----------------------------------
  var badges = document.querySelector('.dialect-badges');
  if (badges && !reduceMotion) {
    slice(badges.children).forEach(function (tag) {
      var copy = tag.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      badges.appendChild(copy);
    });
    badges.classList.add('marquee');
  }

  // --- 5. Cards light up under the cursor ------------------------------------
  var SPOT_SELECTOR = '.metric-card, .arch-card, .comparison-panel, .incident-demo, .faq-item, .bottom-cta';
  if (finePointer) {
    slice(document.querySelectorAll(SPOT_SELECTOR)).forEach(function (el) { el.classList.add('spot'); });
    document.addEventListener('pointermove', function (e) {
      var el = e.target.closest ? e.target.closest('.spot') : null;
      if (!el) return;
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  // --- 6. Chapter rail and progress bar --------------------------------------
  var steps = slice(document.querySelectorAll('[data-story-step]'));
  var chapters = [];
  steps.forEach(function (s, i) {
    var kicker = s.querySelector('.story-kicker');
    if (!s.id) s.id = 'top';
    chapters.push({ el: s, label: i === 0 ? 'Start' : (kicker ? kicker.textContent.replace(/^\s*\d+\s*/, '').trim() : '') });
  });
  slice(document.querySelectorAll('.section[id]')).forEach(function (s) {
    var tag = s.querySelector('.section-head .section-tag');
    if (tag) chapters.push({ el: s, label: tag.textContent.trim() });
  });

  var rail = document.createElement('nav');
  rail.className = 'chapter-rail';
  rail.setAttribute('aria-label', 'Page chapters');
  chapters.forEach(function (c, i) {
    var a = document.createElement('a');
    a.href = '#' + c.el.id;
    a.innerHTML = '<span class="rail-label"></span><span class="rail-num"></span><i></i>';
    a.querySelector('.rail-label').textContent = c.label;
    a.querySelector('.rail-num').textContent = (i < 9 ? '0' : '') + (i + 1);
    c.link = a;
    rail.appendChild(a);
  });
  if (chapters.length > 2) document.body.appendChild(rail);

  var bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  var activeChapter = -1;
  function updateChrome() {
    var vh = window.innerHeight;
    var max = root.scrollHeight - vh;
    bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ')';
    var mid = window.scrollY + vh * 0.45;
    var current = 0;
    chapters.forEach(function (c, i) { if (c.el.offsetTop <= mid) current = i; });
    if (current !== activeChapter) {
      if (chapters[activeChapter]) chapters[activeChapter].link.classList.remove('is-active');
      if (chapters[current]) chapters[current].link.classList.add('is-active');
      activeChapter = current;
    }
  }

  // --- 7. The story canvas ---------------------------------------------------
  var canvas = document.getElementById('storyCanvas');
  var hasCanvas = !!(canvas && canvas.getContext && steps.length >= 2);
  var ctx = hasCanvas ? canvas.getContext('2d') : null;
  var card = document.querySelector('.incident-demo');
  var W = 0, H = 0;
  var particles = [], lines = [], clusters = [], sprites = [];
  var light = false;
  var target = 0, progress = 0, energy = 0;
  var lastScroll = window.scrollY, pointer = null;
  var running = false, lastT = 0, time = 0;

  var LOG_LINES = [
    'Nov 10 12:03:45 cn470 kernel: EXT3-fs error (device sda1): No space left on device',
    '081109 203615 148 INFO dfs.DataNode$PacketResponder: Received block blk_-160899968791',
    'ERROR nova.compute.manager [instance: 3edec1e4] Instance failed to spawn',
    '2026-11-10T13:55:36.123Z stdout F Server started',
    'WARN  NIOServerCnxn: caught end of stream exception',
    'sshd[3002]: Failed password for root from 10.0.0.2 port 22 ssh2',
    'INFO executor.Executor: Finished task 3.0 in stage 12.0 (TID 87)',
    'RAS KERNEL FATAL data storage interrupt',
    '10.0.0.7 - - "GET /api/health HTTP/1.1" 200 3',
    'ERROR: connection refused to db:5432',
    'kernel: Out of Memory: Killed process 28001 (httpd)',
    'INFO yarn.YarnAllocator: Container marked as failed: container_0042',
    '[error] 29#29: *1 upstream timed out (110: Connection timed out)',
    'DEBUG heartbeat ok node=cn112 lag=4ms',
    'INFO  FSNamesystem: BLOCK* allocateBlock: /user/root/part-00017',
    'WARN  disk usage at 97% on /var/lib/data'
  ];

  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function makeSprite(hex) {
    var s = document.createElement('canvas');
    s.width = s.height = 48;
    var g = s.getContext('2d');
    var grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    grad.addColorStop(0, rgba(hex, 1));
    grad.addColorStop(0.16, rgba(hex, 0.75));
    grad.addColorStop(0.45, rgba(hex, 0.16));
    grad.addColorStop(1, rgba(hex, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, 48, 48);
    return s;
  }

  function readTheme() {
    light = root.getAttribute('data-theme') === 'light';
    // gold, pale, alert
    sprites = (light ? ['#a37a24', '#c9a13b', '#dc2626'] : ['#d4af37', '#f8e7ab', '#f87171']).map(makeSprite);
  }

  function gauss() {
    return (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2;
  }

  function build() {
    var count = Math.round(Math.min(1500, Math.max(420, (W * H) / 720)));
    particles = [];
    for (var i = 0; i < count; i++) {
      particles.push({
        nx: Math.random(), ny: Math.random(),
        z: 0.25 + Math.random() * 0.75,
        phase: Math.random() * Math.PI * 2,
        u: Math.random(), v: gauss(), strand: i % 2 ? 1 : -1,
        cluster: Math.random() < 0.36 ? 0 : 1 + Math.floor(Math.random() * 3),
        gx: gauss(), gy: gauss(),
        dropped: Math.random() < 0.28,
        pale: Math.random() < 0.4,
        a: 0.4 + Math.random() * 0.6
      });
    }
    var n = W >= 860 ? 30 : 14;
    lines = [];
    for (var j = 0; j < n; j++) {
      var text = LOG_LINES[j % LOG_LINES.length];
      lines.push({
        text: text, x: Math.random(), y: 0.1 + 0.85 * ((j + Math.random() * 0.6) / n),
        z: 0.3 + Math.random() * 0.7, speed: 0.4 + Math.random(),
        alert: /ERROR|FATAL|error|Failed|Killed/.test(text)
      });
    }
  }

  function resize() {
    if (!hasCanvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var previousWidth = W;
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Phones fire resize whenever the address bar shows or hides while
    // scrolling. Keep the same points then (their positions are relative),
    // and only build a new set when the width really changes.
    if (!particles.length || Math.abs(W - previousWidth) > 40) build();
  }

  // Cluster centres [x, y, size] follow the example incident card.
  function layoutClusters() {
    var r = card ? card.getBoundingClientRect() : null;
    if (!r || !r.width) {
      clusters = [[0.70 * W, 0.30 * H, 1, 0.34 * H], [0.86 * W, 0.46 * H, 0.75, 0.42 * H], [0.62 * W, 0.60 * H, 0.7, 0.56 * H], [0.82 * W, 0.74 * H, 0.6, 0.7 * H]];
      return;
    }
    clusters = [
      [r.left + r.width * 0.22, r.top - 58, 1.0, r.top],
      [r.left + r.width * 0.76, r.top - 46, 0.7, r.top],
      [r.left + r.width * 0.26, r.bottom + 50, 0.65, r.bottom],
      [r.left + r.width * 0.72, r.bottom + 56, 0.55, r.bottom]
    ];
  }

  // Scroll position -> story step: 0 hero, 1 noise, 2 pattern, 3 incident,
  // 4 the calm ribbon behind the rest of the page.
  function measure() {
    var vh = window.innerHeight;
    var y = window.scrollY;
    var mid = y + vh / 2;
    var centers = steps.map(function (s) { return s.offsetTop + s.offsetHeight / 2; });
    var p = 0;
    for (var i = 0; i < centers.length - 1; i++) {
      if (mid >= centers[i]) {
        p = i + smooth(((mid - centers[i]) / (centers[i + 1] - centers[i]) - 0.2) / 0.6);
      }
    }
    var last = steps[steps.length - 1];
    if (last) {
      var end = last.offsetTop + last.offsetHeight;
      if (mid >= centers[centers.length - 1]) p = centers.length - 1;
      p += smooth((y + vh * 0.6 - end) / (vh * 0.6));
    }
    target = p;

    // Each chapter's text fades and drifts as it leaves the screen.
    if (!reduceMotion) {
      steps.forEach(function (s) {
        var inner = s.querySelector('.story-inner');
        if (!inner) return;
        var top = s.offsetTop - y, h = s.offsetHeight;
        var visible = Math.min(top + h, vh) - Math.max(top, 0);
        if (visible <= -vh) return;
        var shown = smooth((visible / Math.min(vh, h) - 0.22) / 0.4);
        inner.style.opacity = shown.toFixed(3);
        inner.style.transform = 'translate3d(0,' + (((top + h / 2) - vh / 2) / vh * -36).toFixed(1) + 'px,0)';
      });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    var toNoise = smooth(progress);
    var toStream = smooth(progress - 1);
    var toCluster = smooth(progress - 2) * (1 - smooth(progress - 3));
    var ambient = smooth(progress - 3);
    var wide = W >= 860;
    var scrollY = window.scrollY;
    var jitter = 6 + 20 * toNoise;
    var stageAlpha = (0.5 + 0.35 * toNoise + 0.1 * toStream) * (1 - 0.58 * ambient);
    var radius = Math.min(W, H) * (wide ? 0.085 : 0.075);
    var ribbonY = H * (0.34 + 0.26 * ambient);
    var ribbonAmp = H * (0.085 + 0.05 * energy) * (1 - 0.3 * ambient);
    var ribbonWidth = H * (0.06 + 0.05 * energy) * (1 - 0.25 * ambient);
    if (toCluster > 0) layoutClusters();

    // Hero: a glowing horizon that sinks away as the page scrolls.
    var arc = (1 - toNoise) * (light ? 0.5 : 0.9);
    if (arc > 0.01) {
      var cy = H * 1.62 - scrollY * 0.35;
      ctx.save();
      ctx.globalAlpha = arc;
      ctx.lineWidth = 2;
      ctx.shadowBlur = 42;
      ctx.shadowColor = light ? '#c9a13b' : '#d4af37';
      var stroke = ctx.createLinearGradient(0, 0, W, 0);
      stroke.addColorStop(0, rgba('#d4af37', 0));
      stroke.addColorStop(0.3, rgba('#d4af37', 0.9));
      stroke.addColorStop(0.55, rgba(light ? '#a37a24' : '#f8e7ab', 1));
      stroke.addColorStop(1, rgba('#d4af37', 0));
      ctx.strokeStyle = stroke;
      ctx.beginPath();
      ctx.ellipse(W / 2, cy, W * 0.95, H * 0.78, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.stroke();
      ctx.restore();
    }

    // Noise: real log lines drift past at different depths.
    var textAlpha = smooth(progress * 2 - 0.7) * (1 - smooth((progress - 1.15) / 0.55));
    if (textAlpha > 0.01) {
      ctx.textBaseline = 'middle';
      for (var k = 0; k < lines.length; k++) {
        var ln = lines[k];
        var span = W * 1.9;
        var lx = (((ln.x * span - time * ln.speed * 34 * ln.z) % span) + span) % span - W * 0.55;
        ctx.font = (wide ? 10 + ln.z * 5 : 9 + ln.z * 3).toFixed(1) + 'px "JetBrains Mono", monospace';
        ctx.globalAlpha = textAlpha * (0.1 + ln.z * 0.42) * (light ? 1.3 : 1);
        ctx.fillStyle = ln.alert ? (light ? '#dc2626' : '#f87171') : (light ? '#6b5f50' : '#b3a89b');
        ctx.fillText(ln.text, lx, ln.y * H);
      }
    }

    ctx.globalCompositeOperation = light ? 'source-over' : 'lighter';
    var px = pointer ? pointer.x : -9999, py = pointer ? pointer.y : -9999;

    for (var i = 0; i < particles.length; i++) {
      var q = particles[i];
      // Drifting field with depth: nearer points move more with the scroll.
      var x = q.nx * W + Math.sin(time * 0.3 * q.z + q.phase) * jitter;
      var y = (((q.ny * H - scrollY * 0.22 * q.z) % H) + H) % H + Math.cos(time * 0.26 + q.phase * 1.3) * jitter;
      var alpha = stageAlpha * q.a * (0.35 + 0.65 * q.z);

      if (toStream > 0) {
        var uu = (q.u + time * 0.03 * (0.5 + q.z * 0.7)) % 1;
        var env = 0.3 + 0.7 * Math.sin(uu * Math.PI);
        var sx = uu * (W + 160) - 80;
        var sy = ribbonY +
          Math.sin(uu * 6.4 + time * 0.45) * ribbonAmp * q.strand +
          Math.sin(uu * 13 - time * 0.7) * ribbonAmp * 0.22 +
          q.v * ribbonWidth * env;
        x += (sx - x) * toStream;
        y += (sy - y) * toStream;
        alpha *= 1 + 0.25 * toStream * env;
      }

      var alertMix = 0;
      if (toCluster > 0) {
        if (q.dropped) {
          alpha *= 1 - 0.92 * toCluster;
        } else {
          var c = clusters[q.cluster];
          var cx = c[0] + q.gx * radius * c[2] * 1.8 + Math.sin(time * 0.5 + q.phase) * 3;
          var cyy = c[1] + q.gy * radius * c[2] * 0.55 + Math.cos(time * 0.45 + q.phase) * 3;
          x += (cx - x) * toCluster;
          y += (cyy - y) * toCluster;
          alpha += (0.95 * q.a - alpha) * toCluster;
          if (q.cluster === 0) alertMix = toCluster * (0.8 + 0.2 * Math.sin(time * 3));
        }
      }

      // The cursor pushes nearby points aside.
      var dx = x - px, dy = y - py;
      var d2 = dx * dx + dy * dy;
      if (d2 < 19600 && d2 > 1) {
        var d = Math.sqrt(d2);
        var push = (1 - d / 140) * 34 * q.z;
        x += dx / d * push;
        y += dy / d * push;
      }

      if (alpha < 0.02) continue;
      if (alpha > 1) alpha = 1;
      var size = (5 + q.z * 9) * (1 + 0.5 * alertMix);
      if (alertMix < 1) {
        ctx.globalAlpha = alpha * (1 - alertMix);
        ctx.drawImage(sprites[q.pale ? 1 : 0], x - size / 2, y - size / 2, size, size);
      }
      if (alertMix > 0) {
        ctx.globalAlpha = alpha * alertMix;
        ctx.drawImage(sprites[2], x - size / 2, y - size / 2, size, size);
      }
    }

    // Incident: thin evidence links from each cluster to the card.
    if (toCluster > 0.05) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 5]);
      ctx.lineDashOffset = -time * 14;
      for (var m = 0; m < clusters.length; m++) {
        ctx.globalAlpha = toCluster * 0.55;
        ctx.strokeStyle = m === 0 ? (light ? '#dc2626' : '#f87171') : (light ? '#a37a24' : '#d4af37');
        ctx.beginPath();
        ctx.moveTo(clusters[m][0], clusters[m][1]);
        ctx.lineTo(clusters[m][0], clusters[m][3]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - lastT) / 1000 || 0);
    lastT = now;
    var moved = Math.abs(window.scrollY - lastScroll);
    lastScroll = window.scrollY;
    // Scrolling stirs the ribbon; it settles again when the page is still.
    energy += (Math.min(1, moved / 60) - energy) * Math.min(1, dt * (moved > 0 ? 6 : 1.6));
    if (!reduceMotion) time += dt * (1 + energy * 1.5);
    progress += (target - progress) * (reduceMotion ? 1 : Math.min(1, dt * 4.5));
    draw();
    if (document.hidden || (reduceMotion && Math.abs(target - progress) < 0.001)) {
      running = false;
      return;
    }
    requestAnimationFrame(frame);
  }

  function start() {
    if (running || !hasCanvas) return;
    running = true;
    lastT = performance.now();
    requestAnimationFrame(frame);
  }

  function onScroll() {
    updateChrome();
    if (hasCanvas) { measure(); start(); }
  }

  if (hasCanvas) {
    readTheme();
    resize();
    new MutationObserver(function () { readTheme(); start(); })
      .observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    if (finePointer) {
      window.addEventListener('pointermove', function (e) { pointer = { x: e.clientX, y: e.clientY }; }, { passive: true });
      // pointerleave does not fire on document; mouseleave on <html> does.
      root.addEventListener('mouseleave', function () { pointer = null; });
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { resize(); onScroll(); });
  onScroll();
})();
