'use strict';
const $=s=>document.querySelector(s), canvas=$('#game'), ctx=canvas.getContext('2d'), W=480,H=720;
canvas.width=W;canvas.height=H;
let prefs={name:'森林旅人',language:'zh',volume:.6,musicVolume:.42,muted:false};
try{const p=JSON.parse(localStorage.getItem('little-adventure-settings-v1'));if(p){prefs.name=typeof p.name==='string'&&p.name.trim()?Array.from(p.name.trim()).slice(0,16).join(''):prefs.name;prefs.language=p.language==='en'?'en':'zh';prefs.volume=Number.isFinite(p.volume)?Math.max(0,Math.min(1,p.volume)):.6;prefs.musicVolume=Number.isFinite(p.musicVolume)?Math.max(0,Math.min(1,p.musicVolume)):.42;prefs.muted=p.muted===true}}catch{}
function persistPrefs(){try{localStorage.setItem('little-adventure-settings-v1',JSON.stringify(prefs));return true}catch{return false}}
function updatePlayerName(){for(const e of document.querySelectorAll('[data-player-name]'))e.textContent=prefs.name}

const outfits=[{name:'苔綠斗篷',color:'#6d9160',dark:'#45684c',cost:0,note:'初始旅裝'},{name:'暮莓斗篷',color:'#b47785',dark:'#795369',cost:60,note:'溫柔的莓果色'},{name:'晴空斗篷',color:'#789fae',dark:'#4e738d',cost:100,note:'把天空穿在身上'}];
let save={coins:0,outfit:0,owned:[0],power:0,vitality:0,best:0,clearedChapters:[],claimedRewards:[],weapon:'wand',readNews:[],readMail:[]};
try{const x=JSON.parse(localStorage.getItem('mosslight-v1'));if(x&&typeof x==='object'){save.weapon=x.weapon==='katana'?'katana':'wand';save.readNews=Array.isArray(x.readNews)?x.readNews.filter(v=>typeof v==='string').slice(-100):[];save.readMail=Array.isArray(x.readMail)?x.readMail.filter(v=>typeof v==='string').slice(-100):[];save.coins=Math.max(0,Number(x.coins)||0);save.owned=Array.isArray(x.owned)?[0,...x.owned.filter(v=>v===1||v===2)]:[0];save.outfit=save.owned.includes(x.outfit)?x.outfit:0;save.power=Math.min(5,Math.max(0,Math.floor(Number(x.power)||0)));save.vitality=Math.min(5,Math.max(0,Math.floor(Number(x.vitality)||0)));save.best=Math.max(0,Number(x.best)||0);save.clearedChapters=Array.isArray(x.clearedChapters)?[...new Set(x.clearedChapters.filter(v=>v===0||v===1))]:[];if(!save.clearedChapters.includes(0))save.clearedChapters=[];save.claimedRewards=Array.isArray(x.claimedRewards)?x.claimedRewards.filter(v=>v==='welcome-001'):[];}}catch{}
let storageOk=true;function persist(){try{localStorage.setItem('mosslight-v1',JSON.stringify(save))}catch{storageOk=false;toast('無法儲存進度')}}
const MAX_LEVEL=10;
const ROLL_SECONDS=.8;
const reducedMotion=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const CHAPTERS=[{name:'晨露森林',rooms:10,boss:'古木守護者'},{name:'赤岩峽谷',rooms:15,boss:'岩甲巨像'}];
let selectedChapter=0,homeView='adventure';
let tab='outfits',state='menu',pausedFrom='play',soundOn=!prefs.muted,audioCtx,game,last=0,ambient=0;
const keys=new Set();let pointer=null;
function unlockAudio(){
 try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{})}catch{}
}
function beep(freq=520,d=.06){
 if(!soundOn||prefs.volume<=0||document.hidden)return;unlockAudio();if(!audioCtx||audioCtx.state!=='running')return;
 try{const o=audioCtx.createOscillator(),g=audioCtx.createGain(),now=audioCtx.currentTime;
 o.type=freq<250?'triangle':freq===620?'triangle':'sine';
 o.frequency.setValueAtTime(freq===620?1100:freq,now);o.frequency.exponentialRampToValueAtTime(Math.max(60,freq===620?460:freq<250?75:freq*1.25),now+d);
 g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime((freq===620?.033:.0825)*prefs.volume,now+.008);g.gain.exponentialRampToValueAtTime(.0001,now+Math.max(.02,d));o.connect(g);g.connect(audioCtx.destination);o.start(now);o.stop(now+Math.max(.03,d)+.02)}catch{}
}
function chime(kind){if(!soundOn)return;const notes=kind==='win'?[523,659,784,1047]:kind==='level'?[523,659,880]:[392,523];notes.forEach((n,i)=>setTimeout(()=>{if(!document.hidden)beep(n,.16)},i*100))}
window.addEventListener('pointerdown',()=>{if(soundOn)unlockAudio()},{passive:true});
window.addEventListener('keydown',()=>{if(soundOn)unlockAudio()},{passive:true});

let toastTimer;function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2200)}
const weapons=[{key:'wand',name:'種子法杖',note:'魔法種子',icon:'✦'},{key:'katana',name:'武士刀',note:'穿透劍氣波',icon:'╱'}];
function equipWeapon(key){
 if(state!=='menu'||!weapons.some(w=>w.key===key))return false;
 save.weapon=key;persist();inventory();toast('換上'+weapons.find(w=>w.key===key).name);beep(700,.08);return true;
}
function syncCoins(){$('#homeCoins').textContent=save.coins}
function inventory(){ updatePlayerName();renderChapterMenu();syncCoins();$('#outfitname').textContent=outfits[save.outfit].name;document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));let html='';if(tab==='weapons'){html=weapons.map(w=>`<div class="item"><span class="swatch weapon-icon ${w.key}" aria-hidden="true">${w.icon}</span><div class="item-info"><b>${w.name}</b><small>${w.note}</small></div><button data-weapon="${w.key}" class="${save.weapon===w.key?'selected':''}" ${save.weapon===w.key?'disabled':''}>${save.weapon===w.key?'穿戴中':'穿戴'}</button></div>`).join('')}else if(tab==='outfits'){html=outfits.map((o,i)=>`<div class="item"><span class="swatch"><i style="background:${o.color}"></i></span><div class="item-info"><b>${o.name}</b><small>${save.owned.includes(i)?'':o.cost+' 金幣'}</small></div><button data-outfit="${i}" class="${save.outfit===i?'selected':''}" ${save.outfit===i?'disabled':''}>${save.outfit===i?'穿戴中':save.owned.includes(i)?'穿戴':'解鎖'}</button></div>`).join('')}else if(tab==='shop'){html=[['power','武器強化','每級攻擊 +2',70],['vitality','葉紋護符','每級生命 +10',50]].map(([key,name,note,base])=>`<div class="item"><span class="swatch">${key==='power'?'✦':'❧'}</span><div class="item-info"><b>${name} Lv.${save[key]}</b><small>${note}</small></div><button data-buy="${key}" ${save[key]>=5?'disabled':''}>${save[key]>=5?'已滿級':base+save[key]*40+' 金'}</button></div>`).join('')}else{html='<div class="pet-note"><span>❀</span>尚未開放</div>'}$('#inventory').innerHTML=html;$('#campDamage').textContent=14+save.power*2;$('#campHealth').textContent=100+save.vitality*10;portrait()}
$('.tabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(!b)return;tab=b.dataset.tab;document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));inventory()});
$('#inventory').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||state!=='menu')return;if(b.dataset.weapon){equipWeapon(b.dataset.weapon);return}else if(b.dataset.outfit!==undefined){const i=+b.dataset.outfit;if(!save.owned.includes(i)){if(save.coins<outfits[i].cost)return toast('還差 '+(outfits[i].cost-save.coins)+' 金幣');save.coins-=outfits[i].cost;save.owned.push(i)}save.outfit=i;toast('換上'+outfits[i].name);beep(660)}else if(b.dataset.buy){const k=b.dataset.buy,c=(k==='power'?70:50)+save[k]*40;if(save[k]>=5)return;if(save.coins<c)return toast('還差 '+(c-save.coins)+' 金幣');save.coins-=c;save[k]++;toast('強化完成');beep(700)}persist();inventory()});
function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)}
// Weapon changes do not change the adventurer's hair, face, clothing or proportions.
function katanaPose(kick=0){
 const amount=Math.max(0,Math.min(1,kick));if(reducedMotion||amount<=0)return {x:8,y:1,angle:.45};
 const t=1-amount,cut=Math.min(1,t/.42),settle=Math.max(0,(t-.42)/.58);
 const angle=t<.42?.25+1.65*(1-(1-cut)**2):1.9-1.45*(settle*settle*(3-2*settle));
 return {x:8+Math.sin(t*Math.PI)*1.5,y:1+Math.sin(t*Math.PI)*1.2,angle};
}
function downKatanaPose(kick=0){
 const amount=Math.max(0,Math.min(1,kick));let sweep=0;
 if(!reducedMotion&&amount>0){const t=1-amount,u=t<=.46?t/.46:1-(t-.46)/.54;sweep=u*u*(3-2*u)}
 return {x:6+sweep*.4,y:3+sweep*.7,angle:2.05+sweep*1.6,grip:5};
}
function drawDownKatana(c,o,kick){
 const pose=downKatanaPose(kick);c.save();rect(c,5,0,4,5,o.color);
 // The hand is the pivot: the grip stays inside it throughout the downward cut.
 c.save();c.translate(pose.x,pose.y);c.rotate(pose.angle);c.translate(0,-pose.grip);
 // Front-view foreshortening keeps the blade clear of the face and readable at game size.
 rect(c,-1,-11,2,11,'#d9eeec');rect(c,1,-10,1,9,'#94bbc1');rect(c,-2,-13,2,3,'#eef2df');
 rect(c,-3,0,6,2,'#cdb77b');rect(c,-1,2,2,6,'#514c41');rect(c,-1,3,2,1,'#b3a386');rect(c,-1,6,2,1,'#b3a386');c.restore();
 rect(c,pose.x-1,pose.y-1,3,3,'#edc99b');c.restore();
}
function drawKatana(c,o,kick,facing='right'){
 if(facing==='down'){drawDownKatana(c,o,kick);return}
 const base=katanaPose(kick);
 const pose=facing==='up'?{x:6+(base.x-8),y:-6+(base.y-1),angle:.08+(base.angle-.45)*.7}:base;
 c.save();rect(c,5,0,4,5,o.color);rect(c,pose.x-1,pose.y+1,3,3,'#edc99b');c.translate(pose.x,pose.y);c.rotate(pose.angle);
 rect(c,-1,-17,2,17,'#d9eeec');rect(c,1,-16,1,14,'#94bbc1');rect(c,-2,-19,2,3,'#eef2df');
 rect(c,-3,0,6,2,'#cdb77b');rect(c,-1,2,2,6,'#514c41');rect(c,-1,3,2,1,'#b3a386');rect(c,-1,6,2,1,'#b3a386');c.restore();
}
function drawWand(c,facing){
 c.save();
 if(facing==='up'){rect(c,7,-15,2,19,'#a08250');rect(c,5,-19,6,5,'#c7da8b');rect(c,7,-20,2,3,'#eff1b1')}
 else if(facing==='down'){rect(c,7,1,2,14,'#a08250');rect(c,5,10,6,5,'#c7da8b');rect(c,7,11,2,3,'#eff1b1')}
 else{rect(c,8,-2,2,12,'#a08250');rect(c,6,-5,6,5,'#c7da8b');rect(c,8,-6,2,3,'#eff1b1')}
 c.restore();
}
function hero(c,x,y,s=2,walk=0,kick=0,facing='right'){
 const o=outfits[save.outfit],katana=(game?.weapon||save.weapon)==='katana',recoil=katana?0:kick,back=facing==='up';
 c.save();c.translate(Math.round(x),Math.round(y));c.scale(s*(1+recoil*.08),s*(1-recoil*.06));if(facing==='left')c.scale(-1,1);c.rotate(reducedMotion?0:walk*.025);
 if(katana){c.save();c.translate(-6,3);c.rotate(.35);rect(c,-1,0,2,11,'#3e4f48');rect(c,-2,0,4,2,'#b8a477');c.restore()}
 if(back){if(katana)drawKatana(c,o,kick,facing);else drawWand(c,facing)}
 // Original proportions and outfit palette are shared in all four directions.
 c.fillStyle='#243e3d35';c.fillRect(-7,8,15,3);rect(c,-5,3,4,6+walk,'#4a4c3e');rect(c,2,3,4,6-walk,'#4a4c3e');
 rect(c,-5,-4,11,10,o.dark);rect(c,-7+(reducedMotion?0:Math.round(walk)),0,4,7,o.color);rect(c,4+(reducedMotion?0:Math.round(walk)),0,4,7,o.color);
 rect(c,-4,-11,9,9,back?'#73553d':'#edc99b');rect(c,-5,-12,11,4,'#73553d');
 if(back){rect(c,-4,-4,9,2,'#654b37');rect(c,-5,-1,11,8,o.color);rect(c,2,0,3,7,o.dark)}
 else{rect(c,-5,-9,3,3,'#73553d');if(facing==='down'){rect(c,-2,-7,2,2,'#354439');rect(c,2,-7,2,2,'#354439')}else rect(c,1,-7,2,2,'#354439');rect(c,-4,-2,10,3,o.color);rect(c,-1,0,3,3,'#e7d798')}
 if(!back){if(katana)drawKatana(c,o,kick,facing);else drawWand(c,facing)}
 c.restore();
}
// Idle movement stays local to camp/previews; weapon attack pivots are untouched.
function idleHero(c,x,y,scale){
 const breath=reducedMotion?0:Math.sin(ambient*2.2);
 c.save();c.translate(x,y);c.scale(1,1+breath*.009);hero(c,0,-breath*.25,scale,0);c.restore();
}
function portrait(){const c=$('#portrait').getContext('2d');c.clearRect(0,0,160,144);idleHero(c,78,86,4);}

function modal(html){html=html.replace(/<span class="mini">[\s\S]*?<\/span>/g,'').replace(/<p class="hint"[^>]*>[\s\S]*?<\/p>/g,'');$('#overlay').innerHTML='<div class="modal">'+html+'</div>';$('#overlay').classList.remove('hidden');clearInput()}
function isChapterUnlocked(index){return Number.isInteger(index)&&index>=0&&index<CHAPTERS.length&&(index===0||save.clearedChapters.includes(index-1))}
function recordChapterClear(){
 if(!game||!game.bossDefeated||game.wave!==CHAPTERS[game.chapter].rooms||game.chapterRewarded)return false;
 game.chapterRewarded=true;if(!save.clearedChapters.includes(game.chapter))save.clearedChapters.push(game.chapter);persist();return true;
}
function setHomeView(view){
 if(state!=='menu'||!['adventure','equipment','shop'].includes(view))return;homeView=view;$('#homeScreen').dataset.view=view;
 $('#adventurePanel').hidden=view!=='adventure';$('#equipmentPanel').hidden=view==='adventure';$('#panelTitle').textContent=view==='shop'?'森林補給商店':'角色與裝備';if(view!=='adventure'){tab=view==='shop'?'shop':'weapons';inventory()}
 document.querySelectorAll('[data-home-view]').forEach(b=>{const active=b.dataset.homeView===view;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
}
function renderChapterMenu(){
 selectedChapter=Math.max(0,Math.min(CHAPTERS.length-1,selectedChapter));
 syncCoins();$('#homeScreen').dataset.chapter=String(selectedChapter);
 $('#chapterList').innerHTML=CHAPTERS.map((c,i)=>{const open=isChapterUnlocked(i),cleared=save.clearedChapters.includes(i),chosen=selectedChapter===i;return '<button class="chapter-card '+(open?'':'locked ')+(chosen?'chosen':'')+'" data-chapter="'+i+'" aria-pressed="'+chosen+'" '+(open?'':'disabled')+'><span class="chapter-art chapter-art-'+i+'"><span>'+(i?'✧':'❧')+'</span><small>CHAPTER 0'+(i+1)+'</small></span><span class="chapter-details"><span class="chapter-card-top"><b>第 '+(i+1)+' 大關 · '+c.name+'</b><em>'+(cleared?'✓ 已通關':open?'可挑戰':'🔒 未解鎖')+'</em></span><small>'+c.rooms+' 個小關卡 · 第 '+c.rooms+' 小關 BOSS</small><span class="chapter-boss">'+(open?'守關首領 · '+c.boss:'通過第一大關後解鎖')+'</span></span></button>'}).join('');
 const selected=CHAPTERS[selectedChapter],unlocked=isChapterUnlocked(selectedChapter),cleared=save.clearedChapters.includes(selectedChapter);
 $('#depart').disabled=!unlocked;$('#depart').textContent=unlocked?'開始冒險 →':'🔒 通關森林解鎖';
 $('#lobbyChapterNumber').textContent='CHAPTER 0'+(selectedChapter+1);$('#lobbyChapterName').textContent=selected.name;
 $('#lobbyChapterDetail').textContent=selected.rooms+' 個小關 · 第 '+selected.rooms+' 小關 BOSS';
 $('#lobbyChapterStatus').textContent='';
 $('#lobbyBoss').textContent='守關首領 · '+selected.boss;
 $('#lobbyHint').textContent='';
 $('#chapterPrev').disabled=selectedChapter===0;$('#chapterNext').disabled=selectedChapter===CHAPTERS.length-1;
 $('#chapterProgress').textContent='已通關 '+save.clearedChapters.length+' / '+CHAPTERS.length+' 大關';
}
$('#chapterList').addEventListener('click',e=>{if(state!=='menu')return;const b=e.target.closest('[data-chapter]');if(!b)return;const i=Number(b.dataset.chapter);if(!isChapterUnlocked(i))return;selectedChapter=i;renderChapterMenu()});
$('#chapterPrev').onclick=()=>{if(state==='menu'&&selectedChapter>0){selectedChapter--;renderChapterMenu()}};$('#chapterNext').onclick=()=>{if(state==='menu'&&selectedChapter<CHAPTERS.length-1){selectedChapter++;renderChapterMenu()}};
$('#homeNav').addEventListener('click',e=>{const b=e.target.closest('[data-home-view]');if(b)setHomeView(b.dataset.homeView)});

function setPauseIcon(paused){
 $('#pause').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(paused?'<path d="m8 5 11 7-11 7Z" fill="currentColor"/>':'<path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>')+'</svg>';
 $('#pause').setAttribute('aria-label',paused?'繼續':'暫停');
}
function showScreen(home){document.body.dataset.screen=home?'home':'battle';$('#pause').hidden=true;$('#homeScreen').hidden=!home;$('#homeIntro').hidden=!home;$('#battleScreen').hidden=home}
function welcome(){state='menu';game=null;clearInput();$('#overlay').classList.add('hidden');showScreen(true);setHomeView('adventure');inventory()}
$('#depart').onclick=()=>{if(state==='menu')start()};
function start(index=selectedChapter){if(soundOn)unlockAudio();if(!isChapterUnlocked(index)){toast('通過第一大關後，才能進入第二大關');return false}selectedChapter=index;showScreen(false);game={p:{x:W/2,y:H/2,hp:100+save.vitality*10,max:100+save.vitality*10,inv:0},enemies:[],shots:[],hostile:[],gems:[],healthPacks:[],weapon:save.weapon,particles:[],zones:[],time:0,level:0,xp:0,need:3,kills:0,earned:0,chapter:0,wave:0,waveTimer:0,spawnTimer:1,fire:0,damage:14+save.power*2,rate:.68,speed:155,multi:1,pickup:70,bossSpawned:false,heal:0};state='play';$('#overlay').classList.add('hidden');setPauseIcon(false);beginChapter(index);canvas.focus();updateHud()}
function pause(){if(state!=='play')return;pausedFrom=state;state='paused';setPauseIcon(true);modal('<span class="mini">TAKE A LITTLE BREATH</span><h2>暫停</h2><button class="primary" data-action="resume">繼續</button><br><button class="secondary" data-action="retreat">回營地</button>')}
function resume(){if(state!=='paused')return;state=pausedFrom;$('#overlay').classList.add('hidden');setPauseIcon(false);clearInput();canvas.focus()}
function end(win,retreat=false){updateHud();state='result';clearInput();save.best=Math.max(save.best,win?game.chapter+1:game.chapter);if(win)chime('win');if(win&&recordChapterClear()){save.coins+=35;game.earned+=35}persist();inventory();modal(`<span class="mini">${win?'A LITTLE LIGHT RESTORED':'EVERY STEP COUNTS'}</span><h2>${win?'通關':retreat?'已結束':'挑戰結束'}</h2><div class="result-number">✦ +${game.earned}</div><button class="primary" data-action="start">再玩一次 →</button><br><button class="secondary" data-action="camp">回營地</button>`)}
$('#overlay').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.action;if(a==='start')start();if(a==='reroll')reroll();if(a==='chapter'&&state==='chapterClear'){state='play';$('#overlay').classList.add('hidden');beginChapter(game.chapter+1)}if(a==='resume')resume();if(a==='retreat')end(false,true);if(a==='camp')welcome();if(b.dataset.skill)choose(b.dataset.skill)});
$('#pause').onclick=()=>{if(state==='play')pause();else if(state==='paused')resume()};$('#sound').onclick=()=>openSettings();
const upgrades=[{key:'damage',icon:'✦',name:'凝聚微光',desc:'攻擊傷害增加 30%'},{key:'rate',icon:'»',name:'輕快節奏',desc:'攻擊間隔縮短 18%'},{key:'multi',icon:'✧',name:'雙生嫩芽',desc:'每次多發射一道攻擊（最多三道）'},{key:'heal',icon:'♡',name:'森林擁抱',desc:'生命上限 +20，立即恢復 35 生命'},{key:'speed',icon:'❧',name:'風的步伐',desc:'移動速度增加 15%'},{key:'pickup',icon:'◇',name:'露珠引力',desc:'經驗拾取範圍增加 50%'}];
function experienceNeeded(level){return 18+level*6}
function tryLevelUp(){
 if(game.level>=MAX_LEVEL){game.xp=0;updateHud();return false}
 if(game.xp<game.need)return false;
 game.xp-=game.need;game.level++;game.need=experienceNeeded(game.level);levelUp();return true;
}
function levelUp(){
 state='rollReady';game.choices=[];game.previousChoices=[];game.rerollsUsed=0;game.rollElapsed=0;game.rollTick=-1;
 updateHud();chime('level');beginRoll();
}
function reroll(){
 if(state!=='upgrade'||game.rerollsUsed>=1)return;
 game.rerollsUsed=1;game.previousChoices=[...game.choices];state='rollReady';beginRoll();
}
function beginRoll(){
 if(state!=='rollReady')return;state='rolling';game.rollElapsed=0;game.rollTick=-1;
 const pool=upgrades.filter(u=>u.key!=='multi'||game.multi<3);
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
 game.choices=pool.slice(0,3).map(u=>u.key);
 if(game.previousChoices?.length&&game.choices.every(k=>game.previousChoices.includes(k))){const other=pool.find(u=>!game.previousChoices.includes(u.key));if(other)game.choices[2]=other.key}
 modal('<span class="mini">THE FOREST IS CHOOSING</span><h2>抽選技能</h2><div class="blessing-wheel spinning"><span>✦</span><span>♡</span><span>❧</span><span>◇</span><b id="rollIcon">✧</b></div><div class="roll-progress"><i id="rollProgress"></i></div><p id="rollStatus" class="hint" role="status">正在抽選三份祝福…</p>');beep(450,.08);
}
function updateRoll(dt){
 if(state!=='rolling'||document.hidden)return;
 game.rollElapsed+=dt;const t=Math.min(1,game.rollElapsed/ROLL_SECONDS),tick=Math.floor((1-Math.pow(1-t,2))*16);
 $('#rollProgress').style.width=t*100+'%';
 if(tick!==game.rollTick){game.rollTick=tick;$('#rollIcon').textContent=upgrades[tick%upgrades.length].icon;beep(400+tick*22,.035)}
 if(game.rollElapsed>=ROLL_SECONDS)revealChoices();
}
function revealChoices(){
 if(state!=='rolling')return;state='upgrade';
 modal('<span class="mini">YOUR BLESSINGS HAVE ARRIVED</span><h2>選擇技能</h2><div class="choices reveal">'+game.choices.map(k=>{const u=upgrades.find(u=>u.key===k);return '<button class="choice" data-skill="'+k+'"><span>'+u.icon+'</span><div><b>'+u.name+'</b><small>'+u.desc+'</small></div></button>'}).join('')+'</div><button class="reroll" data-action="reroll" '+(game.rerollsUsed?'disabled':'')+'>'+(game.rerollsUsed?'已重抽':'↻ 重抽 1 次')+'</button><p class="hint">小關卡間保留 · 進入下一大關才重置</p>');beep(980,.15);
}
function choose(k){
 if(state!=='upgrade'||!game.choices.includes(k))return;
 effect('level',game.p.x,game.p.y,'#e0d28b');game.choices=[];game.skills[k]=(game.skills[k]||0)+1;
 if(k==='damage')game.damage*=1.3;if(k==='rate')game.rate*=.82;if(k==='multi')game.multi=Math.min(3,game.multi+1);if(k==='speed')game.speed*=1.15;if(k==='pickup')game.pickup*=1.5;
 if(k==='heal'){game.p.max+=20;game.p.hp=Math.min(game.p.max,game.p.hp+35)}
 state='play';$('#overlay').classList.add('hidden');clearInput();canvas.focus();tryLevelUp();updateHud();
}
function resetStageGrowth(){
 game.level=0;game.xp=0;game.need=experienceNeeded(0);game.skills={};game.choices=[];
 game.damage=14+save.power*2;game.rate=.68;game.speed=155;game.multi=1;game.pickup=110;game.fire=0;
 game.p.max=100+save.vitality*10;game.p.hp=game.p.max;game.p.inv=.8;game.p.x=W/2;game.p.y=H/2;game.p.moving=false;
 game.enemies=[];game.shots=[];game.gems=[];game.healthPacks=[];game.particles=[];game.hostile=[];game.zones=[];clearInput();
}
function clearInput(){keys.clear();pointer=null;$('#joystick').style.display='none';}
window.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Escape'].includes(e.key))e.preventDefault();if(e.key==='Escape'||e.key.toLowerCase()==='p'){if(state==='play')pause();else if(state==='paused')resume();return}keys.add(e.key.toLowerCase())});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{clearInput();if(state==='play')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();if(state==='play')pause()}});
function isTextEntry(target){return !!target?.closest?.('input,textarea,[contenteditable="true"]')}
function preventGameCallout(event){if(!isTextEntry(event.target)&&event.cancelable)event.preventDefault()}
for(const type of ['contextmenu','selectstart','dragstart'])document.addEventListener(type,preventGameCallout,{capture:true});
function bindMovement(target,stick){
 target.addEventListener('pointerdown',e=>{if(state!=='play'||pointer)return;e.preventDefault();target.setPointerCapture(e.pointerId);pointer={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};if(stick){const r=$('#wrap').getBoundingClientRect(),j=$('#joystick');j.style.display='block';j.style.left=(e.clientX-r.left-42)+'px';j.style.top=(e.clientY-r.top-42)+'px'}});
 target.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;pointer.dx=e.clientX-pointer.x;pointer.dy=e.clientY-pointer.y;const l=Math.hypot(pointer.dx,pointer.dy)||1;$('#joystick i').style.transform='translate('+pointer.dx/l*Math.min(l,28)+'px,'+pointer.dy/l*Math.min(l,28)+'px)'});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])target.addEventListener(ev,e=>{if(pointer&&pointer.id===e.pointerId){clearInput();}});
}
bindMovement(canvas,true);

const rand=(a,b)=>a+Math.random()*(b-a),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function spawn(type){const edge=Math.floor(rand(0,4));let x=edge===0?48:edge===1?W-48:rand(60,W-60),y=edge===2?65:edge===3?H-45:rand(70,H-60);if(dist({x,y},game.p)<150){x=game.p.x<W/2?W-60:60;y=game.p.y<H/2?H-60:70}const boss=type==='boss',hp=boss?450+game.chapter*160: type==='mushroom'?32+(game.wave+game.chapter*4)*3:type==='slime'?22+(game.wave+game.chapter*4)*3:28+(game.wave+game.chapter*4)*3;const spot=nearestOpen(x,y,boss?29:13);x=spot.x;y=spot.y;effect('spawn',x,y,'#bfd4a0');game.enemies.push({spawn:.35,x,y,type,hp,max:hp,r:boss?29:13,speed:boss?29:type==='slime'?40:28,cool:rand(1.3,3),hurt:0,phase:rand(0,10),charging:0})}
function beginChapter(index){
 if(!isChapterUnlocked(index)){toast('請先通過上一大關');return false}
 game.chapter=index;floor();game.chapterRewarded=false;game.wave=0;game.bossDefeated=false;resetStageGrowth();nextWave();

}
function nextWave(){
 const chapter=CHAPTERS[game.chapter];if(game.wave>=chapter.rooms)return;
 game.effects=[];game.target=null;game.p.facing=game.p.facing||'right';game.p.attackFacing=game.p.facing;game.exit=null;game.travelTime=0;game.p.shoot=0;game.p.step=0;game.p.dust=0;game.wave++;game.waveTimer=0;game.spawnTimer=2;game.bossDefeated=false;
 game.enemies=[];game.shots=[];game.hostile=[];game.zones=[];game.gems=[];game.healthPacks=[];game.particles=[];
 game.p.x=W/2;game.p.y=H/2;game.p.inv=1;clearInput();
 const boss=game.wave===chapter.rooms;
 game.navCells=null;prepareRoom();

 if(boss){spawn('boss');spawn('slime');spawn('mushroom')}else{for(let i=0;i<Math.min(7,3+Math.ceil(game.wave/3));i++)spawn(i%3===0?'mushroom':i%3===1?'slime':'sprout')}
 updateHud();canvas.focus();
}
function collectRemainingExperience(){
 if(game.level<MAX_LEVEL)game.xp+=game.gems.reduce((sum,g)=>sum+g.value,0);
 game.gems=[];
}
function clearRoom(){
 if(game.exit||game.enemies.length||game.wave>=CHAPTERS[game.chapter].rooms)return;
 game.exit={x:W/2,y:180,r:28,age:0,armed:dist(game.p,{x:W/2,y:180})>62,entering:false};
 game.hostile=[];game.zones=[];game.shots=[];chime('room');
 
 updateHud();
}
function updateExit(dt){
 const gate=game.exit;if(!gate)return;
 gate.age+=dt;const d=dist(game.p,gate);if(d>62)gate.armed=true;
 if(gate.entering||(gate.armed&&gate.age>.7&&d<gate.r)){
  if(!gate.entering){gate.entering=true;collectRemainingExperience()}
  if(tryLevelUp())return;
  state='travelling';game.travelTime=0;clearInput();chime('room');
 }
}
function updateTravel(dt){
 if(state!=='travelling')return;game.travelTime+=dt;
 if(game.travelTime>=.45){state='play';nextWave();canvas.focus()}
}
function drawExit(){
 const gate=game.exit;if(!gate)return;const x=gate.x,y=gate.y,rock=game.chapter===1;const opening=reducedMotion?1:Math.min(1,gate.age/.55);
 const frame=rock?'#9b8267':'#6c8052',edge=rock?'#d4b48b':'#b8c58a';
 ctx.save();ctx.translate(x,y+32);ctx.scale(.7+.3*opening,.25+.75*opening);ctx.translate(-x,-y-32);ctx.globalAlpha=.22+Math.sin(ambient*3)*.07;
 rect(ctx,x-52,y-42,104,100,rock?'#e5c791':'#d7e8a2');ctx.globalAlpha=1;
 rect(ctx,x-40,y-54,14,91,frame);rect(ctx,x+26,y-54,14,91,frame);rect(ctx,x-29,y-66,58,16,frame);
 rect(ctx,x-37,y-54,7,88,edge);rect(ctx,x+29,y-54,7,88,edge);rect(ctx,x-25,y-63,50,7,edge);
 rect(ctx,x-26,y-48,52,78,'#355a52');
 for(let i=0;i<7;i++){const yy=y-44+(i*13+ambient*20)%72;ctx.globalAlpha=.25+Math.sin(ambient*3+i)*.12;rect(ctx,x-23,yy,46,6,rock?'#f5d19c':'#ceebc2')}
 ctx.globalAlpha=1;rect(ctx,x-45,y+31,90,9,frame);rect(ctx,x-38,y+28,76,5,edge);
 const lift=Math.sin(ambient*4)*3;rect(ctx,x-3,y-21+lift,6,25,'#f8edba');rect(ctx,x-9,y-17+lift,6,6,'#f8edba');rect(ctx,x+3,y-17+lift,6,6,'#f8edba');
 ctx.restore();
}

function clearChapter(){
 if(!recordChapterClear())return;collectRemainingExperience();state='chapterClear';save.coins+=35;game.earned+=35;save.best=Math.max(save.best,game.chapter+1);persist();inventory();updateHud();
 modal('<h2>通關</h2><p>✦ +35 金幣</p><button class="primary" data-action="chapter">赤岩峽谷 →</button><br><button class="secondary" data-action="camp">回營地</button>');
}
function effect(kind,x,y,color='#dce8b0'){
 if(!game||reducedMotion)return;game.effects??=[];
 const life=kind==='hit'?.18:kind==='dust'?.28:kind==='collect'?.3:kind==='level'?.6:.45;
 if(game.effects.length<64)game.effects.push({kind,x,y,color,life,max:life});
}
function tickEffects(dt){if(!game)return;game.effects=(game.effects||[]).filter(f=>(f.life-=dt)>0)}
function drawEffects(){
 if(!game||reducedMotion)return;
 for(const f of game.effects||[]){const t=1-f.life/f.max;ctx.save();ctx.globalAlpha=(1-t)*.75;ctx.strokeStyle=f.color;ctx.fillStyle=f.color;
 if(f.kind==='dust'){rect(ctx,f.x-3,f.y-t*9,6*(1-t)+1,3,'#d2c699')}
 else if(f.kind==='hit'){ctx.lineWidth=2;for(let i=0;i<4;i++){const a=i*Math.PI/2+.5;ctx.beginPath();ctx.moveTo(f.x+Math.cos(a)*4,f.y+Math.sin(a)*4);ctx.lineTo(f.x+Math.cos(a)*(8+t*12),f.y+Math.sin(a)*(8+t*12));ctx.stroke()}}
 else{const radius=f.kind==='level'?18+t*48:f.kind==='spawn'?24*(1-t):5+t*22;ctx.lineWidth=f.kind==='level'?3:2;ctx.beginPath();ctx.ellipse(f.x,f.y,Math.max(1,radius),Math.max(1,radius*.5),0,0,Math.PI*2);ctx.stroke();if(f.kind==='burst')for(let i=0;i<5;i++){const a=i*Math.PI*2/5;rect(ctx,f.x+Math.cos(a)*t*25,f.y+Math.sin(a)*t*20,4*(1-t)+1,4*(1-t)+1,f.color)}}ctx.restore()}
}
function particle(x,y,color,n=6){n=reducedMotion?0:Math.min(6,n);for(let i=0;i<n;i++)game.particles.push({x,y,vx:rand(-65,65),vy:rand(-70,20),life:rand(.3,.7),color})}
function hurt(d){const p=game.p;if(p.inv>0)return;effect('hit',p.x,p.y,'#dca58b');p.hp=Math.max(0,p.hp-d);p.inv=1.05;particle(p.x,p.y,'#f0c3a3',10);beep(180,.12);if(p.hp<=0)end(false)}
function bullet(e,ang,speed=94){game.hostile.push({x:e.x,y:e.y,vx:Math.cos(ang)*speed,vy:Math.sin(ang)*speed,r:e.type==='boss'?6:5,life:8})}
// Four upright views of the same adventurer; diagonals use the dominant axis.
function facingForVector(dx,dy,current='right'){
 if(Math.hypot(dx,dy)<.001)return current;
 const ax=Math.abs(dx),ay=Math.abs(dy);
 if((current==='left'&&dx<0||current==='right'&&dx>0)&&ay<=ax*1.2)return current;
 if((current==='up'&&dy<0||current==='down'&&dy>0)&&ax<=ay*1.2)return current;
 return ax>=ay?(dx<0?'left':'right'):(dy<0?'up':'down');
}
function attackOrigin(p,facing,angle,weapon){
 const base={x:p.x,y:Math.max(62,p.y-6)},offsets={right:[16,-4],left:[-16,-4],up:[12,weapon==='wand'?-20:-16],down:[12,weapon==='wand'?16:4]};
 const [x,y]=offsets[facing]||offsets.right,reach=weapon==='katana'?10:8;
 const hand={x:p.x+x,y:p.y+y},tip={x:hand.x+Math.cos(angle)*reach,y:hand.y+Math.sin(angle)*reach};
 for(const point of [tip,hand,{x:base.x+Math.cos(angle)*reach,y:base.y+Math.sin(angle)*reach},base])if(freePosition(point.x,point.y,4)&&clearSegment(base,point,4))return point;
 return base;
}
function targetAim(e){
 const p=game.p,base={x:p.x,y:Math.max(62,p.y-6)},dx=e.x-base.x,dy=e.y-base.y,d=Math.hypot(dx,dy),angle=Math.atan2(dy,dx),facing=facingForVector(dx,dy,p.facing);
 let origin=attackOrigin(p,facing,angle,game.weapon);
 const forward=(origin.x-base.x)*Math.cos(angle)+(origin.y-base.y)*Math.sin(angle);
 if(forward>d*.7){const t=d*.7/Math.max(1,forward);origin={x:base.x+(origin.x-base.x)*t,y:base.y+(origin.y-base.y)*t}}
 return {origin,facing,angle:Math.atan2(e.y-origin.y,e.x-origin.x)};
}
function selectAttackTarget(){
 const p=game.p,visible=game.enemies.filter(e=>e.hp>0&&clearSegment(targetAim(e).origin,e,4));
 let nearest=null;for(const e of visible)if(!nearest||dist(e,p)<dist(nearest,p))nearest=e;
 // A small distance margin prevents flickering between equally close enemies.
 const held=visible.includes(game.target)?game.target:null;
 game.target=held&&(!nearest||dist(held,p)<=dist(nearest,p)*1.25)?held:nearest;
 return game.target;
}
function drawTargetMarker(c=ctx){
 const e=game?.target;if(state!=='play'||!e||e.hp<=0||!game.enemies.includes(e))return;
 const x=Math.round(e.x),y=Math.round(e.y),r=e.r+6,top=y-e.r-10,bottom=y+e.r+5,length=6;
 c.save();c.lineCap='square';
 function corners(){c.beginPath();for(const [sx,yy,sy]of [[-1,top,1],[1,top,1],[-1,bottom,-1],[1,bottom,-1]]){const xx=x+sx*r;c.moveTo(xx-sx*length,yy);c.lineTo(xx,yy);c.lineTo(xx,yy+sy*length)}}
 corners();c.lineWidth=4;c.strokeStyle='#294437';c.stroke();corners();c.lineWidth=2;c.strokeStyle='#f8db91';c.stroke();c.restore();
}
function update(dt){const p=game.p;game.time+=dt;game.waveTimer+=dt;p.inv=Math.max(0,p.inv-dt);let dx=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),dy=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);if(pointer){const l=Math.hypot(pointer.dx,pointer.dy);if(l>6){dx=pointer.dx/l*Math.min(1,l/35);dy=pointer.dy/l*Math.min(1,l/35)}}const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}moveActor(p,dx*game.speed*dt,dy*game.speed*dt,12);p.moving=l>.1;if(p.moving)p.facing=facingForVector(dx,dy,p.facing);p.shoot=Math.max(0,(p.shoot||0)-dt);p.step=(p.step||0)+(p.moving?dt*12:dt*1.5);p.dust=(p.dust||0)-dt;if(p.moving&&p.dust<=0){effect('dust',p.x+(Math.sin(p.step)>0?6:-6),p.y+18);p.dust=.16}
 game.fire-=dt;const target=selectAttackTarget();
 if(target){const aim=targetAim(target);p.facing=aim.facing;p.aimAngle=aim.angle;
  if(game.fire<=0){for(let i=0;i<game.multi;i++){const a=aim.angle+(i-(game.multi-1)/2)*.14,wave=game.weapon==='katana',speed=wave?390:335;game.shots.push({x:aim.origin.x,y:aim.origin.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:wave?1.6:2.6,damage:game.damage,kind:wave?'wave':'seed',hit:new Set()})}
   game.fire=game.rate;p.shoot=game.weapon==='katana'?.24:.14;p.attackFacing=aim.facing;effect('collect',aim.origin.x,aim.origin.y,'#efe7ac');beep(game.weapon==='katana'?420:620,.025);
  }
 }

 for(const e of game.enemies){e.spawn=Math.max(0,(e.spawn||0)-dt);e.hurt=Math.max(0,e.hurt-dt);e.cool-=dt;e.phase+=dt;let a=Math.atan2(p.y-e.y,p.x-e.x),d=dist(e,p);if(e.charging>0){e.charging-=dt}else if(d>(e.type==='mushroom'?195:e.r+17)){moveEnemy(e,p,dt)}if(d<e.r+11)hurt(e.type==='boss'?20:10);if(e.cool<=0){e.cool=e.type==='boss'?2.1:e.type==='mushroom'?2.8:3.7;if(e.type==='slime'){e.charging=.9;game.zones.push({x:p.x,y:p.y,r:38,t:0,delay:1,duration:.28,hit:false})}else if(e.type==='boss'){for(let i=0;i<8;i++)bullet(e,a+i*Math.PI/4,90);game.zones.push({x:p.x,y:p.y,r:52,t:0,delay:1.1,duration:.3,hit:false})}else{bullet(e,a,e.type==='mushroom'?100:78)}}}
 for(const b of game.shots){const before={x:b.x,y:b.y};b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(!clearSegment(before,b,b.kind==='wave'?16:4)){b.life=0;continue}for(const e of game.enemies){if(e.hp>0&&!b.hit?.has(e)&&dist(b,e)<e.r+(b.kind==='wave'?18:5)){e.hp-=b.damage;e.hurt=.12;effect('hit',b.x,b.y,'#f1e7ba');particle(b.x,b.y,'#e5e8a7',3);if(b.kind==='wave'){b.hit.add(e)}else{b.life=0;break}}}}game.shots=game.shots.filter(b=>b.life>0&&b.x>0&&b.x<W&&b.y>0&&b.y<H);
 const dead=game.enemies.filter(e=>e.hp<=0);for(const e of dead){game.kills++;effect('burst',e.x,e.y,'#c6dbab');const boss=e.type==='boss';let coin=boss?20:3;save.coins+=coin;game.earned+=coin;particle(e.x,e.y,boss?'#edd38b':'#c6dc8b',boss?30:10);game.gems.push({x:e.x,y:e.y,value:boss?20:3,phase:rand(0,6)});if(Math.random()<.1)game.healthPacks.push({x:e.x,y:e.y,phase:rand(0,6)});if(boss)game.bossDefeated=true}if(dead.length){persist();syncCoins()}game.enemies=game.enemies.filter(e=>e.hp>0);if(game.target&&!game.enemies.includes(game.target))game.target=null;
 for(const b of game.hostile){const before={x:b.x,y:b.y};b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(!clearSegment(before,b,b.r)){b.life=0;continue}if(dist(b,p)<b.r+10){hurt(9);b.life=0}}game.hostile=game.hostile.filter(b=>b.life>0&&b.x>15&&b.x<W-15&&b.y>30&&b.y<H-10);
 for(const z of game.zones){z.t+=dt;if(z.t>=z.delay&&!z.hit){z.hit=true;if(dist(z,p)<z.r+7)hurt(16);particle(z.x,z.y,'#f0c19c',14)}}game.zones=game.zones.filter(z=>z.t<z.delay+z.duration);
 for(const g of game.gems){let d=dist(g,p);if(d<game.pickup){let a=Math.atan2(p.y-g.y,p.x-g.x);g.x+=Math.cos(a)*Math.min(d,250*dt);g.y+=Math.sin(a)*Math.min(d,250*dt)}if(dist(g,p)<16){effect('collect',g.x,g.y,'#d2e2c0');if(game.level<MAX_LEVEL)game.xp+=g.value;g.value=0;beep(900,.025)}}game.gems=game.gems.filter(g=>g.value>0);
 for(const pack of game.healthPacks){if(p.hp>0&&p.hp<p.max&&dist(pack,p)<24){p.hp=Math.min(p.max,p.hp+p.max*.1);pack.collected=true;effect('collect',pack.x,pack.y,'#b9dfad');beep(740,.09)}}game.healthPacks=game.healthPacks.filter(pack=>!pack.collected);
 for(const a of game.particles){a.x+=a.vx*dt;a.y+=a.vy*dt;a.vy+=85*dt;a.life-=dt}game.particles=game.particles.filter(a=>a.life>0);
 if(state!=='play')return;if(game.exit){if(tryLevelUp())return;updateExit(dt);updateHud();return}if(game.wave===CHAPTERS[game.chapter].rooms&&game.bossDefeated){if(game.chapter+1<CHAPTERS.length)clearChapter();else end(true);return}if(tryLevelUp())return;if(game.wave<CHAPTERS[game.chapter].rooms){game.spawnTimer-=dt;if(game.spawnTimer<=0&&game.waveTimer<23&&game.enemies.length<9){spawn(Math.random()<.45?'mushroom':Math.random()<.5?'slime':'sprout');game.spawnTimer=4.5}if(game.waveTimer>=24&&game.enemies.length===0)clearRoom()}updateHud()}
function updateHud(){if(!game)return;$('#level').textContent='Lv.'+game.level+' / '+MAX_LEVEL;$('#stageSkills').textContent=Object.entries(game.skills||{}).map(([k,n])=>upgrades.find(u=>u.key===k).name+' ×'+n).join(' · ')||'';$('.bar.hp').setAttribute('aria-valuemax',String(game.p.max));$('.bar.hp').setAttribute('aria-valuenow',String(Math.ceil(game.p.hp)));$('#hpbar').style.width=game.p.hp/game.p.max*100+'%';$('#hptext').textContent=Math.ceil(game.p.hp)+' / '+game.p.max;$('#xpbar').style.width=(game.level>=MAX_LEVEL?100:Math.min(100,game.xp/game.need*100))+'%';$('#wave').textContent=game.wave+'/'+CHAPTERS[game.chapter].rooms;$('#area').textContent='0'+(game.chapter+1)+' · '+CHAPTERS[game.chapter].name}
// Low-density, deterministic room layouts. Central spawn and exit lanes stay clear.
const ROOM_LAYOUTS=[
 [[96,264,64,40],[320,464,64,40]],
 [[72,248,104,40],[304,344,96,40],[112,520,64,40]],
 [[104,252,48,96],[328,252,48,96],[192,520,96,40]],
 [[72,296,88,48],[320,440,88,48],[96,552,56,40]],
 [[104,228,56,48],[320,368,56,96],[192,548,96,40]],
 [[80,272,88,40],[312,272,88,40],[88,472,64,72],[328,520,64,40]]
];
function obstacleAt(x,y,r=12){
 return (game?.obstacles||[]).some(o=>{const cx=Math.max(o.x,Math.min(x,o.x+o.w)),cy=Math.max(o.y,Math.min(y,o.y+o.h));return (x-cx)**2+(y-cy)**2<r*r});
}
function freePosition(x,y,r=12){return x>=38&&x<=W-38&&y>=62&&y<=H-32&&!obstacleAt(x,y,r)}
function clearSegment(a,b,r=4){const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/5));for(let i=0;i<=steps;i++){const t=i/steps;if(!freePosition(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,r))return false}return true}
function moveActor(actor,dx,dy,r=12){
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/5)),sx=dx/steps,sy=dy/steps;
 for(let i=0;i<steps;i++){const x=Math.max(38,Math.min(W-38,actor.x+sx));if(freePosition(x,actor.y,r))actor.x=x;const y=Math.max(62,Math.min(H-32,actor.y+sy));if(freePosition(actor.x,y,r))actor.y=y}
}
function nearestOpen(x,y,r=14){
 if(freePosition(x,y,r))return {x,y};let best=null,distance=Infinity;
 for(let gy=84;gy<=660;gy+=24)for(let gx=60;gx<=420;gx+=24){const d=(gx-x)**2+(gy-y)**2;if(d<distance&&freePosition(gx,gy,r)){distance=d;best={x:gx,y:gy}}}
 return best||{x:W/2,y:H/2};
}
function prepareRoom(){
 const index=game.wave-1,variation=Math.floor(index/ROOM_LAYOUTS.length),rock=game.chapter===1;
 game.obstacles=ROOM_LAYOUTS[index%ROOM_LAYOUTS.length].map(([x,y,w,h],i)=>({x:x+(variation%2?8:0),y:y+variation*12+(rock?(i%2?12:-12):0),w,h,kind:rock?'rock':i%2?'stone':'log'}));
 // Room identity also changes the ground palette, path and texture seed.
 game.roomSeed=421+game.chapter*10007+game.wave*7919;game.navCells=null;game.navigation=null;floor();
}
function navigationField(){
 const cols=20,rows=30,points=[];
 if(!game.navCells){for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const p={x:x*24+12,y:y*24+12};points.push({...p,free:freePosition(p.x,p.y,30)})}game.navCells=points}
 const cells=game.navCells,p=game.p;
 let target=-1,best=Infinity;for(let i=0;i<cells.length;i++){const c=cells[i],d=(c.x-p.x)**2+(c.y-p.y)**2;if(c.free&&d<best){best=d;target=i}}
 if(game.navigation?.target===target)return game.navigation;
 const distance=new Int16Array(cols*rows);distance.fill(-1);const queue=[target];if(target>=0)distance[target]=0;
 for(let n=0;n<queue.length;n++){const i=queue[n];if(i<0)continue;const x=i%cols,y=Math.floor(i/cols);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,j=ny*cols+nx;if(nx>=0&&nx<cols&&ny>=0&&ny<rows&&cells[j].free&&distance[j]<0){distance[j]=distance[i]+1;queue.push(j)}}}
 game.navigation={target,distance,cells};return game.navigation;
}
function moveEnemy(e,p,dt){
 let target=p;
 if(!clearSegment(e,p,e.r)){
  if(e.navWaypoint&&Math.hypot(e.navWaypoint.x-e.x,e.navWaypoint.y-e.y)>4&&clearSegment(e,e.navWaypoint,e.r)){target=e.navWaypoint}else{
  const field=navigationField();let cell=-1,best=Infinity;
  for(let i=0;i<field.cells.length;i++){const c=field.cells[i],d=(c.x-e.x)**2+(c.y-e.y)**2;if(c.free&&field.distance[i]>=0&&d<best&&clearSegment(e,c,e.r)){cell=i;best=d}}
  if(cell<0)return;const c=field.cells[cell];target=c;
  if(Math.hypot(c.x-e.x,c.y-e.y)<6){const x=cell%20,y=Math.floor(cell/20);let next=cell;for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,j=ny*20+nx;if(nx>=0&&nx<20&&ny>=0&&ny<30&&field.distance[j]>=0&&field.distance[j]<field.distance[next])next=j}target=field.cells[next]}
  e.navWaypoint={x:target.x,y:target.y};
  }
 }else e.navWaypoint=null;
 const d=Math.hypot(target.x-e.x,target.y-e.y);if(d>.01)moveActor(e,(target.x-e.x)/d*Math.min(d,e.speed*dt),(target.y-e.y)/d*Math.min(d,e.speed*dt),e.r);
}
function paintObstacles(c){
 for(const o of game?.obstacles||[]){const {x,y,w,h}=o,rock=game.chapter===1,log=o.kind==='log';
 rect(c,x+3,y+h-3,w+3,8,'#283d3338');rect(c,x,y,w,h,log?'#6e6846':rock?'#786b59':'#627060');
 rect(c,x+3,y+3,w-6,h-11,log?'#a18b5e':rock?'#b5a17f':'#9aa18a');
 rect(c,x+6,y+4,w-12,4,log?'#b9a576':rock?'#d1be99':'#c1c5a8');
 if(log){rect(c,x+8,y+10,4,h-19,'#746b47');rect(c,x+w-14,y+10,4,h-19,'#746b47');rect(c,x+16,y+h-12,w-32,4,'#718454')}
 else{rect(c,x+w-15,y+12,7,h-20,rock?'#8e7d63':'#77806d');if(!rock)rect(c,x+5,y+h-13,19,5,'#6d8756')}
 }
}
// All artwork is drawn on a pixel grid; no external image assets.
const bg=document.createElement('canvas');bg.width=W;bg.height=H;const bc=bg.getContext('2d');let seed=421;function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function tree(c,x,y,s=1){c.save();c.translate(x,y);c.scale(s,s);rect(c,-19,5,40,13,'#294c3b33');rect(c,-5,-10,10,26,'#685e40');rect(c,-2,-5,6,19,'#8d7850');rect(c,-28,-36,56,31,'#365d47');rect(c,-20,-51,40,25,'#365d47');rect(c,-32,-32,56,17,'#49744e');rect(c,-19,-48,35,22,'#557e50');rect(c,-12,-52,24,9,'#719357');rect(c,-25,-30,16,6,'#6f9157');rect(c,12,-22,11,7,'#3c6649');c.restore()}
function floor(){
 seed=game?.roomSeed||421;const rock=game?.chapter===1;
 rect(bc,0,0,W,H,rock?'#a19078':'#879766');
 for(let y=0;y<H;y+=16)for(let x=0;x<W;x+=16){const r=rnd();rect(bc,x,y,16,16,rock?(r<.4?'#a9977e':'#b3a087'):(r<.4?'#829263':'#8c9c6c'));if(rnd()<.22)rect(bc,x+4,y+6,3,2,rock?'#c5af91':'#a1ae7b')}
 const route=game?.wave||1;rect(bc,174,50,132,H-80,rock?'#c5b393':'#b4b18a');rect(bc,35,240+(route%4)*72,W-70,80,rock?'#c5b393':'#b4b18a');
 for(let i=0;i<55;i++){const x=35+rnd()*(W-70),y=70+rnd()*(H-110);rect(bc,x,y,2,4,rock?'#8a7a68':'#748759');if(i%5===0)rect(bc,x-1,y-3,4,3,rock?'#d3b693':'#e3d5a3')}
 function stone(x,y,scale=1){bc.save();bc.translate(x,y);bc.scale(scale,scale);rect(bc,-23,0,48,15,'#71675a');rect(bc,-24,-25,48,29,'#95836e');rect(bc,-17,-38,36,18,'#b2a089');rect(bc,-12,-36,27,6,'#cbb698');rect(bc,7,-20,11,21,'#7d7062');rect(bc,-14,-17,8,3,'#b9a184');bc.restore()}
 for(let x=0;x<W+40;x+=48){if(rock){stone(x,44,1);stone(x,H+7,1.1)}else{tree(bc,x,32,1);tree(bc,x,H+12,1)}}
 for(let y=110;y<H-20;y+=65){if(rock){stone(1,y,1.1);stone(W,y,1.1)}else{tree(bc,3,y,1.15);tree(bc,W-3,y,1.15)}}
 if(rock){for(const [x,y]of [[65,160],[W-65,310],[75,H-135]]){rect(bc,x,y,9,17,'#b9c4b0');rect(bc,x+3,y-8,5,18,'#e0d6b4');rect(bc,x-4,y+10,18,5,'#7c7868')}}
 paintObstacles(bc);
}
floor();
function enemy(e){const x=Math.round(e.x),y=Math.round(e.y),bob=Math.sin(e.phase*4)*2;ctx.save();ctx.translate(x,y);if(!reducedMotion){const emerge=1-Math.min(1,(e.spawn||0)/.35),squash=Math.sin(e.phase*5)*.025;ctx.scale((.65+.35*emerge)*(1+squash),(.65+.35*emerge)*(1-squash));if(e.hurt>0)ctx.translate(Math.sin(e.hurt*55)*3,0)}if(e.hurt>0)ctx.globalAlpha=.55;rect(ctx,-e.r,8,e.r*2,7,'#2e4d3b30');if(game.chapter===1){const big=e.type==='boss',z=big?2:1;ctx.save();ctx.scale(z,z);rect(ctx,-11,-12+bob,22,24,'#8b7c68');rect(ctx,-8,-17+bob,16,8,'#b3a085');rect(ctx,-14,-5+bob,5,16,'#756b5b');rect(ctx,9,-5+bob,5,16,'#756b5b');rect(ctx,-7,-3+bob,4,3,'#e4cf91');rect(ctx,3,-3+bob,4,3,'#e4cf91');rect(ctx,-7,11+bob,5,5,'#6e685a');rect(ctx,3,11+bob,5,5,'#6e685a');rect(ctx,-5,-14+bob,10,3,'#c9ba98');ctx.restore()}else if(e.type==='slime'){rect(ctx,-12,-4+bob,24,15,'#719da0');rect(ctx,-8,-9+bob,16,6,'#9cc1b3');rect(ctx,-9,9+bob,7,3,'#587e87');rect(ctx,5,9+bob,7,3,'#587e87');rect(ctx,-5,0+bob,3,3,'#354d53');rect(ctx,5,0+bob,3,3,'#354d53');rect(ctx,-6,-6+bob,5,2,'#c3d9bd')}else if(e.type==='mushroom'){rect(ctx,-7,-1+bob,14,15,'#e0d1ad');rect(ctx,-15,-10+bob,30,10,'#b47c6f');rect(ctx,-10,-17+bob,20,10,'#c9937e');rect(ctx,-7,-14+bob,5,4,'#ebd6ac');rect(ctx,5,-9+bob,5,3,'#efd9ad');rect(ctx,-4,4+bob,2,3,'#594d44');rect(ctx,4,4+bob,2,3,'#594d44')}else if(e.type==='boss'){rect(ctx,-24,-20,48,44,'#7d7953');rect(ctx,-16,-35,32,61,'#9b9365');rect(ctx,-30,-4,12,24,'#676f4a');rect(ctx,20,-4,12,24,'#676f4a');rect(ctx,-27,-30,54,12,'#567b50');rect(ctx,-18,-42,37,15,'#729058');rect(ctx,-8,-48,20,10,'#9bac70');rect(ctx,-12,-13,7,6,'#e9d489');rect(ctx,6,-13,7,6,'#e9d489');rect(ctx,-4,4,8,4,'#686545');rect(ctx,-22,22,16,8,'#5c6649');rect(ctx,8,22,16,8,'#5c6649');rect(ctx,-29,-22,7,6,'#d4bc81')}else{rect(ctx,-10,-5+bob,20,18,'#9aaa6d');rect(ctx,-7,-9+bob,14,5,'#b9c784');rect(ctx,-3,-18+bob,3,10,'#658458');rect(ctx,-11,-19+bob,9,5,'#c7d393');rect(ctx,0,-23+bob,10,6,'#779a5d');rect(ctx,-5,0+bob,3,3,'#455c44');rect(ctx,4,0+bob,3,3,'#455c44')}ctx.restore();if(e.hp<e.max){rect(ctx,x-e.r,y-e.r-15,e.r*2,4,'#3e554a');rect(ctx,x-e.r,y-e.r-15,Math.max(0,e.hp/e.max*e.r*2),4,e.type==='boss'?'#e4c27d':'#d1dba5')}}
function drawSwordWave(b){ctx.save();ctx.translate(Math.round(b.x),Math.round(b.y));ctx.rotate(Math.atan2(b.vy,b.vx));ctx.strokeStyle='#91cacb';ctx.lineWidth=7;ctx.beginPath();ctx.arc(-12,0,24,-1.05,1.05);ctx.stroke();ctx.strokeStyle='#eef5d9';ctx.lineWidth=3;ctx.beginPath();ctx.arc(-11,0,24,-1.05,1.05);ctx.stroke();ctx.restore()}
function drawArenaAmbience(){
 if(reducedMotion||state!=='play')return;
 const rock=game.chapter===1;
 ctx.save();ctx.globalAlpha=rock?.24:.32;
 for(let i=0;i<4;i++){
  const t=(ambient*(rock?.09:.065)+i*.25)%1,x=(i%2?W-23:18)+Math.sin(t*5+i)*5,y=84+t*(H-120);
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(t*4+i)*.5);
  rect(ctx,-3,-1,rock?7:5,2,rock?'#e3c79b':'#c0d39b');ctx.restore();
 }
 ctx.restore();
}
function draw(){ctx.imageSmoothingEnabled=false;ctx.drawImage(bg,0,0);if(game)drawArenaAmbience();ctx.globalAlpha=1;if(!game){hero(ctx,W/2,H/2,2.5,0);return}drawExit();drawEffects();for(const z of game.zones){ctx.beginPath();ctx.arc(z.x,z.y,z.r,0,Math.PI*2);ctx.fillStyle=z.t<z.delay?'#f6ca7b35':'#f0ac8866';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#efd08c';ctx.stroke();ctx.beginPath();ctx.arc(z.x,z.y,z.r*Math.min(1,z.t/z.delay),0,Math.PI*2);ctx.strokeStyle='#e4ad86';ctx.stroke()}for(const g of game.gems){const y=g.y+Math.sin(ambient*4+g.phase)*2;rect(ctx,g.x-3,y-5,6,10,'#d4e6bb');rect(ctx,g.x-5,y-2,10,4,'#a4c6b0');rect(ctx,g.x-1,y-3,2,4,'#f0f4d1')}for(const pack of game.healthPacks){const x=Math.round(pack.x),y=Math.round(pack.y+(reducedMotion?0:Math.sin(ambient*3+pack.phase)*2));rect(ctx,x-10,y-8,20,17,'#4b6a53');rect(ctx,x-8,y-10,16,19,'#e9e9cf');rect(ctx,x-3,y-13,6,3,'#617860');rect(ctx,x-2,y-6,4,11,'#628c65');rect(ctx,x-5,y-3,10,4,'#628c65')}drawTargetMarker();const actors=[...game.enemies,{...game.p,type:'player'}].sort((a,b)=>a.y-b.y);for(const e of actors){if(e.type==='player'){hero(ctx,e.x,e.y-(reducedMotion?0:game.p.moving?Math.abs(Math.sin(game.p.step||0))*2:Math.sin(game.p.step||0)*.7),2,game.p.moving?Math.sin(game.p.step||0)*1.5:0,(game.p.shoot||0)/(game.weapon==='katana'?.24:.14),(game.p.shoot>0?game.p.attackFacing:game.p.facing)||'right')}else enemy(e)}for(const b of game.shots){if(b.kind==='wave'){drawSwordWave(b);continue}if(!reducedMotion){ctx.globalAlpha=.28;rect(ctx,b.x-b.vx*.026-3,b.y-b.vy*.026-3,6,6,'#e3dfa2');ctx.globalAlpha=1}rect(ctx,b.x-4,b.y-4,8,8,'#e7e6a5');rect(ctx,b.x-2,b.y-2,4,4,'#fff8cd')}for(const b of game.hostile){rect(ctx,b.x-b.r,b.y-b.r,b.r*2,b.r*2,'#805e69');rect(ctx,b.x-b.r+2,b.y-b.r+2,b.r*2-4,b.r*2-4,'#efba9a');rect(ctx,b.x-1,b.y-2,3,3,'#ffe1ab')}for(const a of game.particles){ctx.globalAlpha=Math.min(1,a.life*3);rect(ctx,a.x,a.y,4,4,a.color)}ctx.globalAlpha=1}

// Original pixel scenery, rendered locally to match the adventurer's outfit.
function drawLobby(){
 const c=$('#lobbyScene').getContext('2d'),w=360,h=640,t=reducedMotion?0:ambient*.35;
 c.imageSmoothingEnabled=false;rect(c,0,0,w,h,'#a4c4b2');
 for(let i=0;i<6;i++){const x=i*77-35;rect(c,x,82-i%3*12,74,150,'#779d89');rect(c,x+14,67-i%3*12,48,28,'#779d89')}
 rect(c,0,157,w,160,'#5e8970');
 // A waterfall behind the clearing.
 rect(c,126,157,112,170,'#637e69');rect(c,139,162,82,171,'#81b8ab');rect(c,153,164,47,170,'#aed5bf');
 for(let i=0;i<9;i++){const y=170+(i*23+t*18)%164;rect(c,144+i%3*19,y,3,12,'#d4e8ce')}
 rect(c,118,316,125,10,'#90c2ae');rect(c,133,326,88,5,'#d1e1bf');
 rect(c,0,328,w,312,'#7b995f');
 // Stream winds through the clearing.
 for(let y=332;y<555;y+=6){const center=184+Math.sin(y*.014)*72,width=37+(y-332)*.13;rect(c,center-width/2-5,y,width+10,7,'#b1b384');rect(c,center-width/2,y,width,7,'#7fb6a4');if(y%18===0)rect(c,center-width/2+8+Math.sin(t*1.2+y)*3,y+2,width-18,2,'#a6d2b7')}
 rect(c,69,374,223,93,'#8fa36d');rect(c,77,389,208,73,'#a8af7a');
 // Layered trees frame the scene.
 const trees=[[12,197,1.05],[68,165,.8],[302,160,.95],[354,205,1.1],[23,295,1.2],[332,291,1.25],[-5,400,1.15],[363,425,1.3],[23,567,1.25],[346,564,1.25]];
 for(const [x,y,scale]of trees){c.save();c.translate(x,y);c.rotate(reducedMotion?0:Math.sin(t*.65+x)*.012);c.scale(scale,scale);rect(c,-5,-2,10,52,'#6c6745');rect(c,-2,7,5,42,'#8b7d50');rect(c,-36,-34,72,35,'#355b43');rect(c,-28,-57,56,35,'#416d49');rect(c,-19,-73,38,25,'#567e4e');rect(c,-12,-78,24,10,'#829a5d');rect(c,-30,-31,15,6,'#64884f');rect(c,13,-43,12,6,'#749354');c.restore()}
 // Wooden cabin, lantern and signpost.
 rect(c,276,328,64,53,'#6b6343');rect(c,279,334,58,44,'#9a8252');for(let y=338;y<375;y+=10)rect(c,279,y,58,2,'#7d6a46');rect(c,270,320,76,13,'#66573e');rect(c,280,310,57,12,'#806b46');rect(c,291,303,37,9,'#998052');rect(c,292,349,16,29,'#4a5640');rect(c,317,342,12,12,'#dec47e');rect(c,322,342,2,12,'#7a714c');rect(c,277,383,63,5,'#4e6343');
 rect(c,42,402,5,43,'#7e6847');rect(c,29,401,39,20,'#6a5e40');rect(c,32,404,32,13,'#ad8b53');rect(c,39,408,16,3,'#e2d29a');rect(c,49,406,3,7,'#e2d29a');
 // Stepping stones and adventurer's moss-covered dais.
 for(let i=0;i<4;i++){rect(c,160+i%2*8,474+i*18,25,7,'#a4a67d');rect(c,164+i%2*8,472+i*18,18,3,'#c3c19a')}
 rect(c,125,423,111,13,'#516a4c');rect(c,119,410,124,15,'#83916b');rect(c,129,403,103,10,'#bac29a');rect(c,137,400,87,5,'#d0d1aa');rect(c,122,416,17,5,'#65834f');rect(c,222,411,16,5,'#71924f');
 idleHero(c,179,393,3.5);
 // Small water ripples and rising embers, drawn without allocating particles.
 if(!reducedMotion){
  for(let i=0;i<2;i++){const phase=(ambient*.42+i*.5)%1;c.globalAlpha=(1-phase)*.28;c.strokeStyle='#e5edd1';c.lineWidth=1;c.beginPath();c.ellipse(177+i*17,330,6+phase*23,1+phase*3,0,0,Math.PI*2);c.stroke()}
  for(let i=0;i<3;i++){const phase=(ambient*.48+i/3)%1;c.globalAlpha=(1-phase)*.55;rect(c,83+Math.sin(phase*5+i)*5,448-phase*24,2,2,'#f4d78e')}c.globalAlpha=1;
 }
 // Warm campfire and flowers.
 rect(c,69,464,30,5,'#665b3c');rect(c,75,460,18,8,'#8d7350');rect(c,80,451,9,12,'#dfaa5e');rect(c,82,446+(Math.floor(t*3)%2)*2,5,14,'#f2d68a');rect(c,84,452,2,9,'#fff0b2');
 for(let i=0;i<27;i++){const x=(i*53+13)%350,y=347+(i*37)%230;if(x>100&&x<250&&y<465)continue;rect(c,x,y,2,7,'#557d49');rect(c,x-2,y-2,6,3,i%3?'#ddd9a0':'#c7b5b3');rect(c,x,y-1,2,2,'#edd78d')}
 for(let i=0;i<3;i++){const x=30+(i*71%310)+Math.sin(t*.7+i)*7,y=200+(i*43%290)+Math.sin(t+i)*5;c.globalAlpha=.35+Math.sin(t*2+i)*.25;rect(c,x,y,2,2,'#f4e6a1')}c.globalAlpha=1;
 if(selectedChapter===1){
 rect(c,0,75,360,520,'#b69e7e');
 for(let y=78;y<590;y+=12)for(let x=0;x<360;x+=12)if((x*7+y)%37<15)rect(c,x,y,12,12,'#bda687');
 for(const [x,y,w,h]of [[0,85,80,230],[290,90,70,255],[55,110,50,160],[243,130,54,140],[0,380,57,170],[312,395,48,180]]){rect(c,x+5,y,w,h,'#806f60');rect(c,x,y,w-6,h-8,'#a18a70');rect(c,x+6,y+9,w-20,8,'#c7ae8a');rect(c,x+12,y+h-38,w-20,3,'#8f7b65')}
 rect(c,91,322,180,116,'#c9b48e');rect(c,106,412,150,20,'#746e5d');rect(c,113,404,136,12,'#a9a68b');rect(c,126,398,110,8,'#d3c9a3');
 for(let i=0;i<6;i++){const x=65+i*44,y=470+i%2*25;rect(c,x,y,11,19,'#8d8c75');rect(c,x+3,y-10,6,24,'#d6ccb0')}
 idleHero(c,179,390,3.5);
 if(!reducedMotion){
  c.globalAlpha=.25;for(let i=0;i<9;i++){const x=(t*9+i*49)%350,y=215+i%4*34+Math.sin(t*.5+i)*7;rect(c,x,y,9+i%3*3,1,'#edd3a1')}c.globalAlpha=1;
  for(let i=0;i<6;i++){const x=65+i*44,y=470+i%2*25;c.globalAlpha=.18+.1*Math.sin(t*.8+i);rect(c,x+1,y-6,9,22,'#f1dfad')}c.globalAlpha=1;
 }
 }
}

let lastRollTime=0;
function loop(t){const dt=Math.min(.04,(t-last)/1000||0);last=t;ambient+=dt;musicTick();if(state==='travelling')updateTravel(dt);if(state==='play'||state==='travelling')tickEffects(dt);if(state==='menu'){drawLobby();if(homeView!=='adventure'&&$('#settingsDialog').hidden)portrait();}if(state==='play')update(dt);if(state==='rolling')updateRoll(Math.min(.25,(t-lastRollTime)/1000||0));lastRollTime=t;draw();if(state==='travelling'){ctx.fillStyle='rgba(27,47,36,'+Math.min(1,game.travelTime/.45)+')';ctx.fillRect(0,0,W,H)}requestAnimationFrame(loop)}
// Rendering starts in settings.js, after audio.js and the UI are ready.
inventory();welcome();

