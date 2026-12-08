/* A small, dependency-free solar-term field experience. */
(() => {
  'use strict';
  const {
    getTerm, getTermInfo, getFarmView, getPlantInspection, getLandscapeBlend, getSolarState, getSkyState,
    getWeatherProfile, recordObservation, updateObservationNote, removeObservation
  } = window.FarmModel;
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const icon = (name, extra = '') => `<svg ${extra} aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const storageKey = 'guantian-field-journal-v1';

  let records = [];
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(stored)) {
      const seen = new Set();
      records = stored.reduce((list, item) => {
        if (!item || !Number.isInteger(item.index) || item.index < 0 || item.index >= 24 || seen.has(item.index)) return list;
        seen.add(item.index);
        const savedPosition = Number.isFinite(item.position) && Math.round(item.position) === item.index
          ? item.position : item.index;
        return recordObservation(list, item.index, item.note, item.region, savedPosition);
      }, []);
    }
  } catch { /* Storage can be unavailable in private / file browsing. */ }

  function saveRecords() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(records));
      return true;
    } catch {
      return false;
    }
  }

  const queryTerm = new URLSearchParams(location.search).get('term');
  const requestedTerm = queryTerm === null ? NaN : Number(queryTerm);
  let index = Number.isFinite(requestedTerm) && requestedTerm >= 0 && requestedTerm <= 23 ? Math.round(requestedTerm) : 8;
  let position = index;
  let region = 'south';
  let weatherMode = 'auto';
  let timeOfDay = 'day';
  let playback = null;
  const speeds = [1, 1.5, 2, 0.5];
  let speedIndex = 0;
  let toastTimer;
  let dialogReturnFocus;
  let plantInspection = null;

  const dialog = $('#detail-dialog');
  const timeline = $('#timeline');
  const scrubber = $('#season-progress');
  const narrationButton = $('#narration');
  const narrationPreview = $('#narration-preview');
  const field = window.FarmField.create($('#field-canvas'));
  const soundscape = window.FarmSoundscape;

  const seasonEnglish = { 春: 'SPRING', 夏: 'SUMMER', 秋: 'AUTUMN', 冬: 'WINTER' };
  timeline.innerHTML = Array.from({ length: 24 }, (_, i) => {
    const term = getTerm(i);
    return `<button class="term-button" data-term="${i}" aria-label="${term.name}，${term.date}" aria-pressed="false"><span class="term-dot"></span><span class="term-text">${term.name}</span></button>`;
  }).join('');

  const southSteps = [
    { index: 4, label: '备田', time: '春耕准备', path: 'M4 17h16M5 13l3-3 3 3 3-3 5 3M9 3v7m0-4 5-2M4 21h16' },
    { index: 5, label: '育秧', time: '稻种萌发', path: 'M12 21V10m0 5C4 15 4 9 4 9c6-1 8 3 8 6Zm0-4c0-5 7-7 8-6 0 4-3 6-8 6Z' },
    { index: 8, label: '移栽', time: '秧苗入田', path: 'M12 19V5m0 8L7 8m5 2 5-5M3 18c3-2 5 2 8 0s5 2 10 0M3 22c3-2 5 2 8 0s5 2 10 0' },
    { index: 11, label: '生长', time: '稻株分蘖', path: 'M12 22V4m0 7c-5 0-7-4-7-6 5 0 7 2 7 6Zm0 6c6 0 8-5 8-7-5 0-8 3-8 7ZM5 22V12m13 10v-5' },
    { index: 14, label: '抽穗', time: '稻穗渐丰', path: 'M11 22V7m0 7c8 0 9-6 9-10-5 0-9 4-9 10ZM11 10 6 5m5 12-6-5m9-5 4 3m-5 0 4 3' },
    { index: 16, label: '收获', time: '稻谷归仓', path: 'M7 20 17 5m-8 12-4-4m7 0-5-4m8-1-5-4m4 6 5 1m-7 3 6 1M4 20h16' },
    { index: 21, label: '养田', time: '冬闲待春', path: 'M3 19h18M5 14h14M7 9h10M12 2v3m-7 0 2 2m12-2-2 2M3 23h18' }
  ];
  const northSteps = [
    [3, '返青', '越冬麦恢复生长', 3], [5, '抽穗', '麦穗渐丰', 4],
    [8, '夏收', '冬小麦开镰', 5], [9, '夏种', '接茬播玉米', 1],
    [12, '结穗', '玉米逐渐结棒', 4], [15.5, '秋收', '夏玉米归仓', 5],
    [20, '越冬', '新麦苗过冬', 6]
  ].map(([index, label, time, iconIndex]) => ({ index, label, time, path: southSteps[iconIndex].path }));
  const farms = {
    south: {
      name: '江南水田', location: '江南 · 单季水稻', latitude: 31.3,
      title: '一季稻的一生', summary: '从春日育秧到秋日收获。', steps: southSteps,
      moments: [[5, '谷雨 · 看春雨'], [8, '芒种 · 看插秧'], [17, '霜降 · 看收稻']]
    },
    north: {
      name: '华北旱田', location: '华北 · 麦玉轮作', latitude: 36.5,
      title: '一方田，两季粮', summary: '初夏收麦种玉米，秋天收玉米后再播冬麦。', steps: northSteps,
      moments: [[8, '芒种 · 看收麦'], [11, '大暑 · 看夏雨'], [15.5, '秋分后 · 看收玉米'], [20, '大雪 · 看麦苗越冬']]
    }
  };
  function renderFarmControls() {
    const farm = farms[region];
    $('.scene').dataset.region = region;
    $('#scene-location').textContent = farm.location;
    $('#growth-title').textContent = farm.title;
    $('#growth-summary').textContent = farm.summary;
    $('#field-moments').innerHTML = farm.moments.map(([time, label]) =>
      `<button type="button" data-moment="${time}">${label}</button>`
    ).join('');
    $('#growth-track').innerHTML = farm.steps.map(step =>
      `<button class="growth-step" data-growth="${step.index}"><span class="growth-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${step.path}"/></svg></span><strong>${step.label}</strong><span>${step.time}</span></button>`
    ).join('');
    $$('[data-region-choice]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.regionChoice === region));
    });
    field.setRegion(region);
  }

  function toast(message) {
    clearTimeout(toastTimer);
    $('#toast').textContent = message;
    $('#toast').classList.add('visible');
    toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3400);
  }

  function stopSpeech() {
    narrationPreview.pause();
    narrationPreview.currentTime = 0;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    narrationButton.setAttribute('aria-pressed', 'false');
  }

  function updateSceneNote(view = getFarmView(position, region)) {
    const weather = getWeatherProfile(position, weatherMode, region);
    const kind = weather.snow > .05 ? 'snow' : weather.rain > .05 ? 'rain' : 'clear';
    const badge = $('#weather-label');
    badge.dataset.kind = kind;
    badge.textContent = { snow: '田间雪景', rain: '田间雨景', clear: '田间晴景' }[kind];
    if (timeOfDay === 'night') {
      const sky = getSkyState(position);
      $('#note-eyebrow').textContent = '夜观星象';
      $('#farm-stage').textContent = '北斗与四象';
      $('#scene-note').textContent = `${sky.directionLabel}；${sky.xiuGroup}。`;
    } else {
      $('#note-eyebrow').textContent = view.cropName;
      $('#farm-stage').textContent = view.label;
      $('#scene-note').textContent = view.detail;
    }
    const harvestPanel = $('#harvest-panel');
    harvestPanel.hidden = !view.harvest || timeOfDay === 'night';
    if (view.harvest) $('#harvest-progress').value = view.harvest.progress;
    $('#field-canvas').setAttribute('aria-label', `${getTerm(index).name}的${farms[region].name}，${view.label}，${badge.textContent}`);
    $('#inspect-field-crop').setAttribute('aria-label', `观察田里的${view.cropName}怎样随节气生长`);
  }

  function render(scroll = true) {
    const term = getTerm(index);
    const info = getTermInfo(term.index);
    index = term.index;
    stopSpeech();
    const scene = $('.scene');
    scene.dataset.scene = term.scene;
    scene.dataset.timeOfDay = timeOfDay;
    $('#term-name').textContent = term.name;
    $('#term-english').textContent = term.english;
    $('#term-date').textContent = term.date;
    $('#term-longitude').textContent = `${term.longitude}°`;
    $('#term-number').textContent = `${String(index + 1).padStart(2, '0')} / 24`;
    $('#step-indicator').textContent = $('#term-number').textContent;
    $('#term-season').textContent = `${term.season} · ${seasonEnglish[term.season]}`;
    $('#term-description').textContent = region === 'north' ? info.meaning : term.description;
    $('#term-phenology').textContent = `三候物候：${term.phenology.join(' · ')}`;
    $('#story-term').textContent = term.name;
    $('#story-meaning').textContent = info.meaning;
    $('#story-classic').innerHTML = `“${term.classicQuote}”<cite>—— ${term.classicSource}</cite>`;
    $('#term-read-link').href = `terms.html?term=${index}`;
    const skyHref = `sky.html?term=${index}`;
    $('#nav-sky-link').href = skyHref;
    $('#scene-sky-link').href = skyHref;

    $('#record-count').textContent = records.length;

    $$('.term-button').forEach((button, i) => {
      button.classList.toggle('selected', i === index);
      button.classList.toggle('visited', records.some(record => record.index === i));
      button.setAttribute('aria-pressed', String(i === index));
    });
    $$('.seasons button').forEach(button => button.classList.toggle('selected', Math.floor(Number(button.dataset.season) / 6) === Math.floor(index / 6)));
    $('#action-effect').replaceChildren();
    updateField();

    if (scroll) {
      const selected = $(`.term-button[data-term="${index}"]`);
      const scroller = $('#timeline-scroll');
      const left = selected.offsetLeft - scroller.clientWidth / 2 + selected.clientWidth / 2;
      scroller.scrollTo({ left: Math.max(0, left), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  }

  function updateField() {
    field.setTime(position);
    const { from, to, mix } = getLandscapeBlend(position);
    document.body.dataset.farmSeason = mix < .5 ? from : to;
    updateSceneNote();
    const steps = farms[region].steps;
    const activeStep = region === 'south' ? getTerm(index).phase : Math.max(0, steps.findLastIndex(step => position >= step.index));
    $$('.growth-step').forEach((button, i) => {
      button.classList.toggle('selected', i === activeStep);
      button.setAttribute('aria-pressed', String(i === activeStep));
    });
    scrubber.value = position;
    scrubber.style.setProperty('--progress', `${(position / 23) * 100}%`);
    const before = getTerm(Math.floor(position));
    const after = getTerm(Math.min(23, Math.ceil(position)));
    const label = before.index === after.index ? before.name : `${before.name} → ${after.name}`;
    $('#scrub-readout').textContent = label;
    scrubber.setAttribute('aria-valuetext', label);
    soundscape?.update({ weather: getWeatherProfile(position, weatherMode, region), timeOfDay, position });
  }

  function setPosition(value) {
    position = Math.max(0, Math.min(23, value));
    const nearest = Math.round(position);
    if (nearest !== index) {
      index = nearest;
      render(true);
    } else {
      updateField();
    }
  }

  function stopPlayback() {
    cancelAnimationFrame(playback);
    playback = null;
    $('#autoplay').setAttribute('aria-pressed', 'false');
    $('#play-label').textContent = '播放生长';
    $('#play-icon use').setAttribute('href', '#i-play');
    $('#play-harvest').textContent = '看一遍收割';
  }

  function selectTerm(nextIndex) {
    stopPlayback();
    index = getTerm(nextIndex).index;
    position = index;
    render();
  }

  function playActionBurst(term) {
    field.triggerFarmPulse(term.phase);
    soundscape?.playActionCue(term.phase);
    const showSprouts = term.phase >= 1 && term.phase <= 3;
    $('#action-effect').innerHTML = Array.from({ length: 14 }, (_, i) =>
      `<span class="${showSprouts ? 'sprout' : 'spark'}" style="--x:${49 + (i % 5) * 7}%;--y:${13 + Math.floor(i / 5) * 9}%;--delay:${i * 45}ms">${showSprouts ? '' : '✧'}</span>`
    ).join('');
  }

  function switchRegion(nextRegion) {
    stopPlayback();
    region = nextRegion;
    renderFarmControls();
    render(false);
  }

  function scrollToField() {
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    $('#experience').scrollIntoView({ behavior, block: 'start' });
  }

  $$('[data-region-choice]').forEach(button =>
    button.addEventListener('click', () => switchRegion(button.dataset.regionChoice)));

  $('#field-moments').addEventListener('click', event => {
    const button = event.target.closest('[data-moment]');
    if (!button) return;
    stopPlayback();
    setWeather('auto');
    setPosition(Number(button.dataset.moment));
    scrollToField();
  });

  $('#play-harvest').addEventListener('click', () => {
    const { harvest } = getFarmView(position, region);
    if (!harvest) return;
    const wasPlaying = $('#play-harvest').textContent === '停止收割演示';
    stopPlayback();
    if (wasPlaying) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPosition(harvest.end);
      return;
    }
    const start = performance.now();
    setPosition(harvest.start);
    $('#play-harvest').textContent = '停止收割演示';
    const tick = now => {
      const progress = Math.min(1, (now - start) / 3200);
      setPosition(harvest.start + (harvest.end - harvest.start) * progress);
      if (progress < 1) playback = requestAnimationFrame(tick);
      else stopPlayback();
    };
    playback = requestAnimationFrame(tick);
  });

  scrubber.addEventListener('input', () => { stopPlayback(); setPosition(Number(scrubber.value)); });
  scrubber.addEventListener('keydown', event => {
    const offsets = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -6, PageUp: 6 };
    if (event.key in offsets || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      stopPlayback();
      setPosition(event.key === 'Home' ? 0 : event.key === 'End' ? 23 : Math.round(position) + offsets[event.key]);
    }
  });
  timeline.addEventListener('click', event => {
    const button = event.target.closest('[data-term]');
    if (button) selectTerm(Number(button.dataset.term));
  });
  $$('[data-season]').forEach(button => button.addEventListener('click', () => selectTerm(Number(button.dataset.season))));
  $('#growth-track').addEventListener('click', event => {
    const button = event.target.closest('[data-growth]');
    if (!button) return;
    stopPlayback();
    setPosition(Number(button.dataset.growth));
    scrollToField();
  });
  $('#previous').addEventListener('click', () => selectTerm(index - 1));
  $('#next').addEventListener('click', () => selectTerm(index + 1));

  $('#speed-toggle').addEventListener('click', () => {
    speedIndex = (speedIndex + 1) % speeds.length;
    $('#speed-toggle').textContent = `${speeds[speedIndex]}×`;
  });

  $('#autoplay').addEventListener('click', () => {
    if (playback) { stopPlayback(); return; }
    $('#autoplay').setAttribute('aria-pressed', 'true');
    $('#play-label').textContent = '暂停生长';
    $('#play-icon use').setAttribute('href', '#i-pause');
    let last = performance.now();
    const tick = now => {
      const next = position + (Math.min(now - last, 100) / 1000) * 0.7 * speeds[speedIndex];
      last = now;
      setPosition(next > 23 ? 0 : next);
      playback = requestAnimationFrame(tick);
    };
    playback = requestAnimationFrame(tick);
  });

  function setWeather(mode) {
    weatherMode = mode;
    field.setWeather(mode);
    $$('[data-weather-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.weatherMode === mode)));
    updateSceneNote();
    soundscape?.update({ weather: getWeatherProfile(position, weatherMode, region), timeOfDay, position });
  }
  $$('[data-weather-mode]').forEach(button => button.addEventListener('click', () => setWeather(button.dataset.weatherMode)));

  function setTimeOfDay(mode) {
    timeOfDay = mode === 'night' ? 'night' : 'day';
    field.setTimeOfDay(timeOfDay);
    $('.scene').dataset.timeOfDay = timeOfDay;
    $$('[data-time-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.timeMode === timeOfDay)));
    updateSceneNote();
    soundscape?.update({ weather: getWeatherProfile(position, weatherMode, region), timeOfDay, position });
  }
  $$('[data-time-mode]').forEach(button => button.addEventListener('click', () => setTimeOfDay(button.dataset.timeMode)));

  $('#soundscape-toggle').addEventListener('click', () => {
    if (!soundscape?.isSupported()) {
      toast('当前浏览器不支持 Web Audio 环境声景。');
      return;
    }
    const active = soundscape.toggle();
    $('#soundscape-toggle').setAttribute('aria-pressed', String(active));
    if (active) {
      soundscape.update({ weather: getWeatherProfile(position, weatherMode, region), timeOfDay, position });
      toast('已开启四时自然声景（随晴雨与昼夜变化）。');
    } else {
      toast('已静音四时自然声景。');
    }
  });

  function openDialog(title, body, kicker = '田间观察', wide = false) {
    stopPlayback();
    stopSpeech();
    dialogReturnFocus = document.activeElement;
    $('#dialog-title').textContent = title;
    $('#dialog-kicker').textContent = kicker;
    $('#dialog-body').innerHTML = body;
    dialog.classList.toggle('wide-dialog', wide);
    if (!dialog.open) dialog.showModal();
  }

  function closeDialog() {
    dialog.close();
    dialogReturnFocus?.focus();
  }

  dialog.addEventListener('close', () => {
    plantInspection?.destroy();
    plantInspection = null;
    dialog.classList.remove('wide-dialog', 'plant-dialog');
  });
  $('#close-dialog').addEventListener('click', closeDialog);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeDialog();
    }
  });
  dialog.addEventListener('cancel', () => { setTimeout(() => dialogReturnFocus?.focus(), 0); });

  const inspectionStops = {
    rice: [[5, '育秧'], [12, '生长'], [16, '成熟'], [18, '收割后']],
    wheat: [[20, '越冬'], [5, '抽穗'], [7.75, '成熟'], [8.7, '收割后']],
    corn: [[9, '出苗'], [12, '结穗'], [15, '成熟'], [16, '收割后']]
  };
  const inspectionDetails = {
    rice: ['看水面边的细长秧叶，几根新苗从同一处伸出来。', '看稻株贴近泥面的基部，新茎从这里分出，几株一起长成一丛。', '看向下弯的稻穗，金黄色的稻谷沿细枝一粒粒排列。', '看泥里留下的短稻茬，收割留下的断口就在茎顶。'],
    wheat: ['看贴近地面的窄叶和成簇短苗，这一阶段还看不到麦穗。', '看麦穗从上部叶片间伸出，每个小穗旁都有细长的麦芒。', '看麦粒整齐排列在金黄的直穗上，细麦芒伸在穗外。', '看留下的浅色麦茬，旁边是掉在土里的细麦秆。'],
    corn: ['看苗心新展开的宽叶，叶片中间有一条清楚的浅色主脉。', '看茎顶伸出的雄穗，以及叶片和粗茎之间正在长大的果穗。', '看苞叶里紧密排列的玉米粒，穗尖还能看到干掉的玉米须。', '看土里的粗短玉米茬，以及贴在地面的干苞叶。']
  };

  $('#inspect-field-crop').addEventListener('click', event => {
    const source = $('#field-canvas');
    const bounds = source.getBoundingClientRect();
    const pointer = event.detail
      ? { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height }
      : { x: .67, y: .7 };
    const { crop, cropName } = getFarmView(position, region);
    openDialog(
      cropName,
      `<div class="plant-viewer">
         <figure class="plant-photo">
           <div class="plant-image">
             <canvas id="plant-canvas" role="img" aria-label="${cropName}生长近景"></canvas>
             <span class="plant-empty" id="plant-empty" aria-hidden="true" hidden></span>
           </div>
           <figcaption id="plant-caption">AI 生成的作物形态示意</figcaption>
         </figure>
         <div class="plant-controls">
           <div class="plant-reading" aria-live="polite">
             <div><span id="plant-term"></span><strong id="plant-stage"></strong></div>
             <p id="plant-description"></p>
           </div>
           <div class="plant-scrubber">
             <label for="plant-time">拖动节气看生长</label>
             <input id="plant-time" type="range" min="0" max="23" step=".01" value="${position}">
             <div class="plant-year"><span>立春</span><span>大寒</span></div>
           </div>
           <div class="plant-moments" role="group" aria-label="快速查看生长阶段">${inspectionStops[crop].map(([value, label]) =>
            `<button type="button" data-plant-time="${value}" aria-pressed="false">${label}</button>`
          ).join('')}</div>
         </div>
       </div>`,
      '田间近景',
      true
    );
    dialog.classList.add('plant-dialog');
    const canvas = $('#plant-canvas');
    const slider = $('#plant-time');
    const emptyNotice = $('#plant-empty');
    const moments = $$('[data-plant-time]');
    plantInspection = window.FarmField.createInspection(canvas, source, { crop, pointer, weatherMode });

    function update(value) {
      const t = Math.max(0, Math.min(23, value));
      const term = getTerm(Math.round(t));
      const view = getPlantInspection(t, crop);
      const photo = view.photoStage === null ? -1 : Math.round(view.photoStage);
      const empty = view.variant === 'empty';
      emptyNotice.hidden = !empty;
      if (empty && emptyNotice.textContent !== view.label) emptyNotice.textContent = view.label;
      slider.value = t;
      slider.setAttribute('aria-valuetext', `${term.name} · ${view.label}`);
      const labels = {
        'plant-term': term.name,
        'plant-stage': view.label,
        'plant-description': inspectionDetails[crop][photo] ?? view.detail,
        'plant-caption': empty ? '空田示意' : 'AI 生成的作物形态示意'
      };
      for (const [id, text] of Object.entries(labels)) {
        const node = document.getElementById(id);
        if (node.textContent !== text) node.textContent = text;
      }
      moments.forEach((button, i) => button.setAttribute('aria-pressed', String(photo === i)));
      canvas.setAttribute('aria-label', `${term.name}的${cropName}近景，${view.label}`);
      plantInspection.update(t, view);
    }
    slider.addEventListener('input', () => update(Number(slider.value)));
    slider.addEventListener('keydown', event => {
      const directions = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
      const step = directions[event.key];
      if (!step) return;
      event.preventDefault();
      update(Math.round(Number(slider.value)) + step);
    });
    moments.forEach(button =>
      button.addEventListener('click', () => update(Number(button.dataset.plantTime))));
    update(position);
  });

  function renderJournalDialog() {
    const pct = Math.round((records.length / 24) * 100);
    const hasCurrentTerm = records.some(record => record.index === index);
    const entries = records.length ? records.map(record => `
      <div class="journal-entry" data-entry-index="${record.index}">
        <strong>${record.name}</strong>
        <div class="journal-meta">
          <p>${farms[record.region || 'south'].name} · ${record.phase}</p>
          <input class="journal-note-input" type="text" maxlength="60" data-note-index="${record.index}" value="${escapeHtml(record.note || '')}" placeholder="写一句此时田间或星象观察（自动保存）" aria-label="${record.name}观察笔记">
        </div>
        <div class="journal-ops">
          <button type="button" class="journal-op" data-jump-term="${record.index}">重温</button>
          <button type="button" class="journal-op danger" data-remove-term="${record.index}" aria-label="移除${record.name}记录">${icon('trash')}</button>
        </div>
      </div>`).join('')
      : `<div class="empty-journal">${icon('book')}<p>记录当前节气，留下你的第一条观察。</p></div>`;

    openDialog(
      '我的田间手记',
      `<p class="journal-summary">已记录 ${records.length} / 24 个节气（${pct}%） · 保存在当前浏览器</p>
       <div class="journal-progress" aria-hidden="true"><i style="width:${pct}%"></i></div>
       ${hasCurrentTerm ? '' : `<button id="record-current-term" type="button" class="dialog-button">${icon('check')}记录${getTerm(index).name}</button>`}
       ${entries}
       ${records.length ? `<div class="journal-footer">
         <button id="export-journal" class="dialog-button">${icon('download')}保存手记文本</button>
         <button id="clear-journal" type="button" class="clear-button">清空全部记录</button>
       </div>` : ''}`,
      'FIELD NOTES · 四时有记'
    );

    $('#record-current-term')?.addEventListener('click', () => {
      stopPlayback();
      records = recordObservation(records, index, '', region, position);
      const saved = saveRecords();
      render(false);
      renderJournalDialog();
      $(`[data-note-index="${index}"]`)?.focus();
      if (!saved) toast('本次记录仅保留在当前页面。');
    });

    $$('[data-note-index]').forEach(input => input.addEventListener('input', () => {
      records = updateObservationNote(records, Number(input.dataset.noteIndex), input.value);
      saveRecords();
    }));

    $$('[data-jump-term]').forEach(btn => btn.addEventListener('click', () => {
      const targetIdx = Number(btn.dataset.jumpTerm);
      const record = records.find(item => item.index === targetIdx);
      closeDialog();
      switchRegion(record.region || 'south');
      setPosition(record.position ?? targetIdx);
      playActionBurst(getFarmView(position, region));
      $('#experience').scrollIntoView({ behavior: 'smooth' });
    }));

    $$('[data-remove-term]').forEach(btn => btn.addEventListener('click', () => {
      records = removeObservation(records, Number(btn.dataset.removeTerm));
      saveRecords();
      render(false);
      renderJournalDialog();
    }));

    let confirmClear = false;
    $('#clear-journal')?.addEventListener('click', () => {
      if (!confirmClear) {
        confirmClear = true;
        $('#clear-journal').textContent = '再次点击确认清空';
        return;
      }
      records = [];
      saveRecords();
      render(false);
      renderJournalDialog();
      toast('已清空田间手记。');
    });

    $('#export-journal')?.addEventListener('click', () => {
      const lines = records.map(record => {
        const t = getTerm(record.index);
        return `${t.name}（${t.date} · 黄经${t.longitude}°）｜${farms[record.region || 'south'].name}｜${record.phase}｜${record.action}｜物候：${t.phenology.join('、')}${record.note ? `｜我的笔记：${record.note}` : ''}`;
      });
      const text = `观天知时 · 我的田间手记\n\n${lines.join('\n')}\n\n农事阶段为教学示意，具体农时因地区、品种和天气而异。`;
      const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = '观天知时-田间手记.txt';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  function renderAstronomyDialog(activeTab = 'ecliptic') {
    const term = getTerm(index);
    const sky = getSkyState(position);
    const tabsHtml = `
      <div class="dialog-tabs" role="tablist" aria-label="古代天文专题">
        <button role="tab" data-astro-tab="ecliptic" aria-selected="${activeTab === 'ecliptic'}">黄道与北斗指时</button>
        <button role="tab" data-astro-tab="cosmology" aria-selected="${activeTab === 'cosmology'}">古代三大宇宙观</button>
        <button role="tab" data-astro-tab="instruments" aria-selected="${activeTab === 'instruments'}">观天仪器演进</button>
      </div>`;

    let contentHtml = '';
    if (activeTab === 'ecliptic') {
      contentHtml = `
        <p>二十四节气以太阳周年视运动为依据。按现代定气法，太阳在黄道上的视黄经每前进 15°，便迎来下一个节气；而古人夜晚亦常通过<strong>北斗七星斗柄指向</strong>与<strong>二十八宿</strong>初昏方位来印证季节。</p>
        <div class="sun-orbit" style="--angle:${term.longitude - 90}deg">${icon('sun', 'class="sun-symbol"')}<span class="orbit-dot"></span></div>
        <p class="orbit-caption">当前：<strong>${term.name}</strong> · 太阳视黄经 ${term.longitude}° · ${sky.directionLabel}</p>
        <p>${sky.skyNote}</p>
        <p class="dialog-note">可在农田右上角切换「夜观」查看斗柄随节气旋转，或前往「节气看太阳」观察公转与北纬 35° 正午日影。</p>
        <a class="dialog-button" href="sun.html?term=${index}">前往「节气看太阳」测影 ↗</a>`;
    } else if (activeTab === 'cosmology') {
      contentHtml = `
        <p>中国古代先贤对天地结构形成了各具特色的探索，其中最具代表性的为<strong>盖天说、浑天说与宣夜说</strong>，为天球坐标、历法推算与星图绘制奠定了思想基础。</p>
        <div class="tab-grid">
          <div class="tab-card"><h4>盖天说</h4><p>“天圆如张盖，地方如棋局”。早期描述穹顶覆盖大地，后来发展出天地拱形相距的球穹模型，北极位于天穹中央，日月星辰绕北极旋转。</p></div>
          <div class="tab-card"><h4>浑天说</h4><p>东汉张衡在《灵宪》中系统阐述：“浑天如鸡子，天体圆如弹丸，地如鸡子中黄”。将群星与日月视作附着于天球之上运行，极接近现代天球坐标概念。</p></div>
          <div class="tab-card"><h4>宣夜说</h4><p>“日月众星，自然浮生于虚空之中，其行其止，皆须气焉”。突破固态天壳束缚，提出天体漂浮于气体虚空的见解，展现惊人的宇宙想象力。</p></div>
        </div>
        <p class="dialog-note">在农田“夜观”模式下，可结合北斗绕北极旋转感受古人仰观天象、以天体方位定岁时的视角。</p>`;
    } else {
      contentHtml = `
        <p>把肉眼观象转化为精确时间刻度，离不开古代天文仪器的持续革新：</p>
        <div class="instrument-list">
          <div class="instrument-item"><span class="instrument-era">西汉</span><div><strong>圭表与日晷</strong><p>圭表由水平“圭”面与直立“表”柱组成，专测正午日影长度以定冬至、夏至与回归年；日晷则利用日影方位划分一日时刻。</p></div></div>
          <div class="instrument-item"><span class="instrument-era">东汉</span><div><strong>张衡 · 水运浑天仪</strong><p>以漏壶水力驱动铜球与天球同步旋转，球面刻二十八宿、黄赤道与二十四节气，并附机械日历“瑞轮蓂荚”。</p></div></div>
          <div class="instrument-item"><span class="instrument-era">唐代</span><div><strong>僧一行 · 黄道游仪与九服晷影</strong><p>实测南北多地正午日影与恒星位置变化，编订《大衍历》，使节气推算与不同纬度观测更精密。</p></div></div>
          <div class="instrument-item"><span class="instrument-era">北宋</span><div><strong>苏颂 · 水运仪象台</strong><p>集观测（浑仪）、演示（浑象）与机械报时于一体，被誉为古代自动化天文钟的巅峰。</p></div></div>
          <div class="instrument-item"><span class="instrument-era">元代</span><div><strong>郭守敬 · 简仪与登封观星台</strong><p>将繁复浑仪拆分为结构简明的观测装置，并建 40 尺高表实测日影，编订通行三百六十余年的《授时历》。</p></div></div>
        </div>`;
    }

    openDialog('观象授时：太阳、星象与古代仪器', `${tabsHtml}${contentHtml}`, 'ASTRONOMY & TIME · 观象授时', true);
    $$('[data-astro-tab]').forEach(btn => btn.addEventListener('click', () => renderAstronomyDialog(btn.dataset.astroTab)));
  }

  function renderCompareDialog(leftIdx = index, rightIdx = (index + 8) % 24) {
    const options = (selectedIdx) => Array.from({ length: 24 }, (_, i) => {
      const t = getTerm(i);
      return `<option value="${i}" ${i === selectedIdx ? 'selected' : ''}>${String(i + 1).padStart(2, '0')} · ${t.name}（${t.date}）</option>`;
    }).join('');

    openDialog(
      '双节气田间对比',
      `<div class="compare-presets">
         <button type="button" data-preset="8,16">芒种与寒露</button>
         <button type="button" data-preset="9,21">夏至 vs 冬至（日影极值）</button>
         <button type="button" data-preset="3,15">春分 vs 秋分（昼夜平分）</button>
         <button type="button" data-preset="5,23">谷雨与大寒</button>
       </div>
       <div class="compare-grid">
         <div class="compare-card" data-side="left">
           <select aria-label="选择左侧对比节气" id="compare-left-select">${options(leftIdx)}</select>
           <canvas class="compare-canvas" id="compare-left-canvas"></canvas>
           <h3 id="compare-left-name"></h3>
           <div class="compare-meta" id="compare-left-meta"></div>
           <div class="compare-bars" id="compare-left-bars"></div>
         </div>
         <div class="compare-card" data-side="right">
           <select aria-label="选择右侧对比节气" id="compare-right-select">${options(rightIdx)}</select>
           <canvas class="compare-canvas" id="compare-right-canvas"></canvas>
           <h3 id="compare-right-name"></h3>
           <div class="compare-meta" id="compare-right-meta"></div>
           <div class="compare-bars" id="compare-right-bars"></div>
         </div>
       </div>
       <p class="dialog-note">${farms[region].name}示意。太阳高度与昼长按北纬 ${farms[region].latitude}° 估算。</p>`,
      'SEASONAL COMPARISON · 时序对照',
      true
    );

    function updateSide(side, termIndex) {
      const term = getTerm(termIndex);
      const view = getFarmView(termIndex, region);
      const fieldState = view.state;
      const solar = getSolarState(termIndex, farms[region].latitude);
      const hours = Math.floor(solar.daylight);
      const mins = Math.round((solar.daylight - hours) * 60);
      $(`#compare-${side}-name`).textContent = `${term.name} · ${view.label}`;
      $(`#compare-${side}-meta`).textContent = `${term.date} ｜ 黄经 ${term.longitude}° ｜ 正午太阳高度 ${solar.noonAltitude.toFixed(1)}° ｜ 昼长约 ${hours}时${String(mins).padStart(2, '0')}分`;
      const metrics = [
        ['植株高度', fieldState.height],
        ['结穗程度', fieldState.grain],
        ['成熟金黄', fieldState.ripeness],
        region === 'north' ? ['植株覆盖', fieldState.density * (1 - (view.harvest?.progress ?? 0))] : ['田间水层', fieldState.water]
      ];
      $(`#compare-${side}-bars`).innerHTML = metrics.map(([label, val]) =>
        `<div class="compare-bar"><span>${label}</span><i><b style="width:${Math.round(val * 100)}%"></b></i><span>${Math.round(val * 100)}%</span></div>`
      ).join('');
      window.FarmField.renderSnapshot($(`#compare-${side}-canvas`), termIndex, { weatherMode, timeOfDay, region });
    }

    const leftSelect = $('#compare-left-select');
    const rightSelect = $('#compare-right-select');
    leftSelect.addEventListener('change', () => updateSide('left', Number(leftSelect.value)));
    rightSelect.addEventListener('change', () => updateSide('right', Number(rightSelect.value)));
    $$('[data-preset]').forEach(btn => btn.addEventListener('click', () => {
      const [a, b] = btn.dataset.preset.split(',').map(Number);
      leftSelect.value = String(a);
      rightSelect.value = String(b);
      updateSide('left', a);
      updateSide('right', b);
    }));
    updateSide('left', leftIdx);
    updateSide('right', rightIdx);
  }

  function openPanel(panel) {
    if (panel === 'journal') renderJournalDialog();
    if (panel === 'astronomy') renderAstronomyDialog('ecliptic');
    if (panel === 'help') {
      openDialog(
        '让一年，在手中生长',
        `<div class="guide-step"><b>1</b><p>选江南水田或华北旱田，再拖动节气滑杆。你可以看水稻的一年生长，也可以看冬小麦和夏玉米怎样接茬。</p></div>
         <div class="guide-step"><b>2</b><p>点击场景右上角的「昼田 / 夜观」切换昼夜：白日看太阳光影与农田生态，夜晚看北斗七星斗柄随节气旋转与四象星官提示。</p></div>
         <div class="guide-step"><b>3</b><p>可开启「四时自然声景」，点击「节气对比」并排查看两个节气，或在「我的田间手记」记录当前节气。</p></div>
         <p class="dialog-note">收获时段可以点击「看一遍收割」。田间看点会把时间轴带到适合观察的位置。</p>`,
        'EXPERIENCE GUIDE · 体验说明'
      );
    }
    if (panel === 'sources') {
      openDialog(
        '内容依据与素材说明',
        `<h3>二十四节气与古代天文</h3><ul><li><a href="https://www.hko.gov.hk/sc/gts/time/24solarterms.htm" target="_blank" rel="noopener">香港天文台：二十四节气与黄经</a></li><li><a href="https://www.ihchina.cn/details/6967.html" target="_blank" rel="noopener">中国非物质文化遗产网：节气总说</a></li><li><a href="https://igsnrr.cas.cn/cbkx/kpyd/zybk/qhzy/202009/t20200910_5692918.html" target="_blank" rel="noopener">中国科学院地理资源所：什么是二十四节气？</a></li><li><a href="https://hsta.ustc.edu.cn/2016/0707/c2779a21167/page.htm" target="_blank" rel="noopener">冯时：中国古代的天文与人文</a>（研究线索）</li><li>古籍引文参考《逸周书·时训解》《月令七十二候集解》《尚书·尧典》《鹖冠子·环流》常见释义。</li></ul><h3>农田示意与适用范围</h3><p>江南水田以单季稻作为例，华北旱田以冬小麦和夏玉米接茬轮作为例。农时取代表性窗口，实际种收随品种、地块和天气变化。<a href="https://cnafun.moa.gov.cn/ldcrl/" target="_blank" rel="noopener">农业农村部农时日历</a>。玉米画面展示现在常见的种植安排。</p><h3>视觉与声音</h3><p>田园底景和作物近景由 OpenAI 图像生成工具制作；水稻、冬小麦、夏玉米、星象与雨雪通过 Canvas 分层实时绘制；自然声景基于浏览器 Web Audio API 实时合成，芒种昼田试听由本地小黑语音合成，其余讲解由浏览器朗读。</p><p class="dialog-note">当前原型不提供实时天气、作物预测或农业种植指导。</p>`,
        'SOURCES & CREDITS · 资料来源'
      );
    }
  }

  $('#open-compare').addEventListener('click', () => renderCompareDialog(index, index === 16 ? 8 : 16));
  $$('[data-open]').forEach(button => button.addEventListener('click', () => openPanel(button.dataset.open)));

  narrationPreview.addEventListener('ended', stopSpeech);
  narrationButton.addEventListener('click', () => {
    if (narrationButton.getAttribute('aria-pressed') === 'true') {
      stopSpeech();
      return;
    }
    if (index === 8 && timeOfDay === 'day') {
      narrationButton.setAttribute('aria-pressed', 'true');
      narrationPreview.play().catch(error => {
        if (error.name === 'AbortError') return;
        stopSpeech();
        toast('小黑语音试听暂不可用。');
      });
      return;
    }
    if (!('speechSynthesis' in window)) {
      toast('当前浏览器不支持语音，节气讲解可在左侧阅读。');
      return;
    }
    const term = getTerm(index);
    const sky = getSkyState(position);
    const view = getFarmView(position, region);
    const utterance = new SpeechSynthesisUtterance(
      `${term.name}。${getTermInfo(index).meaning}${timeOfDay === 'night' ? `${sky.directionLabel}，${sky.xiuGroup}。` : `${farms[region].name}，${view.label}。${view.detail}`}`
    );
    utterance.lang = 'zh-CN';
    utterance.rate = 0.88;
    const voice = speechSynthesis.getVoices().find(v => /zh-CN|zh_CN/.test(v.lang));
    if (voice) utterance.voice = voice;
    utterance.onend = stopSpeech;
    utterance.onerror = () => { stopSpeech(); toast('语音暂不可用，请阅读页面中的节气讲解。'); };
    narrationButton.setAttribute('aria-pressed', 'true');
    speechSynthesis.speak(utterance);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopPlayback();
      stopSpeech();
      if (soundscape?.isEnabled()) {
        soundscape.setEnabled(false);
        $('#soundscape-toggle').setAttribute('aria-pressed', 'false');
      }
    }
  });

  renderFarmControls();
  render(false);
})();
