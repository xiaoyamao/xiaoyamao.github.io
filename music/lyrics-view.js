/* Shared text-only viewport overlay. No audio, lyric parser or playback state. */
window.createLyricsView=function(action,key){
 const el=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text||'';if(cls)n.className=cls;return n;};
 const box=el('section',null,'floating-lyrics');box.hidden=true;box.setAttribute('aria-label','悬浮歌词');
 const head=el('header',null,'lyrics-drag');head.tabIndex=0;head.setAttribute('aria-label','拖动或使用方向键移动歌词');head.append(el('span','悬浮歌词'));
 for(const [label,cmd,text] of [['缩小歌词','smaller','A−'],['放大歌词','larger','A＋'],['关闭悬浮歌词','close','×']]){const b=el('button',text);b.type='button';b.setAttribute('aria-label',label);b.onclick=()=>action(cmd);head.append(b);}
 const song=el('p','','floating-song'),line=el('p','','floating-current'),next=el('p','','floating-next');box.append(head,song,line,next,el('p','拖动标题栏移动 · Esc 关闭 · 不影响音乐播放','floating-note'));document.body.append(box);
 let pos={},drag;try{pos=JSON.parse(localStorage.getItem(key)||'{}');}catch(_){}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(pos));}catch(_){}};
 function clamp(){if(box.hidden)return;const r=box.getBoundingClientRect();pos.x=Math.max(8,Math.min(Number.isFinite(pos.x)?pos.x:(innerWidth-r.width)/2,innerWidth-r.width-8));pos.y=Math.max(8,Math.min(Number.isFinite(pos.y)?pos.y:innerHeight-r.height-24,innerHeight-r.height-8));box.style.left=pos.x+'px';box.style.top=pos.y+'px';}
 head.onpointerdown=e=>{if(e.target.closest('button')||e.button!==0)return;e.preventDefault();const r=box.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};head.setPointerCapture(e.pointerId);};
 head.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;pos.x=e.clientX-drag.x;pos.y=e.clientY-drag.y;clamp();};
 head.onpointerup=head.onpointercancel=()=>{drag=null;save();};
 head.onkeydown=e=>{const d={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[e.key];if(d){e.preventDefault();pos.x=(pos.x||8)+d[0];pos.y=(pos.y||8)+d[1];clamp();save();}};
 window.addEventListener('resize',()=>{clamp();save();});window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)action('close');});
 return {box,hide(){box.hidden=true;},render(d){box.hidden=!d.visible;song.textContent=[d.title,d.artist].filter(Boolean).join(' · ');line.textContent=d.current||'无配套歌词';next.textContent=d.next||'';box.style.setProperty('--lyric-size',Math.max(18,Math.min(40,d.font||24))+'px');clamp();}};
};
