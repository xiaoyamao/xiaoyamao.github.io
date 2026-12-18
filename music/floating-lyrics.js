/* Read native APlayer lyrics only; host owns the overlay when embedded. */
(()=>{'use strict';
function attach(){
 const music=window.liveMusic,button=document.querySelector('#floating-toggle'),hint=document.querySelector('#floating-status');
 const origin=location.origin,session=crypto.randomUUID(),key='music-floating-lyrics-v2';let pref={on:false,font:24};try{pref={...pref,...JSON.parse(localStorage.getItem(key)||'{}')};}catch(_){}
 let host=false,timer=null,last='',view=null;
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(pref));}catch(_){}};
 const post=(type,data={})=>parent.postMessage({type,version:2,session,...data},origin);
 const embedded=parent!==window;
 function state(){const t=music.catalog.tracks.find(t=>t.id===music.current()),lrc=music.ap.lrc,rows=lrc?.current||[],index=lrc?.index||0;return {visible:pref.on===true,font:Math.max(18,Math.min(40,Number(pref.font)||24)),title:(t?.name||'尚未选择歌曲').slice(0,4000),artist:(t?.artist||'').slice(0,4000),current:(t?.untimedLyrics?'配套歌词无时间轴（正文见播放器）':rows[index]?.[1]||'无配套歌词').slice(0,4000),next:(t?.untimedLyrics?'':rows[index+1]?.[1]||'').slice(0,4000),status:t?.lyricStatus||''};}
 function render(force=false){const d=state(),s=JSON.stringify(d);if(force||last!==s){last=s;if(host)post('music-lyrics-state',d);else{if(!view)view=createLyricsView(action,'music-lyrics-local-position-v2');view.render(d);}}}
 function refresh(){button.setAttribute('aria-pressed',String(pref.on===true));save();render(true);if(pref.on&&!timer)timer=setInterval(()=>render(),250);if(!pref.on&&timer){clearInterval(timer);timer=null;}}
 function action(cmd){if(cmd==='close')pref.on=false;if(cmd==='smaller')pref.font=Math.max(18,(Number(pref.font)||24)-2);if(cmd==='larger')pref.font=Math.min(40,(Number(pref.font)||24)+2);refresh();}
 button.onclick=()=>{pref.on=!pref.on;refresh();};
 window.addEventListener('message',event=>{if(!embedded||event.origin!==origin||event.source!==parent||event.data?.version!==2)return;const d=event.data;if(d.type==='music-lyrics-discover'){post('music-lyrics-hello');return;}if(d.session!==session)return;if(d.type==='music-lyrics-ack'){host=true;view?.hide();hint.textContent='悬浮歌词显示在直播网页上，折叠音乐模块后仍可见。';refresh();}if(host&&d.type==='music-lyrics-action'&&['close','smaller','larger'].includes(d.action))action(d.action);});
 for(const event of ['listswitch','listclear'])music.ap.on(event,()=>{if(pref.on)queueMicrotask(()=>render(true));});
 music.ap.audio.addEventListener('seeked',()=>{if(pref.on){music.ap.lrc?.update();render(true);}});
 window.addEventListener('pagehide',()=>{if(timer)clearInterval(timer);timer=null;if(host)post('music-lyrics-bye');view?.hide();});
 // Send hello before local rendering; local fallback is honest until acknowledged.
 if(embedded){hint.textContent='连接网页歌词层…未连接时仅在音乐区域内显示。';post('music-lyrics-hello');}
 refresh();
}
if(window.liveMusic)attach();else window.addEventListener('live-music-ready',attach,{once:true});
})();
