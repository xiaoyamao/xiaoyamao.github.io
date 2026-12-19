/* Presentation bridge only: all playback and queue state belongs to liveMusic. */
'use strict';
// Retired room sessions must never reconnect; preserve all solo-player preferences.
try { sessionStorage.removeItem('music-room-session'); } catch (_) {}
if (/^#(?:room|music-room)=/.test(location.hash)) {
 history.replaceState(null,'',location.pathname+location.search);
}
if(new URLSearchParams(location.search).has('embed'))document.body.classList.add('music-embed');
let attempts=0;
(function attach(){
 const music=window.liveMusic;
 if(!music){if(++attempts<200)setTimeout(attach,50);return;}
 const stationRoot=document.querySelector('#stations');
 for(const field of stationRoot.querySelectorAll('fieldset')){
  const legend=field.querySelector('legend');
  const category=document.createElement('details'); category.className='library-category'; category.open=legend.textContent==='TFR';
  const summary=document.createElement('summary');
  const title=document.createElement('strong'); title.textContent=legend.textContent;
  const count=document.createElement('span'); count.textContent=field.querySelectorAll('input').length+' 个电台';
  const bulk=document.createElement('button');bulk.type='button';bulk.className='category-select-all';
  bulk.onclick=event=>{event.preventDefault();event.stopPropagation();const inputs=[...field.querySelectorAll('[data-station]')];music.selectStations(inputs.map(x=>x.dataset.station),!inputs.every(x=>x.checked));updateSelection();};
  summary.append(title,count,bulk);field.before(category);category.append(summary,field);
 }
 const selectionStatus=document.querySelector('#library-selection');
 function updateSelection(){
  selectionStatus.textContent='已选 '+music.selectedTrackIds().length+' 首 · 电台可部分选择';
  for(const group of stationRoot.querySelectorAll('.library-category')){
   const inputs=[...group.querySelectorAll('input')],checked=inputs.filter(x=>x.checked).length,all=inputs.length>0&&checked===inputs.length&&!inputs.some(x=>x.indeterminate);
   group.querySelector('summary>span').textContent=inputs.length+' 个电台 · 已选 '+checked;
   const button=group.querySelector('.category-select-all');button.textContent=all?'取消全选':'全选';button.disabled=!inputs.length;button.setAttribute('aria-label',group.querySelector('strong').textContent+'：'+button.textContent);button.setAttribute('aria-pressed',String(all));
  }
 }
 stationRoot.addEventListener('change',updateSelection);updateSelection();
 const topStatus=document.querySelector('#status');
 function announce(){const track=music.catalog.tracks.find(t=>t.id===music.current());if(topStatus)topStatus.textContent=music.ap.audio.paused?'点击播放，开始听歌':'正在播放';if(track)parent.postMessage({type:'music-current-title',title:track.name},location.origin);}
 ['listswitch','play','pause'].forEach(event=>music.ap.on(event,announce));announce();
}());
