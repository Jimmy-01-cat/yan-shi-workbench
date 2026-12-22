/* 研师工作台 3.0 - 主应用逻辑 */
(function(){
  'use strict';
  var $ = function(s, root){ return (root||document).querySelector(s); };
  var $$ = function(s, root){ return Array.prototype.slice.call((root||document).querySelectorAll(s)); };
  var main = $('#main');
  var modalMask = $('#modalMask');
  var modal = $('#modal');
  var toastEl = $('#toast');
  var S = window.Store;
  var DL = window.DataLoader;
  var state = S.get();
  var currentTab = 'home';
  var modalOpen = false;
  var dataReady = false;

  /* ---------- 通用工具 ---------- */
  function esc(s){
    return String(s==null?'':s).replace(/[&<>"']/g,function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function today(){
    var d=new Date(), m=String(d.getMonth()+1).padStart(2,'0'), day=String(d.getDate()).padStart(2,'0');
    return d.getFullYear()+'-'+m+'-'+day;
  }
  function dateOffset(n){
    var d=new Date(); d.setDate(d.getDate()+n);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function toast(msg){
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function(){ toastEl.hidden = true; }, 2100);
  }
  function openModal(html){
    modal.innerHTML = html; modalMask.hidden = false; modalOpen = true;
    try{ history.pushState({modal:true},''); }catch(e){}
  }
  function closeModal(){
    var v=document.getElementById('resVideo');
    if(v){ try{ v.pause(); v.removeAttribute('src'); v.load(); }catch(e){} }
    modalOpen = false; modalMask.hidden = true;
    if(modal._onClose){ modal._onClose(); modal._onClose=null; }
  }
  modalMask.addEventListener('click', function(e){ if(e.target===modalMask) closeModal(); });
  document.addEventListener('keydown', function(e){ if(e.key==='Escape' && modalOpen) closeModal(); });
  if(window.addEventListener) window.addEventListener('popstate', function(){ if(modalOpen) closeModal(); });
  S.onError(function(){ toast('存储空间不足，建议到「我的」导出备份'); });

  function examName(){ return state.exam==='kaoyan'?'考研':'教资'; }
  function otherExam(){ return state.exam==='kaoyan'?'jiaozi':'kaoyan'; }
  function daysUntil(dateStr){
    if(!dateStr) return null;
    var target = new Date(dateStr+'T00:00:00'), now = new Date(); now.setHours(0,0,0,0);
    return Math.round((target-now)/86400000);
  }
  function todayLog(){
    var d=state.dailyLog||(state.dailyLog={});
    if(!d[today()]) d[today()]={count:0,correct:0,minutes:0};
    return d[today()];
  }
  function fmtMin(sec){
    sec=Math.max(0,Math.floor(sec||0));
    return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
  }
  function allQuestions(){
    return (window.QUESTION_BANK||[]).concat(window.GITHUB_QUESTION_BANK||[]).concat(state.customQuestions||[]);
  }
  function qById(id){
    var list=allQuestions();
    for(var i=0;i<list.length;i++) if(list[i].id===id) return list[i];
    return null;
  }
  function typeName(t){ return {single:'单选',multiple:'多选',judge:'判断'}[t]||'题目'; }
  function diffName(d){ return ['基础','进阶','难题'][d]||'基础'; }
  function isCorrect(q, sel){
    if(!sel || sel.length!==q.answer.length) return false;
    return q.answer.every(function(i){ return sel.indexOf(i)>=0; });
  }
  function srsDueIds(){
    var srs=state.srs||{}, out=[], now=today();
    for(var id in srs){ if(srs[id] && srs[id].due && srs[id].due<=now) out.push(id); }
    return out;
  }
  function srsDueCount(){
    var n=0, ids=srsDueIds(), exam=state.exam;
    ids.forEach(function(id){ var q=qById(id); if(q && q.exam===exam) n++; });
    return n;
  }
  function srsRate(qid, rating){
    // rating: 0 忘记 / 1 模糊 / 2 掌握 —— 艾宾浩斯递增间隔
    var srs=state.srs||(state.srs={});
    var item=srs[qid]||{ interval:0, reps:0, lapses:0, ease:2.5 };
    if(rating===0){ item.interval=1; item.reps=0; item.lapses++; }
    else if(rating===1){
      var base=[1,2,4,7,15,30][Math.min(item.reps,5)];
      item.interval=Math.max(1,Math.round(base*0.6)); item.reps++;
    } else {
      var seq=[1,2,4,7,15,30,60];
      item.interval=seq[Math.min(item.reps,seq.length-1)]; item.reps++;
      item.ease=Math.min(3,item.ease+0.1);
    }
    item.due=dateOffset(item.interval);
    item.last=today();
    srs[qid]=item;
    S.set('srs',srs); updateBadge();
  }
  function getResource(id){
    var M=DL.manifest();
    for(var i=0;i<M.length;i++) if(M[i].id===id) return M[i];
    return null;
  }
  function updateBadge(){
    var b=$('#reviewBadge'); if(!b) return;
    var n=srsDueCount(); b.textContent=n>99?'99+':n; b.hidden=n===0;
  }

  /* ---------- 路由 ---------- */
  function render(){
    state = S.get();
    applyTheme();
    updateBadge();
    if(!dataReady){
      main.innerHTML='<div class="card"><div class="skeleton" style="height:24px;width:60%;margin-bottom:12px"></div>'+
        '<div class="skeleton" style="height:14px;width:90%;margin-bottom:8px"></div>'+
        '<div class="skeleton" style="height:14px;width:75%"></div></div>'+
        '<div class="grid2"><div class="skeleton" style="height:104px"></div><div class="skeleton" style="height:104px"></div></div>';
      return;
    }
    var fn = { home:renderHome, library:renderLibrary, bank:renderBank, review:renderReview,
               notes:renderNotes, more:renderMore, plan:renderPlan, me:renderMe,
               tools:renderTools, cards:renderCards, videoMgr:showVideoManager }[currentTab];
    (fn||renderHome)();
    $$('.tab').forEach(function(b){ b.classList.toggle('active', b.dataset.tab===currentTab); });
    main.scrollTop = 0;
  }
  $$('.tab').forEach(function(b){
    b.addEventListener('click', function(){ currentTab = b.dataset.tab; render(); });
  });
  function applyTheme(){
    document.documentElement.setAttribute('data-theme', state.settings.theme||'light');
    var btn=$('#btnTheme'); if(btn) btn.textContent = (state.settings.theme==='dark')?'☀':'☾';
  }
  function toggleTheme(){
    state.settings.theme=(state.settings.theme==='dark')?'light':'dark';
    S.set('settings',state.settings); applyTheme();
    toast(state.settings.theme==='dark'?'已切换深色模式':'已切换浅色模式');
  }

  /* ---------- 首页 ---------- */
  var QUOTES=['每一次坚持，都在靠近上岸','今天的努力，是明天的底气','慢慢来，比较快','保持节奏，稳住心态','你只管努力，时间会给答案'];
  function renderHome(){
    var exam = state.exam, days = daysUntil(state.examDates[exam]);
    var log = todayLog(), due = srsDueCount();
    var accuracy = state.stats.total ? Math.round(state.stats.correct/state.stats.total*100) : 0;
    var dailyPct = Math.min(100, Math.round(log.count/Math.max(1,state.settings.dailyGoal)*100));
    var todo = (state.tasks||[]).filter(function(t){return !t.done && t.exam===exam;});
    var html = '';

    html += '<div class="hero">'+
      '<div class="hero-top"><div><h2>'+examName()+'备考 · 每一天都算数</h2><p>坚持就是胜利，今天也要加油！</p></div>'+
      '<span class="hero-badge">'+(days===null?'未设日期':(days>=0?'D-'+days:'已开考'))+'</span></div>'+
      '<div class="countdown">'+
        '<div class="cd-box"><b>'+(days===null?'—':(days>=0?days:'已考'))+'</b><span>距离考试(天)</span></div>'+
        '<div class="cd-box"><b>'+log.count+'</b><span>今日刷题</span></div>'+
        '<div class="cd-box"><b>'+due+'</b><span>待复习</span></div>'+
      '</div>'+
      '<div class="hero-quote"><span>「'+QUOTES[new Date().getDate()%QUOTES.length]+'」</span><span>🔥 连续 '+streakDays()+' 天</span></div>'+
    '</div>';

    if(due>0){
      html += '<button class="btn amber block" id="homeReview" style="margin-bottom:13px">⟳ 今日有 '+due+' 道题待复习 · 立刻开始 ›</button>';
    }

    html += '<div class="section-title"><h3>快捷入口</h3><span class="more" id="switchExam">切换到'+(exam==='kaoyan'?'教资':'考研')+' ›</span></div>';
    html += '<div class="grid2">'+
      '<button class="module m-indigo" data-go="library"><span class="m-ico">▤</span><div><b>资料库</b><small>'+DL.manifest().length+'份 · 全文搜索</small></div></button>'+
      '<button class="module m-violet" data-go="bank"><span class="m-ico">✎</span><div><b>刷题练习</b><small>'+allQuestions().length+'题 · 模考</small></div></button>'+
      '<button class="module m-amber" data-go="review"><span class="m-ico">⟳</span><div><b>间隔复习</b><small>'+due+'题待复习 · 艾宾浩斯</small></div></button>'+
      '<button class="module m-emerald" data-go="cards"><span class="m-ico">▮</span><div><b>背诵卡片</b><small>遮住自测 · 记忆曲线</small></div></button>'+
      '<button class="module m-cyan" data-go="tools"><span class="m-ico">⏱</span><div><b>效率工具</b><small>番茄钟 · 模考计时</small></div></button>'+
      '<button class="module m-rose" data-go="me"><span class="m-ico">◉</span><div><b>成绩与备份</b><small>模考 · 数据导出</small></div></button>'+
      '<button class="module m-cyan" data-go="videoMgr"><span class="m-ico">▶</span><div><b>视频课程</b><small>'+(window.__VIDEO_BUNDLED__?'29节内置':'按需获取 · 离线缓存')+'</small></div></button>'+
    '</div>';

    html += '<div class="section-title"><h3>学习概览</h3></div>';
    html += '<div class="card"><div class="stat-row">'+
      '<div><b>'+accuracy+'%</b><span>总正确率</span></div>'+
      '<div><b>'+state.notes.length+'</b><span>笔记</span></div>'+
      '<div><b>'+state.wrong.length+'</b><span>错题</span></div>'+
      '<div><b>'+Object.keys(state.pomoLog||{}).reduce(function(a,k){return a+(state.pomoLog[k]||0);},0)+'</b><span>番茄数</span></div>'+
      '</div><div class="progress"><i style="width:'+dailyPct+'%"></i></div>'+
      '<div class="muted" style="text-align:center;margin-top:7px">今日目标 '+state.settings.dailyGoal+' 题 · 已完成 '+log.count+' 题（'+dailyPct+'%）</div></div>';

    html += '<div class="section-title"><h3>近 7 日打卡</h3><span class="more" data-go="tools">查看统计 ›</span></div>';
    html += renderHeatmap(7);

    main.innerHTML = html;
    var sw=$('#switchExam');
    if(sw) sw.onclick=function(){
      state.exam=otherExam(); S.set('exam',state.exam);
      bankFilter.exam=state.exam; bankFilter.subject='全部'; bankFilter.year=''; bankFilter.kind=''; bankFilter.difficulty=''; bankFilter.mastery='';
      render(); toast('已切换到'+examName());
    };
    var hr=$('#homeReview'); if(hr) hr.onclick=function(){ currentTab='review'; render(); };
    $$('[data-go]',main).forEach(function(b){ b.onclick=function(){ currentTab=b.dataset.go; render(); }; });
  }
  function streakDays(){
    var d=new Date(), n=0, log=state.dailyLog||{};
    for(var i=0;i<400;i++){
      var key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
      if((log[key]&&log[key].count>0)||(state.pomoLog&&state.pomoLog[key]>0)){ n++; d.setDate(d.getDate()-1); }
      else if(i===0){ d.setDate(d.getDate()-1); }
      else break;
    }
    return n;
  }
  function renderHeatmap(days){
    var log=state.dailyLog||{}, pomo=state.pomoLog||{}, out='<div class="card"><div class="heatmap">';
    for(var i=days-1;i>=0;i--){
      var d=new Date(); d.setDate(d.getDate()-i);
      var key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
      var c=(log[key]&&log[key].count)||0, p=pomo[key]||0;
      var lv=c>=30?3:(c>=10?2:(c>0||p>0?1:0));
      out+='<div class="heat-cell '+(lv?'l'+lv:'')+(i===0?' today':'')+'" title="'+key+'：'+c+'题 / '+p+'番茄">'+(d.getMonth()+1)+'/'+d.getDate()+'</div>';
    }
    return out+'</div><div class="heat-legend">少 <i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i> 多</div></div>';
  }

  /* ---------- 题库（筛选升级 + 速刷 + 整卷模考） ---------- */
  var bankFilter = { exam:null, subject:'全部', type:'全部', year:'', kind:'', difficulty:'', mastery:'', onlyWrong:false, onlyFav:false, keyword:'' };
  var quiz = state.quizProgress || null;
  var paper = null; // 整卷模考状态

  function masteryOf(qid){
    var it=(state.srs||{})[qid];
    if(!it) return 'new';
    if(it.due && it.due<=today() && it.lapses>0) return 'weak';
    if(it.reps>=3) return 'mastered';
    if(it.lapses>0) return 'weak';
    return 'learning';
  }
  function filteredQuestions(){
    bankFilter.exam = bankFilter.exam || state.exam;
    var k=(bankFilter.keyword||'').toLowerCase();
    return allQuestions().filter(function(q){
      if(q.exam!==bankFilter.exam) return false;
      if(bankFilter.subject!=='全部' && q.subject!==bankFilter.subject) return false;
      if(bankFilter.type!=='全部' && q.type!==bankFilter.type) return false;
      if(bankFilter.year && q.year!==bankFilter.year) return false;
      if(bankFilter.kind && q.kind!==bankFilter.kind) return false;
      if(bankFilter.difficulty!=='' && String(q.difficulty||0)!==bankFilter.difficulty) return false;
      if(bankFilter.mastery && masteryOf(q.id)!==bankFilter.mastery) return false;
      if(bankFilter.onlyWrong && state.wrong.indexOf(q.id)<0) return false;
      if(bankFilter.onlyFav && state.favorites.indexOf(q.id)<0) return false;
      if(k && (q.q+(q.explain||'')).toLowerCase().indexOf(k)<0) return false;
      return true;
    });
  }
  function saveQuiz(){ state.quizProgress=quiz; S.save(); }
  function renderBank(){
    if(paper){ renderPaper(); return; }
    if(quiz){ renderQuiz(); return; }
    var exam = bankFilter.exam || state.exam, cfg = window.EXAM_CONFIG[exam];
    var list = filteredQuestions();
    var years=[]; allQuestions().forEach(function(q){ if(q.exam===exam && q.year && years.indexOf(q.year)<0) years.push(q.year); });
    years.sort().reverse();
    var html = '';
    html += '<div class="seg" id="bankSeg">'+
      '<button data-exam="kaoyan" class="'+(exam==='kaoyan'?'active':'')+'">考研 408</button>'+
      '<button data-exam="jiaozi" class="'+(exam==='jiaozi'?'active':'')+'">教资计算机</button></div>';
    html += '<div class="card">'+
      '<input id="bankSearch" type="search" placeholder="搜题干、知识点、解析…" value="'+esc(bankFilter.keyword)+'" style="margin-bottom:10px">'+
      '<div class="row" style="margin-bottom:8px"><b>多维筛选</b><span class="muted">命中 '+list.length+' 题</span></div>'+
      '<div><span class="chip'+(bankFilter.subject==='全部'?'':' gray')+'" data-subject="全部">全部科目</span>'+
      cfg.subjects.map(function(s){ return '<span class="chip'+(bankFilter.subject===s?'':' gray')+'" data-subject="'+esc(s)+'">'+esc(s)+'</span>'; }).join('')+'</div>'+
      '<div class="field" style="margin:6px 0 8px"><label>真题年份 / 类型</label><div class="row" style="gap:8px">'+
      '<select id="fYear" style="flex:1"><option value="">全部年份</option>'+years.map(function(y){return '<option value="'+y+'" '+(bankFilter.year===y?'selected':'')+'>'+y+' 年</option>';}).join('')+'</select>'+
      '<select id="fKind" style="flex:1"><option value="">真题+练习</option><option value="真题" '+(bankFilter.kind==='真题'?'selected':'')+'>仅统考真题</option><option value="练习" '+(bankFilter.kind==='练习'?'selected':'')+'>仅章节练习</option></select>'+
      '</div></div>'+
      '<div><span class="chip'+(bankFilter.type==='全部'?'':' gray')+'" data-type="全部">全部题型</span>'+
      ['single','multiple','judge'].map(function(t){ return '<span class="chip'+(bankFilter.type===t?'':' gray')+'" data-type="'+t+'">'+typeName(t)+'</span>'; }).join('')+
      '</div>'+
      '<div><span class="chip'+(bankFilter.difficulty===''?'':' gray')+'" data-diff="">全部难度</span>'+
      [0,1,2].map(function(d){return '<span class="chip'+(bankFilter.difficulty===String(d)?'':' gray')+'" data-diff="'+d+'">'+diffName(d)+'</span>';}).join('')+'</div>'+
      '<div><span class="chip'+(bankFilter.mastery===''?'':' gray')+'" data-mastery="">全部掌握度</span>'+
      [['new','未学'],['learning','学习中'],['weak','薄弱'],['mastered','已掌握']].map(function(p){return '<span class="chip'+(bankFilter.mastery===p[0]?'':' gray')+'" data-mastery="'+p[0]+'">'+p[1]+'</span>';}).join('')+'</div>'+
      '<div><span class="chip'+(bankFilter.onlyWrong?'':' gray')+'" id="fWrong">错题本 ('+state.wrong.length+')</span>'+
      '<span class="chip'+(bankFilter.onlyFav?'':' gray')+'" id="fFav">收藏 ('+state.favorites.length+')</span>'+
      '<span class="chip gray" id="fImport">导入题目</span></div>'+
    '</div>';
    html += '<div class="btn-row" style="margin-bottom:12px">'+
      '<button class="btn" id="startQuiz" '+(list.length?'':'disabled')+'>速刷练习（'+list.length+'）</button>'+
      '<button class="btn amber" id="startPaper">整卷模考</button></div>';
    if(state.quizProgress && state.quizProgress.list && state.quizProgress.list.length){
      html += '<button class="btn ghost block" id="resumeQuiz" style="margin-bottom:10px">▶ 继续上次练习（第 '+(state.quizProgress.idx+1)+'/'+state.quizProgress.list.length+' 题）</button>';
    }
    if((state.examPapers||[]).length){
      var last=state.examPapers[0];
      html += '<div class="card"><div class="row"><div><b>最近模考 · '+esc(last.subject||'综合卷')+'</b><div class="muted">'+esc(last.date)+' · '+last.total+'题</div></div>'+
        '<div><b style="color:var(--primary);font-size:20px">'+last.score+'</b><span class="muted"> / '+last.total+'</span></div></div></div>';
    }
    // 判断题补齐：把单选里「正确/错误」及「判断」字样的题自动映射为判断题并缓存
    if(!state.judgeNormalized){
      var jn=0;
      allQuestions().forEach(function(q){
        if((q.q||'').indexOf('判断题')>=0 || (q.options&&q.options.length===2&&(q.options[0]==='正确'||q.options[0]==='对'||q.options[0]==='A.正确'))){
          if(q.type!=='judge'){ q.type='judge'; jn++; }
        }
      });
      if(jn){ state.customQuestions=(state.customQuestions||[]).concat([]); }
      state.judgeNormalized=true; S.set('judgeNormalized',true);
    }
    html += '<div style="height:4px"></div>';
    if(list.length){
      list.slice(0,40).forEach(function(q){
        var isWrong=state.wrong.indexOf(q.id)>=0, isFav=state.favorites.indexOf(q.id)>=0, m=masteryOf(q.id);
        html += '<div class="list-item"><div class="li-ico">✎</div><div class="li-main"><b>'+esc(q.q.slice(0,48))+(q.q.length>48?'…':'')+'</b><small>'+
          esc(q.subject)+' · '+(q.year?q.year+'真题':'练习')+' · '+typeName(q.type)+' · '+diffName(q.difficulty)+
          (m==='mastered'?' · ✓已掌握':(m==='weak'?' · ⚠薄弱':''))+'</small></div>'+
          (q.custom?'<button class="del-q" data-delq="'+esc(q.id)+'">×</button>':'')+
          '<button class="fav-btn" data-id="'+esc(q.id)+'">'+(isFav?'★':'☆')+'</button></div>';
      });
      if(list.length>40) html += '<p class="muted" style="text-align:center;padding:10px">仅显示前 40 条，可继续筛选</p>';
    } else html += '<div class="empty"><div class="e-ico">✎</div>该筛选下暂无题目</div>';
    main.innerHTML = html;
    var searchInput=$('#bankSearch'), timer=null;
    searchInput.oninput=function(){
      var v=this.value.trim(); clearTimeout(timer);
      timer=setTimeout(function(){ bankFilter.keyword=v; renderBank(); var el=$('#bankSearch'); if(el){el.focus();el.setSelectionRange(v.length,v.length);} },260);
    };
    $$('#bankSeg button').forEach(function(b){ b.onclick=function(){ bankFilter.exam=b.dataset.exam; bankFilter.subject='全部'; bankFilter.year=''; bankFilter.kind=''; bankFilter.keyword=''; quiz=null; render(); }; });
    $$('[data-subject]',main).forEach(function(b){ b.onclick=function(){ bankFilter.subject=b.dataset.subject; render(); }; });
    $$('[data-type]',main).forEach(function(b){ b.onclick=function(){ bankFilter.type=b.dataset.type; render(); }; });
    $$('[data-diff]',main).forEach(function(b){ b.onclick=function(){ bankFilter.difficulty=b.dataset.diff; render(); }; });
    $$('[data-mastery]',main).forEach(function(b){ b.onclick=function(){ bankFilter.mastery=b.dataset.mastery; render(); }; });
    $('#fYear').onchange=function(){ bankFilter.year=this.value; render(); };
    $('#fKind').onchange=function(){ bankFilter.kind=this.value; render(); };
    $('#fWrong').onclick=function(){ bankFilter.onlyWrong=!bankFilter.onlyWrong; render(); };
    $('#fFav').onclick=function(){ bankFilter.onlyFav=!bankFilter.onlyFav; render(); };
    $('#fImport').onclick=function(){ showImportQuestions(exam,cfg.subjects); };
    $$('[data-delq]',main).forEach(function(b){ b.onclick=function(){
      if(!confirm('删除这道导入的题目？')) return;
      state.customQuestions=state.customQuestions.filter(function(q){return q.id!==b.dataset.delq;});
      S.set('customQuestions',state.customQuestions); render(); toast('已删除');
    }; });
    $('#startQuiz').onclick=function(){
      if(!list.length) return;
      quiz={ list:list.slice(), idx:0, answers:{}, submitted:false, mode:'practice' }; saveQuiz(); render();
    };
    var res=$('#resumeQuiz'); if(res) res.onclick=function(){ quiz=state.quizProgress; render(); };
    $('#startPaper').onclick=showPaperSetup;
    $$('.fav-btn',main).forEach(function(b){ b.onclick=function(){
      var id=b.dataset.id,i=state.favorites.indexOf(id);
      if(i>=0){state.favorites.splice(i,1);toast('已取消收藏');}else{state.favorites.push(id);toast('已收藏');}
      S.set('favorites',state.favorites); render();
    }; });
  }

  /* 练习答题（含掌握度自评接入 SRS） */
  function renderQuiz(){
    var q=quiz.list[quiz.idx];
    if(!q){ quiz=null; render(); return; }
    var selected=quiz.answers[q.id]||[];
    var html='<div class="row" style="margin-bottom:12px"><button id="quizBack" class="btn ghost sm">← 退出</button>'+
      '<span class="muted">第 '+(quiz.idx+1)+' / '+quiz.list.length+' 题</span></div>';
    html+='<div class="progress" style="margin:0 0 14px"><i style="width:'+Math.round((quiz.idx+1)/quiz.list.length*100)+'%"></i></div>';
    html+='<div class="card"><div class="row" style="margin-bottom:10px"><div>'+
      '<span class="tag '+q.exam+'">'+esc(q.subject)+'</span> <span class="chip gray">'+typeName(q.type)+'</span>'+
      (q.year?' <span class="chip gray">'+q.year+'真题</span>':'')+' <span class="chip gray">'+diffName(q.difficulty)+'</span></div>'+
      '<button class="fav-btn" data-id="'+esc(q.id)+'">'+(state.favorites.indexOf(q.id)>=0?'★':'☆')+'</button></div>';
    html+='<div class="quiz-q">'+esc(q.q)+'</div>';
    var letters=['A','B','C','D','E','F'];
    q.options.forEach(function(o,i){
      var cls='option';
      if(quiz.submitted){ var c=q.answer.indexOf(i)>=0, p=selected.indexOf(i)>=0; if(c) cls+=' correct'; else if(p) cls+=' wrong'; }
      else if(selected.indexOf(i)>=0) cls+=' selected';
      html+='<div class="'+cls+'" data-opt="'+i+'"><span class="opt-key">'+letters[i]+'</span><span>'+esc(o)+'</span></div>';
    });
    if(quiz.submitted){
      var ok=isCorrect(q,selected);
      html+='<div class="explain"><b>'+(ok?'✓ 回答正确':'✗ 回答错误')+'</b><br>正确答案：'+q.answer.map(function(i){return letters[i];}).join('')+'<br><br>'+esc(q.explain)+'</div>';
      html+='<div style="margin-top:12px"><div class="muted" style="margin-bottom:7px">掌握程度（自动安排下次复习）</div>'+
        '<div class="btn-row"><button class="btn sm danger" data-rate="0">忘记 · 明天</button>'+
        '<button class="btn sm amber" data-rate="1">模糊 · 短期</button>'+
        '<button class="btn sm emerald" data-rate="2">掌握 · 拉长</button></div></div>';
    }
    html+='</div>';
    if(!quiz.submitted) html+='<button class="btn block" id="submitAnswer" '+(selected.length?'':'disabled')+'>提交答案</button>';
    else html+='<div class="btn-row">'+
      (quiz.idx>0?'<button class="btn ghost" id="prevQuestion">← 上一题</button>':'')+
      (quiz.idx<quiz.list.length-1?'<button class="btn" id="nextQuestion">下一题 ›</button>':'<button class="btn emerald" id="finishQuiz">完成练习 🎉</button>')+'</div>';
    main.innerHTML=html;
    $$('[data-opt]',main).forEach(function(el){ el.onclick=function(){
      if(quiz.submitted) return;
      var i=parseInt(el.dataset.opt,10), arr=quiz.answers[q.id]||[];
      if(q.type==='single'||q.type==='judge') arr=[i];
      else { var p=arr.indexOf(i); if(p>=0) arr.splice(p,1); else arr.push(i); }
      quiz.answers[q.id]=arr;
      $$('[data-opt]',main).forEach(function(n){ n.classList.toggle('selected',arr.indexOf(parseInt(n.dataset.opt,10))>=0); });
      var sub=$('#submitAnswer'); if(sub) sub.disabled=!arr.length; saveQuiz();
    }; });
    var fav=$('.fav-btn',main); if(fav) fav.onclick=function(){
      var i=state.favorites.indexOf(q.id);
      if(i>=0){state.favorites.splice(i,1);toast('已取消收藏');}else{state.favorites.push(q.id);toast('已收藏');}
      S.set('favorites',state.favorites); fav.textContent=(i>=0?'☆':'★');
    };
    $('#quizBack').onclick=function(){ saveQuiz(); toast('进度已保存，可随时继续'); currentTab='bank'; render(); };
    var sub=$('#submitAnswer');
    if(sub) sub.onclick=function(){
      var q2=quiz.list[quiz.idx], sel=quiz.answers[q2.id]||[];
      quiz.submitted=true;
      var ok=isCorrect(q2,sel);
      state.stats.total++; if(ok) state.stats.correct++;
      var lg=todayLog(); lg.count++; if(ok) lg.correct++;
      var wi=state.wrong.indexOf(q2.id);
      if(!ok && wi<0) state.wrong.push(q2.id);
      if(ok && wi>=0) state.wrong.splice(wi,1);
      S.set('stats',state.stats); S.set('wrong',state.wrong); S.set('dailyLog',state.dailyLog);
      if(ok) srsRate(q2.id,2); else srsRate(q2.id,0);
      saveQuiz(); renderQuiz();
    };
    $$('[data-rate]',main).forEach(function(b){ b.onclick=function(){
      srsRate(q.id,parseInt(b.dataset.rate,10)); toast('已安排下次复习'); renderQuiz();
    }; });
    var prev=$('#prevQuestion'); if(prev) prev.onclick=function(){ quiz.idx--; quiz.submitted=!(quiz.answers[quiz.list[quiz.idx].id]&&quiz.submitted); quiz.submitted=false; saveQuiz(); renderQuiz(); };
    var nx=$('#nextQuestion'); if(nx) nx.onclick=function(){ quiz.idx++; quiz.submitted=false; saveQuiz(); renderQuiz(); };
    var fin=$('#finishQuiz'); if(fin) fin.onclick=function(){
      var total=quiz.list.length, correct=0;
      quiz.list.forEach(function(q2){ if(isCorrect(q2,quiz.answers[q2.id]||[])) correct++; });
      quiz=null; state.quizProgress=null; S.save(); render();
      openModal('<h3>练习完成 🎉</h3><div class="big-num">'+correct+' / '+total+'</div>'+
        '<p class="muted" style="text-align:center">正确率 '+Math.round(correct/total*100)+'%，已按掌握程度自动排入复习计划。</p>'+
        '<button class="btn block" id="modalOk" style="margin-top:14px">好的</button>');
      $('#modalOk').onclick=closeModal;
    };
  }

  /* ---------- P0-3 整卷模考 ---------- */
  function showPaperSetup(){
    var exam=bankFilter.exam||state.exam, pool=allQuestions().filter(function(q){return q.exam===exam;});
    var subs=['综合混卷'].concat(window.EXAM_CONFIG[exam].subjects);
    openModal('<h3>整卷模考 <span class="close" id="mClose">×</span></h3>'+
      '<p class="muted" style="margin:-6px 0 12px">按真实考场体验：倒计时、答题卡、标记疑题、交卷评分，成绩自动记录。</p>'+
      '<div class="field"><label>试卷范围</label><select id="pSubj">'+subs.map(function(s){return '<option>'+esc(s)+'</option>';}).join('')+'</select></div>'+
      '<div class="field"><label>题量</label><select id="pCount"><option value="20">20 题 · 速测 30 分钟</option><option value="40" selected>40 题 · 模拟 60 分钟</option><option value="60">60 题 · 强化 90 分钟</option></select></div>'+
      '<div class="field"><label>限时</label><select id="pMin"><option value="30">30 分钟</option><option value="60" selected>60 分钟</option><option value="90">90 分钟</option><option value="180">180 分钟（全真）</option></select></div>'+
      '<button class="btn block" id="pStart">开始模考（'+pool.length+' 题可用）</button>');
    $('#mClose').onclick=closeModal;
    $('#pStart').onclick=function(){
      var subj=$('#pSubj').value, count=parseInt($('#pCount').value,10), mins=parseInt($('#pMin').value,10);
      var list=allQuestions().filter(function(q){
        return q.exam===exam && (subj==='综合混卷'||q.subject===subj);
      }).slice();
      // 洗牌后取 count 题
      for(var i=list.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=list[i]; list[i]=list[j]; list[j]=t; }
      if(list.length<5){ toast('该范围题量不足，请选择综合混卷'); return; }
      paper={ exam:exam, subject:subj, list:list.slice(0,count), idx:0, answers:{}, flags:{}, remain:mins*60, timer:null, submitted:false };
      closeModal(); render();
      startPaperTimer();
    };
  }
  function startPaperTimer(){
    clearInterval(paper.timer);
    paper.timer=setInterval(function(){
      paper.remain--;
      var el=$('#paperClock'); if(el) el.textContent=fmtMin(paper.remain);
      if(paper.remain<=0){ clearInterval(paper.timer); toast('⏰ 考试时间到，自动交卷'); submitPaper(); }
    },1000);
  }
  function renderPaper(){
    var q=paper.list[paper.idx];
    if(!q){ submitPaper(); return; }
    var selected=paper.answers[q.id]||[];
    var letters=['A','B','C','D','E','F'];
    var answered=Object.keys(paper.answers).filter(function(k){return paper.answers[k]&&paper.answers[k].length;}).length;
    var html='<div class="card" style="padding:12px 14px"><div class="row">'+
      '<div><b>模考 · '+esc(paper.subject)+'</b><div class="muted">已答 '+answered+' / '+paper.list.length+' 题</div></div>'+
      '<div style="text-align:right"><b id="paperClock" style="font-size:22px;color:'+(paper.remain<300?'var(--red)':'var(--primary)')+'">'+fmtMin(paper.remain)+'</b>'+
      '<div class="muted">剩余时间</div></div></div></div>';
    html+='<div class="card"><div class="row" style="margin-bottom:10px"><div><span class="tag '+q.exam+'">'+esc(q.subject)+'</span> '+
      '<span class="chip gray">第 '+(paper.idx+1)+' 题</span></div>'+
      '<button class="chip '+(paper.flags[q.id]?'on':'gray')+'" id="flagQ">⚑ '+(paper.flags[q.id]?'已标记':'标记疑题')+'</button></div>'+
      '<div class="quiz-q">'+esc(q.q)+'</div>';
    q.options.forEach(function(o,i){
      html+='<div class="option '+(selected.indexOf(i)>=0?'selected':'')+'" data-opt="'+i+'"><span class="opt-key">'+letters[i]+'</span><span>'+esc(o)+'</span></div>';
    });
    html+='</div>';
    html+='<div class="card"><div class="row"><b>答题卡</b><button class="btn sm ghost" id="submitPaper">交卷评分</button></div>'+
      '<div class="answer-sheet">'+paper.list.map(function(item,i){
        var ans=paper.answers[item.id]&&paper.answers[item.id].length;
        return '<div class="as-cell '+(ans?'answered':'')+(i===paper.idx?' current':'')+(paper.flags[item.id]?' flagged':'')+'" data-jump="'+i+'">'+(i+1)+'</div>';
      }).join('')+'</div></div>';
    html+='<div class="btn-row"><button class="btn ghost" id="pPrev" '+(paper.idx===0?'disabled':'')+'>← 上一题</button>'+
      (paper.idx<paper.list.length-1?'<button class="btn" id="pNext">下一题 ›</button>':'<button class="btn emerald" id="pSubmitEnd">交卷评分</button>')+'</div>';
    main.innerHTML=html;
    $$('[data-opt]',main).forEach(function(el){ el.onclick=function(){
      var i=parseInt(el.dataset.opt,10), arr=paper.answers[q.id]||[];
      if(q.type==='single'||q.type==='judge') arr=[i];
      else { var p=arr.indexOf(i); if(p>=0) arr.splice(p,1); else arr.push(i); }
      paper.answers[q.id]=arr; renderPaper();
    }; });
    $$('[data-jump]',main).forEach(function(el){ el.onclick=function(){ paper.idx=parseInt(el.dataset.jump,10); renderPaper(); }; });
    $('#flagQ').onclick=function(){ paper.flags[q.id]=!paper.flags[q.id]; renderPaper(); };
    $('#submitPaper').onclick=$('#pSubmitEnd').onclick=function(){ if(confirm('确定交卷？')) submitPaper(); };
    var prev=$('#pPrev'); if(prev) prev.onclick=function(){ paper.idx--; renderPaper(); };
    var nx=$('#pNext'); if(nx) nx.onclick=function(){ paper.idx++; renderPaper(); };
  }
  function submitPaper(){
    clearInterval(paper.timer); paper.submitted=true;
    var correct=0, details=[];
    paper.list.forEach(function(q){
      var sel=paper.answers[q.id]||[], ok=isCorrect(q,sel);
      if(ok) correct++; else if(state.wrong.indexOf(q.id)<0) state.wrong.push(q.id);
      if(ok && state.wrong.indexOf(q.id)>=0) state.wrong.splice(state.wrong.indexOf(q.id),1);
      srsRate(q.id,ok?2:0);
      details.push({id:q.id,ok:ok,sel:sel});
    });
    state.stats.total+=paper.list.length; state.stats.correct+=correct;
    var lg=todayLog(); lg.count+=paper.list.length; lg.correct+=correct;
    var rec={ date:today(), exam:paper.exam, subject:paper.subject, total:paper.list.length, score:correct,
              minutes:Math.round((paper.remain?0:0)), details:details };
    state.examPapers=state.examPapers||[]; state.examPapers.unshift(rec);
    S.set('stats',state.stats); S.set('wrong',state.wrong); S.set('dailyLog',state.dailyLog); S.set('examPapers',state.examPapers);
    paper=null; render();
    openModal('<h3>模考成绩单 <span class="close" id="mClose">×</span></h3>'+
      '<div class="big-num">'+correct+' / '+rec.total+'</div>'+
      '<p class="muted" style="text-align:center">得分率 '+Math.round(correct/rec.total*100)+'% · 错题已加入错题本并排入复习</p>'+
      '<div class="btn-row" style="margin-top:14px"><button class="btn ghost" id="pReviewWrong">查看错题</button><button class="btn" id="pOk">完成</button></div>');
    $('#mClose').onclick=$('#pOk').onclick=closeModal;
    $('#pReviewWrong').onclick=function(){
      closeModal(); bankFilter.exam=rec.exam; bankFilter.subject='全部'; bankFilter.year=''; bankFilter.kind='';
      bankFilter.difficulty=''; bankFilter.mastery=''; bankFilter.onlyWrong=true; bankFilter.onlyFav=false;
      currentTab='bank'; render();
    };
  }

  /* ---------- P1-6 间隔重复复习引擎 ---------- */
  var reviewQueue = null, reviewIdx = 0, reviewSub = false;
  function renderReview(){
    if(reviewQueue){ renderReviewCard(); return; }
    var dueIds=srsDueIds().filter(function(id){var q=qById(id);return q&&q.exam===state.exam;});
    var srs=state.srs||{}, all=Object.keys(srs).filter(function(id){var q=qById(id);return q&&q.exam===state.exam;});
    var mastered=all.filter(function(id){return srs[id].reps>=3;}).length;
    var weak=all.filter(function(id){return srs[id].lapses>0;}).length;
    var html='<div class="hero" style="margin-bottom:14px"><div class="hero-top"><div><h2>⟳ 间隔重复复习</h2><p>按艾宾浩斯遗忘曲线，在快忘记时推给你</p></div>'+
      '<span class="hero-badge">今日 '+dueIds.length+' 题</span></div>'+
      '<div class="countdown"><div class="cd-box"><b>'+dueIds.length+'</b><span>待复习</span></div>'+
      '<div class="cd-box"><b>'+mastered+'</b><span>已掌握</span></div>'+
      '<div class="cd-box"><b>'+weak+'</b><span>曾答错</span></div></div></div>';
    html+='<div class="card"><div class="section-title nodeco" style="margin:0 0 8px"><h3>科目薄弱分布</h3></div>';
    var bySub={}; all.forEach(function(id){ var q=qById(id); var s=bySub[q.subject]||(bySub[q.subject]={total:0,weak:0}); s.total++; if(srs[id].lapses>0) s.weak++; });
    var subs=Object.keys(bySub);
    if(subs.length){
      subs.forEach(function(s){
        var pct=Math.round(bySub[s].weak/bySub[s].total*100);
        html+='<div style="margin-bottom:10px"><div class="row" style="font-size:12.5px"><span>'+esc(s)+'</span><span class="muted">'+bySub[s].total+'题 · 错'+pct+'%</span></div>'+
          '<div class="progress" style="margin-top:5px;height:6px"><i style="width:'+pct+'%;background:'+(pct>40?'var(--red)':'var(--grad)')+'"></i></div></div>';
      });
    } else html+='<p class="muted" style="margin:0">去刷题并自评掌握程度后，这里会生成你的记忆曲线和薄弱点。</p>';
    html+='</div>';
    html+='<button class="btn block" id="startReview" '+(dueIds.length?'':'disabled')+'>'+(dueIds.length?'开始今日复习（'+dueIds.length+' 题）':'今日复习已清空 ✓')+'</button>';
    html+='<button class="btn ghost block" id="goCards" style="margin-top:10px">▮ 背诵卡片模式 ›</button>'+
      '<button class="btn ghost block" id="goVideoMgr" style="margin-top:10px">▶ 视频按需获取 · 离线缓存 ›</button>';
    main.innerHTML=html;
    var sr=$('#startReview'); if(sr) sr.onclick=function(){ reviewQueue=dueIds.slice(); reviewIdx=0; reviewSub=false; render(); };
    $('#goCards').onclick=function(){ currentTab='cards'; render(); };
    $('#goVideoMgr').onclick=function(){ currentTab='videoMgr'; render(); };
  }
  function renderReviewCard(){
    if(reviewIdx>=reviewQueue.length){
      var done=reviewQueue.length; reviewQueue=null; render();
      openModal('<h3>今日复习完成 🎉</h3><div class="big-num">'+done+' 题</div><p class="muted" style="text-align:center">记忆已巩固，下次复习将按间隔自动排期。</p><button class="btn block" id="modalOk" style="margin-top:12px">好的</button>');
      $('#modalOk').onclick=closeModal; return;
    }
    var q=qById(reviewQueue[reviewIdx]);
    if(!q){ reviewIdx++; renderReviewCard(); return; }
    var letters=['A','B','C','D','E','F'], srs=(state.srs||{})[q.id]||{};
    var html='<div class="row" style="margin-bottom:10px"><button class="btn ghost sm" id="revExit">← 退出</button>'+
      '<span class="muted">'+ (reviewIdx+1)+' / '+reviewQueue.length+'</span></div>'+
      '<div class="progress" style="margin:0 0 12px"><i style="width:'+Math.round(reviewIdx/reviewQueue.length*100)+'%"></i></div>'+
      '<div class="card"><div class="row" style="margin-bottom:8px"><div><span class="tag '+q.exam+'">'+esc(q.subject)+'</span> <span class="chip gray">曾复习 '+(srs.reps||0)+' 次</span></div></div>'+
      '<div class="quiz-q">'+esc(q.q)+'</div>';
    q.options.forEach(function(o,i){ html+='<div class="option" data-opt="'+i+'"><span class="opt-key">'+letters[i]+'</span><span>'+esc(o)+'</span></div>'; });
    html+='</div>';
    if(!reviewSub) html+='<button class="btn block" id="revShow">显示答案</button>';
    else {
      html+='<div class="explain"><b>正确答案：'+q.answer.map(function(i){return letters[i];}).join('')+'</b><br><br>'+esc(q.explain)+'</div>'+
        '<div class="muted" style="margin:14px 0 7px">这道题记得怎么样？</div>'+
        '<div class="btn-row"><button class="btn sm danger" data-rate="0">忘记</button>'+
        '<button class="btn sm amber" data-rate="1">模糊</button>'+
        '<button class="btn sm emerald" data-rate="2">掌握</button></div>';
    }
    main.innerHTML=html;
    $('#revExit').onclick=function(){ reviewQueue=null; render(); toast('已暂停，进度保留在排期中'); };
    $$('[data-opt]',main).forEach(function(el){ el.onclick=function(){ el.classList.toggle('selected'); }; });
    $('#revShow').onclick=function(){ reviewSub=true; renderReviewCard(); };
    $$('[data-rate]',main).forEach(function(b){ b.onclick=function(){
      srsRate(q.id,parseInt(b.dataset.rate,10)); reviewIdx++; reviewSub=false; renderReviewCard();
    }; });
  }

  /* ---------- P0-4 全站统一搜索 ---------- */
  function showGlobalSearch(){
    openModal('<h3>全站搜索 <span class="close" id="mClose">×</span></h3>'+
      '<input type="search" id="gQuery" placeholder="搜资料正文、题干、笔记、任务…" autocomplete="off">'+
      '<div id="gResults" style="margin-top:12px"><p class="muted">支持同时检索 290 份资料正文与 2845 道题，完全离线。</p></div>');
    $('#mClose').onclick=closeModal;
    var input=$('#gQuery'), timer=null, token=0;
    setTimeout(function(){ input.focus(); },100);
    function hl(text,k){
      var e=esc(text), re=new RegExp('('+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi');
      return e.replace(re,'<mark>$1</mark>');
    }
    input.oninput=function(){
      var k=this.value.trim(); clearTimeout(timer);
      if(k.length<2){ $('#gResults').innerHTML='<p class="muted">请输入至少 2 个字</p>'; return; }
      var st=++token;
      $('#gResults').innerHTML='<p class="muted">正在离线检索…</p>';
      timer=setTimeout(function(){
        Promise.all([DL.chunks(),DL.questions()]).then(function(args){
          if(st!==token) return;
          var chunks=args[0], qs=args[1], low=k.toLowerCase(), out=[];
          // 1) 资料名命中
          DL.manifest().forEach(function(r){
            if((r.name+' '+r.subject+' '+r.category).toLowerCase().indexOf(low)>=0 && out.length<60)
              out.push({type:'资料',title:r.name,sub:r.subject+' · '+r.category,snippet:'',res:r.id});
          });
          // 2) 资料正文分块命中（最多 12 条）
          var textHits=0;
          for(var id in chunks){
            var arr=chunks[id], hit=null;
            for(var i=0;i<arr.length;i++){ if(arr[i].toLowerCase().indexOf(low)>=0){ hit=arr[i].replace(/\s+/g,' '); break; } }
            if(hit){
              var r=getResource(id);
              if(r && textHits<12){ out.push({type:'正文',title:r.name,sub:r.subject+' · '+r.category,snippet:hit,res:id}); textHits++; }
            }
          }
          // 3) 题干命中（最多 15 条）
          var qh=0;
          qs.forEach(function(q){
            if(qh>=15) return;
            if(q.q.toLowerCase().indexOf(low)>=0 || (q.explain||'').toLowerCase().indexOf(low)>=0){
              out.push({type:'题目',title:q.q.slice(0,80),sub:q.subject+' · '+(q.year||'练习'),qid:q.id}); qh++;
            }
          });
          // 4) 笔记 & 任务
          state.notes.forEach(function(n){
            if((n.title+n.content).toLowerCase().indexOf(low)>=0)
              out.push({type:'笔记',title:n.title,sub:n.content.slice(0,60).replace(/\s+/g,' '),note:n.id});
          });
          (state.tasks||[]).forEach(function(t){
            if(t.text.toLowerCase().indexOf(low)>=0) out.push({type:'任务',title:t.text,sub:'学习计划',task:1});
          });
          var box=$('#gResults'); if(!box||st!==token) return;
          if(!out.length){ box.innerHTML='<div class="empty"><div class="e-ico">⌕</div>没有找到相关内容</div>'; return; }
          box.innerHTML='<div class="muted" style="margin-bottom:8px">找到 '+out.length+' 条结果</div>'+out.map(function(o){
            return '<div class="search-hit" data-type="'+o.type+'" '+(o.res?'data-res="'+esc(o.res)+'"':'')+
              (o.qid?'data-qid="'+esc(o.qid)+'"':'')+(o.note?'data-note="'+esc(o.note)+'"':'')+'>'+
              '<div class="row"><b>'+hl(o.title,k)+'</b><span class="tag '+(o.type==='题目'?'kaoyan':(o.type==='正文'?'jiaozi':'done'))+'">'+o.type+'</span></div>'+
              '<small>'+esc(o.sub)+'</small>'+(o.snippet?'<div class="snippet">'+hl(o.snippet,k)+'</div>':'')+'</div>';
          }).join('');
          $$('.search-hit',box).forEach(function(el){ el.onclick=function(){
            var t=el.dataset.type; closeModal();
            if(t==='资料'||t==='正文'){ currentTab='library'; render(); setTimeout(function(){ showResource(el.dataset.res,t==='正文'?k:''); },80); }
            else if(t==='题目'){ var q=qById(el.dataset.qid); currentTab='bank'; bankFilter.exam=q.exam; bankFilter.keyword=q.q.slice(0,12);
              bankFilter.subject='全部'; bankFilter.year=''; bankFilter.kind=''; bankFilter.difficulty=''; bankFilter.mastery='';
              bankFilter.onlyWrong=false; bankFilter.onlyFav=false; quiz=null; render(); }
            else if(t==='笔记'){ currentTab='notes'; render(); setTimeout(function(){ showNoteEditor(el.dataset.note); },80); }
            else if(t==='任务'){ currentTab='more'; setTimeout(function(){ currentTab='plan'; render(); },0); }
          }; });
        },function(){ $('#gResults').innerHTML='<p class="muted">索引加载失败</p>'; });
      },220);
    };
  }

  /* ---------- 资料库 + 视频学习联动 ---------- */
  function gzipB64ToText(b64){
    try{
      var bin=atob(b64), bytes=new Uint8Array(bin.length);
      for(var i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
      return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    }catch(e){ return Promise.resolve('（当前环境无法解压文本，请复制内容粘贴到笔记）'); }
  }
  function getResourceText(id){
    var T=window.RESOURCE_TEXTS||{};
    return T[id]?gzipB64ToText(T[id]):Promise.resolve('（该资料为扫描版，暂未提取文字；可在原生文件管理器中打开原PDF阅读）');
  }
  var libState={ subject:'全部', category:'全部', keyword:'', limit:60 };
  var textCache={};
  function cachedText(id){ if(!textCache[id]) textCache[id]=getResourceText(id); return textCache[id]; }
  function renderLibrary(){
    var M=DL.manifest();
    var subjects=['全部'], cats=['全部'];
    M.forEach(function(r){ if(subjects.indexOf(r.subject)<0) subjects.push(r.subject); if(cats.indexOf(r.category)<0) cats.push(r.category); });
    var totalGB=(M.reduce(function(s,r){return s+(r.bytes||0);},0)/2**30).toFixed(1);
    var videos=M.filter(function(r){return r.type==='video';});
    var watched=videos.filter(function(r){var p=(state.videoProgress||{})[r.id]; return p&&(p.done||(r.duration&&p.time>r.duration*0.9));}).length;
    var html='<div class="section-title"><h3>资料库</h3><span class="muted">'+M.length+' 份 · '+videos.length+' 视频 · '+totalGB+'GB</span></div>';
    html+='<div class="card">'+
      '<input id="libSearch" type="search" placeholder="搜索资料名称 / 全文关键词（如：二叉树、新课改）" value="'+esc(libState.keyword)+'">'+
      '<div class="row" style="gap:8px;margin-top:10px">'+
      '<select id="libSubject" style="flex:1">'+subjects.map(function(s){return '<option '+(s===libState.subject?'selected':'')+'>'+esc(s)+'</option>';}).join('')+'</select>'+
      '<select id="libCat" style="flex:1">'+cats.map(function(s){return '<option '+(s===libState.category?'selected':'')+'>'+esc(s)+'</option>';}).join('')+'</select></div>'+
      '<div class="progress" style="margin-top:10px"><i style="width:'+Math.round(watched/Math.max(1,videos.length)*100)+'%"></i></div>'+
      '<p class="muted" id="libStatus" style="margin:7px 0 0">视频已看 '+watched+' / '+videos.length+' 节 · 输入至少2字可搜正文</p></div>';
    html+='<div id="libList"></div>';
    main.innerHTML=html;
    var searchToken=0, debounce=null, chunkHits=null;
    function paint(){
      var list=M.filter(function(r){
        if(libState.subject!=='全部'&&r.subject!==libState.subject) return false;
        if(libState.category!=='全部'&&r.category!==libState.category) return false;
        if(libState.keyword){
          var k=libState.keyword.toLowerCase();
          if((r.name+r.rel+r.subject+r.category).toLowerCase().indexOf(k)>=0) return true;
          return chunkHits && chunkHits[r.id];
        }
        return true;
      });
      var el=$('#libList');
      if(!list.length){ el.innerHTML='<div class="empty"><div class="e-ico">▤</div>没有匹配的资料</div>'; return; }
      var shown=list.slice(0,libState.limit);
      el.innerHTML=shown.map(function(r){
        var mb=Math.round((r.bytes||0)/1048576), isV=r.type==='video';
        var prog=(state.videoProgress||{})[r.id];
        var badge=isV?(prog&&prog.time>10?'<span class="tag todo">续播</span>':'<span class="tag jiaozi">视频</span>'):(r.pages?'<span class="tag kaoyan">文档</span>':'');
        return '<div class="list-item" data-res="'+esc(r.id)+'"><div class="li-ico '+(isV?'video':(r.type==='md'?'md':'pdf'))+'">'+(isV?'▶':'▤')+'</div>'+
          '<div class="li-main"><b>'+esc(r.name)+'</b><div class="muted" style="margin-top:3px">'+
          esc(r.subject)+' · '+esc(r.category)+' · '+(isV?'约'+Math.round((r.duration||0)/60)+'分 / '+mb+'MB':(r.pages||0)+'页 / '+(r.chars||0)+'字')+'</div></div>'+
          badge+'<span style="color:var(--primary);font-weight:700">›</span></div>';
      }).join('')+(list.length>libState.limit?'<button class="btn ghost block" id="libMore" style="margin-top:8px">加载更多（'+shown.length+' / '+list.length+'）</button>':'');
      $$('[data-res]',el).forEach(function(n){ n.onclick=function(){ showResource(n.dataset.res); }; });
      var more=$('#libMore'); if(more) more.onclick=function(){ libState.limit+=60; paint(); };
    }
    function refresh(){
      var k=libState.keyword; libState.limit=60; chunkHits=null;
      if(k.length>=2){
        paint(); var st=++searchToken;
        $('#libStatus').textContent='正在检索正文…';
        clearTimeout(debounce);
        debounce=setTimeout(function(){
          DL.chunks().then(function(chunks){
            if(st!==searchToken) return;
            var found={}, low=k.toLowerCase();
            for(var id in chunks){ var arr=chunks[id]; for(var i=0;i<arr.length;i++){ if(arr[i].toLowerCase().indexOf(low)>=0){ found[id]=true; break; } } }
            chunkHits=found; paint();
            $('#libStatus').textContent='正文命中 '+Object.keys(found).length+' 份 · 已看 '+watched+' / '+videos.length+' 节视频';
          });
        },250);
      } else { searchToken++; clearTimeout(debounce); paint(); $('#libStatus').textContent='视频已看 '+watched+' / '+videos.length+' 节 · 输入至少2字可搜正文'; }
    }
    $('#libSearch').oninput=function(){ libState.keyword=this.value.trim(); refresh(); };
    $('#libSubject').onchange=function(){ libState.subject=this.value; refresh(); };
    $('#libCat').onchange=function(){ libState.category=this.value; refresh(); };
    refresh();
  }
  function videoNotesHtml(resId){
    var notes=(state.videoNotes||[]).filter(function(n){return n.resId===resId;});
    if(!notes.length) return '<p class="muted" style="margin:8px 0 0">暂无时间戳笔记，播放时可点击「记时间戳笔记」</p>';
    return '<div style="margin-top:9px">'+notes.map(function(n){
      return '<div class="row" style="padding:7px 0;border-top:1px solid var(--line)"><span class="ts-chip" data-seek="'+n.time+'">'+fmtMin(n.time)+'</span>'+
        '<span style="flex:1;font-size:12.5px;margin:0 8px">'+esc(n.text)+'</span>'+
        '<button class="del-q" data-delvn="'+esc(n.id)+'">×</button></div>';
    }).join('')+'</div>';
  }
  function resolveVideo(r){
    // 1) 本地缓存优先；2) 内置全量版视频；3) 用户配置的视频库地址
    var base=window.VideoStore.baseUrl();
    var fname=r.videoFile.split('/').pop();
    var vurl=base?(base.replace(/\/$/,'')+'/data/video/'+fname):('data/video/'+fname);
    function probeBundled(){
      if(window.__VIDEO_BUNDLED__===true) return Promise.resolve(true);
      if(window.__VIDEO_BUNDLED__===false && window.__VIDEO_PROBED__) return Promise.resolve(false);
      return new Promise(function(resolve){
        try{
          var x=new XMLHttpRequest();
          x.open('HEAD', 'data/video/'+fname, true);
          x.onload=function(){ var ok=(x.status===200||x.status===206||x.status===0); window.__VIDEO_BUNDLED__=ok; window.__VIDEO_PROBED__=true; resolve(ok); };
          x.onerror=function(){ window.__VIDEO_BUNDLED__=false; window.__VIDEO_PROBED__=true; resolve(false); };
          x.send(null);
        }catch(e){ window.__VIDEO_BUNDLED__=false; window.__VIDEO_PROBED__=true; resolve(false); }
      });
    }
    return window.VideoStore.get(r.id).then(function(blob){
      if(blob) return {url:window.VideoStore.objectUrl(r.id,blob),local:true};
      if(base) return {url:vurl,local:false};
      return probeBundled().then(function(ok){ return {url:ok?('data/video/'+fname):'',local:false}; });
    }).catch(function(){ return {url:base?vurl:'',local:false}; });
  }
  function showVideoManager(){
    var M=DL.manifest().filter(function(r){return r.type==='video';});
    var cached={};
    var html='<div class="hero" style="margin-bottom:14px"><div class="hero-top"><div><h2>▶ 视频按需获取</h2><p>轻量版默认不含视频，联网点播或导入本地文件，零流量也能看</p></div></div></div>';
    html+='<div class="card"><div class="row"><b>视频服务器地址（可选）</b><span class="muted" id="vmSize"></span></div>'+
      '<p class="muted" style="line-height:1.6;margin:6px 0 8px">填入放有 <code>data/video/</code> 文件夹的网址（如你自己的网盘直链/局域网服务器/Nginx），即可逐节点播或离线缓存；留空则从手机文件或内置视频读取。</p>'+
      '<input id="vmBase" placeholder="https://example.com/videos 或 http://192.168.1.5:8080" value="'+esc(window.VideoStore.baseUrl())+'">'+
      '<div class="btn-row" style="margin-top:8px"><button class="btn sm" id="vmSaveBase">保存地址</button>'+
      '<button class="btn ghost sm" id="vmClearCache">清空已缓存视频</button></div></div>';
    html+='<div class="card"><b>本地缓存</b><div id="vmCached" class="muted" style="margin-top:6px">正在读取…</div></div>';
    html+='<div class="section-title"><h3>全部课程（'+M.length+' 节）</h3><span class="muted">约 '+M.reduce(function(s,r){return s+(r.duration||0);},0)/3600+' 小时</span></div>';
    html+='<div id="vmList">'+M.map(function(r){
      return '<div class="list-item" data-vid="'+esc(r.id)+'"><div class="li-ico video">▶</div><div class="li-main"><b>'+esc(r.name)+'</b>'+
        '<small>'+esc(r.subject)+' · '+Math.round(r.bytes/1048576)+'MB · 约'+Math.round((r.duration||0)/60)+'分</small></div>'+
        '<span class="tag gray" data-status="'+esc(r.id)+'">未获取</span></div>';
    }).join('')+'</div>';
    main.innerHTML=html;
    window.VideoStore.size().then(function(sz){
      var el=$('#vmSize'); if(el) el.textContent='已缓存 '+(sz/1048576).toFixed(1)+' MB';
    });
    window.VideoStore.keys().then(function(keys){
      cached={}; keys.forEach(function(k){cached[k]=true;});
      var cEl=$('#vmCached'); if(cEl) cEl.textContent=keys.length?('共 '+keys.length+' 节已离线缓存，可在无网环境下观看'):'尚无离线缓存视频';
      $$('[data-status]',main).forEach(function(el){ if(cached[el.dataset.status]){ el.textContent='✓已缓存'; el.className='tag done'; } });
    });
    $('#vmSaveBase').onclick=function(){ window.VideoStore.baseUrl($('#vmBase').value.trim()); toast('视频地址已保存'); render(); };
    $('#vmClearCache').onclick=function(){
      if(!confirm('确定清空所有本地已缓存视频？释放手机空间')) return;
      window.VideoStore.keys().then(function(keys){ return Promise.all(keys.map(function(k){return window.VideoStore.remove(k);})); })
        .then(function(){ toast('已清空缓存'); render(); });
    };
    $$('[data-vid]',main).forEach(function(el){ el.onclick=function(){ showVideoDetail(el.dataset.vid); }; });
  }
  function showVideoDetail(id){
    var r=getResource(id); if(!r) return;
    var cached=false;
    window.VideoStore.get(id).then(function(b){ cached=!!b; paint(b); });
    function paint(blob){
      var url=r.videoFile.split('/').pop();
      var base=window.VideoStore.baseUrl();
      var remoteUrl=base?(base.replace(/\/$/,'')+'/data/video/'+url):'';
      openModal('<h3>'+esc(r.name)+' <span class="close" id="mClose">×</span></h3>'+
        '<p class="muted" style="margin:-6px 0 10px">'+Math.round(r.bytes/1048576)+'MB · 约'+Math.round((r.duration||0)/60)+'分钟 · '+(blob?'✓ 已离线缓存':'未缓存')+'</p>'+
        '<div id="vdProgress" class="progress" hidden><i style="width:0%"></i></div>'+
        '<p class="muted" id="vdMsg" style="font-size:12px"></p>'+
        '<div class="btn-row" style="margin-bottom:10px">'+
        '<label class="btn sm" style="position:relative;overflow:hidden">从手机文件导入<input type="file" id="vdFile" accept="video/*" style="position:absolute;left:0;top:0;opacity:0;width:100%;height:100%"></label>'+
        (remoteUrl&&!blob?'<button class="btn sm emerald" id="vdDl">下载并缓存本节</button>':'')+
        (blob?'<button class="btn sm ghost" id="vdDel">删除缓存</button>':'')+
        '<button class="btn sm ghost" id="vdPlay">播放</button></div>');
      $('#mClose').onclick=closeModal;
      var pEl=$('#vdProgress'), msg=$('#vdMsg');
      function prog(done,total){
        pEl.hidden=false;
        var pct=total?Math.min(100,Math.round(done/total*100)):0;
        $('i',pEl).style.width=pct+'%';
        msg.textContent='正在保存 '+pct+'%';
      }
      $('#vdFile').onchange=function(){
        var f=this.files&&this.files[0]; if(!f) return;
        msg.textContent='正在读取本地文件…';
        window.VideoStore.importFile(id,f,prog).then(function(){
          closeModal(); showVideoDetail(id); toast('视频已导入到本机缓存');
        }).catch(function(e){ msg.textContent='导入失败：'+e.message; });
      };
      if($('#vdDl')) $('#vdDl').onclick=function(){
        msg.textContent='开始下载…';
        window.VideoStore.download(id,remoteUrl,prog).then(function(){
          closeModal(); showVideoDetail(id); toast('已缓存，随时可离线播放');
        }).catch(function(e){ msg.textContent='下载失败：'+e.message+'（检查地址或网络）'; });
      };
      if($('#vdDel')) $('#vdDel').onclick=function(){
        if(!confirm('删除本节离线缓存？')) return;
        window.VideoStore.remove(id).then(function(){ closeModal(); showVideoDetail(id); toast('已删除'); });
      };
      $('#vdPlay').onclick=function(){
        if(!blob && !remoteUrl){ toast('请先导入视频文件，或设置视频服务器地址'); return; }
        closeModal(); showResource(id);
      };
    }
  }
  function showResource(id, highlight){
    var r=getResource(id); if(!r) return;
    if(r.type==='video'){
      resolveVideo(r).then(function(v){
        if(!v.local && (!v.url || v.url.indexOf('data/video/')===0 && !window.VideoStore.baseUrl() && !window.__VIDEO_BUNDLED__)){
          toast('暂无内置视频，请先导入或设置视频地址'); showVideoManager(); return;
        }
        var vf=v.url;
      var dur=r.duration?(' · 约'+Math.round(r.duration/60)+'分钟'):'';
      var prog=(state.videoProgress||{})[r.id]||{};
      var speeds=[0.75,1,1.25,1.5,1.75,2,2.5,3], curSpeed=prog.speed||state.settings.speed||1;
      openModal('<h3>'+esc(r.name)+' <span class="close" id="mClose">×</span></h3>'+
        '<p class="muted" style="margin:-6px 0 10px">'+(v.local?'本地缓存视频':(window.__VIDEO_BUNDLED__?'内置视频':'在线视频'))+dur+' · '+Math.round(r.bytes/1048576)+'MB · 自动记忆进度</p>'+
        '<div class="player-wrap"><video id="resVideo" controls playsinline preload="metadata" style="max-height:50vh" src="'+esc(vf)+'"></video></div>'+
        '<div class="player-panel"><div class="speed-row"><span class="sp-label">播放倍速</span>'+
        speeds.map(function(sp){return '<button class="speed-btn '+(sp===curSpeed?'on':'')+'" data-speed="'+sp+'">'+sp+'×</button>';}).join('')+'</div>'+
        '<div class="player-ctrl"><button class="btn ghost sm" id="vBack">« 15秒</button>'+
        '<button class="btn ghost sm" id="vFwd">15秒 »</button>'+
        '<button class="btn ghost sm" id="vNote">✦ 记笔记</button>'+
        '<button class="btn ghost sm" id="vDone">'+(prog.done?'✓ 已看完':'标记看完')+'</button></div>'+
        '<div id="vnList" style="max-height:140px;overflow:auto">'+videoNotesHtml(r.id)+'</div></div>'+
        '<div class="btn-row" style="margin-top:10px"><button class="btn ghost sm" id="vPractice">刷「'+esc(r.subject)+'」相关题</button>'+
        '<button class="btn sm" id="mClose2">关闭</button></div>');
      var v=$('#resVideo'); v.playbackRate=curSpeed;
      var saveProg=function(){
        var p=state.videoProgress||(state.videoProgress={});
        p[r.id]={time:Math.floor(v.currentTime||0),duration:Math.floor(v.duration||r.duration||0),speed:v.playbackRate,done:p[r.id]&&p[r.id].done};
        S.set('videoProgress',p);
      };
      var progTimer=setInterval(saveProg,5000);
      modal._onClose=function(){ clearInterval(progTimer); saveProg(); };
      $('#mClose').onclick=$('#mClose2').onclick=closeModal;
      if(prog.time>5 && prog.time<(r.duration||prog.duration||Infinity)-10){
        v.addEventListener('loadedmetadata',function(){ try{ v.currentTime=prog.time; toast('已续播至 '+fmtMin(prog.time)); }catch(e){} });
      }
      $$('.speed-btn',modal).forEach(function(b){ b.onclick=function(){
        v.playbackRate=parseFloat(b.dataset.speed);
        $$('.speed-btn',modal).forEach(function(x){ x.classList.toggle('on',x===b); });
        toast('已切换为 '+b.dataset.speed+'× 倍速'); saveProg();
      }; });
      $('#vBack').onclick=function(){ v.currentTime=Math.max(0,v.currentTime-15); saveProg(); };
      $('#vFwd').onclick=function(){ v.currentTime=Math.min(v.duration||Infinity,v.currentTime+15); saveProg(); };
      $('#vDone').onclick=function(){
        var p=state.videoProgress||(state.videoProgress={}); p[r.id]=p[r.id]||{}; p[r.id].done=!p[r.id].done;
        S.set('videoProgress',p); $('#vDone').textContent=p[r.id].done?'✓ 已看完':'标记看完';
        toast(p[r.id].done?'已标记看完！可以去做对应练习了':'已取消标记');
        if(p[r.id].done) setTimeout(function(){ $('#vPractice').click(); },700);
      };
      $('#vNote').onclick=function(){
        var sec=Math.floor(v.currentTime||0); v.pause();
        openModal('<h3>时间戳笔记 <span class="close" id="mClose">×</span></h3>'+
          '<p class="muted">视频位置：<span class="ts-chip">'+fmtMin(sec)+'</span>（点击笔记时间戳可跳回画面）</p>'+
          '<div class="field" style="margin-top:10px"><label>记下这一刻的知识点</label><textarea id="vnText" placeholder="例如：这里讲了进程调度算法的区别…"></textarea></div>'+
          '<button class="btn block" id="vnSave">保存笔记</button>');
        $('#mClose').onclick=closeModal;
        $('#vnSave').onclick=function(){
          var tx=$('#vnText').value.trim(); if(!tx){toast('请输入内容');return;}
          state.videoNotes=state.videoNotes||[];
          state.videoNotes.unshift({id:'vn'+Date.now(),resId:r.id,time:sec,text:tx,created:today()});
          S.set('videoNotes',state.videoNotes);
          closeModal(); showResource(r.id); toast('时间戳笔记已保存');
        };
      };
      $('#vPractice').onclick=function(){
        var subj=r.subject, exam='jiaozi';
        bankFilter.exam=exam; bankFilter.subject=subj; bankFilter.year=''; bankFilter.kind=''; bankFilter.difficulty='';
        bankFilter.mastery=''; bankFilter.onlyWrong=false; bankFilter.onlyFav=false; bankFilter.keyword=''; quiz=null;
        closeModal(); currentTab='bank'; render(); toast('已筛选「'+subj+'」相关练习');
      };
      $$('[data-seek]',modal).forEach(function(b){ b.onclick=function(){ v.currentTime=parseFloat(b.dataset.seek); v.play(); }; });
      $$('[data-delvn]',modal).forEach(function(b){ b.onclick=function(){
        state.videoNotes=(state.videoNotes||[]).filter(function(n){return n.id!==b.dataset.delvn;});
        S.set('videoNotes',state.videoNotes); $('#vnList').innerHTML=videoNotesHtml(r.id);
        $$('[data-seek]',modal).forEach(function(x){ x.onclick=function(){ v.currentTime=parseFloat(x.dataset.seek); v.play(); }; });
        $$('[data-delvn]',modal).forEach(function(x){ x.onclick=b.onclick; }); toast('已删除');
      }; });
        });
      return;
    }
    openModal('<h3>'+esc(r.name)+' <span class="close" id="mClose">×</span></h3>'+
      '<p class="muted" style="margin:-6px 0 10px">'+esc(r.subject)+' · '+esc(r.category)+' · '+r.pages+'页 · 来源 '+esc(r.src)+'</p>'+
      '<div class="btn-row" style="margin-bottom:10px"><button class="btn sm" id="resCopy">复制全文</button><button class="btn sm ghost" id="resNote">存为笔记</button></div>'+
      '<pre id="resText" style="white-space:pre-wrap;word-break:break-all;max-height:52vh;overflow:auto;background:var(--bg);padding:13px;border-radius:12px;font-size:13px;line-height:1.7">正在载入…</pre>');
    $('#mClose').onclick=closeModal;
    cachedText(id).then(function(txt){
      var el=$('#resText'); if(!el) return;
      el.textContent=txt||'（无文本内容）';
      if(highlight){
        var idx=txt.indexOf(highlight);
        if(idx>=0) el.scrollTop=Math.max(0,Math.floor(idx/txt.length*el.scrollHeight)-60);
      }
      $('#resCopy').onclick=function(){
        if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function(){toast('已复制全文');});
        else toast('长按文本手动复制');
      };
      $('#resNote').onclick=function(){
        state.notes.push({id:'n'+Date.now(),title:r.name+'（资料摘录）',content:txt.slice(0,6000),exam:state.exam,time:Date.now()});
        S.set('notes',state.notes); closeModal(); toast('已存入笔记（前6000字）');
      };
    });
  }

  /* ---------- 笔记 ---------- */
  function renderNotes(){
    var notes=state.notes.slice().sort(function(a,b){return b.time-a.time;});
    var html='<div class="section-title"><h3>我的笔记</h3><button class="btn sm" id="addNote">+ 新建笔记</button></div>';
    if((state.videoNotes||[]).length){
      html+='<div class="card"><div class="row"><b>▶ 视频时间戳笔记</b><span class="muted">'+state.videoNotes.length+' 条</span></div>'+
        state.videoNotes.slice(0,5).map(function(n){
          var r=getResource(n.resId);
          return '<div class="row" style="padding:8px 0;border-top:1px solid var(--line)"><div style="flex:1;min-width:0"><span class="ts-chip" data-vres="'+esc(n.resId)+'" data-vtime="'+n.time+'">'+fmtMin(n.time)+'</span>'+
            ' <span style="font-size:12.5px">'+esc(n.text)+'</span><div class="muted">'+esc(r?r.name:'视频')+'</div></div></div>';
        }).join('')+'</div>';
    }
    if(notes.length){
      notes.forEach(function(n){
        html+='<div class="note-card" data-edit="'+esc(n.id)+'"><h4>'+esc(n.title)+'</h4><p>'+esc(n.content)+'</p>'+
          '<div class="note-foot"><span>'+esc(n.exam==='kaoyan'?'考研':'教资')+' · '+new Date(n.time).toLocaleDateString()+' · 点击编辑</span>'+
          '<button data-del="'+esc(n.id)+'">删除</button></div></div>';
      });
    } else html+='<div class="empty"><div class="e-ico">✦</div>还没有笔记，点击右上角新建</div>';
    main.innerHTML=html;
    $('#addNote').onclick=function(){ showNoteEditor(); };
    $$('[data-vres]',main).forEach(function(el){ el.onclick=function(){ currentTab='library'; render(); setTimeout(function(){ showResource(el.dataset.vres); },80); }; });
    $$('[data-edit]',main).forEach(function(el){ el.onclick=function(e){ if(e.target&&e.target.dataset&&e.target.dataset.del) return; showNoteEditor(el.dataset.edit); }; });
    $$('[data-del]',main).forEach(function(b){ b.onclick=function(e){
      e.stopPropagation(); if(!confirm('确定删除这条笔记？')) return;
      state.notes=state.notes.filter(function(n){return n.id!==b.dataset.del;});
      S.set('notes',state.notes); render(); toast('已删除');
    }; });
  }
  function showNoteEditor(id){
    var editing=id?state.notes.filter(function(n){return n.id===id;})[0]:null;
    openModal('<h3>'+(editing?'编辑笔记':'新建笔记')+' <span class="close" id="mClose">×</span></h3>'+
      '<div class="field"><label>标题</label><input id="nTitle" value="'+esc(editing?editing.title:'')+'" placeholder="例如：排序算法复杂度总结"></div>'+
      '<div class="field"><label>内容</label><textarea id="nContent" placeholder="记录知识点、摘抄、心得…">'+esc(editing?editing.content:'')+'</textarea></div>'+
      '<div class="field"><label>归属</label><select id="nExam"><option value="kaoyan" '+((editing?editing.exam:state.exam)==='kaoyan'?'selected':'')+'>考研 408</option><option value="jiaozi" '+((editing?editing.exam:state.exam)==='jiaozi'?'selected':'')+'>教资计算机</option></select></div>'+
      '<button class="btn block" id="nSave">保存笔记</button>'+
      (editing?'<button class="btn block danger" id="nDelete" style="margin-top:10px">删除这条笔记</button>':''));
    $('#mClose').onclick=closeModal;
    $('#nSave').onclick=function(){
      var title=$('#nTitle').value.trim(), content=$('#nContent').value.trim();
      if(!title||!content){toast('标题和内容都要填哦');return;}
      if(editing){ editing.title=title; editing.content=content; editing.exam=$('#nExam').value; editing.time=Date.now(); }
      else state.notes.push({id:'n'+Date.now(),title:title,content:content,exam:$('#nExam').value,time:Date.now()});
      S.set('notes',state.notes); closeModal(); render(); toast('笔记已保存');
    };
    if(editing) $('#nDelete').onclick=function(){
      if(!confirm('确定删除这条笔记？')) return;
      state.notes=state.notes.filter(function(n){return n.id!==id;});
      S.set('notes',state.notes); closeModal(); render(); toast('已删除');
    };
  }

  /* ---------- 计划 ---------- */
  function renderPlan(){
    var tasks=state.tasks||[], done=tasks.filter(function(t){return t.done;}).length;
    var html='<div class="card"><div class="stat-row"><div><b>'+tasks.length+'</b><span>总任务</span></div>'+
      '<div><b>'+done+'</b><span>已完成</span></div><div><b>'+(tasks.length-done)+'</b><span>待完成</span></div></div>'+
      '<div class="progress"><i style="width:'+(tasks.length?Math.round(done/tasks.length*100):0)+'%"></i></div></div>';
    html+='<div class="section-title"><h3>任务清单</h3><button class="btn sm" id="addTask">+ 添加任务</button></div>';
    if(tasks.length) tasks.forEach(function(t){
      html+='<div class="task '+(t.done?'done':'')+'"><div class="chk" data-toggle="'+esc(t.id)+'">'+(t.done?'✓':'')+'</div>'+
        '<div class="t-body"><b>'+esc(t.text)+'</b><small>'+(t.exam==='kaoyan'?'考研':'教资')+(t.pomos?' · 🍅'+t.pomos:'')+'</small></div>'+
        '<button class="del" data-deltask="'+esc(t.id)+'">×</button></div>';
    });
    else html+='<div class="empty"><div class="e-ico">▦</div>暂无任务，点击添加开始规划</div>';
    main.innerHTML=html;
    $('#addTask').onclick=function(){
      openModal('<h3>添加任务 <span class="close" id="mClose">×</span></h3>'+
        '<div class="field"><label>任务内容</label><input id="tText" placeholder="例如：完成一套数学真题"></div>'+
        '<div class="field"><label>归属</label><select id="tExam"><option value="kaoyan" '+(state.exam==='kaoyan'?'selected':'')+'>考研</option><option value="jiaozi" '+(state.exam==='jiaozi'?'selected':'')+'>教资</option></select></div>'+
        '<button class="btn block" id="tSave">保存任务</button>');
      $('#mClose').onclick=closeModal;
      $('#tSave').onclick=function(){
        var tx=$('#tText').value.trim(); if(!tx){toast('请输入任务内容');return;}
        state.tasks.push({id:'t'+Date.now(),text:tx,exam:$('#tExam').value,done:false,pomos:0});
        S.set('tasks',state.tasks); closeModal(); render(); toast('任务已添加');
      };
    };
    $$('[data-toggle]',main).forEach(function(el){ el.onclick=function(){
      var t=state.tasks.filter(function(x){return x.id===el.dataset.toggle;})[0]; if(t) t.done=!t.done;
      S.set('tasks',state.tasks); render();
    }; });
    $$('[data-deltask]',main).forEach(function(b){ b.onclick=function(){
      state.tasks=state.tasks.filter(function(x){return x.id!==b.dataset.deltask;});
      S.set('tasks',state.tasks); render();
    }; });
  }

  /* ---------- 效率工具 ---------- */
  var pomo={ timer:null, remain:0, running:false, mode:'focus', linkTask:'' };
  var examTimer={ timer:null, remain:0, running:false };
  function renderTools(){
    var pomoMin=state.settings.pomoMinutes||25;
    if(!pomo.running&&!pomo.remain) pomo.remain=pomoMin*60;
    var pct=Math.round((1-pomo.remain/(pomoMin*60))*100);
    var html='';
    html+='<div class="section-title"><h3>番茄钟</h3><span class="muted">专注 '+pomoMin+' 分钟</span></div>';
    html+='<div class="card" style="text-align:center">'+
      '<div class="pomo-circle" id="pomoCircle" style="--pomo:'+Math.max(0,Math.min(100,pct))+'%"><div class="pomo-inner"><b id="pomoTime">'+fmtMin(pomo.remain)+'</b><span>'+(pomo.mode==='focus'?'专注中':'休息中')+'</span></div></div>'+
      '<div class="btn-row" style="justify-content:center;max-width:280px;margin:0 auto"><button class="btn" id="pomoToggle">'+(pomo.running?'暂停':'开始专注')+'</button>'+
      '<button class="btn ghost" id="pomoReset">重置</button></div>'+
      '<div style="margin-top:12px">'+
      '<select id="pomoTask" style="max-width:240px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg);font-size:12px">'+
      '<option value="">不关联任务</option>'+(state.tasks||[]).filter(function(t){return !t.done;}).map(function(t){
        return '<option value="'+esc(t.id)+'" '+(pomo.linkTask===t.id?'selected':'')+'>关联：'+esc(t.text.slice(0,20))+'</option>';
      }).join('')+'</select>'+
      '<button class="chip gray" id="pomoSet" style="margin-left:6px">时长</button>'+
      '<button class="chip gray" id="pomoBreak">休息5分钟</button></div></div>';

    html+='<div class="section-title"><h3>模考计时器</h3></div>';
    html+='<div class="card"><div class="row"><div><b id="examClock" style="font-size:28px;font-weight:800;font-variant-numeric:tabular-nums">'+fmtMin(examTimer.remain||180*60)+'</b>'+
      '<div class="muted" id="examLabel">考研 408 · 180 分钟</div></div><button class="chip gray" id="examPreset">切换科目</button></div>'+
      '<div class="btn-row" style="margin-top:12px"><button class="btn emerald" id="examToggle">'+(examTimer.running?'暂停':'开始计时')+'</button>'+
      '<button class="btn ghost" id="examReset">重置</button></div></div>';

    html+='<div class="section-title"><h3>学习统计</h3></div>'+renderHeatmap(14);
    // 周柱状图
    var days=[], max=1;
    for(var i=6;i>=0;i--){ var d=new Date(); d.setDate(d.getDate()-i);
      var key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
      var c=(state.dailyLog&&state.dailyLog[key]&&state.dailyLog[key].count)||0;
      days.push({label:(d.getMonth()+1)+'/'+d.getDate(),count:c}); if(c>max) max=c;
    }
    html+='<div class="card"><b>近 7 日刷题量</b><div style="display:flex;align-items:flex-end;justify-content:space-around;height:96px;margin-top:12px">'+
      days.map(function(d){ return '<div style="text-align:center;flex:1"><div style="height:'+Math.round(d.count/max*72)+'px;min-height:3px;max-width:26px;margin:0 auto;border-radius:6px 6px 0 0;background:'+(d.count?'var(--grad)':'var(--line)')+'"></div>'+
        '<div class="muted" style="margin-top:4px;font-size:10px">'+(d.count||'')+'</div><div class="muted" style="font-size:9px">'+d.label+'</div></div>'; }).join('')+'</div></div>';
    var logs=state.dailyLog||{}, totalQ=0,totalC=0;
    days.forEach(function(x){ var k=x.label; });
    Object.keys(logs).sort().reverse().slice(0,7).forEach(function(k){totalQ+=logs[k].count||0;totalC+=logs[k].correct||0;});
    html+='<div class="card"><div class="stat-row"><div><b>'+totalQ+'</b><span>近7天刷题</span></div>'+
      '<div><b>'+(totalQ?Math.round(totalC/totalQ*100):0)+'%</b><span>近7天正确率</span></div>'+
      '<div><b>'+streakDays()+'</b><span>连续打卡</span></div></div></div>';
    main.innerHTML=html;

    $('#pomoTask').onchange=function(){ pomo.linkTask=this.value; };
    $('#pomoToggle').onclick=function(){
      if(pomo.running){ clearInterval(pomo.timer); pomo.running=false; }
      else{
        pomo.running=true;
        pomo.timer=setInterval(function(){
          pomo.remain--;
          var t=$('#pomoTime'), c=$('#pomoCircle');
          if(t) t.textContent=fmtMin(pomo.remain);
          if(c) c.style.setProperty('--pomo',Math.max(0,Math.min(100,Math.round((1-pomo.remain/(pomoMin*60))*100)))+'%');
          if(pomo.remain<=0){
            clearInterval(pomo.timer); pomo.running=false; pomo.remain=0;
            if(pomo.mode==='focus'){
              var pl=state.pomoLog||(state.pomoLog={}); pl[today()]=(pl[today()]||0)+1; S.set('pomoLog',pl);
              var lg=todayLog(); lg.minutes+=(state.settings.pomoMinutes||25); S.set('dailyLog',state.dailyLog);
              if(pomo.linkTask){ var tk=(state.tasks||[]).filter(function(t){return t.id===pomo.linkTask;})[0]; if(tk){ tk.pomos=(tk.pomos||0)+1; S.set('tasks',state.tasks); } }
              toast('🍅 完成一个番茄！'+(pomo.linkTask?'已计入关联任务':'休息一下吧'));
            } else toast('休息结束，继续加油！');
            render();
          }
        },1000);
      }
      this.textContent=pomo.running?'暂停':(pomo.remain?'继续':'开始专注');
      if(pomo.remain<=0){ pomo.remain=pomoMin*60; render(); }
    };
    $('#pomoReset').onclick=function(){ clearInterval(pomo.timer); pomo.running=false; pomo.mode='focus'; pomo.remain=pomoMin*60; render(); };
    $('#pomoBreak').onclick=function(){ clearInterval(pomo.timer); pomo.running=false; pomo.mode='break'; pomo.remain=5*60; render(); toast('已切换到 5 分钟休息'); };
    $('#pomoSet').onclick=function(){
      openModal('<h3>番茄钟时长 <span class="close" id="mClose">×</span></h3>'+
        '<div class="field"><label>专注时长（分钟）</label><input id="pmMin" type="number" min="5" max="120" value="'+(state.settings.pomoMinutes||25)+'"></div>'+
        '<button class="btn block" id="pmSave">保存</button>');
      $('#mClose').onclick=closeModal;
      $('#pmSave').onclick=function(){
        var v=parseInt($('#pmMin').value,10); if(v>=5&&v<=120){
          state.settings.pomoMinutes=v; S.set('settings',state.settings);
          clearInterval(pomo.timer); pomo.running=false; pomo.mode='focus'; pomo.remain=v*60;
          closeModal(); render(); toast('已设为 '+v+' 分钟');
        } else toast('请输入 5~120 分钟');
      };
    };
    var presets=[{label:'考研 408 · 180 分钟',sec:180*60},{label:'教资计算机 · 120 分钟',sec:120*60},{label:'自定义 45 分钟',sec:45*60}], pIdx=0;
    $('#examPreset').onclick=function(){
      pIdx=(pIdx+1)%presets.length; clearInterval(examTimer.timer); examTimer.running=false; examTimer.remain=presets[pIdx].sec;
      $('#examLabel').textContent=presets[pIdx].label; $('#examClock').textContent=fmtMin(examTimer.remain);
      $('#examToggle').textContent='开始计时'; toast(presets[pIdx].label);
    };
    $('#examToggle').onclick=function(){
      if(examTimer.running){ clearInterval(examTimer.timer); examTimer.running=false; this.textContent='继续计时'; }
      else{
        if(!examTimer.remain) examTimer.remain=presets[pIdx].sec;
        examTimer.running=true; this.textContent='暂停';
        examTimer.timer=setInterval(function(){
          examTimer.remain--; var el=$('#examClock'); if(el) el.textContent=fmtMin(examTimer.remain);
          if(examTimer.remain<=0){ clearInterval(examTimer.timer); examTimer.running=false; toast('⏰ 模考时间到！'); render(); }
        },1000);
      }
    };
    $('#examReset').onclick=function(){ clearInterval(examTimer.timer); examTimer.running=false; examTimer.remain=presets[pIdx].sec; render(); };
  }

  /* ---------- P2 背诵卡片模式 ---------- */
  var cardsState=null;
  function getCards(){
    var M=DL.manifest(), cards=[];
    M.forEach(function(r){
      if(r.type==='md' && (window.RESOURCE_TEXTS||{})[r.id]){
        // 卡片元数据按需由文本解析（缓存）
      }
    });
    return cards;
  }
  function cleanMd(s){
    return s.replace(/!\[[^\]]*\]\([^)]*\)/g,'').replace(/<[^>]+>/g,'')
      .replace(/\*\*|__|`/g,'').replace(/^\s*>\s*/gm,'').replace(/^\s*[-*]\s+/gm,'').trim();
  }
  function parseFlashcards(text, source){
    var lines=text.split(/\r?\n/), cards=[], q='', a='', section='', inCode=false;
    function push(){
      q=cleanMd(q); a=cleanMd(a);
      if(q.length>=3&&a.length>=2&&q.length<400&&a.length<1200&&!q.startsWith('```'))
        cards.push({id:'fc-'+source.replace(/\s/g,'')+'-'+cards.length,source:source,q:q,a:a});
      q=''; a='';
    }
    lines.forEach(function(raw){
      var line=raw.trim();
      if(/^```/.test(line)){ inCode=!inCode; return; }
      if(inCode || /^\|/.test(line) || /^\$\$/.test(line) || /^【章节目录】/.test(line) || /^·\s*(?:U\d|附录|常见失分点)/.test(line)) return;
      if(!line) return;
      if(/^#{1,6}\s/.test(line)){
        var title=cleanMd(line.replace(/^#{1,6}\s/,''));
        if(/^U\d/.test(title)) section=title;
        if(q.length>=3&&a.length>=2) push();
        q=(section?section+' · ':'')+title; a=''; return;
      }
      // 问句形式：- **xxx的目的？**  或 - **xxx：** + 缩进 > 答案
      var qa=line.match(/^[-*]?\s*\*\*(.{3,160}[?？：:])\*\*\s*$/);
      if(qa){ q=qa[1].replace(/[?？]$/,''); a=''; return; }
      var colon=line.match(/^[-*]?\s*\*\*(.{2,60})：\*\*\s*(.*)$/);
      if(colon){
        if(q.length>=3&&!a) { q=(section?section+' · ':'')+q; a=cleanMd(colon[1]+'：'+colon[2]); push(); return; }
        if(q.length>=3&&a.length>=2) push();
        q=(section?section+' · ':'')+colon[1]; a=colon[2]; return;
      }
      var plain=line.match(/^[-*]?\s*([^\s：:]{2,50})[：:]\s*(\S.{1,240})$/);
      if(plain && !q){
        q=(section?section+' · ':'')+plain[1]; a=plain[2]; return;
      }
      // 答案缩进行（> 或 缩进）优先归入当前题
      if(q && (raw.match(/^\s+/) || /^>/.test(line))){
        a += (a?'\n':'')+cleanMd(line);
        if(a.length>600) push();
        return;
      }
      if(!q){ q=(section?section+' · ':'')+line.slice(0,120); return; }
      a += (a?'\n':'')+cleanMd(line);
      if(a.length>600) push();
    });
    if(q&&a) push();
    return cards.filter(function(c){ return c.q.length>=3&&c.a.length>=2; });
  }
  function renderCards(){
    if(cardsState){ renderCardFace(); return; }
    var md=DL.manifest().filter(function(r){return r.type==='md';});
    var html='<div class="hero" style="margin-bottom:14px"><div class="hero-top"><div><h2>▮ 背诵卡片</h2><p>遮住答案自测 · 接入艾宾浩斯记忆曲线</p></div>'+
      '<span class="hero-badge">'+md.length+' 本手册</span></div></div>';
    html+='<div class="card"><div class="row" style="margin-bottom:8px"><b>选择背诵手册</b><span class="muted">按科目记忆</span></div>'+
      md.map(function(r){
        var due=(state.srs||{})['card:'+r.id];
        return '<div class="list-item" data-cards="'+esc(r.id)+'"><div class="li-ico md">▮</div><div class="li-main"><b>'+esc(r.name)+'</b><small>'+esc(r.subject)+' · 约 '+(r.chars||0).toLocaleString()+' 字</small></div>'+
          '<span class="tag '+(due&&due.due>today()?'done':'todo')+'">'+(due&&due.due>today()?'待复习':'可背')+'</span></div>';
      }).join('')+'</div>';
    html+='<div class="card"><b>使用说明</b><p class="muted" style="line-height:1.7;margin:6px 0 0">系统从手册中自动切分「知识点：内容」与问答段落生成自测卡。点击卡片遮住答案，回忆后自评「忘记 / 模糊 / 掌握」，自动安排下次复习。</p></div>';
    main.innerHTML=html;
    $$('[data-cards]',main).forEach(function(el){ el.onclick=function(){
      var rid=el.dataset.cards, r=getResource(rid);
      cachedText(rid).then(function(txt){
        var cards=parseFlashcards(txt,r.name);
        if(!cards.length){ toast('该手册暂未解析出卡片，可先用资料全文阅读'); return; }
        var due=cards.filter(function(c){var s=(state.srs||{})[c.id]; return !s||s.due<=today();});
        cardsState={ all:cards, queue:(due.length?due:cards).slice(), idx:0, show:false, source:r.name };
        render();
      });
    }; });
  }
  function renderCardFace(){
    var cs=cardsState, c=cs.queue[cs.idx];
    if(!c){ cs=null; render(); openModal('<h3>本轮背诵完成 🎉</h3><p class="muted" style="text-align:center">已按掌握程度排入复习计划。</p><button class="btn block" id="modalOk" style="margin-top:12px">好的</button>'); $('#modalOk').onclick=closeModal; return; }
    var html='<div class="row" style="margin-bottom:10px"><button class="btn ghost sm" id="cExit">← 返回</button><span class="muted">'+(cs.idx+1)+' / '+cs.queue.length+' · '+esc(cs.source)+'</span></div>'+
      '<div class="progress" style="margin:0 0 14px"><i style="width:'+Math.round(cs.idx/cs.queue.length*100)+'%"></i></div>'+
      '<div class="card" style="min-height:220px;display:flex;flex-direction:column;justify-content:center">'+
      '<div class="muted" style="text-align:center;margin-bottom:10px">回忆这个知识点</div>'+
      '<div style="font-size:18px;font-weight:800;line-height:1.6;text-align:center">'+esc(c.q)+'</div>'+
      (cs.show?'<div class="explain" style="margin-top:18px;white-space:pre-wrap">'+esc(c.a)+'</div>':
        '<div style="text-align:center;margin-top:22px;color:var(--faint);font-size:42px">•••</div>')+'</div>';
    if(!cs.show) html+='<button class="btn block" id="cShow">显示答案</button>';
    else html+='<div class="btn-row"><button class="btn sm danger" data-rate="0">忘记</button><button class="btn sm amber" data-rate="1">模糊</button><button class="btn sm emerald" data-rate="2">掌握</button></div>';
    main.innerHTML=html;
    $('#cExit').onclick=function(){ cardsState=null; render(); };
    var sh=$('#cShow'); if(sh) sh.onclick=function(){ cs.show=true; renderCardFace(); };
    $$('[data-rate]',main).forEach(function(b){ b.onclick=function(){
      srsRate(c.id,parseInt(b.dataset.rate,10)); cs.idx++; cs.show=false; renderCardFace();
    }; });
  }

  /* ---------- 更多入口 ---------- */
  function renderMore(){
    var items=[
      {go:'plan',ico:'▦',name:'学习计划',sub:'任务打卡'},
      {go:'tools',ico:'⏱',name:'效率工具',sub:'番茄钟·统计'},
      {go:'me',ico:'◉',name:'成绩与备份',sub:'模考·设置'},
      {go:'cards',ico:'▮',name:'背诵卡片',sub:'自测记忆'},
      {go:'review',ico:'⟳',name:'间隔复习',sub:'今日待复习'},
      {go:'videoMgr',ico:'▶',name:'视频按需获取',sub:'导入/缓存'},
      {act:'import',ico:'＋',name:'导入题目',sub:'JSON/TXT'}
    ];
    var html='<div class="section-title"><h3>更多功能</h3></div><div class="more-grid">'+
      items.map(function(it){return '<button class="more-item" '+(it.go?'data-go="'+it.go+'"':'data-act="'+it.act+'"')+'>'+
        '<span class="mi-ico">'+it.ico+'</span><b>'+it.name+'</b><small>'+it.sub+'</small></button>';}).join('')+'</div>';
    html+='<div class="card" style="margin-top:14px"><div class="row"><b>当前考试</b><button class="btn sm ghost" id="moreSwitch">切换为'+otherExam()+'</button></div>'+
      '<p class="muted" style="margin:8px 0 0">题库 '+allQuestions().length+' 题 · 资料 '+DL.manifest().length+' 份 · 笔记 '+state.notes.length+' 条</p></div>';
    main.innerHTML=html;
    $$('[data-go]',main).forEach(function(b){ b.onclick=function(){ currentTab=b.dataset.go; render(); }; });
    $$('[data-act]',main).forEach(function(b){ b.onclick=function(){ showImportQuestions(state.exam,window.EXAM_CONFIG[state.exam].subjects); }; });
    $('#moreSwitch').onclick=function(){
      state.exam=otherExam(); S.set('exam',state.exam); bankFilter.exam=state.exam; render(); toast('已切换到'+examName());
    };
  }

  /* ---------- 导入题目 ---------- */
  function showImportQuestions(exam, subjects){
    openModal('<h3>导入题目 <span class="close" id="mClose">×</span></h3>'+
      '<p class="muted" style="line-height:1.7;margin-top:-4px">粘贴 JSON 数组批量导入，或从 TXT/JSON 文件读取。字段：exam、subject、type(single/multiple/judge)、q、options、answer(从0开始的索引数组)、explain。</p>'+
      '<div class="field"><label>归属考试</label><select id="iExam"><option value="kaoyan" '+(exam==='kaoyan'?'selected':'')+'>考研 408</option><option value="jiaozi" '+(exam==='jiaozi'?'selected':'')+'>教资计算机</option></select></div>'+
      '<div class="field"><label>科目</label><select id="iSubject">'+subjects.map(function(s){return '<option>'+esc(s)+'</option>';}).join('')+'</select></div>'+
      '<div class="field"><label>JSON 内容</label><textarea id="iJson" style="min-height:150px;font-family:monospace;font-size:12px"></textarea></div>'+
      '<div class="btn-row"><label class="btn ghost sm" style="position:relative;overflow:hidden">选择文件<input type="file" id="iFile" accept=".txt,.json" style="position:absolute;left:0;top:0;opacity:0;width:100%;height:100%"></label>'+
      '<button class="btn sm" id="iImport">导入</button></div>');
    $('#mClose').onclick=closeModal;
    var fileEl=$('#iFile');
    fileEl.onchange=function(){
      var f=fileEl.files&&fileEl.files[0]; if(!f) return;
      var reader=new FileReader(); reader.onload=function(){ $('#iJson').value=reader.result; toast('文件已读入，请点导入'); }; reader.readAsText(f);
    };
    $('#iImport').onclick=function(){
      var raw=$('#iJson').value.trim(); if(!raw){toast('请粘贴 JSON 内容');return;}
      var arr; try{arr=JSON.parse(raw);}catch(e){toast('JSON 格式错误：'+e.message);return;}
      if(!Array.isArray(arr)){toast('必须是 JSON 数组');return;}
      var ie=$('#iExam').value, is=$('#iSubject').value, added=0;
      arr.forEach(function(q,idx){
        if(!q||!q.q||!q.options||!q.answer||!Array.isArray(q.options)||!Array.isArray(q.answer)) return;
        var type=q.type||'single'; if(['single','multiple','judge'].indexOf(type)<0) type='single';
        state.customQuestions.push({ id:'u'+Date.now()+'-'+idx+'-'+Math.floor(Math.random()*100000),
          exam:q.exam||ie, subject:q.subject||is, type:type, q:String(q.q),
          options:q.options.map(function(o){return String(o);}), answer:q.answer.map(function(a){return parseInt(a,10)||0;}),
          explain:q.explain||'（导入题目暂无解析）', custom:true, year:q.year||'', kind:q.kind||'练习', difficulty:q.difficulty||0 });
        added++;
      });
      if(!added){toast('没有有效题目，请检查格式');return;}
      S.set('customQuestions',state.customQuestions); closeModal();
      bankFilter.exam=ie; bankFilter.subject='全部'; bankFilter.year=''; bankFilter.kind=''; bankFilter.difficulty=''; bankFilter.mastery=''; bankFilter.keyword=''; quiz=null;
      currentTab='bank'; render(); toast('成功导入 '+added+' 道题');
    };
  }

  /* ---------- 我的 ---------- */
  function getDefaultScores(){
    var out={};
    ['kaoyan','jiaozi'].forEach(function(k){
      out[k]=window.EXAM_CONFIG[k].defaults.map(function(d){return {subject:d.subject,score:d.correct,total:d.total,date:'示例'};});
    });
    return out;
  }
  function renderMe(){
    var exam=state.exam, cfg=window.EXAM_CONFIG[exam], scores=state.scores||getDefaultScores();
    var html='';
    html+='<div class="card"><div class="section-title nodeco" style="margin:0 0 10px"><h3>模考成绩 · '+cfg.name+'</h3><button class="btn sm" id="addScore">+ 记录</button></div>';
    scores[exam].forEach(function(s){
      html+='<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b>'+esc(s.subject)+'</b><div class="muted">'+esc(s.date)+'</div></div>'+
        '<div style="text-align:right"><b style="color:var(--primary);font-size:18px">'+s.score+'</b><span class="muted"> / '+s.total+'</span></div></div>';
    });
    html+='</div>';
    if((state.examPapers||[]).length){
      html+='<div class="card"><div class="section-title nodeco" style="margin:0 0 8px"><h3>整卷模考记录</h3></div>'+
        state.examPapers.slice(0,5).map(function(p){
          return '<div class="row" style="padding:7px 0;border-top:1px solid var(--line)"><span>'+esc(p.subject)+'<br><small class="muted">'+esc(p.date)+'</small></span>'+
            '<b style="color:var(--primary)">'+p.score+' / '+p.total+'</b></div>';
        }).join('')+'</div>';
    }
    html+='<div class="card"><div class="section-title nodeco" style="margin:0 0 10px"><h3>考试日期</h3></div>'+
      '<div class="field" style="margin:0"><label>考研初试日期</label><input type="date" id="dateKaoyan" value="'+esc(state.examDates.kaoyan)+'"></div>'+
      '<div class="field" style="margin:10px 0 0"><label>教资笔试日期</label><input type="date" id="dateJiaozi" value="'+esc(state.examDates.jiaozi)+'"></div>'+
      '<button class="btn block sm" id="saveDates" style="margin-top:12px">保存日期</button></div>';
    html+='<div class="card"><div class="section-title nodeco" style="margin:0 0 10px"><h3>外观与设置</h3></div>'+
      '<div class="btn-row"><button class="btn ghost sm" id="toggleTheme">'+(state.settings.theme==='dark'?'☀ 切换浅色':'☾ 切换深色')+'</button>'+
      '<button class="btn ghost sm" id="setGoal">每日目标：'+state.settings.dailyGoal+' 题</button></div>'+
      '<div class="muted" style="margin-top:10px">默认视频倍速：<b>'+(state.settings.speed||1)+'×</b> · 间隔复习已排期 <b>'+Object.keys(state.srs||{}).length+'</b> 项</div></div>';
    html+='<div class="card"><div class="section-title nodeco" style="margin:0 0 10px"><h3>数据备份</h3></div>'+
      '<p class="muted" style="line-height:1.6;margin:0 0 10px">笔记、错题、打卡、复习排期和成绩保存在本机。换手机或清理缓存前，请先导出备份。</p>'+
      '<div class="btn-row"><button class="btn emerald sm" id="exportData">导出备份</button><button class="btn ghost sm" id="importData">恢复备份</button></div>'+
      '<input type="file" id="backupFile" accept=".json" hidden></div>';
    html+='<button class="btn block danger" id="resetAll">清空所有数据</button>';
    html+='<div class="muted" style="text-align:center;margin-top:16px">研师工作台 v3.0 · '+(window.__VIDEO_BUNDLED__?'全量版（含内置视频）':'轻量版（视频按需获取）')+' · 数据保存在本机</div>';
    main.innerHTML=html;

    $('#addScore').onclick=function(){
      openModal('<h3>记录成绩 <span class="close" id="mClose">×</span></h3>'+
        '<div class="field"><label>科目</label><select id="sSubj">'+cfg.subjects.map(function(s){return '<option>'+esc(s)+'</option>';}).join('')+'</select></div>'+
        '<div class="field"><label>得分</label><input type="number" id="sScore"></div>'+
        '<div class="field"><label>满分</label><input type="number" id="sTotal" value="100"></div>'+
        '<div class="field"><label>日期</label><input type="date" id="sDate"></div>'+
        '<button class="btn block" id="sSave">保存</button>');
      $('#mClose').onclick=closeModal;
      $('#sSave').onclick=function(){
        var sc=parseFloat($('#sScore').value), tot=parseFloat($('#sTotal').value);
        if(isNaN(sc)||isNaN(tot)){toast('请填写分数');return;}
        if(!state.scores) state.scores=getDefaultScores();
        state.scores[exam].unshift({subject:$('#sSubj').value,score:sc,total:tot,date:$('#sDate').value||today()});
        S.set('scores',state.scores); closeModal(); render(); toast('成绩已记录');
      };
    };
    $('#saveDates').onclick=function(){
      state.examDates.kaoyan=$('#dateKaoyan').value; state.examDates.jiaozi=$('#dateJiaozi').value;
      S.set('examDates',state.examDates); render(); toast('日期已保存');
    };
    $('#toggleTheme').onclick=function(){ toggleTheme(); render(); };
    $('#setGoal').onclick=function(){
      openModal('<h3>每日刷题目标 <span class="close" id="mClose">×</span></h3>'+
        '<div class="field"><label>每天刷题数</label><input type="number" id="gVal" min="1" max="999" value="'+state.settings.dailyGoal+'"></div>'+
        '<button class="btn block" id="gSave">保存</button>');
      $('#mClose').onclick=closeModal;
      $('#gSave').onclick=function(){
        var g=parseInt($('#gVal').value,10); if(g>0){state.settings.dailyGoal=g;S.set('settings',state.settings);closeModal();render();toast('目标已更新');}
      };
    };
    $('#exportData').onclick=function(){
      var blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
      var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='研师工作台备份-'+today()+'.json'; a.click();
      setTimeout(function(){URL.revokeObjectURL(a.href);},3000); toast('备份已导出');
    };
    $('#importData').onclick=function(){ $('#backupFile').click(); };
    $('#backupFile').onchange=function(){
      var f=this.files&&this.files[0]; if(!f) return;
      var rd=new FileReader();
      rd.onload=function(){
        try{ var d=JSON.parse(rd.result);
          if(!confirm('恢复备份将覆盖当前笔记、错题、成绩等数据，确定继续？')) return;
          S.replace(d); render(); toast('备份已恢复');
        }catch(e){ toast('备份文件格式错误'); }
      };
      rd.readAsText(f); this.value='';
    };
    $('#resetAll').onclick=function(){
      if(confirm('确定清空所有笔记、任务、成绩和统计？此操作不可撤销。')){ S.reset(); toast('已清空'); render(); }
    };
  }

  /* ---------- 启动 ---------- */
  if(!state.tasks) state.tasks=window.DEFAULT_TASKS.map(function(t){return JSON.parse(JSON.stringify(t));});
  if(!state.scores){ state.scores=getDefaultScores(); S.set('scores',state.scores); }
  if(!state.dailyLog) state.dailyLog={};
  if(!state.videoProgress) state.videoProgress={};
  if(!state.pomoLog) state.pomoLog={};
  if(!state.srs) state.srs={};
  if(!state.videoNotes) state.videoNotes=[];
  if(!state.examPapers) state.examPapers=[];
  S.save();
  render(); // 秒开骨架

  // 首屏时探测内置视频，决定标签显示（全量版/轻量版）
  (function(){
    var first=DL.manifest().filter(function(r){return r.type==='video';})[0];
    if(!first||!first.videoFile) return;
    try{
      var x=new XMLHttpRequest();
      x.open('HEAD','data/video/'+first.videoFile.split('/').pop(),true);
      x.onload=function(){ window.__VIDEO_BUNDLED__=(x.status===200||x.status===206||x.status===0); window.__VIDEO_PROBED__=true; if(currentTab==='home'||currentTab==='me') render(); };
      x.onerror=function(){ window.__VIDEO_BUNDLED__=false; window.__VIDEO_PROBED__=true; };
      x.send(null);
    }catch(e){}
  })();
  DL.ready(function(){ dataReady=true; render(); });
  setTimeout(function(){ if(!dataReady){ dataReady=true; render(); } },4000);

  $('#btnSettings').onclick=function(){ currentTab='me'; render(); };
  $('#btnTheme').onclick=function(){ toggleTheme(); if(currentTab==='me') render(); };
  $('#btnPomo').onclick=function(){ currentTab='tools'; render(); };
  $('#btnSearch').onclick=function(){ showGlobalSearch(); };
})();
