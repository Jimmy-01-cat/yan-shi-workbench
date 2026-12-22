/* 按需数据加载器：manifest 同步秒开，重型题库/正文/分块索引异步加载 */
(function(){
  'use strict';
  var cache = {};
  var pending = {};
  var ready = false;

  function parseJsVar(text, name, fallback){
    var marker = 'window.' + name + '=';
    var i = text.indexOf(marker);
    if(i < 0) return fallback;
    var start = text.indexOf('[', i);
    var startObj = text.indexOf('{', i);
    if(startObj >= 0 && (start < 0 || startObj < start)) start = startObj;
    if(start < 0) return fallback;
    var end = text.lastIndexOf(start === startObj ? '}' : ']');
    try{ return JSON.parse(text.slice(start, end + 1)); }
    catch(e){ console.error('parse ' + name + ' failed', e); return fallback; }
  }

  /* 首屏立即可用：manifest.json（110KB） */
  var manifest = [];
  try{
    var xhr = new XMLHttpRequest();
    xhr.open('GET', 'data/manifest.json', false);
    xhr.send(null);
    if(xhr.status === 200 || xhr.status === 0) manifest = JSON.parse(xhr.responseText);
  }catch(e){ console.error('manifest load failed', e); }
  window.RESOURCE_MANIFEST = manifest;
  cache.manifest = manifest;
  var callbacks = [];
  window.DataLoader = {
    manifest: function(){ return manifest; },
    isReady: function(){ return ready; }
  };
  function fireReady(){
    ready = true;
    callbacks.forEach(function(fn){ try{ fn(); }catch(e){ console.error(e); } });
    callbacks = [];
  }
  window.DataLoader.ready = function(cb){ if(ready) cb(); else callbacks.push(cb); };

  function load(name, url, parser){
    if(name in cache) return Promise.resolve(cache[name]);
    if(pending[name]) return pending[name];
    pending[name] = fetch(url).then(function(r){
      if(!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
      return parser(r);
    }).then(function(v){ cache[name] = v; return v; });
    return pending[name];
  }

  window.DataLoader.questions = function(){
    return load('questions', 'js/questions-meta.json', function(r){ return r.json(); }).then(function(qs){
      window.GITHUB_QUESTION_BANK = qs;
      return qs;
    });
  };
  window.DataLoader.texts = function(){
    return load('texts', 'js/resources.js', function(r){ return r.text().then(function(t){ return parseJsVar(t, 'RESOURCE_TEXTS', {}); }); }).then(function(t){
      window.RESOURCE_TEXTS = t;
      return t;
    });
  };
  window.DataLoader.chunks = function(){
    return load('chunks', 'js/text-chunks.json', function(r){ return r.json(); });
  };
  window.DataLoader.preloadCore = function(){
    return Promise.all([window.DataLoader.questions(), window.DataLoader.texts()]);
  };

  // 内置视频探测由 app.js 的 resolveVideo 在需要时执行（避免与首屏渲染竞态）
  window.__VIDEO_BUNDLED__ = false;
  window.__VIDEO_PROBED__ = false;

  // 后台静默预热题库与文本，首屏渲染不被阻塞
  setTimeout(function(){ window.DataLoader.preloadCore().then(fireReady, fireReady); }, 300);
})();
