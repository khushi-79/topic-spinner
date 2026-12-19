(() => {
  'use strict';

  let visibleRows = 7;
  let centerSlot = 3; // Center slot within visible rows
  let itemHeight = 72;

  const dom = {
    html: document.documentElement,
    themeToggle: document.getElementById('themeToggle'),
    toggleKnob: document.getElementById('toggleKnob'),
    themeLabel: document.getElementById('themeLabel'),
    statusDot: document.getElementById('statusDot'),
    poolCountText: document.getElementById('poolCountText'),
    reelShell: document.getElementById('reelShell'),
    reelTrack: document.getElementById('reelTrack'),
    reelOverlay: document.getElementById('reelOverlay'),
    overlayMessage: document.getElementById('overlayMessage'),
    retryFetchBtn: document.getElementById('retryFetchBtn'),
    spinBtn: document.getElementById('spinBtn'),
    spinBtnText: document.getElementById('spinBtnText'),
    refreshPoolBtn: document.getElementById('refreshPoolBtn'),
    soundToggle: document.getElementById('soundToggle'),
    topicSourceBadge: document.getElementById('topicSourceBadge'),
    topicTagBadge: document.getElementById('topicTagBadge'),
    landedTitle: document.getElementById('landedTitle'),
    briefDetails: document.getElementById('briefDetails'),
    landedSummary: document.getElementById('landedSummary'),
    topicLink: document.getElementById('topicLink'),
    timerDisplay: document.getElementById('timerDisplay'),
    timerBar: document.getElementById('timerBar'),
    timerStartBtn: document.getElementById('timerStartBtn'),
    timerResetBtn: document.getElementById('timerResetBtn'),
    historyCount: document.getElementById('historyCount'),
    historyList: document.getElementById('historyList'),
    clearHistoryBtn: document.getElementById('clearHistoryBtn'),
  };

  const state = {
    pool: [],
    seenTitles: new Set(),
    history: [],
    currentTopic: null,
    isSpinning: false,
    isFetching: false,
    soundEnabled: true,
    audioCtx: null,
    timerDuration: 60,
    timerRemaining: 60,
    timerInterval: null,
  };

  /* ---------- Theme Toggle ---------- */
  function applyTheme(theme) {
    dom.html.setAttribute('data-theme', theme);
    const isDark = theme === 'dark';
    dom.toggleKnob.textContent = isDark ? '🌙' : '☀️';
    dom.themeLabel.textContent = isDark ? 'Dark' : 'Light';
    try {
      localStorage.setItem('topic_spinner_theme', theme);
    } catch (_) {}
  }

  const savedTheme = (() => {
    try {
      return localStorage.getItem('topic_spinner_theme');
    } catch (_) {
      return null;
    }
  })();
  applyTheme(savedTheme === 'light' ? 'light' : 'dark');

  dom.themeToggle.addEventListener('click', () => {
    const next = dom.html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });

  /* ---------- Sound Effects & Voice (Web Audio + Web Speech) ---------- */
  function applySoundState(enabled) {
    state.soundEnabled = enabled;
    dom.soundToggle.textContent = enabled ? '🔊 Sound' : '🔇 Muted';
    try {
      localStorage.setItem('topic_spinner_sound', enabled ? 'on' : 'off');
    } catch (_) {}
    if (!enabled && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  const savedSound = (() => {
    try {
      return localStorage.getItem('topic_spinner_sound');
    } catch (_) {
      return null;
    }
  })();
  applySoundState(savedSound !== 'off');

  dom.soundToggle.addEventListener('click', () => {
    applySoundState(!state.soundEnabled);
    if (state.soundEnabled) ensureAudioContext();
  });

  function ensureAudioContext() {
    if (!state.soundEnabled) return null;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!state.audioCtx) state.audioCtx = new Ctx();
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
      return state.audioCtx;
    } catch (_) {
      return null;
    }
  }

  let cachedNoiseBuffer = null;
  function getNoiseBuffer(ctx) {
    if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
      return cachedNoiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.03);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.35));
    }
    cachedNoiseBuffer = buffer;
    return buffer;
  }

  function playReelTick(progress = 0) {
    if (!state.soundEnabled) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // Layer 1: Punchy mechanical body click
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      const startFreq = 980 - progress * 320;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.032);

      oscGain.gain.setValueAtTime(0.36, now);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);

      // Layer 2: Crisp wheel-flapper snap
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200 - progress * 650, now);
      filter.Q.setValueAtTime(2.0, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.3, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.028);
    } catch (_) {}
  }

  function playLandChime() {
    if (!state.soundEnabled) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.075;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.22, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.34);
      });
    } catch (_) {}
  }

  const FEMALE_VOICE_HINTS = [
    'aria',
    'jenny',
    'sonia',
    'libby',
    'natasha',
    'neerja',
    'heera',
    'zira',
    'hazel',
    'susan',
    'samantha',
    'victoria',
    'karen',
    'moira',
    'tessa',
    'ava',
    'emma',
    'olivia',
    'allison',
    'kate',
    'fiona',
    'uk english female',
    'female',
    'woman',
  ];
  const MALE_VOICE_HINTS = ['david', 'mark', 'george', 'daniel', 'ryan', 'guy', 'rishi', 'male'];
  let preferredFemaleVoice = null;

  function pickFemaleVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;

    const enVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
    const pool = enVoices.length ? enVoices : voices;

    for (const hint of FEMALE_VOICE_HINTS) {
      const match = pool.find((v) => v.name.toLowerCase().includes(hint));
      if (match) return match;
    }

    const nonMale = pool.find(
      (v) => !MALE_VOICE_HINTS.some((m) => v.name.toLowerCase().includes(m))
    );
    return nonMale || pool[0];
  }

  if ('speechSynthesis' in window) {
    preferredFemaleVoice = pickFemaleVoice();
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      preferredFemaleVoice = pickFemaleVoice();
    });
  }

  function speakTopic(text) {
    if (!state.soundEnabled || !text || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voice = preferredFemaleVoice || pickFemaleVoice();
      if (voice) {
        utter.voice = voice;
        const lower = voice.name.toLowerCase();
        const isExplicitFemale = FEMALE_VOICE_HINTS.some((h) => lower.includes(h));
        utter.pitch = isExplicitFemale ? 1.04 : 1.18;
      } else {
        utter.pitch = 1.18;
      }
      utter.rate = 0.98;
      utter.volume = 1.0;
      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  /* ---------- Utilities ---------- */
  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function setApiStatus(mode, title) {
    dom.statusDot.className = 'status-dot' + (mode ? ' ' + mode : '');
    if (title) dom.statusDot.title = title;
  }

  function updatePoolCount() {
    dom.poolCountText.textContent = `${state.pool.length} live topics`;
  }

  function decodeHtml(str) {
    const el = document.createElement('textarea');
    el.innerHTML = str;
    return el.value;
  }

  function isCleanWikiTitle(title) {
    return (
      Boolean(title) &&
      !title.includes('(disambiguation)') &&
      !title.startsWith('List of ') &&
      !/^\d{3,4} in /i.test(title)
    );
  }

  /* ---------- Live Third-Party API Fetchers (Zero Hardcoded Topics) ---------- */
  async function fetchSimpleWikipediaTopics() {
    const url =
      'https://simple.wikipedia.org/w/api.php?action=query&generator=random&grnnamespace=0&grnlimit=20' +
      '&prop=extracts|info&exintro=1&explaintext=1&exsentences=2&inprop=url&format=json&origin=*';
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Simple Wikipedia HTTP ${res.status}`);
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    return pages
      .filter((p) => isCleanWikiTitle(p.title))
      .map((p) => ({
        title: p.title,
        summary: (p.extract || '').trim() || 'Share what you know about this topic and why it is interesting.',
        source: 'Simple Wikipedia',
        tag: 'Everyday Knowledge',
        url: p.fullurl || `https://simple.wikipedia.org/?curid=${p.pageid}`,
      }));
  }

  async function fetchEverydayLifeTopics() {
    const seed = 'aeiou'[Math.floor(Math.random() * 5)];
    const res = await fetch(`https://api.adviceslip.com/advice/search/${seed}`);
    if (!res.ok) throw new Error(`AdviceSlip HTTP ${res.status}`);
    const data = await res.json();
    const slips = Array.isArray(data?.slips) ? data.slips : [];
    return shuffle(slips)
      .slice(0, 18)
      .filter((s) => s && s.advice)
      .map((s) => ({
        title: s.advice,
        summary: 'Do you agree or disagree with this thought? Give a personal story or real-life example.',
        source: 'Life & Ideas',
        tag: 'Conversation',
        url: '',
      }));
  }

  async function fetchTriviaTopics() {
    const res = await fetch('https://opentdb.com/api.php?amount=16');
    if (!res.ok) throw new Error(`OpenTDB HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data?.results) ? data.results : [];
    return list
      .filter((q) => q && q.question)
      .map((q) => ({
        title: decodeHtml(q.question),
        summary: q.correct_answer
          ? `Related answer: ${decodeHtml(q.correct_answer)}. Use this as a springboard to talk about the topic.`
          : 'Discuss your thoughts and what comes to mind on this question.',
        source: 'General Knowledge',
        tag: q.category ? decodeHtml(q.category) : 'General',
        url: '',
      }));
  }

  async function fetchWikipediaTopics() {
    const url =
      'https://en.wikipedia.org/w/api.php?action=query&generator=random&grnnamespace=0&grnlimit=14' +
      '&prop=extracts|info&exintro=1&explaintext=1&exsentences=2&inprop=url&format=json&origin=*';
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Wikipedia HTTP ${res.status}`);
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    return pages
      .filter((p) => isCleanWikiTitle(p.title))
      .map((p) => ({
        title: p.title,
        summary: (p.extract || '').trim() || 'Explain what this concept means, why it matters, and give a real-world example.',
        source: 'Wikipedia',
        tag: 'Encyclopedia',
        url: p.fullurl || `https://en.wikipedia.org/?curid=${p.pageid}`,
      }));
  }

  async function fetchHackerNewsTopics() {
    const topRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
    if (!topRes.ok) throw new Error(`Hacker News HTTP ${topRes.status}`);
    const ids = await topRes.json();
    const sampledIds = shuffle(ids.slice(0, 120)).slice(0, 10);
    const items = await Promise.all(
      sampledIds.map((id) =>
        fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then((r) => (r.ok ? r.json() : null))
      )
    );
    return items
      .filter((item) => item && item.title)
      .map((item) => ({
        title: item.title,
        summary: `Trending Hacker News topic (${item.score || 0} points, ${item.descendants || 0} comments). Share your perspective on its impact and future.`,
        source: 'Hacker News',
        tag: 'Tech & Culture',
        url: item.url || `https://news.ycombinator.com/item?id=${item.id}`,
      }));
  }

  async function fetchSpaceflightTopics() {
    const randomOffset = Math.floor(Math.random() * 250);
    const res = await fetch(`https://api.spaceflightnewsapi.net/v4/articles/?limit=14&offset=${randomOffset}`);
    if (!res.ok) throw new Error(`Spaceflight API HTTP ${res.status}`);
    const data = await res.json();
    return (data.results || [])
      .filter((a) => a.title)
      .map((a) => ({
        title: a.title,
        summary: (a.summary || '').trim() || 'Discuss the significance of this science & space milestone.',
        source: 'Spaceflight News',
        tag: a.news_site || 'Science',
        url: a.url,
      }));
  }

  const MIXED_FETCHERS = [
    fetchSimpleWikipediaTopics,
    fetchEverydayLifeTopics,
    fetchTriviaTopics,
    fetchWikipediaTopics,
    fetchHackerNewsTopics,
    fetchSpaceflightTopics,
  ];

  async function loadTopicsFromAPIs({ replacePool = false } = {}) {
    if (state.isFetching) return;
    state.isFetching = true;
    setApiStatus('loading', 'Fetching live topics…');
    dom.refreshPoolBtn.disabled = true;

    if ((replacePool || state.pool.length === 0) && !state.isSpinning) {
      dom.reelOverlay.classList.remove('hidden');
      dom.overlayMessage.textContent = 'Fetching live topics from third-party APIs…';
      dom.retryFetchBtn.style.display = 'none';
      dom.spinBtn.disabled = true;
    }

    const results = await Promise.allSettled(MIXED_FETCHERS.map((fn) => fn()));

    const fresh = [];
    for (const r of results) {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) {
        fresh.push(...r.value);
      }
    }

    const uniqueFresh = shuffle(fresh).filter((item) => {
      if (!item.title || state.seenTitles.has(item.title)) return false;
      state.seenTitles.add(item.title);
      return true;
    });

    state.isFetching = false;
    dom.refreshPoolBtn.disabled = false;

    if (replacePool) {
      state.pool = uniqueFresh;
    } else {
      state.pool.push(...uniqueFresh);
    }

    updatePoolCount();

    if (state.pool.length === 0) {
      setApiStatus('error', 'API unreachable');
      dom.reelOverlay.classList.remove('hidden');
      dom.overlayMessage.textContent =
        'Could not reach third-party APIs right now. Check your internet connection and retry.';
      dom.retryFetchBtn.style.display = 'inline-flex';
      dom.spinBtn.disabled = true;
      return;
    }

    setApiStatus('', 'APIs live');
    dom.reelOverlay.classList.add('hidden');
    dom.spinBtn.disabled = false;

    if (!state.isSpinning && dom.reelTrack.children.length === 0) {
      renderIdleTrack();
    }
  }

  /* ---------- Vertical Reel Rendering & Animation ---------- */
  function createReelItem(topic, isCenter = false) {
    const row = document.createElement('div');
    row.className = 'reel-item' + (isCenter ? ' is-center' : '');
    const title = document.createElement('span');
    title.className = 'reel-item-title';
    title.textContent = topic.title;
    const src = document.createElement('span');
    src.className = 'reel-item-source';
    src.textContent = topic.source;
    row.append(title, src);
    return row;
  }

  function pickRandomFromPool(excludeTitle = null, fallbackTopic = null) {
    const sourceList = state.pool.length
      ? state.pool
      : [...state.history, fallbackTopic].filter(Boolean);
    const candidates = sourceList.filter((t) => t.title !== excludeTitle);
    const list = candidates.length ? candidates : sourceList;
    return list[Math.floor(Math.random() * list.length)];
  }

  function syncReelMetrics() {
    const computedRows = parseInt(
      getComputedStyle(dom.reelShell).getPropertyValue('--visible-rows'),
      10
    );
    visibleRows = Number.isFinite(computedRows) && computedRows >= 3 ? computedRows : 7;
    centerSlot = Math.floor(visibleRows / 2);

    const shellH = dom.reelShell.clientHeight;
    if (!shellH) return;
    itemHeight = Math.max(50, Math.floor(shellH / visibleRows));
    dom.reelShell.style.setProperty('--item-h', `${itemHeight}px`);
  }

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => {
      if (!state.isSpinning) {
        const prevRows = visibleRows;
        syncReelMetrics();
        if (prevRows !== visibleRows && state.pool.length > 0) {
          renderIdleTrack();
        }
      }
    }).observe(dom.reelShell);
  } else {
    window.addEventListener('resize', () => {
      if (!state.isSpinning) {
        const prevRows = visibleRows;
        syncReelMetrics();
        if (prevRows !== visibleRows && state.pool.length > 0) {
          renderIdleTrack();
        }
      }
    });
  }
  syncReelMetrics();

  function renderIdleTrack() {
    const centerTopic = state.currentTopic || state.pool[0];
    if (!centerTopic) return;
    syncReelMetrics();
    const slots = Array.from({ length: visibleRows }, (_, idx) =>
      idx === centerSlot ? centerTopic : pickRandomFromPool(centerTopic.title, centerTopic)
    );
    dom.reelTrack.innerHTML = '';
    slots.forEach((topic, idx) => {
      dom.reelTrack.appendChild(createReelItem(topic, idx === centerSlot));
    });
    dom.reelTrack.style.transform = 'translateY(0px)';
  }

  function easeOutQuint(t) {
    return 1 - Math.pow(1 - t, 4.4);
  }

  function spinReel() {
    if (state.isSpinning || state.pool.length === 0) return;
    syncReelMetrics();
    ensureAudioContext();
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }

    // Pop a fresh winning topic from the live pool
    const winnerIndex = Math.floor(Math.random() * state.pool.length);
    const winner = state.pool.splice(winnerIndex, 1)[0];
    updatePoolCount();

    const totalItems = 29;
    const targetIdx = 24; // Winner lands here; remaining items pad bottom rows
    const sequence = [];

    // Keep visible top-to-bottom continuity at start (centerSlot is current center)
    const startCenter = state.currentTopic || pickRandomFromPool(winner.title, winner);
    for (let i = 0; i < totalItems; i++) {
      if (i === centerSlot) {
        sequence.push(startCenter);
      } else if (i === targetIdx) {
        sequence.push(winner);
      } else {
        sequence.push(pickRandomFromPool(winner.title, winner));
      }
    }

    dom.reelTrack.innerHTML = '';
    sequence.forEach((topic, idx) => {
      dom.reelTrack.appendChild(createReelItem(topic, idx === centerSlot));
    });
    dom.reelTrack.style.transform = 'translateY(0px)';

    state.isSpinning = true;
    dom.spinBtn.disabled = true;
    dom.spinBtn.classList.add('spinning');
    dom.spinBtnText.textContent = 'Spinning…';

    // Top up pool in the background from live APIs whenever it gets low
    if (state.pool.length < 14) {
      loadTopicsFromAPIs({ replacePool: false });
    }

    const finalOffset = -(targetIdx - centerSlot) * itemHeight;
    const duration = 2700;
    const startTime = performance.now();
    let lastHighlighted = centerSlot;

    function frame(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeOutQuint(progress);
      const currentY = finalOffset * eased;

      dom.reelTrack.style.transform = `translateY(${currentY.toFixed(2)}px)`;

      const currentCenterIdx = Math.min(
        totalItems - 1,
        Math.max(0, Math.round(-currentY / itemHeight) + centerSlot)
      );
      if (currentCenterIdx !== lastHighlighted) {
        dom.reelTrack.children[lastHighlighted]?.classList.remove('is-center');
        dom.reelTrack.children[currentCenterIdx]?.classList.add('is-center');
        lastHighlighted = currentCenterIdx;
        playReelTick(progress);
      }

      if (progress < 1) {
        requestAnimationFrame(frame);
      } else {
        finishSpin(winner);
      }
    }

    requestAnimationFrame(frame);
  }

  function finishSpin(winner) {
    state.currentTopic = winner;
    state.isSpinning = false;
    dom.spinBtn.disabled = state.pool.length === 0;
    dom.spinBtn.classList.remove('spinning');
    dom.spinBtnText.textContent = 'Spin';

    renderIdleTrack();
    displayTopic(winner);
    addHistory(winner);
    playLandChime();
    setTimeout(() => speakTopic(winner.title), 220);
  }

  function displayTopic(topic) {
    dom.topicSourceBadge.textContent = topic.source;
    if (topic.tag) {
      dom.topicTagBadge.textContent = topic.tag;
      dom.topicTagBadge.style.display = 'inline-block';
    } else {
      dom.topicTagBadge.style.display = 'none';
    }
    dom.landedTitle.textContent = topic.title;
    dom.landedSummary.textContent = topic.summary;
    dom.briefDetails.open = false;

    if (topic.url) {
      dom.topicLink.href = topic.url;
      dom.topicLink.style.display = 'inline-flex';
    } else {
      dom.topicLink.style.display = 'none';
    }
  }

  /* ---------- History ---------- */
  function addHistory(topic) {
    state.history.unshift(topic);
    if (state.history.length > 15) state.history.pop();
    renderHistory();
  }

  function renderHistory() {
    dom.historyCount.textContent = state.history.length;
    dom.historyList.innerHTML = '';
    if (state.history.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'empty-history';
      empty.textContent = 'No topics spun yet.';
      dom.historyList.appendChild(empty);
      return;
    }
    state.history.forEach((topic) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-item';
      const title = document.createElement('span');
      title.className = 'history-item-title';
      title.textContent = topic.title;
      const src = document.createElement('span');
      src.className = 'history-item-src';
      src.textContent = topic.source;
      btn.append(title, src);
      btn.addEventListener('click', () => {
        if (!state.isSpinning) {
          state.currentTopic = topic;
          renderIdleTrack();
          displayTopic(topic);
        }
      });
      dom.historyList.appendChild(btn);
    });
  }

  dom.clearHistoryBtn.addEventListener('click', () => {
    state.history = [];
    renderHistory();
  });

  /* ---------- Speech Practice Timer ---------- */
  function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function renderTimer() {
    dom.timerDisplay.textContent = formatTime(state.timerRemaining);
    const pct = (state.timerRemaining / state.timerDuration) * 100;
    dom.timerBar.style.width = `${Math.max(0, pct)}%`;
  }

  function stopTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    dom.timerStartBtn.textContent = 'Start';
  }

  dom.timerStartBtn.addEventListener('click', () => {
    if (state.timerInterval) {
      stopTimer();
      return;
    }
    if (state.timerRemaining <= 0) {
      state.timerRemaining = state.timerDuration;
    }
    dom.timerStartBtn.textContent = 'Pause';
    state.timerInterval = setInterval(() => {
      state.timerRemaining = Math.max(0, state.timerRemaining - 1);
      renderTimer();
      if (state.timerRemaining === 0) {
        stopTimer();
      }
    }, 1000);
  });

  dom.timerResetBtn.addEventListener('click', () => {
    stopTimer();
    state.timerRemaining = state.timerDuration;
    renderTimer();
  });

  document.querySelectorAll('.chip-btn[data-seconds]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.chip-btn[data-seconds]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      stopTimer();
      state.timerDuration = Number(btn.dataset.seconds);
      state.timerRemaining = state.timerDuration;
      renderTimer();
    });
  });

  /* ---------- Events & Init ---------- */
  dom.spinBtn.addEventListener('click', spinReel);
  dom.refreshPoolBtn.addEventListener('click', () => {
    state.seenTitles.clear();
    dom.reelTrack.innerHTML = '';
    loadTopicsFromAPIs({ replacePool: true });
  });
  dom.retryFetchBtn.addEventListener('click', () => {
    dom.reelTrack.innerHTML = '';
    loadTopicsFromAPIs({ replacePool: true });
  });

  /* ---------- Touch Swipe-to-Spin on Reel ---------- */
  let touchStartY = null;
  let touchStartX = null;

  dom.reelShell.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    },
    { passive: true }
  );

  dom.reelShell.addEventListener(
    'touchend',
    (e) => {
      if (touchStartY === null || e.changedTouches.length !== 1) return;
      const dy = e.changedTouches[0].clientY - touchStartY;
      const dx = e.changedTouches[0].clientX - touchStartX;
      touchStartY = null;
      touchStartX = null;

      if (Math.abs(dy) > 28 && Math.abs(dy) > Math.abs(dx)) {
        spinReel();
      }
    },
    { passive: true }
  );

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      spinReel();
    }
  });

  renderTimer();
  loadTopicsFromAPIs({ replacePool: true });
})();
