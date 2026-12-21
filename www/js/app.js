/* 研师工作台 - 主应用逻辑 */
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

  /* ---------- 通用工具 ---------- */
  function esc(s){
    return String(s==null?'':s).replace(/[&<>"']/g,function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function toast(msg){
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function(){ toastEl.hidden = true; }, 1900);
  }
  function openModal(html){
    modal.innerHTML = html;
    modalMask.hidden = false;
  }
  function closeModal(){
    var v=document.getElementById('resVideo'); if(v){try{v.pause();v.removeAttribute('src');v.load();}catch(e){}}
    modalMask.hidden = true;
  }
  modalMask.addEventListener('click', function(e){ if(e.target===modalMask) closeModal(); });

  function examName(){ return state.exam==='kaoyan'?'考研':'教资'; }
  function otherExam(){ return state.exam==='kaoyan'?'jiaozi':'kaoyan'; }
  function fmtDate(d){ return d?d:'未设置'; }

  /* 倒计时计算 */
  function daysUntil(dateStr){
    if(!dateStr) return null;
    var target = new Date(dateStr+'T00:00:00');
    var now = new Date();
    now.setHours(0,0,0,0);
    return Math.round((target-now)/86400000);
  }

  /* ---------- 路由 ---------- */
  var currentTab = 'home';
  function render(){
    state = S.get();
    var fn = { home:renderHome, library:renderLibrary, bank:renderBank, notes:renderNotes, plan:renderPlan, me:renderMe }[currentTab];
    fn();
    $$('.tab').forEach(function(b){ b.classList.toggle('active', b.dataset.tab===currentTab); });
    main.scrollTop = 0;
  }
  $$('.tab').forEach(function(b){
    b.addEventListener('click', function(){ currentTab = b.dataset.tab; render(); });
  });

  /* ---------- 首页 ---------- */
  function renderHome(){
    var exam = state.exam;
    var days = daysUntil(state.examDates[exam]);
    var cfg = window.EXAM_CONFIG[exam];
    var accuracy = state.stats.total ? Math.round(state.stats.correct/state.stats.total*100) : 0;
    var html = '';

    html += '<div class="hero">'+
      '<h2>'+examName()+'备考 · 每一天都算数</h2>'+
      '<p>坚持就是胜利，今天也要加油！</p>'+
      '<div class="countdown">'+
        '<div class="cd-box"><b>'+(days===null?'—':(days>=0?days:'已考'))+'</b><span>距离考试(天)</span></div>'+
        '<div class="cd-box"><b>'+state.stats.total+'</b><span>累计刷题</span></div>'+
        '<div class="cd-box"><b>'+accuracy+'%</b><span>正确率</span></div>'+
      '</div></div>';

    html += '<div class="section-title"><h3>快捷入口</h3><span class="more" id="switchExam">切换到'+(exam==='kaoyan'?'教资':'考研')+' ›</span></div>';
    html += '<div class="grid2">'+
      '<button class="module m-indigo" data-go="library"><span class="m-ico">▤</span><div><b>资料库</b><small>'+(window.RESOURCE_MANIFEST?window.RESOURCE_MANIFEST.length:0)+'份 · 全文搜索</small></div></button>'+
      '<button class="module m-indigo" data-go="bank"><span class="m-ico">✎</span><div><b>刷题练习</b><small>章节 · 真题 · 错题</small></div></button>'+
      '<button class="module m-amber" data-go="notes"><span class="m-ico">▤</span><div><b>我的笔记</b><small>知识点 · 摘抄</small></div></button>'+
      '<button class="module m-emerald" data-go="plan"><span class="m-ico">▦</span><div><b>学习计划</b><small>任务 · 打卡</small></div></button>'+
      '<button class="module m-rose" data-go="me"><span class="m-ico">◉</span><div><b>成绩记录</b><small>模考 · 追踪</small></div></button>'+
    '</div>';

    html += '<div class="section-title"><h3>学习概览</h3></div>';
    html += '<div class="card"><div class="stat-row">'+
      '<div><b>'+state.notes.length+'</b><span>笔记</span></div>'+
      '<div><b>'+state.wrong.length+'</b><span>错题</span></div>'+
      '<div><b>'+(state.tasks||[]).filter(function(t){return t.done;}).length+'</b><span>完成任务</span></div>'+
      '</div><div class="progress"><i style="width:'+accuracy+'%"></i></div>'+
      '<div class="muted" style="text-align:center;margin-top:6px">今日目标 '+state.settings.dailyGoal+' 题 · 已完成 '+Math.min(state.stats.total,state.settings.dailyGoal)+' 题</div></div>';

    var pending = (state.tasks||[]).filter(function(t){return !t.done && t.exam===exam;}).slice(0,3);
    html += '<div class="section-title"><h3>待办任务</h3><span class="more" data-go="plan">查看全部 ›</span></div>';
    if(pending.length){
      pending.forEach(function(t){
        html += '<div class="list-item"><div class="li-main"><b>'+esc(t.text)+'</b><small>学习计划</small></div><span class="tag todo">待办</span></div>';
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

  /* ---------- 题库 ---------- */
  var bankFilter = { exam:null, subject:'全部', type:'全部', onlyWrong:false, onlyFav:false };
  var quiz = null; // { list, idx, answers, submitted }

  function allQuestions(){
    // 内置题库 + GitHub 开源题库 + 用户导入题库
    return (window.QUESTION_BANK||[]).concat(window.GITHUB_QUESTION_BANK||[]).concat(state.customQuestions||[]);
  }

  function filteredQuestions(){
    bankFilter.exam = bankFilter.exam || state.exam;
    return allQuestions().filter(function(q){
      if(q.exam!==bankFilter.exam) return false;
      if(bankFilter.subject!=='全部' && q.subject!==bankFilter.subject) return false;
      if(bankFilter.type!=='全部' && q.type!==bankFilter.type) return false;
      if(bankFilter.onlyWrong && state.wrong.indexOf(q.id)<0) return false;
      if(bankFilter.onlyFav && state.favorites.indexOf(q.id)<0) return false;
      return true;
    });
  }

  function renderBank(){
    if(quiz){ renderQuiz(); return; }
    var exam = bankFilter.exam || state.exam;
    var cfg = window.EXAM_CONFIG[exam];
    var list = filteredQuestions();
    var html = '';

    html += '<div class="seg" id="bankSeg">'+
      '<button data-exam="kaoyan" class="'+(exam==='kaoyan'?'active':'')+'">考研</button>'+
      '<button data-exam="jiaozi" class="'+(exam==='jiaozi'?'active':'')+'">教资</button>'+
    '</div>';

    html += '<div class="card" style="padding:12px 14px">'+
      '<div class="row" style="margin-bottom:10px"><b>筛选</b><span class="muted">共 '+list.length+' 题</span></div>'+
      '<div><span class="chip'+(bankFilter.subject==='全部'?'':' gray')+'" data-subject="全部">全部科目</span>'+
      cfg.subjects.map(function(s){ return '<span class="chip'+(bankFilter.subject===s?'':' gray')+'" data-subject="'+esc(s)+'">'+esc(s)+'</span>'; }).join('')+'</div>'+
      '<div style="margin-top:8px"><span class="chip'+(bankFilter.type==='全部'?'':' gray')+'" data-type="全部">全部题型</span>'+
      ['single','multiple','judge'].map(function(t){ var n={single:'单选',multiple:'多选',judge:'判断'}[t]; return '<span class="chip'+(bankFilter.type===t?'':' gray')+'" data-type="'+t+'">'+n+'</span>'; }).join('')+'</div>'+
      '<div style="margin-top:8px"><span class="chip'+(bankFilter.onlyWrong?'':' gray')+'" id="fWrong">只看错题</span>'+
      '<span class="chip'+(bankFilter.onlyFav?'':' gray')+'" id="fFav">我的收藏</span>'+
      '<span class="chip gray" id="fImport">导入题目</span></div>'+
    '</div>';

    html += '<button class="btn block" id="startQuiz" '+(list.length?'':'disabled style="opacity:.5"')+'>开始练习（'+list.length+' 题）</button>';
    html += '<div style="height:14px"></div>';

    if(list.length){
      list.slice(0,30).forEach(function(q){
        var isWrong = state.wrong.indexOf(q.id)>=0;
        var isFav = state.favorites.indexOf(q.id)>=0;
        html += '<div class="list-item"><div class="li-main"><b>'+esc(q.q.slice(0,40))+(q.q.length>40?'…':'')+'</b>'+
          '<small>'+esc(q.subject)+' · '+typeName(q.type)+(isWrong?' · 错题':'')+(q.custom?' · 导入':'')+'</small></div>'+
          (q.custom?'<button class="del-q" data-delq="'+q.id+'" title="删除">×</button>':'')+
          '<button class="fav-btn" data-id="'+q.id+'" title="收藏">'+(isFav?'★':'☆')+'</button></div>';
      });
    } else {
      html += '<div class="empty"><div class="e-ico">✎</div>该筛选下暂无题目</div>';
    }

    main.innerHTML = html;
    $$('#bankSeg button').forEach(function(b){ b.onclick=function(){ bankFilter.exam=b.dataset.exam; bankFilter.subject='全部'; quiz=null; render(); }; });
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
      quiz={ list:list.slice(), idx:0, answers:{}, submitted:false }; render();
    };
    $$('.fav-btn',main).forEach(function(b){
      b.onclick=function(){
        var id=b.dataset.id, i=state.favorites.indexOf(id);
        if(i>=0){ state.favorites.splice(i,1); toast('已取消收藏'); } else { state.favorites.push(id); toast('已收藏'); }
        S.set('favorites',state.favorites); render();
      };
    });
  }

  function typeName(t){ return {single:'单选',multiple:'多选',judge:'判断'}[t]||'题目'; }

  function renderQuiz(){
    var q = quiz.list[quiz.idx];
    var selected = quiz.answers[q.id]||[];
    var html='';
    html += '<div class="row" style="margin-bottom:14px"><button id="quizBack" class="btn ghost sm">← 退出</button>'+
      '<span class="muted">第 '+(quiz.idx+1)+' / '+quiz.list.length+' 题</span></div>';
    html += '<div class="card">';
    html += '<div style="margin-bottom:10px"><span class="tag '+q.exam+'">'+esc(q.subject)+'</span> <span class="chip gray">'+typeName(q.type)+'</span>'+
      '<button class="fav-btn" data-id="'+q.id+'" style="float:right">'+(state.favorites.indexOf(q.id)>=0?'★':'☆')+'</button></div>';
    html += '<div class="quiz-q">'+esc(q.q)+'</div>';
    var letters=['A','B','C','D','E','F'];
    q.options.forEach(function(o,i){
      var cls='option';
      if(quiz.submitted){
        var correct = q.answer.indexOf(i)>=0;
        var picked = selected.indexOf(i)>=0;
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
      html += '<button class="btn block" id="submitAnswer" '+(selected.length?'':'disabled style="opacity:.5"')+'>提交答案</button>';
    } else {
      if(quiz.idx < quiz.list.length-1)
        html += '<button class="btn block" id="nextQuestion">下一题 ›</button>';
      else
        html += '<button class="btn block" id="finishQuiz">完成练习</button>';
    }
    main.innerHTML = html;

    $$('[data-opt]', main).forEach(function(el){
      el.onclick = function(){
        if(quiz.submitted) return;
        var i = parseInt(el.dataset.opt,10);
        var arr = quiz.answers[q.id] || [];
        if(q_type(quiz.list[quiz.idx])==='single' || q_type(quiz.list[quiz.idx])==='judge'){
          arr = [i];
        } else {
          var p=arr.indexOf(i); if(p>=0) arr.splice(p,1); else arr.push(i);
        }
        quiz.answers[q.id]=arr; renderQuiz();
      };
    });
    $('.fav-btn',main) && ($('.fav-btn',main).onclick=function(){
      var id=q.id,i=state.favorites.indexOf(id);
      if(i>=0){state.favorites.splice(i,1);toast('已取消收藏');}else{state.favorites.push(id);toast('已收藏');}
      S.set('favorites',state.favorites); renderQuiz();
    });
    $('#quizBack').onclick=function(){ quiz=null; render(); };
    var sub=$('#submitAnswer');
    if(sub) sub.onclick=function(){
      var q2=quiz.list[quiz.idx], sel=quiz.answers[q2.id]||[];
      if(!sel.length){toast('请选择答案');return;}
      quiz.submitted=true;
      var ok=isCorrect(q2,sel);
      state.stats.total++; if(ok) state.stats.correct++;
      var wi=state.wrong.indexOf(q2.id);
      if(!ok && wi<0) state.wrong.push(q2.id);
      if(ok && wi>=0) state.wrong.splice(wi,1);
      S.set('stats',state.stats); S.set('wrong',state.wrong);
      renderQuiz();
    };
    var nx=$('#nextQuestion');
    if(nx) nx.onclick=function(){ quiz.idx++; quiz.submitted=false; renderQuiz(); };
    var fin=$('#finishQuiz');
    if(fin) fin.onclick=function(){
      var total=quiz.list.length, correct=0;
      quiz.list.forEach(function(q2){ if(isCorrect(q2,quiz.answers[q2.id]||[])) correct++; });
      quiz=null; render();
      openModal('<h3>练习完成 🎉</h3><div class="big-num">'+correct+' / '+total+'</div><p class="muted">正确率 '+Math.round(correct/total*100)+'%，答错的题目已加入错题本。</p><button class="btn block" id="modalOk">好的</button>');
      $('#modalOk').onclick=closeModal;
    };
  }
  function q_type(q){ return q.type; }
  function isCorrect(q, sel){
    if(!sel || sel.length!==q.answer.length) return false;
    return q.answer.every(function(i){ return sel.indexOf(i)>=0; });
  }

  /* ---------- 资料库 ---------- */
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
  var libState={ subject:'全部', category:'全部', keyword:'', view:'list' };
  var textCache={};
  function getResourceText(id){
    if(textCache[id]) return textCache[id];
    textCache[id]=resourceText(id);
    return textCache[id];
  }
  /* 全文搜索：按需解压并缓存文本，关键词≥2字时匹配正文 */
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
    var subjects=['全部']; var cats=['全部'];
    M.forEach(function(r){ if(subjects.indexOf(r.subject)<0) subjects.push(r.subject); if(cats.indexOf(r.category)<0) cats.push(r.category); });
    var html='<div class="section-title"><h3>资料库 <span class="muted" style="font-size:13px;font-weight:400">共 '+M.length+' 份 · '+(function(){var s=0;M.forEach(function(r){s+=r.bytes||0;});return (s/2**30).toFixed(1);})()+'GB 原资源</span></h3></div>';
    html+='<div class="card" style="padding:12px">'+
      '<input id="libSearch" type="search" placeholder="搜索资料名称 / 全文关键词（如：二叉树、新课改）" value="'+esc(libState.keyword)+'" style="margin-bottom:10px">'+
      '<div class="row" style="gap:8px;flex-wrap:wrap">'+
      '<select id="libSubject" style="flex:1;min-width:120px">'+subjects.map(function(s){return '<option '+(s===libState.subject?'selected':'')+'>'+esc(s)+'</option>';}).join('')+'</select>'+
      '<select id="libCat" style="flex:1;min-width:120px">'+cats.map(function(s){return '<option '+(s===libState.category?'selected':'')+'>'+esc(s)+'</option>';}).join('')+'</select>'+
      '</div><p class="muted" id="libStatus" style="margin:10px 0 0;font-size:12px">文本已压缩内嵌，离线可搜可读；视频课为索引，可在文件管理器打开原文件。</p></div>';
    html+='<div id="libList"></div>';
    main.innerHTML=html;
    var fullMatches=null, searchToken=0;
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
      el.innerHTML=list.slice(0,120).map(function(r,i){
        var mb=Math.round((r.bytes||0)/1048576);
        return '<div class="list-item" data-res="'+r.id+'"><div class="li-main"><b>'+esc(r.name)+'</b><div class="muted" style="font-size:12px;margin-top:3px">'+
          esc(r.subject)+' · '+esc(r.category)+' · '+(r.type==='video'?'视频 '+mb+'MB':(r.pages||0)+'页 / '+(r.chars||0)+'字')+'</div></div><span style="color:var(--primary)">›</span></div>';
      }).join('')+(list.length>120?'<p class="muted" style="text-align:center;padding:10px">仅显示前 120 条，请输入关键词缩小范围</p>':'');
      $$('[data-res]',el).forEach(function(node){ node.onclick=function(){ showResource(node.dataset.res); }; });
    }
    function refresh(){
      var k=libState.keyword;
      if(k.length>=2){
        fullMatches=null; paint();
        var st=++searchToken;
        $('#libStatus').textContent='正在全文检索“'+k+'”，首次搜索需解压文本…';
        searchInTexts(k, function(found){
          if(st!==searchToken) return;
          fullMatches=found; paint();
          $('#libStatus').textContent='全文搜索“'+k+'”：'+Object.keys(found).length+' 份资料正文命中';
        });
      }else{ searchToken++; fullMatches=null; paint(); $('#libStatus').textContent='输入至少2个字可搜索正文；文本已压缩内嵌，离线可读。'; }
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
      var vf = r.videoFile ? ('data/'+r.videoFile) : '';
      var dur = r.duration ? (' · 约'+Math.round(r.duration/60)+'分钟') : '';
      if(vf){
        openModal('<h3>'+esc(r.name)+' <span class="close" id="mClose">×</span></h3>'+
          '<p class="muted" style="font-size:12px">内置视频'+dur+' · '+Math.round(r.bytes/1048576)+'MB · 离线可看</p>'+
          '<video id="resVideo" controls playsinline preload="metadata" style="width:100%;max-height:62vh;border-radius:10px;background:#000;display:block" src="'+esc(vf)+'">您的浏览器不支持视频播放</video>'+
          '<p class="muted" style="font-size:11px;margin-top:8px">若播放异常，可用手机文件管理器进入 Android/data/com.yanshi.workbench/files 打开对应文件。</p>'+
          '<button class="btn block" id="mClose2" style="margin-top:10px">关闭</button>');
        var stopVid=function(){ var v=document.getElementById('resVideo'); if(v){try{v.pause();}catch(e){}} closeModal(); };
        $('#mClose').onclick=$('#mClose2').onclick=stopVid;
      }else{
        openModal('<h3>'+esc(r.name)+' <span class="close" id="mClose">×</span></h3>'+
          '<p class="muted">视频课程（'+Math.round(r.bytes/1048576)+'MB）未压入安装包。用手机文件管理器进入 Android/data/com.yanshi.workbench/files 打开对应文件即可播放。</p>'+
          '<p class="muted">原始路径：'+esc(r.rel)+'</p><button class="btn block" id="mClose2">关闭</button>');
        $('#mClose').onclick=$('#mClose2').onclick=closeModal;
      }
      return;
    }
    openModal('<h3>'+esc(r.name)+' <span class="close" id="mClose">×</span></h3>'+
      '<p class="muted" style="font-size:12px">'+esc(r.subject)+' · '+esc(r.category)+' · '+r.pages+'页 · 来源 '+esc(r.src)+'</p>'+
      '<div class="row" style="margin:10px 0"><button class="btn sm" id="resCopy">复制全文</button><button class="btn sm ghost" id="resNote">存为笔记</button></div>'+
      '<pre id="resText" style="white-space:pre-wrap;word-break:break-all;max-height:55vh;overflow:auto;background:var(--card);padding:12px;border-radius:10px;font-size:13px;line-height:1.7">正在载入…</pre>');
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
        html += '<div class="note-card" data-edit="'+n.id+'"><h4>'+esc(n.title)+'</h4><p>'+esc(n.content)+'</p>'+
          '<div class="note-foot"><span>'+esc(n.exam==='kaoyan'?'考研':'教资')+' · '+new Date(n.time).toLocaleDateString()+' · 点击卡片可直接编辑</span>'+
          '<button data-del="'+n.id+'">删除</button></div></div>';
      });
    } else {
      html += '<div class="empty"><div class="e-ico">▤</div>还没有笔记，点击右上角新建</div>';
    }
    main.innerHTML = html;
    $('#addNote').onclick = function(){ showNoteEditor(); };
    $$('[data-edit]',main).forEach(function(el){
      el.onclick=function(e){
        if(e.target && e.target.dataset && e.target.dataset.del) return;
        showNoteEditor(el.dataset.edit);
      };
    });
    $$('[data-del]',main).forEach(function(b){
      b.onclick=function(e){
        e.stopPropagation();
        if(!confirm('确定删除这条笔记？')) return;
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
      if(editing){
        editing.title=title; editing.content=content; editing.exam=$('#nExam').value; editing.time=Date.now();
      } else {
        state.notes.push({ id:'n'+Date.now(), title:title, content:content, exam:$('#nExam').value, time:Date.now() });
      }
      S.set('notes',state.notes); closeModal(); render(); toast('笔记已保存');
    };
    if(editing) $('#nDelete').onclick=function(){
      if(!confirm('确定删除这条笔记？')) return;
      state.notes = state.notes.filter(function(n){ return n.id!==id; });
      S.set('notes',state.notes); closeModal(); render(); toast('已删除');
    };
  }

  /* ---------- 导入题目 ---------- */
  function showImportQuestions(exam, subjects){
    var sample = '[\n  {\n    "exam":"'+exam+'",\n    "subject":"'+(subjects[0]||'数据结构')+'",\n    "type":"single",\n    "q":"题干（ ）",\n    "options":["A","B","C","D"],\n    "answer":[0],\n    "explain":"解析"\n  }\n]';
    openModal('<h3>导入题目 <span class="close" id="mClose">×</span></h3>'+
      '<p class="muted" style="line-height:1.7;margin-top:-4px">粘贴 JSON 数组批量导入，或从 TXT 文件读取。字段：exam(kaoyan/jiaozi)、subject、type(single/multiple/judge)、q、options、answer(索引数组,从0开始)、explain。</p>'+
      '<div class="field"><label>选择归属考试</label><select id="iExam"><option value="kaoyan" '+(exam==='kaoyan'?'selected':'')+'>考研 408</option><option value="jiaozi" '+(exam==='jiaozi'?'selected':'')+'>教资计算机</option></select></div>'+
      '<div class="field"><label>选择科目</label><select id="iSubject">'+subjects.map(function(s){return '<option>'+esc(s)+'</option>';}).join('')+'</select></div>'+
      '<div class="field"><label>JSON 内容</label><textarea id="iJson" style="min-height:180px;font-family:monospace;font-size:13px" placeholder="'+esc(sample).replace(/"/g,'&quot;')+'"></textarea></div>'+
      '<div class="row"><label class="btn ghost sm" style="position:relative;overflow:hidden">选择TXT文件<input type="file" id="iFile" accept=".txt,.json" style="position:absolute;left:0;top:0;opacity:0;width:100%;height:100%"></label>'+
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
          id:'u'+Date.now()+'-'+idx+'-Math'+Math.floor(Math.random()*100000),
          exam:q.exam||ie, subject:q.subject||is, type:type,
          q:String(q.q), options:q.options.map(function(o){return String(o);}),
          answer:q.answer.map(function(a){return parseInt(a,10)||0;}),
          explain:q.explain||'（导入题目暂无解析）', custom:true
        });
        added++;
      });
      if(!added){ toast('没有有效题目，请检查格式'); return; }
      S.set('customQuestions', state.customQuestions);
      closeModal(); bankFilter.exam=ie; bankFilter.subject='全部'; quiz=null; render();
      toast('成功导入 '+added+' 道题');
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
        html += '<div class="task '+(t.done?'done':'')+'"><div class="chk" data-toggle="'+t.id+'">'+(t.done?'✓':'')+'</div>'+
          '<div class="t-body"><b>'+esc(t.text)+'</b><small>'+(t.exam==='kaoyan'?'考研':'教资')+'</small></div>'+
          '<button class="del" data-deltask="'+t.id+'">×</button></div>';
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

  /* ---------- 我的 ---------- */
  function renderMe(){
    var exam=state.exam, cfg=window.EXAM_CONFIG[exam];
    var scores = state.scores || getDefaultScores();
    var html='';
    html += '<div class="card"><div class="section-title" style="margin:0 0 10px"><h3>模考成绩 · '+cfg.name+'</h3><button class="btn sm ghost" id="addScore">+ 记录</button></div>';
    scores[exam].forEach(function(s){
      html += '<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b>'+esc(s.subject)+'</b><div class="muted">'+esc(s.date)+'</div></div>'+
        '<div style="text-align:right"><b style="color:var(--primary);font-size:18px">'+s.score+'</b><span class="muted"> / '+s.total+'</span></div></div>';
    });
    html += '</div>';

    html += '<div class="card"><div class="section-title" style="margin:0 0 10px"><h3>考试日期</h3></div>'+
      '<div class="field" style="margin:0"><label>考研初试日期</label><input type="date" id="dateKaoyan" value="'+esc(state.examDates.kaoyan)+'"></div>'+
      '<div class="field" style="margin:10px 0 0"><label>教资笔试日期</label><input type="date" id="dateJiaozi" value="'+esc(state.examDates.jiaozi)+'"></div>'+
      '<button class="btn block sm" id="saveDates" style="margin-top:12px">保存日期</button></div>';

    html += '<div class="card"><div class="section-title" style="margin:0 0 10px"><h3>设置</h3></div>'+
      '<div class="field" style="margin:0"><label>每日刷题目标</label><input type="number" id="dailyGoal" min="1" value="'+state.settings.dailyGoal+'"></div>'+
      '<button class="btn block sm ghost" id="saveGoal" style="margin-top:12px">保存目标</button></div>';

    html += '<button class="btn block danger" id="resetAll" style="margin-top:6px">清空所有数据</button>';
    html += '<div class="muted" style="text-align:center;margin-top:16px">研师工作台 v1.0 · 数据保存在本机</div>';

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
        state.scores[exam].unshift({subject:$('#sSubj').value,score:sc,total:tot,date:$('#sDate').value||new Date().toLocaleDateString()});
        S.set('scores',state.scores); closeModal(); render(); toast('成绩已记录');
      };
    };
    $('#saveDates').onclick=function(){
      state.examDates.kaoyan=$('#dateKaoyan').value;
      state.examDates.jiaozi=$('#dateJiaozi').value;
      S.set('examDates',state.examDates); render(); toast('日期已保存');
    };
    $('#saveGoal').onclick=function(){
      var g=parseInt($('#dailyGoal').value,10);
      if(g>0){ state.settings.dailyGoal=g; S.set('settings',state.settings); toast('目标已更新'); }
    };
    $('#resetAll').onclick=function(){
      if(confirm('确定清空所有笔记、任务、成绩和统计？此操作不可撤销。')){
        S.reset(); toast('已清空'); render();
      }
    };
  }
  function getDefaultScores(){
    var out={};
    ['kaoyan','jiaozi'].forEach(function(k){
      out[k]=window.EXAM_CONFIG[k].defaults.map(function(d){
        return {subject:d.subject,score:d.correct,total:d.total,date:'示例'};
      });
    });
    return out;
  }

  /* ---------- 启动 ---------- */
  if(!state.tasks) state.tasks = window.DEFAULT_TASKS.map(function(t){return JSON.parse(JSON.stringify(t));});
  if(!state.scores) { state.scores=getDefaultScores(); S.set('scores',state.scores); }
  S.save();
  render();

  // 设置按钮跳到「我的」
  $('#btnSettings').onclick=function(){ currentTab='me'; render(); };
})();
