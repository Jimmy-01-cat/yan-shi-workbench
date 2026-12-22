/* 研师工作台 2.0 - 主应用逻辑 */
(function(){
  'use strict';
  var $ = function(s, root){ return (root||document).querySelector(s); };
  var $$ = function(s, root){ return Array.prototype.slice.call((root||document).querySelectorAll(s)); };
  var main = $('#main');
  var modalMask = $('#modalMask');
  var modal = $('#modal');
  var toastEl = $('#toast');
  var S = window.Store;
  var state = S.get();
  var currentTab = 'home';
  var modalOpen = false;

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
  function toast(msg){
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function(){ toastEl.hidden = true; }, 2000);
  }
  function openModal(html){
    modal.innerHTML = html;
    modalMask.hidden = false;
    modalOpen = true;
  }
  function closeModal(){
    var v=document.getElementById('resVideo');
    if(v){ try{ v.pause(); v.removeAttribute('src'); v.load(); }catch(e){} }
    modalOpen = false;
    modalMask.hidden = true;
  }
  modalMask.addEventListener('click', function(e){ if(e.target===modalMask) closeModal(); });
  document.addEventListener('keydown', function(e){
    if(e.key==='Escape' && modalOpen) closeModal();
  });
  S.onError(function(){ toast('存储空间不足，建议到「我的」导出备份'); });

  function examName(){ return state.exam==='kaoyan'?'考研':'教资'; }
  function otherExam(){ return state.exam==='kaoyan'?'jiaozi':'kaoyan'; }
  function daysUntil(dateStr){
    if(!dateStr) return null;
    var target = new Date(dateStr+'T00:00:00');
    var now = new Date(); now.setHours(0,0,0,0);
    return Math.round((target-now)/86400000);
  }
  function todayLog(){
    var d=state.dailyLog||(state.dailyLog={});
    if(!d[today()]) d[today()]={count:0,correct:0,minutes:0};
    return d[today()];
  }
  function fmtMin(sec){
    sec=Math.max(0,Math.floor(sec||0));
    var m=Math.floor(sec/60), s=sec%60;
    return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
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
  function isCorrect(q, sel){
    if(!sel || sel.length!==q.answer.length) return false;
    return q.answer.every(function(i){ return sel.indexOf(i)>=0; });
  }

  /* ---------- 路由 ---------- */
  function render(){
    state = S.get();
    applyTheme();
    var fn = { home:renderHome, library:renderLibrary, bank:renderBank, notes:renderNotes,
               plan:renderPlan, me:renderMe, tools:renderTools }[currentTab];
    fn();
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

  /* ---------- 首页 ---------- */
  var QUOTES=['每一次坚持，都在靠近上岸','今天的努力，是明天的底气','慢慢来，比较快','保持节奏，稳住心态','你只管努力，时间会给答案'];
  function renderHome(){
    var exam = state.exam;
    var days = daysUntil(state.examDates[exam]);
    var log = todayLog();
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
        '<div class="cd-box"><b>'+accuracy+'%</b><span>总正确率</span></div>'+
      '</div>'+
      '<div class="hero-quote"><span>「'+QUOTES[new Date().getDate()%QUOTES.length]+'」</span><span>🔥 连续 '+streakDays()+' 天</span></div>'+
    '</div>';

    html += '<div class="section-title"><h3>快捷入口</h3><span class="more" id="switchExam">切换到'+(exam==='kaoyan'?'教资':'考研')+' ›</span></div>';
    html += '<div class="grid2">'+
      '<button class="module m-indigo" data-go="library"><span class="m-ico">▤</span><div><b>资料库</b><small>'+(window.RESOURCE_MANIFEST?window.RESOURCE_MANIFEST.length:0)+'份 · 全文搜索</small></div></button>'+
      '<button class="module m-violet" data-go="bank"><span class="m-ico">✎</span><div><b>刷题练习</b><small>'+allQuestions().length+'题 · 错题重做</small></div></button>'+
      '<button class="module m-emerald" data-go="notes"><span class="m-ico">✦</span><div><b>我的笔记</b><small>知识点 · 摘抄</small></div></button>'+
      '<button class="module m-amber" data-go="plan"><span class="m-ico">▦</span><div><b>学习计划</b><small>'+todo.length+'项待办 · 打卡</small></div></button>'+
      '<button class="module m-cyan" data-go="tools"><span class="m-ico">⏱</span><div><b>效率工具</b><small>番茄钟 · 模考计时</small></div></button>'+
      '<button class="module m-rose" data-go="me"><span class="m-ico">◉</span><div><b>成绩与备份</b><small>模考 · 数据导出</small></div></button>'+
    '</div>';

    html += '<div class="section-title"><h3>学习概览</h3></div>';
    html += '<div class="card"><div class="stat-row">'+
      '<div><b>'+state.notes.length+'</b><span>笔记</span></div>'+
      '<div><b>'+state.wrong.length+'</b><span>错题</span></div>'+
      '<div><b>'+(state.tasks||[]).filter(function(t){return t.done;}).length+'</b><span>完成任务</span></div>'+
      '<div><b>'+Object.keys(state.pomoLog||{}).reduce(function(a,k){return a+(state.pomoLog[k]||0);},0)+'</b><span>番茄数</span></div>'+
      '</div><div class="progress"><i style="width:'+dailyPct+'%"></i></div>'+
      '<div class="muted" style="text-align:center;margin-top:7px">今日目标 '+state.settings.dailyGoal+' 题 · 已完成 '+log.count+' 题（'+dailyPct+'%）</div></div>';

    html += '<div class="section-title"><h3>近 7 日打卡</h3><span class="more" data-go="tools">查看统计 ›</span></div>';
    html += renderHeatmap(7);

    html += '<div class="section-title"><h3>待办任务</h3><span class="more" data-go="plan">查看全部 ›</span></div>';
    if(todo.length){
      todo.slice(0,3).forEach(function(t){
        html += '<div class="list-item"><div class="li-ico">▦</div><div class="li-main"><b>'+esc(t.text)+'</b><small>学习计划</small></div><span class="tag todo">待办</span></div>';
      });
    } else {
      html += '<div class="card muted" style="text-align:center">暂无待办，去「计划」添加吧</div>';
    }

    main.innerHTML = html;
    var sw = $('#switchExam');
    if(sw) sw.onclick = function(){
      state.exam = otherExam(); S.set('exam', state.exam); bankFilter.exam = state.exam; render(); toast('已切换到'+examName());
    };
    $$('[data-go]', main).forEach(function(b){ b.onclick = function(){ currentTab=b.dataset.go; render(); }; });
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
    out+='</div><div class="heat-legend">少 <i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i> 多</div></div>';
    return out;
  }

  /* ---------- 题库 ---------- */
  var bankFilter = { exam:null, subject:'全部', type:'全部', onlyWrong:false, onlyFav:false, keyword:'' };
  var quiz = state.quizProgress || null;
  function filteredQuestions(){
    bankFilter.exam = bankFilter.exam || state.exam;
    var k=(bankFilter.keyword||'').toLowerCase();
    return allQuestions().filter(function(q){
      if(q.exam!==bankFilter.exam) return false;
      if(bankFilter.subject!=='全部' && q.subject!==bankFilter.subject) return false;
      if(bankFilter.type!=='全部' && q.type!==bankFilter.type) return false;
      if(bankFilter.onlyWrong && state.wrong.indexOf(q.id)<0) return false;
      if(bankFilter.onlyFav && state.favorites.indexOf(q.id)<0) return false;
      if(k && (q.q+(q.explain||'')).toLowerCase().indexOf(k)<0) return false;
      return true;
    });
  }
  function saveQuiz(){ state.quizProgress=quiz; S.save(); }
  function renderBank(){
    if(quiz){ renderQuiz(); return; }
    var exam = bankFilter.exam || state.exam;
    var cfg = window.EXAM_CONFIG[exam];
    var list = filteredQuestions();
    var html = '';
    html += '<div class="seg" id="bankSeg">'+
      '<button data-exam="kaoyan" class="'+(exam==='kaoyan'?'active':'')+'">考研 408</button>'+
      '<button data-exam="jiaozi" class="'+(exam==='jiaozi'?'active':'')+'">教资计算机</button>'+
    '</div>';
    html += '<div class="card">'+
      '<input id="bankSearch" type="search" placeholder="搜题干、知识点、解析…" value="'+esc(bankFilter.keyword)+'" style="margin-bottom:10px">'+
      '<div class="row" style="margin-bottom:8px"><b>筛选</b><span class="muted">共 '+list.length+' 题</span></div>'+
      '<div><span class="chip'+(bankFilter.subject==='全部'?'':' gray')+'" data-subject="全部">全部科目</span>'+
      cfg.subjects.map(function(s){ return '<span class="chip'+(bankFilter.subject===s?'':' gray')+'" data-subject="'+esc(s)+'">'+esc(s)+'</span>'; }).join('')+'</div>'+
      '<div><span class="chip'+(bankFilter.type==='全部'?'':' gray')+'" data-type="全部">全部题型</span>'+
      ['single','multiple','judge'].map(function(t){ return '<span class="chip'+(bankFilter.type===t?'':' gray')+'" data-type="'+t+'">'+typeName(t)+'</span>'; }).join('')+'</div>'+
      '<div><span class="chip'+(bankFilter.onlyWrong?'':' gray')+'" id="fWrong">错题本 ('+state.wrong.length+')</span>'+
      '<span class="chip'+(bankFilter.onlyFav?'':' gray')+'" id="fFav">收藏 ('+state.favorites.length+')</span>'+
      '<span class="chip gray" id="fImport">导入题目</span></div>'+
    '</div>';
    if(state.quizProgress && state.quizProgress.list && state.quizProgress.list.length){
      html += '<button class="btn ghost block" id="resumeQuiz" style="margin-bottom:10px">▶ 继续上次练习（第 '+(state.quizProgress.idx+1)+'/'+state.quizProgress.list.length+' 题）</button>';
    }
    html += '<button class="btn block" id="startQuiz" '+(list.length?'':'disabled')+'>开始练习（'+list.length+' 题）</button>';
    html += '<div style="height:14px"></div>';
    if(list.length){
      list.slice(0,40).forEach(function(q){
        var isWrong = state.wrong.indexOf(q.id)>=0, isFav = state.favorites.indexOf(q.id)>=0;
        html += '<div class="list-item"><div class="li-ico">✎</div><div class="li-main"><b>'+esc(q.q.slice(0,50))+(q.q.length>50?'…':'')+'</b>'+
          '<small>'+esc(q.subject)+' · '+typeName(q.type)+(isWrong?' · 错题':'')+(q.custom?' · 导入':'')+'</small></div>'+
          (q.custom?'<button class="del-q" data-delq="'+esc(q.id)+'" title="删除">×</button>':'')+
          '<button class="fav-btn" data-id="'+esc(q.id)+'" title="收藏">'+(isFav?'★':'☆')+'</button></div>';
      });
      if(list.length>40) html += '<p class="muted" style="text-align:center;padding:10px">仅显示前 40 条，可搜索或加筛选缩小范围</p>';
    } else {
      html += '<div class="empty"><div class="e-ico">✎</div>该筛选下暂无题目</div>';
    }
    main.innerHTML = html;
    var searchInput=$('#bankSearch'), searchTimer=null;
    searchInput.oninput=function(){
      var v=this.value.trim(); clearTimeout(searchTimer);
      searchTimer=setTimeout(function(){ bankFilter.keyword=v; renderBank(); var el=$('#bankSearch'); if(el){el.focus();el.setSelectionRange(v.length,v.length);} },260);
    };
    $$('#bankSeg button').forEach(function(b){ b.onclick=function(){ bankFilter.exam=b.dataset.exam; bankFilter.subject='全部'; bankFilter.keyword=''; quiz=null; render(); }; });
    $$('[data-subject]',main).forEach(function(b){ b.onclick=function(){ bankFilter.subject=b.dataset.subject; render(); }; });
    $$('[data-type]',main).forEach(function(b){ b.onclick=function(){ bankFilter.type=b.dataset.type; render(); }; });
    $('#fWrong').onclick=function(){ bankFilter.onlyWrong=!bankFilter.onlyWrong; render(); };
    $('#fFav').onclick=function(){ bankFilter.onlyFav=!bankFilter.onlyFav; render(); };
    $('#fImport').onclick=function(){ showImportQuestions(exam, cfg.subjects); };
    $$('[data-delq]',main).forEach(function(b){
      b.onclick=function(){
        if(!confirm('删除这道导入的题目？')) return;
        state.customQuestions = state.customQuestions.filter(function(q){ return q.id!==b.dataset.delq; });
        S.set('customQuestions', state.customQuestions); render(); toast('已删除');
      };
    });
    $('#startQuiz').onclick=function(){
      if(!list.length) return;
      quiz={ list:list.slice(), idx:0, answers:{}, submitted:false }; saveQuiz(); render();
    };
    var res=$('#resumeQuiz');
    if(res) res.onclick=function(){ quiz=state.quizProgress; render(); };
    $$('.fav-btn',main).forEach(function(b){
      b.onclick=function(){
        var id=b.dataset.id, i=state.favorites.indexOf(id);
        if(i>=0){ state.favorites.splice(i,1); toast('已取消收藏'); } else { state.favorites.push(id); toast('已收藏'); }
        S.set('favorites',state.favorites); render();
      };
    });
  }

  function renderQuiz(){
    var q = quiz.list[quiz.idx];
    if(!q){ quiz=null; render(); return; }
    var selected = quiz.answers[q.id]||[];
    var html='';
    html += '<div class="row" style="margin-bottom:12px"><button id="quizBack" class="btn ghost sm">← 退出</button>'+
      '<span class="muted">第 '+(quiz.idx+1)+' / '+quiz.list.length+' 题</span></div>';
    html += '<div class="progress" style="margin:0 0 14px"><i style="width:'+Math.round((quiz.idx+1)/quiz.list.length*100)+'%"></i></div>';
    html += '<div class="card">';
    html += '<div style="margin-bottom:10px" class="row"><div><span class="tag '+q.exam+'">'+esc(q.subject)+'</span> <span class="chip gray">'+typeName(q.type)+'</span></div>'+
      '<button class="fav-btn" data-id="'+esc(q.id)+'">'+(state.favorites.indexOf(q.id)>=0?'★':'☆')+'</button></div>';
    html += '<div class="quiz-q">'+esc(q.q)+'</div>';
    var letters=['A','B','C','D','E','F'];
    q.options.forEach(function(o,i){
      var cls='option';
      if(quiz.submitted){
        var correct = q.answer.indexOf(i)>=0, picked = selected.indexOf(i)>=0;
        if(correct) cls+=' correct';
        else if(picked) cls+=' wrong';
      } else if(selected.indexOf(i)>=0) cls+=' selected';
      html += '<div class="'+cls+'" data-opt="'+i+'"><span class="opt-key">'+letters[i]+'</span><span>'+esc(o)+'</span></div>';
    });
    if(quiz.submitted){
      html += '<div class="explain"><b>'+(isCorrect(q,selected)?'✓ 回答正确':'✗ 回答错误')+'</b><br>正确答案：'+q.answer.map(function(i){return letters[i];}).join('')+'<br><br>'+esc(q.explain)+'</div>';
    }
    html += '</div>';
    if(!quiz.submitted){
      html += '<button class="btn block" id="submitAnswer" '+(selected.length?'':'disabled')+'>提交答案</button>';
    } else {
      html += '<div class="btn-row">'+
        (quiz.idx>0?'<button class="btn ghost" id="prevQuestion">← 上一题</button>':'')+
        (quiz.idx < quiz.list.length-1 ? '<button class="btn" id="nextQuestion">下一题 ›</button>' : '<button class="btn emerald" id="finishQuiz">完成练习 🎉</button>')+
      '</div>';
    }
    main.innerHTML = html;
    $$('[data-opt]', main).forEach(function(el){
      el.onclick = function(){
        if(quiz.submitted) return;
        var i = parseInt(el.dataset.opt,10);
        var arr = quiz.answers[q.id] || [];
        if(q.type==='single' || q.type==='judge') arr = [i];
        else { var p=arr.indexOf(i); if(p>=0) arr.splice(p,1); else arr.push(i); }
        quiz.answers[q.id]=arr;
        // 局部更新选项样式，不重绘整页
        $$('[data-opt]',main).forEach(function(node){
          var ni=parseInt(node.dataset.opt,10);
          node.classList.toggle('selected', arr.indexOf(ni)>=0);
        });
        var sub=$('#submitAnswer'); if(sub) sub.disabled = !arr.length;
        saveQuiz();
      };
    });
    var favBtn=$('.fav-btn',main);
    if(favBtn) favBtn.onclick=function(){
      var id=q.id,i=state.favorites.indexOf(id);
      if(i>=0){state.favorites.splice(i,1);toast('已取消收藏');}else{state.favorites.push(id);toast('已收藏');}
      S.set('favorites',state.favorites); favBtn.textContent=(i>=0?'☆':'★');
    };
    $('#quizBack').onclick=function(){ saveQuiz(); toast('进度已保存，可随时继续'); currentTab='bank'; render(); };
    var sub=$('#submitAnswer');
    if(sub) sub.onclick=function(){
      var q2=quiz.list[quiz.idx], sel=quiz.answers[q2.id]||[];
      if(!sel.length){toast('请选择答案');return;}
      quiz.submitted=true;
      var ok=isCorrect(q2,sel);
      state.stats.total++; if(ok) state.stats.correct++;
      var lg=todayLog(); lg.count++; if(ok) lg.correct++;
      var wi=state.wrong.indexOf(q2.id);
      if(!ok && wi<0) state.wrong.push(q2.id);
      if(ok && wi>=0) state.wrong.splice(wi,1);
      S.set('stats',state.stats); S.set('wrong',state.wrong); S.set('dailyLog',state.dailyLog);
      saveQuiz(); renderQuiz();
    };
    var prev=$('#prevQuestion');
    if(prev) prev.onclick=function(){ quiz.idx--; quiz.submitted=false; saveQuiz(); renderQuiz(); };
    var nx=$('#nextQuestion');
    if(nx) nx.onclick=function(){ quiz.idx++; quiz.submitted=false; saveQuiz(); renderQuiz(); };
    var fin=$('#finishQuiz');
    if(fin) fin.onclick=function(){
      var total=quiz.list.length, correct=0;
      quiz.list.forEach(function(q2){ if(isCorrect(q2,quiz.answers[q2.id]||[])) correct++; });
      quiz=null; state.quizProgress=null; S.save(); render();
      openModal('<h3>练习完成 🎉</h3><div class="big-num">'+correct+' / '+total+'</div><p class="muted" style="text-align:center">正确率 '+Math.round(correct/total*100)+'%，答错的题目已加入错题本。</p><button class="btn block" id="modalOk" style="margin-top:14px">好的</button>');
      $('#modalOk').onclick=closeModal;
    };
  }

  /* ---------- 导入题目 ---------- */
  function showImportQuestions(exam, subjects){
    var sample = '[\n  {"exam":"'+exam+'","subject":"'+(subjects[0]||'数据结构')+'","type":"single","q":"题干（ ）","options":["A","B","C","D"],"answer":[0],"explain":"解析"}\n]';
    openModal('<h3>导入题目 <span class="close" id="mClose">×</span></h3>'+
      '<p class="muted" style="line-height:1.7;margin-top:-4px">粘贴 JSON 数组批量导入，或从 TXT/JSON 文件读取。字段：exam、subject、type(single/multiple/judge)、q、options、answer(从0开始的索引数组)、explain。</p>'+
      '<div class="field"><label>归属考试</label><select id="iExam"><option value="kaoyan" '+(exam==='kaoyan'?'selected':'')+'>考研 408</option><option value="jiaozi" '+(exam==='jiaozi'?'selected':'')+'>教资计算机</option></select></div>'+
      '<div class="field"><label>科目</label><select id="iSubject">'+subjects.map(function(s){return '<option>'+esc(s)+'</option>';}).join('')+'</select></div>'+
      '<div class="field"><label>JSON 内容</label><textarea id="iJson" style="min-height:170px;font-family:monospace;font-size:12px" placeholder="'+esc(sample).replace(/"/g,'&quot;')+'"></textarea></div>'+
      '<div class="btn-row"><label class="btn ghost sm" style="position:relative;overflow:hidden">选择文件<input type="file" id="iFile" accept=".txt,.json" style="position:absolute;left:0;top:0;opacity:0;width:100%;height:100%"></label>'+
      '<button class="btn sm" id="iImport">导入</button></div>');
    $('#mClose').onclick=closeModal;
    var fileEl=$('#iFile');
    fileEl.onchange=function(){
      var f=fileEl.files && fileEl.files[0]; if(!f) return;
      var reader=new FileReader();
      reader.onload=function(){ $('#iJson').value=reader.result; toast('文件已读入，请点导入'); };
      reader.readAsText(f);
    };
    $('#iImport').onclick=function(){
      var raw=$('#iJson').value.trim();
      if(!raw){ toast('请粘贴 JSON 内容'); return; }
      var arr;
      try{ arr=JSON.parse(raw); }catch(e){ toast('JSON 格式错误：'+e.message); return; }
      if(!Array.isArray(arr)){ toast('必须是 JSON 数组'); return; }
      var ie=$('#iExam').value, is=$('#iSubject').value, added=0;
      arr.forEach(function(q,idx){
        if(!q || !q.q || !q.options || !q.answer) return;
        if(!Array.isArray(q.options) || !Array.isArray(q.answer)) return;
        var type=q.type||'single';
        if(['single','multiple','judge'].indexOf(type)<0) type='single';
        state.customQuestions.push({
          id:'u'+Date.now()+'-'+idx+'-'+Math.floor(Math.random()*100000),
          exam:q.exam||ie, subject:q.subject||is, type:type,
          q:String(q.q), options:q.options.map(function(o){return String(o);}),
          answer:q.answer.map(function(a){return parseInt(a,10)||0;}),
          explain:q.explain||'（导入题目暂无解析）', custom:true
        });
        added++;
      });
      if(!added){ toast('没有有效题目，请检查格式'); return; }
      S.set('customQuestions', state.customQuestions);
      closeModal(); bankFilter.exam=ie; bankFilter.subject='全部'; bankFilter.keyword=''; quiz=null; render();
      toast('成功导入 '+added+' 道题');
    };
  }

  /* ---------- 资料库（全文搜索 + 视频播放器）---------- */
  function gzipB64ToText(b64){
    try{
      var bin=atob(b64), bytes=new Uint8Array(bin.length);
      for(var i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
      var ds=new DecompressionStream('gzip');
      var stream=new Blob([bytes]).stream().pipeThrough(ds);
      return new Response(stream).text();
    }catch(e){ return Promise.resolve('（当前环境无法解压文本，请复制内容粘贴到笔记）'); }
  }
  function resourceText(id){
    var T=window.RESOURCE_TEXTS||{};
    return T[id]?gzipB64ToText(T[id]):Promise.resolve('（该资料为扫描版，暂未提取文字；可在原生文件管理器中打开原PDF阅读）');
  }
  var libState={ subject:'全部', category:'全部', keyword:'', limit:60 };
  var textCache={};
  function getResourceText(id){
    if(textCache[id]) return textCache[id];
    textCache[id]=resourceText(id);
    return textCache[id];
  }
  function searchInTexts(keyword, callback){
    var T=window.RESOURCE_TEXTS||{}, ids=Object.keys(T), found={}, batch=25, i=0;
    var k=keyword.toLowerCase();
    function step(){
      var end=Math.min(i+batch, ids.length);
      var jobs=ids.slice(i,end).map(function(id){
        return getResourceText(id).then(function(t){
          if(t && t.toLowerCase().indexOf(k)>=0) found[id]=true;
        }).catch(function(){});
      });
      Promise.all(jobs).then(function(){
        i=end;
        if(i<ids.length) setTimeout(step,0); else callback(found);
      });
    }
    if(ids.length) step(); else callback(found);
  }
  function renderLibrary(){
    var M=window.RESOURCE_MANIFEST||[];
    var subjects=['全部'], cats=['全部'];
    M.forEach(function(r){ if(subjects.indexOf(r.subject)<0) subjects.push(r.subject); if(cats.indexOf(r.category)<0) cats.push(r.category); });
    var totalGB=(M.reduce(function(s,r){return s+(r.bytes||0);},0)/2**30).toFixed(1);
    var videoCount=M.filter(function(r){return r.type==='video';}).length;
    var html='<div class="section-title"><h3>资料库</h3><span class="muted">'+M.length+' 份 · '+videoCount+' 视频 · '+totalGB+'GB</span></div>';
    html+='<div class="card">'+
      '<input id="libSearch" type="search" placeholder="搜索资料名称 / 全文关键词（如：二叉树、新课改）" value="'+esc(libState.keyword)+'">'+
      '<div class="row" style="gap:8px;margin-top:10px">'+
      '<select id="libSubject" style="flex:1">'+subjects.map(function(s){return '<option '+(s===libState.subject?'selected':'')+'>'+esc(s)+'</option>';}).join('')+'</select>'+
      '<select id="libCat" style="flex:1">'+cats.map(function(s){return '<option '+(s===libState.category?'selected':'')+'>'+esc(s)+'</option>';}).join('')+'</select>'+
      '</div><p class="muted" id="libStatus" style="margin:10px 0 0">文本已压缩内嵌，离线可搜可读；视频已内嵌，支持倍速与续播。</p></div>';
    html+='<div id="libList"></div>';
    main.innerHTML=html;
    var fullMatches=null, searchToken=0, debounce=null;
    function paint(){
      var list=M.filter(function(r){
        if(libState.subject!=='全部'&&r.subject!==libState.subject) return false;
        if(libState.category!=='全部'&&r.category!==libState.category) return false;
        if(libState.keyword){
          var k=libState.keyword.toLowerCase();
          if((r.name+r.rel+r.subject+r.category).toLowerCase().indexOf(k)>=0) return true;
          return fullMatches && fullMatches[r.id];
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
        return '<div class="list-item" data-res="'+esc(r.id)+'"><div class="li-ico '+(isV?'video':(r.name.toLowerCase().endsWith('.md')?'md':'pdf'))+'">'+(isV?'▶':'▤')+'</div>'+
          '<div class="li-main"><b>'+esc(r.name)+'</b><div class="muted" style="margin-top:3px">'+
          esc(r.subject)+' · '+esc(r.category)+' · '+(isV?'约'+Math.round((r.duration||0)/60)+'分 / '+mb+'MB':(r.pages||0)+'页 / '+(r.chars||0)+'字')+'</div></div>'+
          badge+'<span style="color:var(--primary);font-weight:700">›</span></div>';
      }).join('')+(list.length>libState.limit?'<button class="btn ghost block" id="libMore" style="margin-top:8px">加载更多（已显示 '+shown.length+' / '+list.length+'）</button>':'');
      $$('[data-res]',el).forEach(function(node){ node.onclick=function(){ showResource(node.dataset.res); }; });
      var more=$('#libMore');
      if(more) more.onclick=function(){ libState.limit+=60; paint(); };
    }
    function refresh(){
      var k=libState.keyword; libState.limit=60;
      if(k.length>=2){
        fullMatches=null; paint();
        var st=++searchToken;
        $('#libStatus').textContent='正在全文检索“'+k+'”，首次搜索需解压文本…';
        clearTimeout(debounce);
        debounce=setTimeout(function(){
          searchInTexts(k, function(found){
            if(st!==searchToken) return;
            fullMatches=found; paint();
            $('#libStatus').textContent='全文搜索“'+k+'”：'+Object.keys(found).length+' 份资料正文命中';
          });
        },260);
      }else{ searchToken++; clearTimeout(debounce); fullMatches=null; paint(); $('#libStatus').textContent='输入至少2个字可搜索正文；文本已压缩内嵌，离线可读。'; }
    }
    $('#libSearch').oninput=function(){ libState.keyword=this.value.trim(); refresh(); };
    $('#libSubject').onchange=function(){ libState.subject=this.value; refresh(); };
    $('#libCat').onchange=function(){ libState.category=this.value; refresh(); };
    refresh();
  }
  function showResource(id){
    var M=window.RESOURCE_MANIFEST||[], r=M.filter(function(x){return x.id===id;})[0];
    if(!r) return;
    if(r.type==='video'){
      var vf = r.videoFile ? ('data/video/'+r.videoFile.split('/').pop()) : '';
      var dur = r.duration ? (' · 约'+Math.round(r.duration/60)+'分钟') : '';
      var prog=(state.videoProgress||{})[r.id]||{};
      var speeds=[0.75,1,1.25,1.5,1.75,2,2.5,3];
      var curSpeed=prog.speed||state.settings.speed||1;
      if(vf){
        openModal('<h3>'+esc(r.name)+' <span class="close" id="mClose">×</span></h3>'+
          '<p class="muted" style="margin:-6px 0 10px">内置视频'+dur+' · '+Math.round(r.bytes/1048576)+'MB · 离线可看 · 自动记忆进度</p>'+
          '<div class="player-wrap"><video id="resVideo" controls playsinline preload="metadata" style="max-height:56vh" src="'+esc(vf)+'">您的浏览器不支持视频播放</video></div>'+
          '<div class="player-panel"><div class="speed-row"><span class="sp-label">播放倍速</span>'+
          speeds.map(function(sp){ return '<button class="speed-btn '+(sp===curSpeed?'on':'')+'" data-speed="'+sp+'">'+sp+'×</button>'; }).join('')+
          '</div><div class="player-ctrl">'+
          '<button class="btn ghost sm" id="vBack">« 后退15秒</button>'+
          '<button class="btn ghost sm" id="vFwd">前进15秒 ›»</button>'+
          '<button class="btn ghost sm" id="vDone">'+(prog.done?'✓ 已看完':'标记看完')+'</button></div>'+
          '<p class="muted" id="vProg" style="margin:9px 0 0">进度自动保存，下次打开可续播</p></div>'+
          '<button class="btn block ghost" id="mClose2" style="margin-top:10px">关闭</button>');
        var v=$('#resVideo');
        v.playbackRate=curSpeed;
        var saveProg=function(){
          var p=state.videoProgress||(state.videoProgress={});
          p[r.id]={time:Math.floor(v.currentTime||0),duration:Math.floor(v.duration||r.duration||0),speed:v.playbackRate,done:p[r.id]&&p[r.id].done};
          S.set('videoProgress',p);
        };
        var progTimer=setInterval(saveProg,5000);
        var stopVid=function(){
          clearInterval(progTimer); saveProg();
          try{ v.pause(); }catch(e){}
          closeModal();
        };
        $('#mClose').onclick=$('#mClose2').onclick=stopVid;
        modalMask.addEventListener('click', function once(e){ if(e.target===modalMask){ clearInterval(progTimer); saveProg(); modalMask.removeEventListener('click',once); } });
        if(prog.time>5 && prog.time<(r.duration||prog.duration||Infinity)-10){
          v.addEventListener('loadedmetadata', function(){
            try{ v.currentTime=prog.time; $('#vProg').textContent='已续播至 '+fmtMin(prog.time)+' / '+fmtMin(v.duration||r.duration||0); }catch(e){}
          });
        }
        $$('.speed-btn',modal).forEach(function(b){
          b.onclick=function(){
            var sp=parseFloat(b.dataset.speed);
            v.playbackRate=sp;
            $$('.speed-btn',modal).forEach(function(x){ x.classList.toggle('on',x===b); });
            toast('已切换为 '+sp+'× 倍速'); saveProg();
          };
        });
        $('#vBack').onclick=function(){ v.currentTime=Math.max(0,v.currentTime-15); saveProg(); };
        $('#vFwd').onclick=function(){ v.currentTime=Math.min(v.duration||Infinity,v.currentTime+15); saveProg(); };
        $('#vDone').onclick=function(){
          var p=state.videoProgress||(state.videoProgress={});
          p[r.id]=p[r.id]||{}; p[r.id].done=!p[r.id].done;
          S.set('videoProgress',p);
          $('#vDone').textContent=p[r.id].done?'✓ 已看完':'标记看完'; toast(p[r.id].done?'已标记看完':'已取消标记');
        };
      }else{
        openModal('<h3>'+esc(r.name)+' <span class="close" id="mClose">×</span></h3>'+
          '<p class="muted">该视频未压入安装包。用手机文件管理器进入 Android/data/com.yanshi.workbench/files 打开对应文件即可播放。</p>'+
          '<p class="muted">原始路径：'+esc(r.rel)+'</p><button class="btn block" id="mClose2">关闭</button>');
        $('#mClose').onclick=$('#mClose2').onclick=closeModal;
      }
      return;
    }
    openModal('<h3>'+esc(r.name)+' <span class="close" id="mClose">×</span></h3>'+
      '<p class="muted" style="margin:-6px 0 10px">'+esc(r.subject)+' · '+esc(r.category)+' · '+r.pages+'页 · 来源 '+esc(r.src)+'</p>'+
      '<div class="btn-row" style="margin-bottom:10px"><button class="btn sm" id="resCopy">复制全文</button><button class="btn sm ghost" id="resNote">存为笔记</button></div>'+
      '<pre id="resText" style="white-space:pre-wrap;word-break:break-all;max-height:52vh;overflow:auto;background:var(--bg);padding:13px;border-radius:12px;font-size:13px;line-height:1.7">正在载入…</pre>');
    $('#mClose').onclick=closeModal;
    getResourceText(id).then(function(txt){
      var el=$('#resText'); if(!el) return; el.textContent=txt||'（无文本内容）';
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
    var notes = state.notes.slice().sort(function(a,b){ return b.time-a.time; });
    var html = '<div class="section-title"><h3>我的笔记</h3><button class="btn sm" id="addNote">+ 新建笔记</button></div>';
    if(notes.length){
      notes.forEach(function(n){
        html += '<div class="note-card" data-edit="'+esc(n.id)+'"><h4>'+esc(n.title)+'</h4><p>'+esc(n.content)+'</p>'+
          '<div class="note-foot"><span>'+esc(n.exam==='kaoyan'?'考研':'教资')+' · '+new Date(n.time).toLocaleDateString()+' · 点击编辑</span>'+
          '<button data-del="'+esc(n.id)+'">删除</button></div></div>';
      });
    } else {
      html += '<div class="empty"><div class="e-ico">✦</div>还没有笔记，点击右上角新建</div>';
    }
    main.innerHTML = html;
    $('#addNote').onclick = function(){ showNoteEditor(); };
    $$('[data-edit]',main).forEach(function(el){
      el.onclick=function(e){ if(e.target && e.target.dataset && e.target.dataset.del) return; showNoteEditor(el.dataset.edit); };
    });
    $$('[data-del]',main).forEach(function(b){
      b.onclick=function(e){
        e.stopPropagation(); if(!confirm('确定删除这条笔记？')) return;
        state.notes = state.notes.filter(function(n){ return n.id!==b.dataset.del; });
        S.set('notes',state.notes); render(); toast('已删除');
      };
    });
  }
  function showNoteEditor(id){
    var editing = id ? state.notes.filter(function(n){ return n.id===id; })[0] : null;
    openModal('<h3>'+(editing?'编辑笔记':'新建笔记')+' <span class="close" id="mClose">×</span></h3>'+
      '<div class="field"><label>标题</label><input id="nTitle" value="'+esc(editing?editing.title:'')+'" placeholder="例如：排序算法复杂度总结"></div>'+
      '<div class="field"><label>内容（可直接编辑）</label><textarea id="nContent" placeholder="记录知识点、摘抄、心得…">'+esc(editing?editing.content:'')+'</textarea></div>'+
      '<div class="field"><label>归属</label><select id="nExam"><option value="kaoyan" '+((editing?editing.exam:state.exam)==='kaoyan'?'selected':'')+'>考研 408</option><option value="jiaozi" '+((editing?editing.exam:state.exam)==='jiaozi'?'selected':'')+'>教资计算机</option></select></div>'+
      '<button class="btn block" id="nSave">保存笔记</button>'+
      (editing?'<button class="btn block danger" id="nDelete" style="margin-top:10px">删除这条笔记</button>':''));
    $('#mClose').onclick=closeModal;
    $('#nSave').onclick=function(){
      var title=$('#nTitle').value.trim(), content=$('#nContent').value.trim();
      if(!title || !content){ toast('标题和内容都要填哦'); return; }
      if(editing){ editing.title=title; editing.content=content; editing.exam=$('#nExam').value; editing.time=Date.now(); }
      else state.notes.push({ id:'n'+Date.now(), title:title, content:content, exam:$('#nExam').value, time:Date.now() });
      S.set('notes',state.notes); closeModal(); render(); toast('笔记已保存');
    };
    if(editing) $('#nDelete').onclick=function(){
      if(!confirm('确定删除这条笔记？')) return;
      state.notes = state.notes.filter(function(n){ return n.id!==id; });
      S.set('notes',state.notes); closeModal(); render(); toast('已删除');
    };
  }

  /* ---------- 计划 ---------- */
  function renderPlan(){
    var tasks = state.tasks || [];
    var done = tasks.filter(function(t){return t.done;}).length;
    var html='';
    html += '<div class="card"><div class="stat-row"><div><b>'+tasks.length+'</b><span>总任务</span></div>'+
      '<div><b>'+done+'</b><span>已完成</span></div><div><b>'+(tasks.length-done)+'</b><span>待完成</span></div></div>'+
      '<div class="progress"><i style="width:'+(tasks.length?Math.round(done/tasks.length*100):0)+'%"></i></div></div>';
    html += '<div class="section-title"><h3>任务清单</h3><button class="btn sm" id="addTask">+ 添加任务</button></div>';
    if(tasks.length){
      tasks.forEach(function(t){
        html += '<div class="task '+(t.done?'done':'')+'"><div class="chk" data-toggle="'+esc(t.id)+'">'+(t.done?'✓':'')+'</div>'+
          '<div class="t-body"><b>'+esc(t.text)+'</b><small>'+(t.exam==='kaoyan'?'考研':'教资')+'</small></div>'+
          '<button class="del" data-deltask="'+esc(t.id)+'">×</button></div>';
      });
    } else {
      html += '<div class="empty"><div class="e-ico">▦</div>暂无任务，点击添加开始规划</div>';
    }
    main.innerHTML=html;
    $('#addTask').onclick=function(){
      openModal('<h3>添加任务 <span class="close" id="mClose">×</span></h3>'+
        '<div class="field"><label>任务内容</label><input id="tText" placeholder="例如：完成一套数学真题"></div>'+
        '<div class="field"><label>归属</label><select id="tExam"><option value="kaoyan" '+(state.exam==='kaoyan'?'selected':'')+'>考研</option><option value="jiaozi" '+(state.exam==='jiaozi'?'selected':'')+'>教资</option></select></div>'+
        '<button class="btn block" id="tSave">保存任务</button>');
      $('#mClose').onclick=closeModal;
      $('#tSave').onclick=function(){
        var text=$('#tText').value.trim(); if(!text){toast('请输入任务内容');return;}
        state.tasks.push({ id:'t'+Date.now(), text:text, exam:$('#tExam').value, done:false });
        S.set('tasks',state.tasks); closeModal(); render(); toast('任务已添加');
      };
    };
    $$('[data-toggle]',main).forEach(function(el){
      el.onclick=function(){
        var t=state.tasks.filter(function(x){return x.id===el.dataset.toggle;})[0];
        if(t) t.done=!t.done;
        S.set('tasks',state.tasks); render();
      };
    });
    $$('[data-deltask]',main).forEach(function(b){
      b.onclick=function(){
        state.tasks=state.tasks.filter(function(x){return x.id!==b.dataset.deltask;});
        S.set('tasks',state.tasks); render();
      };
    });
  }

  /* ---------- 效率工具：番茄钟 + 模考计时 + 学习统计 ---------- */
  var pomo = { timer:null, remain:0, running:false, mode:'focus' };
  var examTimer = { timer:null, remain:0, running:false };
  function renderTools(){
    var pomoMin=state.settings.pomoMinutes||25;
    if(!pomo.running && !pomo.remain) pomo.remain=pomoMin*60;
    var pct=Math.round((1-pomo.remain/(pomoMin*60))*100);
    var html='';
    html+='<div class="section-title"><h3>番茄钟</h3><span class="muted">专注 '+pomoMin+' 分钟</span></div>';
    html+='<div class="card" style="text-align:center">'+
      '<div class="pomo-circle" id="pomoCircle" style="--pomo:'+Math.max(0,Math.min(100,pct))+'%"><div class="pomo-inner"><b id="pomoTime">'+fmtMin(pomo.remain)+'</b><span>'+(pomo.mode==='focus'?'专注中':'休息中')+'</span></div></div>'+
      '<div class="btn-row" style="justify-content:center;max-width:280px;margin:0 auto">'+
      '<button class="btn" id="pomoToggle">'+(pomo.running?'暂停':'开始专注')+'</button>'+
      '<button class="btn ghost" id="pomoReset">重置</button></div>'+
      '<div style="margin-top:12px"><button class="chip gray" id="pomoSet">设置时长</button><button class="chip gray" id="pomoBreak">休息5分钟</button></div>'+
    '</div>';

    html+='<div class="section-title"><h3>模考计时器</h3></div>';
    html+='<div class="card">'+
      '<div class="row"><div><b id="examClock" style="font-size:28px;font-weight:800;font-variant-numeric:tabular-nums">'+fmtMin(examTimer.remain||180*60)+'</b>'+
      '<div class="muted" id="examLabel">考研 408 · 180 分钟</div></div>'+
      '<button class="chip gray" id="examPreset">切换科目</button></div>'+
      '<div class="btn-row" style="margin-top:12px"><button class="btn emerald" id="examToggle">'+(examTimer.running?'暂停':'开始计时')+'</button>'+
      '<button class="btn ghost" id="examReset">重置</button></div>'+
    '</div>';

    html+='<div class="section-title"><h3>学习统计</h3></div>';
    html+=renderHeatmap(14);
    var logs=state.dailyLog||{}, days=Object.keys(logs).sort().reverse().slice(0,7);
    var totalQ=0,totalC=0;
    days.forEach(function(k){ totalQ+=logs[k].count||0; totalC+=logs[k].correct||0; });
    html+='<div class="card"><div class="stat-row"><div><b>'+totalQ+'</b><span>近7天刷题</span></div>'+
      '<div><b>'+(totalQ?Math.round(totalC/totalQ*100):0)+'%</b><span>近7天正确率</span></div>'+
      '<div><b>'+streakDays()+'</b><span>连续打卡</span></div></div></div>';
    main.innerHTML=html;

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
              toast('🍅 完成一个番茄！休息一下吧');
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
    var presets=[{label:'考研 408 · 180 分钟',sec:180*60},{label:'教资计算机 · 120 分钟',sec:120*60},{label:'自定义 45 分钟',sec:45*60}];
    var pIdx=0;
    $('#examPreset').onclick=function(){
      pIdx=(pIdx+1)%presets.length;
      clearInterval(examTimer.timer); examTimer.running=false; examTimer.remain=presets[pIdx].sec;
      $('#examLabel').textContent=presets[pIdx].label; $('#examClock').textContent=fmtMin(examTimer.remain);
      $('#examToggle').textContent='开始计时'; toast(presets[pIdx].label);
    };
    $('#examToggle').onclick=function(){
      if(examTimer.running){ clearInterval(examTimer.timer); examTimer.running=false; this.textContent='继续计时'; }
      else{
        if(!examTimer.remain) examTimer.remain=presets[pIdx].sec;
        examTimer.running=true; this.textContent='暂停';
        examTimer.timer=setInterval(function(){
          examTimer.remain--;
          var el=$('#examClock'); if(el) el.textContent=fmtMin(examTimer.remain);
          if(examTimer.remain<=0){ clearInterval(examTimer.timer); examTimer.running=false; toast('⏰ 模考时间到！'); render(); }
        },1000);
      }
    };
    $('#examReset').onclick=function(){ clearInterval(examTimer.timer); examTimer.running=false; examTimer.remain=presets[pIdx].sec; render(); };
  }

  /* ---------- 我的：成绩 + 考试日期 + 备份 ---------- */
  function getDefaultScores(){
    var out={};
    ['kaoyan','jiaozi'].forEach(function(k){
      out[k]=window.EXAM_CONFIG[k].defaults.map(function(d){
        return {subject:d.subject,score:d.correct,total:d.total,date:'示例'};
      });
    });
    return out;
  }
  function renderMe(){
    var exam=state.exam, cfg=window.EXAM_CONFIG[exam];
    var scores = state.scores || getDefaultScores();
    var html='';
    html += '<div class="card"><div class="section-title nodeco" style="margin:0 0 10px"><h3>模考成绩 · '+cfg.name+'</h3><button class="btn sm" id="addScore">+ 记录</button></div>';
    scores[exam].forEach(function(s){
      html += '<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b>'+esc(s.subject)+'</b><div class="muted">'+esc(s.date)+'</div></div>'+
        '<div style="text-align:right"><b style="color:var(--primary);font-size:18px">'+s.score+'</b><span class="muted"> / '+s.total+'</span></div></div>';
    });
    html += '</div>';
    html += '<div class="card"><div class="section-title nodeco" style="margin:0 0 10px"><h3>考试日期</h3></div>'+
      '<div class="field" style="margin:0"><label>考研初试日期</label><input type="date" id="dateKaoyan" value="'+esc(state.examDates.kaoyan)+'"></div>'+
      '<div class="field" style="margin:10px 0 0"><label>教资笔试日期</label><input type="date" id="dateJiaozi" value="'+esc(state.examDates.jiaozi)+'"></div>'+
      '<button class="btn block sm" id="saveDates" style="margin-top:12px">保存日期</button></div>';
    html += '<div class="card"><div class="section-title nodeco" style="margin:0 0 10px"><h3>外观与设置</h3></div>'+
      '<div class="btn-row"><button class="btn ghost sm" id="toggleTheme">'+(state.settings.theme==='dark'?'☀ 切换浅色':'☾ 切换深色')+'</button>'+
      '<button class="btn ghost sm" id="setGoal">每日目标：'+state.settings.dailyGoal+' 题</button></div>'+
      '<div class="muted" style="margin-top:10px">默认视频倍速：<b>'+(state.settings.speed||1)+'×</b>（在视频内调整后自动记住）</div></div>';
    html += '<div class="card"><div class="section-title nodeco" style="margin:0 0 10px"><h3>数据备份</h3></div>'+
      '<p class="muted" style="line-height:1.6;margin:0 0 10px">笔记、错题、打卡和成绩保存在本机。换手机或清理缓存前，请先导出备份文件。</p>'+
      '<div class="btn-row"><button class="btn emerald sm" id="exportData">导出备份</button><button class="btn ghost sm" id="importData">恢复备份</button></div>'+
      '<input type="file" id="backupFile" accept=".json" hidden></div>';
    html += '<button class="btn block danger" id="resetAll" style="margin-top:6px">清空所有数据</button>';
    html += '<div class="muted" style="text-align:center;margin-top:16px">研师工作台 v2.0 · 数据保存在本机</div>';
    main.innerHTML=html;

    $('#addScore').onclick=function(){
      openModal('<h3>记录成绩 <span class="close" id="mClose">×</span></h3>'+
        '<div class="field"><label>科目</label><select id="sSubj">'+cfg.subjects.map(function(s){return '<option>'+esc(s)+'</option>';}).join('')+'</select></div>'+
        '<div class="field"><label>得分</label><input type="number" id="sScore" placeholder="得分"></div>'+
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
      state.examDates.kaoyan=$('#dateKaoyan').value;
      state.examDates.jiaozi=$('#dateJiaozi').value;
      S.set('examDates',state.examDates); render(); toast('日期已保存');
    };
    $('#toggleTheme').onclick=function(){ toggleTheme(); render(); };
    $('#setGoal').onclick=function(){
      openModal('<h3>每日刷题目标 <span class="close" id="mClose">×</span></h3>'+
        '<div class="field"><label>每天刷题数</label><input type="number" id="gVal" min="1" max="999" value="'+state.settings.dailyGoal+'"></div>'+
        '<button class="btn block" id="gSave">保存</button>');
      $('#mClose').onclick=closeModal;
      $('#gSave').onclick=function(){
        var g=parseInt($('#gVal').value,10); if(g>0){ state.settings.dailyGoal=g; S.set('settings',state.settings); closeModal(); render(); toast('目标已更新'); }
      };
    };
    $('#exportData').onclick=function(){
      var blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
      var a=document.createElement('a'); a.href=URL.createObjectURL(blob);
      a.download='研师工作台备份-'+today()+'.json'; a.click();
      setTimeout(function(){URL.revokeObjectURL(a.href);},3000); toast('备份已导出');
    };
    $('#importData').onclick=function(){ $('#backupFile').click(); };
    $('#backupFile').onchange=function(){
      var f=this.files&&this.files[0]; if(!f) return;
      var rd=new FileReader();
      rd.onload=function(){
        try{
          var d=JSON.parse(rd.result);
          if(!confirm('恢复备份将覆盖当前笔记、错题、成绩等数据，确定继续？')) return;
          S.replace(d); render(); toast('备份已恢复');
        }catch(e){ toast('备份文件格式错误'); }
      };
      rd.readAsText(f); this.value='';
    };
    $('#resetAll').onclick=function(){
      if(confirm('确定清空所有笔记、任务、成绩和统计？此操作不可撤销。')){
        S.reset(); toast('已清空'); render();
      }
    };
  }
  function toggleTheme(){
    var next=(state.settings.theme==='dark')?'light':'dark';
    state.settings.theme=next; S.set('settings',state.settings); applyTheme();
    toast(next==='dark'?'已切换深色模式':'已切换浅色模式');
  }

  /* ---------- 启动 ---------- */
  if(!state.tasks) state.tasks = window.DEFAULT_TASKS.map(function(t){return JSON.parse(JSON.stringify(t));});
  if(!state.scores) { state.scores=getDefaultScores(); S.set('scores',state.scores); }
  if(!state.dailyLog) state.dailyLog={};
  if(!state.videoProgress) state.videoProgress={};
  if(!state.pomoLog) state.pomoLog={};
  S.save();
  render();

  $('#btnSettings').onclick=function(){ currentTab='me'; render(); };
  $('#btnTheme').onclick=function(){ toggleTheme(); if(currentTab==='me') render(); };
  $('#btnPomo').onclick=function(){ currentTab='tools'; render(); };
})();
