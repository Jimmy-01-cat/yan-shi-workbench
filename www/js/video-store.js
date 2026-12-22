/* 视频在线播放 + 可选本地缓存：默认指向 GitHub Release 视频源，联网即可开箱播放；已看过的可缓存离线 */
(function(){
  'use strict';
  var DEFAULT_BASE='https://github.com/Jimmy-01-cat/yan-shi-workbench/releases/download/video-pack-v1';
  var DB='yanshi-video-cache', STORE='videos', db=null;
  function open(){
    if(db) return Promise.resolve(db);
    return new Promise(function(resolve,reject){
      if(!window.indexedDB){ reject(new Error('当前浏览器不支持本地视频缓存')); return; }
      var req=indexedDB.open(DB,1);
      req.onupgradeneeded=function(){ var d=req.result; if(!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE); };
      req.onsuccess=function(){ db=req.result; resolve(db); };
      req.onerror=function(){ reject(req.error); };
    });
  }
  function tx(mode,fn){
    return open().then(function(d){
      return new Promise(function(resolve,reject){
        var t=d.transaction(STORE,mode), s=t.objectStore(STORE), r=fn(s);
        t.oncomplete=function(){ resolve(r&&r.result); };
        t.onerror=function(){ reject(t.error); };
        if(r&&r.onerror) r.onerror=function(){ reject(r.error); };
      });
    });
  }
  var urlCache={};
  window.VideoStore={
    get:function(id){ return tx('readonly',function(s){return s.get(id);}); },
    put:function(id,blob){ if(urlCache[id]){ try{URL.revokeObjectURL(urlCache[id]);}catch(e){} delete urlCache[id]; }
      return tx('readwrite',function(s){return s.put(blob,id);}).then(function(){return blob;}); },
    remove:function(id){ if(urlCache[id]){ try{URL.revokeObjectURL(urlCache[id]);}catch(e){} delete urlCache[id]; }
      return tx('readwrite',function(s){return s.delete(id);}); },
    objectUrl:function(id,blob){ if(!urlCache[id]) urlCache[id]=URL.createObjectURL(blob); return urlCache[id]; },
    keys:function(){ return tx('readonly',function(s){return s.getAllKeys();}); },
    size:function(){
      return open().then(function(d){
        return new Promise(function(resolve){
          var t=d.transaction(STORE,'readonly'), s=t.objectStore(STORE), total=0, cur=s.openCursor();
          cur.onsuccess=function(e){ var c=e.target.result;
            if(c){ total+=(c.value&&c.value.size)||0; c.continue(); } else resolve(total); };
          cur.onerror=function(){ resolve(total); };
        });
      });
    },
    /* 默认视频源（GitHub Release）；用户可在设置里覆盖，清空后回到默认 */
    defaultBase:function(){ return DEFAULT_BASE; },
    baseUrl:function(v){
      if(v===undefined) return (localStorage.getItem('yanshi-video-base')||DEFAULT_BASE);
      localStorage.setItem('yanshi-video-base', v||'');
      return v||DEFAULT_BASE;
    },
    /* 流式下载单节视频，支持进度回调，不一次性占满内存 */
    download:function(id,url,onProgress){
      return fetch(url).then(function(r){
        if(!r.ok) throw new Error('HTTP '+r.status);
        var len=parseInt(r.headers.get('content-length')||'0',10);
        if(!r.body || !r.body.getReader){
          return r.blob().then(function(b){ if(onProgress) onProgress(1,1); return window.VideoStore.put(id,b); });
        }
        var reader=r.body.getReader(), chunks=[], got=0;
        function pump(){
          return reader.read().then(function(res){
            if(res.done){
              var blob=new Blob(chunks,{type:r.headers.get('content-type')||'video/mp4'});
              chunks=[];
              return window.VideoStore.put(id,blob).then(function(){ return blob; });
            }
            chunks.push(res.value); got+=res.value.length;
            if(onProgress) onProgress(got,len||got);
            return pump();
          });
        }
        return pump();
      });
    },
    importFile:function(id,file,onProgress){
      // 安卓 WebView 下 FileReader 读入大文件会耗尽内存，直接把 File 作为 Blob 存进 IndexedDB（零拷贝）
      if(file.size>2.5*1024*1024*1024) return Promise.reject(new Error('单个视频超过 2.5GB，建议先压缩'));
      if(onProgress) onProgress(file.size,file.size);
      return window.VideoStore.put(id,file);
    }
  };
})();
