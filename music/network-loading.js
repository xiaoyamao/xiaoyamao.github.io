/* Network adapter only. Native APlayer owns audio, traversal, parsing and lyric clock. */
(()=>{'use strict';
function attach(){
 const m=window.liveMusic,ap=m.ap,a=ap.audio,$=s=>document.querySelector(s),hint=$('#network-status'),lh=$('#lyric-status'),ph=$('#prefetch-status');
 const cache=new Map(),fragments=new Map(),attempted=new Set();let lyricAbort=null,lyricId=null,serial=0,prefetchAbort=null,epoch=0,waiting=false;
 function textLrc(text){const i=ap.list.index;if(!ap.list.audios[i])return;ap.list.audios[i].lrc=text;delete ap.lrc.parsed[i];ap.lrc.switch(i);ap.lrc.update();}
 function clearParsed(){ap.lrc.parsed=[];for(const t of ap.list.audios)t.lrc='[00:00.00]点击播放后加载当前歌词';}
 async function lyrics(force=false){
  const id=m.current(),t=m.catalog.tracks.find(t=>t.id===id);if(!t||(!force&&lyricId===id))return;
  lyricAbort?.abort();const token=++serial;lyricId=id;
  if(t.untimedLyrics){textLrc('[00:00.00]配套歌词无时间轴（正文见播放器）');lh.textContent='当前配套歌词无时间轴';return;}
  if(!t.lrc){textLrc('[00:00.00]无配套歌词');lh.textContent='当前歌曲无配套歌词';return;}
  if(cache.has(id)){textLrc(cache.get(id));lh.textContent='当前歌词已加载';return;}
  textLrc('[00:00.00]当前歌词加载中…');lh.textContent='当前歌词加载中…';
  const controller=lyricAbort=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{const r=await fetch(t.lrc,{signal:controller.signal,cache:'force-cache'});if(!r.ok)throw Error('HTTP '+r.status);const text=await r.text();if(token!==serial||m.current()!==id)return;
   cache.set(id,text);while(cache.size>3)cache.delete(cache.keys().next().value);textLrc(text);lh.textContent='当前歌词已加载';
  }catch(e){if(token!==serial||m.current()!==id)return;lyricId=null;textLrc('[00:00.00]歌词加载失败，可重试');lh.textContent='当前歌词加载失败；可点击重试';$('#retry-current').hidden=false;
  }finally{clearTimeout(timeout);}
 }
 function cancel(){epoch++;prefetchAbort?.abort();prefetchAbort=null;}
 function ahead(){let end=a.currentTime;for(let i=0;i<a.buffered.length;i++)if(a.buffered.start(i)<=a.currentTime+.2&&a.buffered.end(i)>end)end=a.buffered.end(i);return Math.max(0,end-a.currentTime);}
 function update(){hint.textContent=waiting?'当前歌曲加载 / 缓冲中…':a.paused?'已暂停 · 播放时仅加载当前音频和歌词':'当前已缓冲 '+ahead().toFixed(1)+' 秒（浏览器按需请求音频分段）';}
 let prefetchSupported=true;
 function permitted(){const c=navigator.connection;return prefetchSupported&&!a.paused&&!waiting&&ahead()>=10&&!c?.saveData&&!['slow-2g','2g'].includes(c?.effectiveType);}
 async function prefetch(){
  if(prefetchAbort||!permitted())return;
  const token=epoch,limit=ahead()>30&&(navigator.connection?.downlink||0)>2?2:1,ids=[...new Set(m.upcoming())].filter(id=>id!==m.current()).slice(0,limit);
  for(const id of ids){
   if(token!==epoch||!permitted())return;
   if(fragments.has(id)||attempted.has(id))continue;
   attempted.add(id);if(attempted.size>4)attempted.delete(attempted.values().next().value);
   const t=m.catalog.tracks.find(t=>t.id===id),controller=prefetchAbort=new AbortController();let reader;
   try{ph.textContent='准备下一首…';const probe=await fetch(t.url,{method:'HEAD',signal:controller.signal,priority:'low'});
    if(/no-store/i.test(probe.headers.get('Cache-Control')||'')){prefetchSupported=false;ph.textContent='当前音源不允许缓存，自动避免无效预下载';return;}
    const r=await fetch(t.url,{headers:{Range:'bytes=0-131071'},signal:controller.signal,priority:'low',cache:'force-cache'});
    if(r.status!==206||!/^bytes 0-\d+\//.test(r.headers.get('Content-Range')||'')){await r.body?.cancel();throw Error('不支持受限分段');}
    reader=r.body.getReader();let bytes=0;while(true){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>131072)throw Error('片段超过预算');}
    if(token!==epoch)return;fragments.set(id,bytes);while(fragments.size>2)fragments.delete(fragments.keys().next().value);
    ph.textContent='已预取片段：'+t.name+' · '+(bytes/1024).toFixed(0)+' KiB（非整首；缓存复用由浏览器决定）';
   }catch(e){if(token===epoch)ph.textContent=e.name==='AbortError'?'片段预取已取消':'预取不可用，不影响当前播放';return;}
   finally{if(reader)await reader.cancel().catch(()=>{});if(prefetchAbort===controller)prefetchAbort=null;}
  }
 }
 // Capture edits before native list/station handlers: obsolete speculative requests cannot win.
 for(const root of [$('#stations'),$('#queue'),$('#mode'),$('#rebuild'),$('#next-track'),$('#shuffle-queue'),$('#track-results'),ap.container].filter(Boolean))root.addEventListener('click',cancel,true);
 $('#mode').addEventListener('change',cancel,true);
 ap.on('listswitch',()=>{cancel();lyricAbort?.abort();serial++;lyricId=null;clearParsed();queueMicrotask(()=>{if(!a.paused)lyrics();else lh.textContent='播放后仅加载当前歌词';update();});});
 ap.on('play',()=>{lyrics();update();});ap.on('pause',()=>{cancel();update();});
 for(const ev of ['waiting','stalled','loadstart'])a.addEventListener(ev,()=>{waiting=true;cancel();update();});
 for(const ev of ['playing','canplay','canplaythrough'])a.addEventListener(ev,()=>{waiting=false;update();prefetch();});
 for(const ev of ['progress','timeupdate'])a.addEventListener(ev,()=>{update();prefetch();});
 a.addEventListener('error',()=>{cancel();hint.textContent='当前歌曲加载失败，已停止自动请求；可重试';});
 $('#retry-current').onclick=()=>{$('#retry-current').hidden=true;lyrics(true);if(a.error)a.load();ap.play();};
 window.addEventListener('pagehide',()=>{cancel();lyricAbort?.abort();});
 $('#metadata-status').textContent='完整曲库 '+m.catalog.tracks.length+' 首已加载 · 所选电台完整进入播放列表 · 不批量下载音频/歌词';
 lh.textContent='播放后仅加载当前歌词';ph.textContent='等待播放；后续片段每首最多 128 KiB，同时仅 1 个请求';update();
 m.network={ahead,fragments,cancel};
}
if(window.liveMusic)attach();else window.addEventListener('live-music-ready',attach,{once:true});
})();
