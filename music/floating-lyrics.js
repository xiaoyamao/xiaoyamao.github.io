/* Read-only presentation of APlayer's native LRC index; no audio or playback clock. */
(() => {
'use strict';
const origin=location.origin, key='music-floating-lyrics-v1', popupMode=document.body.dataset.lyricsPopup==='true';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
const box=el('section',null,'floating-lyrics');box.setAttribute('aria-label','悬浮歌词');box.tabIndex=-1;
const head=el('header',null,'lyrics-drag'),title=el('span','悬浮歌词'),minus=el('button','A−'),plus=el('button','A＋'),close=el('button','×');
minus.setAttribute('aria-label','缩小歌词');plus.setAttribute('aria-label','放大歌词');close.setAttribute('aria-label','关闭悬浮歌词');
head.append(title,minus,plus,close);
const song=el('p','等待播放器连接','floating-song'),line=el('p','暂无歌词','floating-current'),next=el('p','','floating-next');
const note=el('p',popupMode?'独立浏览器窗口，不保证系统置顶':'拖动标题栏移动 · 仅在当前页面内悬浮','floating-note');
const link=el('a','在听歌页打开 ↗');link.href='/music/#lyrics';link.target='_blank';link.rel='noopener';note.append(' · ',link);
box.append(head,song,line,next,note);document.body.append(box);
let size=24;
const font=value=>{size=Math.max(18,Math.min(40,Number(value)||24));box.style.setProperty('--lyric-size',size+'px');};
const paint=data=>{song.textContent=data.song||'尚未选择歌曲';line.textContent=data.line||'暂无歌词';next.textContent=data.next||'';font(data.size);};
if(popupMode){
 const owner=window.opener;let disconnected=false;
 const send=action=>{if(owner&&!owner.closed)owner.postMessage({type:'floating-lyrics-action',action},origin);};
 window.addEventListener('message',event=>{if(event.origin!==origin||event.source!==owner)return;const d=event.data;if(d?.type==='floating-lyrics-state'&&typeof d.line==='string')paint(d);if(d?.type==='floating-lyrics-disconnect'){disconnected=true;song.textContent='播放器已关闭';line.textContent='请从听歌页重新打开歌词窗';next.textContent='';}});
 minus.onclick=()=>send('smaller');plus.onclick=()=>send('larger');close.onclick=()=>window.close();
 window.addEventListener('keydown',e=>{if(e.key==='Escape')window.close();});
 window.addEventListener('pagehide',()=>{if(!disconnected)send('closed');});send('ready');return;
}
box.hidden=true;
function attach(){
 const music=window.liveMusic;if(!music)return;
 const toggle=document.querySelector('#floating-toggle'),open=document.querySelector('#lyrics-popup'),hint=document.querySelector('#floating-status');
 let pref={on:false,size:24,x:null,y:null};try{pref={...pref,...JSON.parse(localStorage.getItem(key)||'{}')};}catch(_){}
 let child=null,timer=null,last='',drag=null;
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(pref));}catch(_){}};
 const clamp=()=>{if(box.hidden)return;const r=box.getBoundingClientRect(),pad=8;pref.x=Math.max(pad,Math.min(Number.isFinite(pref.x)?pref.x:(innerWidth-r.width)/2,innerWidth-r.width-pad));pref.y=Math.max(pad,Math.min(Number.isFinite(pref.y)?pref.y:innerHeight-r.height-24,innerHeight-r.height-pad));box.style.left=pref.x+'px';box.style.top=pref.y+'px';};
 function state(){
  const track=music.catalog.tracks.find(t=>t.id===music.current()),lrc=music.ap.lrc;
  const native=lrc?.current||[],index=lrc?.index||0;
  return {type:'floating-lyrics-state',song:track?track.name+' · '+track.artist:'尚未选择歌曲',line:track?.untimedLyrics?'配套歌词无时间轴（正文见播放器）':native[index]?.[1]||'无配套歌词',next:track?.untimedLyrics?'':native[index+1]?.[1]||'',size:pref.size};
 }
 function tick(force=false){
  if(child?.closed){child=null;open.setAttribute('aria-pressed','false');hint.textContent='独立歌词窗已关闭';}
  if(!pref.on&&!child){if(timer)clearInterval(timer);timer=null;return;}
  const data=state(),serialized=JSON.stringify(data);if(force||serialized!==last){last=serialized;if(pref.on)paint(data);if(child)child.postMessage(data,origin);if(pref.on)clamp();}
 }
 const start=()=>{tick(true);if((pref.on||child)&&!timer)timer=setInterval(tick,250);};
 const setOn=value=>{pref.on=!!value;box.hidden=!pref.on;toggle.setAttribute('aria-pressed',String(pref.on));save();start();if(pref.on)clamp();};
 const resize=delta=>{pref.size=Math.max(18,Math.min(40,(Number(pref.size)||24)+delta));save();start();};
 toggle.onclick=()=>setOn(!pref.on);close.onclick=()=>{setOn(false);toggle.focus();};minus.onclick=()=>resize(-2);plus.onclick=()=>resize(2);
 open.onclick=()=>{if(child&&!child.closed){child.focus();return;}child=window.open('/music/lyrics.html','lyrics-'+crypto.randomUUID(),'popup,width=640,height=280,resizable=yes,scrollbars=yes');open.setAttribute('aria-pressed',String(!!child));hint.textContent=child?'独立歌词窗跟随本播放器；直播折叠后仍可显示。不保证系统置顶。':'弹窗被浏览器拦截；请允许本站弹窗，或使用页内悬浮歌词。';start();};
 window.addEventListener('message',event=>{if(event.origin!==origin||event.source!==child||event.data?.type!=='floating-lyrics-action')return;switch(event.data.action){case 'ready':start();break;case 'smaller':resize(-2);break;case 'larger':resize(2);break;case 'closed':child=null;open.setAttribute('aria-pressed','false');tick();break;}});
 head.addEventListener('pointerdown',event=>{if(event.target.closest('button')||event.button!==0)return;event.preventDefault();const r=box.getBoundingClientRect();drag={id:event.pointerId,x:event.clientX-r.left,y:event.clientY-r.top};head.setPointerCapture(event.pointerId);});
 head.addEventListener('pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;pref.x=event.clientX-drag.x;pref.y=event.clientY-drag.y;clamp();});
 const end=()=>{if(drag){drag=null;save();}};head.addEventListener('pointerup',end);head.addEventListener('pointercancel',end);
 head.tabIndex=0;head.setAttribute('aria-label','移动歌词窗：方向键移动');head.addEventListener('keydown',e=>{const delta={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[e.key];if(delta){e.preventDefault();pref.x=(pref.x||8)+delta[0];pref.y=(pref.y||8)+delta[1];clamp();save();}});
 window.addEventListener('resize',()=>{clamp();save();});window.addEventListener('keydown',e=>{if(e.key==='Escape'&&pref.on)setOn(false);});
 // listswitch fires BEFORE upstream updates its native LRC; read after it returns.
 music.ap.on('listswitch',()=>{if(pref.on||child)queueMicrotask(()=>tick(true));});music.ap.on('listclear',()=>{if(pref.on||child)queueMicrotask(()=>tick(true));});
 music.ap.audio.addEventListener('seeked',()=>{if(pref.on||child){music.ap.lrc?.update();tick(true);}});
 window.addEventListener('pagehide',()=>{if(timer)clearInterval(timer);timer=null;if(child&&!child.closed)child.postMessage({type:'floating-lyrics-disconnect'},origin);});
 setOn(pref.on===true);
}
if(window.liveMusic)attach();else window.addEventListener('live-music-ready',attach,{once:true});
})();
