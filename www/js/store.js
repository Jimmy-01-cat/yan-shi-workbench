/* 本地持久化存储（localStorage 封装） */
(function(){
  var KEY = 'yan Shi Workbench v1';
  var defaults = {
    exam: 'kaoyan',
    notes: [],
    customQuestions: [], // 用户自行导入的题目
    tasks: null,
    wrong: [],       // 错题 id 列表
    favorites: [],   // 收藏题目 id 列表
    stats: { total:0, correct:0 },
    dailyLog: {},    // { 'YYYY-MM-DD': { count, correct, minutes } }
    videoProgress: {}, // { resId: { time, duration, speed, done } }
    examDates: {
      kaoyan: '2026-12-19',
      jiaozi: '2027-03-06'
    },
    scores: null,    // 各科目成绩记录
    settings: { dailyGoal: 20, theme: 'light', speed: 1.0, pomoMinutes: 25 },
    pomoLog: {},     // { 'YYYY-MM-DD': 完成的番茄数 }
    quizProgress: null, // 断点续练快照
    srs: {},         // { [questionId]: { due, interval, reps, lapses, ease } } 间隔重复
    videoNotes: [],  // { id, resId, time, text, created } 视频时间戳笔记
    examPapers: []   // 模考历史记录
  };

  function load(){
    try{
      var raw = localStorage.getItem(KEY);
      if(!raw) return JSON.parse(JSON.stringify(defaults));
      var data = JSON.parse(raw);
      for(var k in defaults){
        if(!(k in data)) data[k] = JSON.parse(JSON.stringify(defaults[k]));
      }
      // settings 子字段补齐
      for(var sk in defaults.settings){
        if(!(sk in data.settings)) data.settings[sk] = defaults.settings[sk];
      }
      return data;
    }catch(e){
      console.error('load error', e);
      return JSON.parse(JSON.stringify(defaults));
    }
  }

  var state = load();
  var onSaveError = null;

  window.Store = {
    get: function(){ return state; },
    onError: function(fn){ onSaveError = fn; },
    save: function(){
      try{ localStorage.setItem(KEY, JSON.stringify(state)); return true; }
      catch(e){ console.error('save error', e); if(onSaveError) onSaveError(e); return false; }
    },
    set: function(path, value){
      var parts = path.split('.');
      var obj = state;
      for(var i=0;i<parts.length-1;i++){
        if(!obj[parts[i]]) obj[parts[i]] = {};
        obj = obj[parts[i]];
      }
      obj[parts[parts.length-1]] = value;
      return this.save();
    },
    replace: function(data){
      if(!data || typeof data !== 'object') return false;
      for(var k in defaults){
        if(k in data) state[k] = data[k];
      }
      return this.save();
    },
    reset: function(){
      state = JSON.parse(JSON.stringify(defaults));
      this.save();
    }
  };
})();
