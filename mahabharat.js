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
  let currentAudioSrc = "";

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

  // Load persisted content in parallel with the existing static-page interactions.
  loadSavedChapters();

  // User First Interaction Unlock (Solves browser autoplay restrictions)
  const unlockAudio = () => {
    audio.play().then(() => {
      audio.pause();
    }).catch(() => {});
    window.removeEventListener('click', unlockAudio);
    window.removeEventListener('touchstart', unlockAudio);
  };
  window.addEventListener('click', unlockAudio);
  window.addEventListener('touchstart', unlockAudio);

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
  scenes.forEach((s, i) => {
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
});