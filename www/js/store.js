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
    examDates: {
      kaoyan: '',   // YYYY-MM-DD
      jiaozi: ''
    },
    scores: null,    // 各科目成绩记录
    settings: { dailyGoal: 20 }
  };

  function load(){
    try{
      var raw = localStorage.getItem(KEY);
      if(!raw) return JSON.parse(JSON.stringify(defaults));
      var data = JSON.parse(raw);
      // 合并默认值（兼容升级）
      for(var k in defaults){
        if(!(k in data)) data[k] = JSON.parse(JSON.stringify(defaults[k]));
      }
      return data;
    }catch(e){
      console.error('load error', e);
      return JSON.parse(JSON.stringify(defaults));
    }
  }

  var state = load();

  window.Store = {
    get: function(){ return state; },
    save: function(){
      try{ localStorage.setItem(KEY, JSON.stringify(state)); }
      catch(e){ console.error('save error', e); }
    },
    set: function(path, value){
      var parts = path.split('.');
      var obj = state;
      for(var i=0;i<parts.length-1;i++) obj = obj[parts[i]];
      obj[parts[parts.length-1]] = value;
      this.save();
    },
    reset: function(){
      state = JSON.parse(JSON.stringify(defaults));
      this.save();
    }
  };
})();
