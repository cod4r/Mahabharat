document.addEventListener("DOMContentLoaded", () => {
  const allSections = Array.from(document.querySelectorAll('.intro, .scene, .finale'));
  const chakraList = document.getElementById('chakraList');
  const chakraNum = document.getElementById('chakraNum');
  const chakraProgress = document.getElementById('chakraProgress');
  const CIRC = 263.9;

  async function loadSavedChapters() {
    if (!window.supabaseClient) return;
    try {
      const { data: chapters, error } = await window.supabaseClient
        .from("chapters")
        .select("id, roman, label, yoga, heading, description, shloka, translation, image, audio")
        .order("id");
      if (error) throw error;

      chapters.forEach(chapter => {
        const scene = document.querySelector(`.scene[data-roman="${CSS.escape(chapter.roman)}"]`);
        if (!scene) return;
        scene.dataset.title = chapter.label;
        scene.dataset.audio = chapter.audio;
        const eyebrow = scene.querySelector(".scene-eyebrow");
        const heading = scene.querySelector(".scene-title");
        const description = scene.querySelector(".scene-sub");
        const shloka = scene.querySelector(".shloka-text");
        const translation = scene.querySelector(".shloka-trans");
        const background = scene.querySelector(".scene-bg");
        const image = background?.querySelector(".scene-image");

        if (eyebrow) eyebrow.textContent = chapter.yoga;
        if (heading) heading.textContent = chapter.heading;
        if (description) description.textContent = chapter.description;
        if (shloka) {
          shloka.textContent = chapter.shloka;
          shloka.style.whiteSpace = "pre-line";
        }
        if (translation) translation.textContent = chapter.translation;
        if (background && chapter.image) {
          if (image) {
            image.src = chapter.image;
            background.style.setProperty("--scene-image", `url("${chapter.image}")`);
          } else {
            background.style.backgroundImage = `url("${chapter.image}")`;
          }
        }

        const navigationDot = dots[scenes.indexOf(scene)];
        if (navigationDot) navigationDot.title = chapter.label;
      });
    } catch (error) {
      console.error("Unable to load chapter content from Supabase; showing the built-in page content.", error);
    }
  }

  // Audio Control Elements
  const audio = document.getElementById('slideAudio');
  const audioToggle = document.getElementById('audioToggle');

  const audioIcon = audioToggle.querySelector('.audio-icon');
  const audioText = audioToggle.querySelector('.audio-text');

  let isAudioEnabled = false;
  let currentAudioSrc = allSections.find(section => {
    const bounds = section.getBoundingClientRect();
    return bounds.top <= window.innerHeight / 2 && bounds.bottom > window.innerHeight / 2;
  })?.dataset.audio || allSections[0]?.dataset.audio || "";

  // Pre-load audio cache for smooth instant transitions
  const audioCache = {};
  allSections.forEach(section => {
    const src = section.dataset.audio;
    if (src && !audioCache[src]) {
      const a = new Audio();
      a.preload = "auto";
      a.src = src;
      audioCache[src] = a;
    }
  });


  // Sound Enable / Mute Toggle
  audioToggle.addEventListener('click', () => {
    isAudioEnabled = !isAudioEnabled;

    if (isAudioEnabled) {
      audioToggle.classList.add('playing');
      audioIcon.textContent = '🔊';
      audioText.textContent = 'MUTE';
      
      if (currentAudioSrc) {
        playTrack(currentAudioSrc);
      }
    } else {
      audio.pause();
      audioToggle.classList.remove('playing');
      audioIcon.textContent = '🔇';
      audioText.textContent = 'ENABLE AUDIO';
    }
  });

  // Instant Track Switching Function
  function playTrack(newSrc) {
    if (!newSrc || !isAudioEnabled) return;

    // Avoid restarting if the same audio track is already playing
    if (audio.src && audio.src.endsWith(newSrc) && !audio.paused) return;

    audio.src = newSrc;
    audio.currentTime = 0; // Starts instantly from 0s
    
    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch(err => console.log("Audio play deferred for user click:", err));
    }
  }

  // Chakra Nav Dots Build
  const scenes = Array.from(document.querySelectorAll('.scene'));
  const chapterParam = new URLSearchParams(window.location.search).get('ch');
  const requestedChapterNumber = Number(chapterParam);
  const requestedChapter = /^\d+$/.test(chapterParam || '')
    && Number.isInteger(requestedChapterNumber)
    && requestedChapterNumber >= 1
    && requestedChapterNumber <= 18
    ? scenes.find(scene => Number(scene.dataset.chapterNumber) === requestedChapterNumber)
    : null;

  function openVedabaseChapter(chapterNumber) {
    window.open(`https://vedabase.io/en/library/bg/${chapterNumber}/advanced-view/`, '_blank', 'noopener,noreferrer');
  }

  scenes.forEach((s, i) => {
    const chapterNumber = Number(s.dataset.chapterNumber);
    s.style.cursor = 'pointer';
    s.addEventListener('click', event => {
      if (event.target instanceof Element && event.target.closest('button, a, input, textarea, select')) return;
      openVedabaseChapter(chapterNumber);
    });

    const li = document.createElement('li');
    li.dataset.index = i;
    li.title = s.dataset.title;
    li.addEventListener('click', () => s.scrollIntoView({ behavior: 'smooth' }));
    if (chakraList) chakraList.appendChild(li);
  });
  const dots = chakraList ? Array.from(chakraList.children) : [];

  // Scroll Observer for Fast Detection & Instant Sound/UI Updates
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        
        // Fetch active section audio path (Intro, Chapters, or Finale)
        const audioSrc = entry.target.dataset.audio;
        if (audioSrc) {
          currentAudioSrc = audioSrc;
          if (isAudioEnabled) {
            playTrack(audioSrc);
          }
        }

        // Dial & Active Dot update
        if (entry.target.classList.contains('scene')) {
          const idx = scenes.indexOf(entry.target);
          dots.forEach(d => d.classList.remove('active'));
          if (dots[idx]) dots[idx].classList.add('active');
          if (chakraNum) chakraNum.textContent = entry.target.dataset.roman;
        }
      } else {
        entry.target.classList.remove('in-view');
      }
    });
  }, { threshold: 0.3 }); // 30% view on scroll instantly triggers track switch

  allSections.forEach(s => io.observe(s));

  // Chakra Progress Ring Update
  function updateRing() {
    if (!chakraProgress) return;
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = Math.min(1, Math.max(0, scrollTop / (docHeight || 1)));
    const offset = CIRC * (1 - pct);
    chakraProgress.style.strokeDashoffset = offset;
  }

  window.addEventListener('scroll', updateRing, { passive: true });
  updateRing();

  /* =====================================================
     NEW FEATURES
     ===================================================== */
  const $ = sel => document.querySelector(sel);
  const toastEl = $('#toast');
  let toastTimer;

  function showToast(message, actionLabel, action) {
    toastEl.replaceChildren();
    const text = document.createElement('span');
    text.textContent = message;
    toastEl.append(text);
    if (actionLabel) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = actionLabel;
      btn.addEventListener('click', () => { toastEl.classList.remove('show'); action(); });
      toastEl.append(btn);
    }
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), actionLabel ? 7000 : 2800);
  }

  function readText(el) {
    if (!el) return '';
    const copy = el.cloneNode(true);
    copy.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
    return copy.textContent.trim();
  }

  // Always reads the live DOM, so admin/Supabase edits are picked up automatically.
  function chapterInfo(scene) {
    const trans = readText(scene.querySelector('.shloka-trans'));
    const refMatch = trans.match(/^Translation\s*\(([^)]+)\):\s*/i);
    return {
      scene,
      roman: scene.dataset.roman,
      title: scene.dataset.title,
      heading: readText(scene.querySelector('.scene-title')),
      shloka: readText(scene.querySelector('.shloka-text')).replace(/^["“]|["”]$/g, '').trim(),
      body: refMatch ? trans.slice(refMatch[0].length) : trans,
      ref: refMatch ? `Bhagavad Gita ${refMatch[1]}` : `Bhagavad Gita, Chapter ${scene.dataset.roman}`
    };
  }

  /* ---------- position tracking, keyboard nav, resume ---------- */
  let current = 0;
  const go = i => allSections[Math.max(0, Math.min(allSections.length - 1, i))].scrollIntoView({ behavior: 'smooth' });

  try {
    const last = localStorage.getItem('gita-last');
    const idx = scenes.findIndex(s => s.dataset.roman === last);
    if (!requestedChapter && idx > 0 && window.scrollY < 50) {
      setTimeout(() => showToast(`Resume from Chapter ${last}?`, 'Resume', () => scenes[idx].scrollIntoView({ behavior: 'smooth' })), 1400);
    }
  } catch (e) { /* storage blocked: skip resume */ }

  const posObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      current = allSections.indexOf(entry.target);
      document.querySelectorAll('#menuList button').forEach(b => b.classList.toggle('active', b.dataset.roman === entry.target.dataset.roman));
      if (entry.target.classList.contains('scene')) {
        try { localStorage.setItem('gita-last', entry.target.dataset.roman); } catch (e) { /* ignore */ }
      }
    });
  }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
  allSections.forEach(s => posObserver.observe(s));

  if (requestedChapter) {
    requestAnimationFrame(() => requestedChapter.scrollIntoView({ behavior: 'smooth' }));
  }

  /* ---------- chapter drawer ---------- */
  const menu = $('#chapterMenu'), menuList = $('#menuList'), menuBtn = $('#menuBtn'), menuBackdrop = $('#menuBackdrop');

  function openMenu() {
    menuList.replaceChildren(...scenes.map(scene => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.roman = scene.dataset.roman;
      if (allSections[current] === scene) btn.classList.add('active');
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = scene.dataset.roman;
      const label = document.createElement('span');
      label.textContent = scene.dataset.title;
      btn.append(num, label);
      btn.addEventListener('click', () => {
        closeMenu();
        openVedabaseChapter(Number(scene.dataset.chapterNumber));
      });
      li.append(btn);
      return li;
    }));
    menu.classList.add('open');
    menuBackdrop.classList.add('open');
    menuBtn.setAttribute('aria-expanded', 'true');
    menuList.querySelector('.active')?.scrollIntoView({ block: 'center' });
  }
  function closeMenu() {
    menu.classList.remove('open');
    menuBackdrop.classList.remove('open');
    menuBtn.setAttribute('aria-expanded', 'false');
  }
  menuBtn.addEventListener('click', () => menu.classList.contains('open') ? closeMenu() : openMenu());
  $('#menuClose').addEventListener('click', closeMenu);
  menuBackdrop.addEventListener('click', closeMenu);

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea')) return;
    if (askDialog.open) return;
    if (e.key === 'Escape') { closeMenu(); return; }
    if (['ArrowDown', 'PageDown', 'j', 'J'].includes(e.key)) { e.preventDefault(); go(current + 1); }
    else if (['ArrowUp', 'PageUp', 'k', 'K'].includes(e.key)) { e.preventDefault(); go(current - 1); }
    else if (e.key === 'm' || e.key === 'M') { menu.classList.contains('open') ? closeMenu() : openMenu(); }
  });

  /* ---------- share card (canvas) + WhatsApp ---------- */
  function wrapText(g, text, x, y, maxWidth, lineHeight) {
    text.split('\n').forEach(paragraph => {
      if (!paragraph.trim()) { y += lineHeight / 2; return; }
      let line = '';
      paragraph.split(' ').forEach(word => {
        const test = line ? `${line} ${word}` : word;
        if (g.measureText(test).width > maxWidth && line) { g.fillText(line, x, y); y += lineHeight; line = word; }
        else line = test;
      });
      g.fillText(line, x, y);
      y += lineHeight;
    });
    return y;
  }

  function paintCard(g, W, H, info) {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1d1009'); bg.addColorStop(1, '#0c0906');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(201,162,75,.65)'; g.lineWidth = 3; g.strokeRect(40, 40, W - 80, H - 80);
    g.lineWidth = 1; g.strokeRect(58, 58, W - 116, H - 116);
    g.textAlign = 'center';
    g.fillStyle = '#c9a24b'; g.font = '600 26px Cinzel, serif';
    g.fillText(`CHAPTER ${info.roman}`, W / 2, 150);
    g.fillStyle = '#efe3c8'; g.font = '700 44px Cinzel, serif';
    let y = wrapText(g, info.heading, W / 2, 225, W - 240, 56);
    g.fillStyle = '#e6cd8e'; g.font = '600 42px "Noto Serif Devanagari", serif';
    y = wrapText(g, info.shloka, W / 2, y + 60, W - 220, 76);
    const body = info.body.length > 260 ? info.body.slice(0, 257).trimEnd() + '…' : info.body;
    g.fillStyle = '#cbb98a'; g.font = 'italic 31px "EB Garamond", serif';
    y = wrapText(g, body, W / 2, y + 50, W - 240, 44);
    g.fillStyle = '#c9a24b'; g.font = '600 24px Cinzel, serif';
    g.fillText(info.ref.toUpperCase(), W / 2, y + 60);
    return y + 60;
  }

  async function makeCard(info) {
    try {
      await Promise.all([
        document.fonts.load('600 42px "Noto Serif Devanagari"', info.shloka),
        document.fonts.load('700 44px Cinzel'),
        document.fonts.load('italic 31px "EB Garamond"')
      ]);
    } catch (e) { /* fall back to system fonts */ }
    const W = 1080;
    const probe = document.createElement('canvas'); probe.width = W; probe.height = 3000;
    const endY = paintCard(probe.getContext('2d'), W, 3000, info);
    const H = Math.max(1350, endY + 130);
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    paintCard(canvas.getContext('2d'), W, H, info);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  }

  async function shareCard(info) {
    try {
      const blob = await makeCard(info);
      const file = new File([blob], `gita-chapter-${info.roman}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Bhagavad Gita', text: `${info.ref} · ${location.href}` });
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      showToast('Card downloaded. Post it anywhere!');
    } catch (err) {
      if (err.name !== 'AbortError') showToast('Could not create the card.');
    }
  }

  function shareWhatsApp(info) {
    const chapterNumber = Number(info.scene.dataset.chapterNumber);
    const link = `${window.location.origin}${window.location.pathname}?ch=${chapterNumber}`;
    const text = `${info.heading}\n${link}`;
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener,noreferrer');
  }

  function addShareButtons() {
    scenes.forEach(scene => {
      const box = scene.querySelector('.gita-shloka-box');
      if (!box || box.querySelector('.share-row')) return;
      const row = document.createElement('div');
      row.className = 'share-row';
      [['Share card', shareCard], ['WhatsApp', shareWhatsApp]].forEach(([label, fn]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = label;
        btn.addEventListener('click', () => fn(chapterInfo(scene)));
        row.append(btn);
      });
      box.append(row);
    });
  }

  /* ---------- Ask Krishna: mood -> shloka ---------- */
  const MOODS = [
    { label: 'Anxious / stressed', chapters: ['VI', 'II'], words: ['anxi', 'stress', 'tension', 'worr', 'panic', 'overthink', 'restless', 'pressure'], note: 'A restless mind can be trained. Start here.' },
    { label: 'Confused about a decision', chapters: ['I', 'III'], words: ['confus', 'decision', 'choice', 'dilemma', 'doubt', 'what to do', 'career'], note: 'Arjuna stood exactly where you are standing.' },
    { label: 'Angry / frustrated', chapters: ['XVI', 'II'], words: ['angry', 'anger', 'gussa', 'frustrat', 'irritat', 'hate', 'revenge'], note: 'Anger clouds judgement. These chapters speak to that.' },
    { label: 'Lost / hopeless', chapters: ['IV', 'XVIII'], words: ['hopeless', 'lost', 'sad', 'depress', 'empty', 'alone', 'lonely', 'give up'], note: 'Even in the darkest hour the Gita says: you are not abandoned.' },
    { label: 'No motivation', chapters: ['III'], words: ['lazy', 'motivat', 'procrastin', 'bore', 'tired', 'stuck', 'discipline'], note: 'Act, without waiting to feel ready.' },
    { label: 'Scared of failing', chapters: ['III', 'II'], words: ['fail', 'fear', 'afraid', 'result', 'exam', 'rank', 'scared', 'reject'], note: 'Do the work. Let go of the outcome.' },
    { label: 'Grief / loss', chapters: ['II'], words: ['grief', 'loss', 'death', 'miss', 'passed away', 'died', 'mourn'], note: 'Krishna speaks about what truly cannot be lost.' },
    { label: 'Ego / pride', chapters: ['XVIII', 'XVI'], words: ['ego', 'proud', 'pride', 'arrogan', 'better than'], note: 'Surrender is strength, not defeat.' }
  ];

  const askDialog = $('#askDialog'), askChips = $('#askChips'), askForm = $('#askForm'), askInput = $('#askInput'), askResult = $('#askResult');

  function makeBtn(label, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function showMood(mood) {
    const note = document.createElement('p');
    note.className = 'ask-result-note';
    note.textContent = mood.note;
    const cards = mood.chapters.map(roman => {
      const scene = scenes.find(s => s.dataset.roman === roman);
      if (!scene) return null;
      const info = chapterInfo(scene);
      const card = document.createElement('div');
      card.className = 'ask-card';
      const h = document.createElement('h3'); h.textContent = `Chapter ${info.roman} · ${info.title}`;
      const sh = document.createElement('div'); sh.className = 'shloka-text'; sh.setAttribute('lang', 'sa'); sh.textContent = info.shloka;
      const tr = document.createElement('div'); tr.className = 'shloka-trans'; tr.textContent = `${info.ref}: ${info.body}`;
      const row = document.createElement('div'); row.className = 'share-row';
      row.append(
        makeBtn('Open chapter', () => { askDialog.close(); scene.scrollIntoView({ behavior: 'smooth' }); }),
        makeBtn('Share card', () => shareCard(info))
      );
      card.append(h, sh, tr, row);
      return card;
    }).filter(Boolean);
    askResult.replaceChildren(note, ...cards);
  }

  MOODS.forEach(mood => {
    const chip = makeBtn(mood.label, () => {
      askChips.querySelectorAll('button').forEach(b => b.classList.remove('on'));
      chip.classList.add('on');
      showMood(mood);
    });
    askChips.append(chip);
  });

  askForm.addEventListener('submit', e => {
    e.preventDefault();
    const q = askInput.value.toLowerCase().trim();
    if (!q) return;
    const scored = MOODS.map(m => ({ m, score: m.words.filter(w => q.includes(w)).length })).sort((a, b) => b.score - a.score);
    if (scored[0].score === 0) {
      const p = document.createElement('p');
      p.className = 'ask-result-note';
      p.textContent = "I couldn't match that exactly. Pick the mood above that feels closest.";
      askResult.replaceChildren(p);
      return;
    }
    showMood(scored[0].m);
  });

  $('#askBtn').addEventListener('click', () => { closeMenu(); askDialog.showModal(); askInput.focus(); });
  askDialog.addEventListener('click', e => { if (e.target === askDialog) askDialog.close(); });

  /* ---------- shloka of the day ---------- */
  function renderDaily() {
    const box = $('#daily');
    if (!box || !scenes.length) return;
    const now = new Date();
    const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
    const scene = scenes[dayOfYear % scenes.length];
    const info = chapterInfo(scene);
    const label = document.createElement('div'); label.className = 'daily-label'; label.textContent = `Shloka of the day · Chapter ${info.roman}`;
    const line = document.createElement('div'); line.className = 'daily-line'; line.setAttribute('lang', 'sa'); line.textContent = info.shloka.split('\n')[0];
    const btn = makeBtn('Read this chapter', () => scene.scrollIntoView({ behavior: 'smooth' }));
    box.replaceChildren(label, line, btn);
  }

  addShareButtons();
  renderDaily();
  // Load saved content last, so every const above is initialised.
  loadSavedChapters().finally(renderDaily);
});