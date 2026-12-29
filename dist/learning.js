(() => {
  'use strict';
  const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
  const {getTerm,getTermInfo,getSolarState}=window.FarmModel;
  const query=new URLSearchParams(location.search).get('term');
  const requested=query===null?NaN:Number(query);
  const valid=Number.isFinite(requested)&&requested>=0&&requested<=23;
  if (document.body.dataset.page === 'terms') {
    let selected = valid ? Math.round(requested) : 8;
    let filter = 'all';
    const catalog = $('#term-catalog');
    const article = $('.term-article');
    const status = $('#atlas-term-status');
    const filters = $$('[data-filter]');
    const setGuideTerm = initTermGuide();
    const houButtons = $$('[data-hou]');
    const showSolarTerm = initSolar(valid ? requested : selected, index => {
      if (index !== selected) updateSelection(index);
    });

    // Each row of the illustration sheet contains one season's six terms.
    function motifPosition(index) {
      // Align the four hand-painted rows in almanac-motifs.webp.
      const row = [3, 34.5, 66.7, 98][Math.floor(index / 6)];
      return `${(index % 6) * 20}% ${row}%`;
    }

    catalog.innerHTML = Array.from({ length: 24 }, (_, index) => {
      const term = getTerm(index);
      return `<button type="button" class="catalog-term" data-term-index="${index}" data-season="${term.season}" aria-controls="atlas-term-article atlas-phenology atlas-guide solar">
        <i class="atlas-motif" aria-hidden="true" style="background-position:${motifPosition(index)}"></i>
        <strong>${term.name}</strong><span>${term.date}</span>
      </button>`;
    }).join('');
    const termButtons = [...catalog.children];

    function renderTerms() {
      const term = getTermInfo(selected);
      setGuideTerm(term);
      for (const key of ['name', 'date', 'meaning', 'nature', 'life']) {
        $(`#article-${key}`).textContent = term[key];
      }
      $('#article-season').textContent = `${term.season}季`;
      $('#article-longitude').textContent = `${term.longitude}°`;
      window.updateJourney(selected);
      $('#article-farm').textContent = '去农田看' + term.name + ' →';
      $('#field-question').textContent = term.name + '到了，南北田里各忙什么？';
      const south = FarmModel.getFarmView(selected, 'south');
      const north = FarmModel.getFarmView(selected, 'north');
      $('#field-prompt').textContent = selected === 8
        ? '江南水田正忙着插秧，华北麦田却已经开镰。切换两地，看看作物有何不同。'
        : '江南水田：' + south.label + '。华北旱田：' + north.label + '。切换两地，比较同一节气的农事。';
      $('#to-field').textContent = '走进' + term.name + '的农田 →';
      article.dataset.season = term.season;
      $('.term-library').dataset.filtered = String(filter !== 'all');
      $('#phenology-title').textContent = term.name + '三候';
      $('#phenology-icon').style.backgroundPosition = motifPosition(selected);
      houButtons.forEach((button, i) => {
        button.querySelector('strong').textContent = term.phenology[i];
      });

      termButtons.forEach((button, index) => {
        button.hidden = filter !== 'all' && Math.floor(index / 6) !== Number(filter);
        button.setAttribute('aria-pressed', String(index === selected));
      });
      filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
    }

    function updateSelection(index) {
      selected = index;
      if (filter !== 'all') filter = String(Math.floor(selected / 6));
      renderTerms();
    }

    catalog.addEventListener('click', event => {
      const button = event.target.closest('[data-term-index]');
      if (!button) return;
      const index = Number(button.dataset.termIndex);
      showSolarTerm(index);
      updateSelection(index);
      status.textContent = `已查看${getTerm(selected).name}，详情在节气列表之后。`;
      if (matchMedia('(max-width:850px)').matches) {
        const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
        article.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' });
      }
    });
    filters.forEach(button => button.addEventListener('click', () => {
      filter = button.dataset.filter;
      if (filter !== 'all' && Math.floor(selected / 6) !== Number(filter)) {
        selected = Number(filter) * 6;
        showSolarTerm(selected);
      }
      renderTerms();
    }));
    houButtons.forEach((button, i) => button.addEventListener('click', () => {
      const term = getTermInfo(selected);
      const input = $('#guide-question');
      const label = button.querySelector('small').textContent;
      input.value = `${term.name}的${label}「${term.phenology[i]}」是什么意思？`;
      input.focus();
    }));
    renderTerms();
  }

  function initTermGuide() {
    const invite = readGuideInvite();
    const form = $('#guide-form');
    const input = $('#guide-question');
    const comparison = $('#guide-comparison');
    for (let index = 0; index < 24; index++) {
      comparison.add(new Option(getTerm(index).name, String(index)));
    }
    const intro = $('#guide-intro');
    const quizStart = $('#guide-quiz-start');
    const quizPanel = $('#guide-quiz');
    const quizHeading = $('#guide-quiz-question');
    const quizOptions = $('#guide-quiz-options');
    const quizFeedback = $('#guide-quiz-feedback');
    const quizExplain = $('#guide-quiz-explain');
    const submit = form.querySelector('button');
    const log = $('#guide-thread');
    const status = $('#guide-status');
    let term;
    let history = [];
    let pending;
    let quiz;
    let quizCount = 0;

    function setBusy(busy) {
      for (const control of [intro, quizStart, quizExplain, submit]) {
        control.disabled = busy;
      }
    }

    function showTurn(question, answer, label, headingText) {
      const turn = document.createElement('div');
      const heading = document.createElement('strong');
      const source = document.createElement('small');
      const text = document.createElement('p');
      heading.textContent = headingText;
      source.textContent = label;
      text.textContent = answer;
      turn.append(heading, source, text);
      log.append(turn);
      log.scrollTop = log.scrollHeight;
      history.push({ question, answer: answer.slice(0, 4000) });
      history = history.slice(-2);
    }

    async function ask(question, { mode = 'chat', fallback, heading = question } = {}) {
      if (!question || pending) return;
      const request = new AbortController();
      pending = request;
      setBusy(true);
      status.textContent = 'DeepSeek 正在回答…';
      try {
        if (location.protocol === 'file:') {
          throw new Error('在线问答需要本地服务。在项目目录运行 node preview.cjs，然后打开 http://127.0.0.1:4191/terms.html。');
        }
        const response = await fetch('/api/term-guide', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Guide-Invite': invite },
          body: JSON.stringify({
            termIndex: term.index,
            comparisonIndex: mode === 'chat' && comparison.value !== '' ? Number(comparison.value) : null,
            question,
            history: mode === 'chat' ? history : []
          }),
          signal: request.signal
        });
        if (!response.headers.get('content-type')?.includes('application/json')) {
          throw new Error('请使用项目的 node preview.cjs 服务打开图鉴，以启用在线问答。');
        }
        const data = await response.json();
        if (!response.ok || typeof data.answer !== 'string' || !data.answer.trim()) {
          throw new Error(data.error || '暂时未收到回答，请再试一次。');
        }
        if (pending !== request) return;
        if (mode !== 'chat') history = [];
        showTurn(question, data.answer, 'DeepSeek 回答', heading);
        if (mode === 'chat' && input.value.trim() === question) input.value = '';
        status.textContent = '';
      } catch (error) {
        if (pending !== request) return;
        status.textContent = error instanceof TypeError ? '未能连接本地服务，请检查预览服务后重试。' : error.message;
        if (fallback) {
          history = [];
          showTurn(question, fallback, '本地图鉴资料', heading);
        }
      } finally {
        if (pending === request) {
          pending = null;
          setBusy(false);
        }
      }
    }
    intro.addEventListener('click', () => {
      const fallback = [term.meaning, term.nature, term.life, '传统三候：' + term.phenology.join('、') + '。'].join('\n\n');
      ask(`请介绍一下${term.name}。`, { mode: 'intro', fallback });
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!input.value.trim()) { input.focus(); return; }
      ask(input.value.trim());
    });
    comparison.addEventListener('change', () => {
      pending?.abort();
      pending = null;
      history = [];
      log.replaceChildren();
      status.textContent = '';
      setBusy(false);
    });
    quizStart.addEventListener('click', () => {
      quiz = makeGuideQuiz(term, quizCount++);
      quizHeading.textContent = quiz.question;
      quizOptions.replaceChildren(...quiz.choices.map(choice => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = choice;
        return button;
      }));
      quizFeedback.textContent = '';
      quizFeedback.removeAttribute('data-correct');
      quizExplain.hidden = true;
      quizStart.textContent = '换一道题';
      quizPanel.hidden = false;
      quizHeading.focus();
    });
    quizOptions.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || quiz.selected) return;
      quiz.selected = button.textContent;
      const correct = quiz.selected === quiz.answer;
      const buttons = [...quizOptions.querySelectorAll('button')];
      for (const option of buttons) {
        option.disabled = true;
        if (option.textContent === quiz.answer) option.dataset.result = 'correct';
        else if (option === button) option.dataset.result = 'incorrect';
      }
      quizFeedback.dataset.correct = String(correct);
      quizFeedback.textContent = `${correct ? '答对了。' : `正确答案是「${quiz.answer}」。`}${quiz.explanation}`;
      quizExplain.hidden = false;
      quizExplain.focus();
    });
    quizExplain.addEventListener('click', () => {
      const question = `请讲解这道节气题：${quiz.question}。选项：${quiz.choices.join('、')}。我选了「${quiz.selected}」，正确答案是「${quiz.answer}」。图鉴依据：${quiz.explanation} 请讲讲如何理解这题，给我一个记忆提示。`;
      ask(question, { mode: 'quiz', heading: quiz.question });
    });
    return nextTerm => {
      if (term?.index === nextTerm.index) return;
      pending?.abort();
      pending = null;
      term = nextTerm;
      if (comparison.value === String(term.index)) comparison.value = '';
      for (const option of comparison.options) {
        option.disabled = option.value === String(term.index);
      }
      history = [];
      quiz = null;
      quizCount = 0;
      quizPanel.hidden = true;
      quizStart.textContent = '考考我';
      log.replaceChildren();
      input.value = status.textContent = '';
      input.placeholder = `例如：${term.name}的三候是什么意思？`;
      intro.textContent = `介绍${term.name}`;
      $('#guide-title').textContent = term.name + ' · AI 助教';
      setBusy(false);
    };
  }

  function readGuideInvite() {
    const joined = /^#join=([0-9a-f]{36})$/.exec(location.hash);
    let invite = joined?.[1] || '';
    try {
      if (joined) sessionStorage.setItem('guantian-guide-invite', invite);
      else invite = sessionStorage.getItem('guantian-guide-invite') || '';
    } catch {
      // This page can still use the invite in memory when storage is unavailable.
    }
    if (joined) {
      window.history.replaceState(null, '', '#atlas-guide');
      requestAnimationFrame(() => $('#atlas-guide').scrollIntoView());
    }

    return invite;
  }

  function makeGuideQuiz(term, round) {
    const earlier = getTerm(term.index - 1);
    const later = getTerm(term.index + 1);
    const questions = [
      {
        question: `哪条候语属于${term.name}的传统三候？`,
        answer: term.phenology[(Math.floor(round / 3) + term.index) % 3],
        distractors: [earlier, later].map(item => item.phenology.find(hou => !term.phenology.includes(hou))),
        explanation: `${term.name}的传统三候是${term.phenology.join('、')}。`
      },
      {
        question: `${term.name}的太阳视黄经是多少？`,
        answer: `${term.longitude}°`,
        distractors: [`${earlier.longitude}°`, `${later.longitude}°`],
        explanation: `按图鉴采用的现代定气法，${term.name}对应 ${term.longitude}°，相邻节气相差 15°。`
      },
      {
        question: `${term.name}之后的下一个节气是什么？`,
        answer: later.name,
        distractors: [earlier.name, getTerm(term.index + 2).name],
        explanation: `节气依次是${earlier.name}、${term.name}、${later.name}。`
      }
    ];
    const { question, answer, distractors, explanation } = questions[round % questions.length];
    const choices = [...distractors];
    choices.splice(Math.floor(Math.random() * 3), 0, answer);
    return { question, answer, choices, explanation };
  }

  function initSolar(initialTerm, onTermChange) {
    const dial = window.createGuibiao(select, toggleCalendar);
    let resumeCalendar=false;
    let position = initialTerm;
    let playing = null;
    const milestones = $$('[data-pivot]');
    const ns='http://www.w3.org/2000/svg';
    for(let i=0;i<24;i++){
      const a=getSolarState(i).earthLongitude*Math.PI/180;
      const x=340+185*Math.cos(a),y=270-185*Math.sin(a),lx=340+217*Math.cos(a),ly=270-217*Math.sin(a);
      const stop=document.createElementNS(ns,'g');stop.classList.add('orbit-stop');stop.dataset.index=i;stop.setAttribute('role','button');stop.setAttribute('tabindex','0');stop.setAttribute('aria-label',`查看${getTerm(i).name}`);
      stop.innerHTML=`<circle cx="${x}" cy="${y}" r="3"/><text x="${lx}" y="${ly+4}">${getTerm(i).name}</text>`;
      stop.addEventListener('click',()=>select(i));stop.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();select(i);}});$('#orbit-terms').append(stop);
    }
    function stop(){resumeCalendar=false;cancelAnimationFrame(playing);playing=null;dial.stopYear();$('#solar-play').textContent='▷ 播放一年';$('#solar-play').setAttribute('aria-pressed','false');}
    function showTerm(value,day) {
      stop();
      position = Math.max(0, Math.min(24, value));
      render(day);
    }
    function select(value,day) {
      showTerm(value,day);
      onTermChange(Math.round(position)%24);
    }
    function render(day){
      const index=Math.round(position)%24,term=getTerm(index),s=getSolarState(position),rad=Math.PI/180;
      const a=s.earthLongitude*rad,x=340+185*Math.cos(a),y=270-185*Math.sin(a);
      $('#orbit-earth').setAttribute('transform',`translate(${x} ${y})`);$('#sunlight-line').setAttribute('x2',x);$('#sunlight-line').setAttribute('y2',y);
      $$('.orbit-stop').forEach(item=>{item.classList.toggle('selected',Number(item.dataset.index)===index);item.setAttribute('aria-pressed',String(Number(item.dataset.index)===index));});
      $('#solar-term').textContent=term.name;$('#solar-date').textContent=term.date;
      $('#solar-longitude').innerHTML=`${s.longitude.toFixed(position%1===0?0:1)}<span>°</span>`;
      $('#degree-fill').style.width=`${s.longitude/360*100}%`;
      $('#solar-declination').textContent=Math.abs(s.declination)<.05?'赤道附近':`${s.declination>0?'北纬':'南纬'} ${Math.abs(s.declination).toFixed(1)}°`;
      $('#solar-explanation').textContent=({3:'春分，太阳直射赤道附近。以此为黄经0°的起点，沿黄道每前进15°，就迎来下一个节气。',9:'夏至，太阳直射北回归线附近。北半球大多数地区白昼较长，中原地区正午太阳较高。',15:'秋分，太阳再次直射赤道附近。此后北半球白昼继续缩短，逐渐走向冬季。',21:'冬至，太阳直射南回归线附近。北半球大多数地区白昼较短；之后日照渐长，寒冷却不会立即结束。'})[index]||`当前接近${term.name}。从地球看，太阳沿黄道的视位置约为${s.longitude.toFixed(1)}°。太阳直射纬度随之变化，各地的日照和正午日影也会改变。`;
      $('#solar-progress').value=position;$('#solar-progress').style.setProperty('--progress',`${position/24*100}%`);
      const label=position%1===0?term.name:`${getTerm(Math.floor(position)).name} → ${getTerm(Math.ceil(position)).name}`;
      $('#solar-output').textContent=label;$('#solar-progress').setAttribute('aria-valuetext',label);
      milestones.forEach(button => {
        button.setAttribute('aria-pressed', String(Number(button.dataset.pivot) === index));
      });
      $('#orbit-diagram').dataset.longitude=s.longitude.toFixed(2);
      dial.update(s,position,label,playing!==null,day);
    }
    $('#solar-progress').addEventListener('input',()=>select(Number($('#solar-progress').value)));
    $('#solar-progress').addEventListener('keydown',event=>{const delta={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1};if(event.key in delta||event.key==='Home'||event.key==='End'){event.preventDefault();select(event.key==='Home'?0:event.key==='End'?24:Math.round(position)+delta[event.key]);}});
    milestones.forEach(button => button.addEventListener('click', () => select(Number(button.dataset.pivot))));
    function toggleCalendar(current){
      if(playing!==null){stop();resumeCalendar=true;return}
      const first=resumeCalendar&&current<365?current:1;
      resumeCalendar=false;
      $('#solar-play').textContent='Ⅱ 暂停';
      $('#solar-play').setAttribute('aria-pressed','true');
      const start=performance.now();
      let previous=0;
      function tick(now){
        const day=Math.min(365,first+Math.floor((now-start)/65));
        if(previous!==day){
          previous=day;position=dial.positionFor(day);render(day);
          onTermChange(Math.round(position)%24);
        }
        if(day===365)stop();else playing=requestAnimationFrame(tick);
      }
      playing=requestAnimationFrame(tick);
    }
    $('#solar-play').addEventListener('click', () => {
      if (playing !== null) { stop(); return; }
      resumeCalendar=false;
      $('#solar-play').textContent = 'Ⅱ 暂停';
      $('#solar-play').setAttribute('aria-pressed', 'true');
      let last = performance.now();
      const tick = now => {
        position += Math.min(now - last, 100) / 1000 * .7;
        last = now;
        if (position >= 24) position -= 24;
        render();
        onTermChange(Math.round(position)%24);
        playing = requestAnimationFrame(tick);
      };
      playing = requestAnimationFrame(tick);
    });
    $('#solar a[href="#atlas-term-article"]').addEventListener('click', stop);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
    render();
    return showTerm;
  }
})();
