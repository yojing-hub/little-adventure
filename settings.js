'use strict';
const NEWS_IDS=['update-021'],MAIL_IDS=['welcome-001'];
let settingsResume=false,settingsFocus=null;
function openSettings(){
 if(!['menu','play','paused'].includes(state))return;
 $('#returnCamp').hidden=state==='menu';settingsResume=state==='play';if(settingsResume)pause();settingsFocus=document.activeElement;
 $('#homeScreen').inert=true;$('#battleScreen').inert=true;$('#settingsDialog').hidden=false;$('#nameInput').value=prefs.name;$('#musicInput').value=Math.round(prefs.musicVolume*100);$('#musicOutput').textContent=Math.round(prefs.musicVolume*100)+'%';$('#volumeInput').value=Math.round(prefs.volume*100);$('#volumeOutput').textContent=Math.round(prefs.volume*100)+'%';$('#muteInput').checked=prefs.muted;$('#languageInput').value=prefs.language;$('#settingsStatus').textContent='';setSettingsTab('settings');syncReward();applyLanguage();$('#settingsClose').focus();
}
function closeSettings(){
 $('#settingsDialog').hidden=true;$('#homeScreen').inert=false;$('#battleScreen').inert=false;if(settingsResume&&state==='paused')resume();settingsResume=false;settingsFocus?.focus?.();
}
function setSettingsTab(tab){
 for(const [id,key]of [['settingsMain','settings'],['newsMain','news'],['mailMain','mail']])$('#'+id).hidden=tab!==key;
 document.querySelectorAll('[data-settings-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.settingsTab===tab)));if(tab==='news'||tab==='mail')markMessagesRead(tab);syncReward();
}
function syncReward(){const claimed=save.claimedRewards.includes('welcome-001');$('#claimWelcome').disabled=claimed;$('#claimWelcome').textContent=claimed?'已領取':'領取';syncNotifications()}
function messageState(){return {news:NEWS_IDS.some(id=>!save.readNews.includes(id)),mail:MAIL_IDS.some(id=>!save.readMail.includes(id)||!save.claimedRewards.includes(id))}}
function syncNotifications(){
 const flags=messageState();$('#newsBadge').hidden=!flags.news;$('#mailBadge').hidden=!flags.mail;$('#settingsBadge').hidden=!(flags.news||flags.mail);
 $('#sound').setAttribute('aria-label',flags.news||flags.mail?'設定，有新訊息':'設定');
}
function markMessagesRead(tab){
 const key=tab==='news'?'readNews':'readMail',ids=tab==='news'?NEWS_IDS:MAIL_IDS;
 if(!ids.some(id=>!save[key].includes(id)))return;
 const next={...save,[key]:[...new Set([...save[key],...ids])].slice(-100)};
 try{localStorage.setItem('mosslight-v1',JSON.stringify(next));save=next}catch{}
 syncNotifications();
}
function changeMusicVolume(value){prefs.musicVolume=Math.max(0,Math.min(1,Number(value)/100||0));$('#musicOutput').textContent=Math.round(prefs.musicVolume*100)+'%';persistPrefs();musicTick()}
function claimReward(){
 if(save.claimedRewards.includes('welcome-001'))return false;
 const next={...save,coins:save.coins+50,claimedRewards:[...save.claimedRewards,'welcome-001']};
 try{localStorage.setItem('mosslight-v1',JSON.stringify(next))}catch{$('#settingsStatus').textContent='無法儲存，請稍後再試';return false}
 save=next;inventory();syncReward();applyLanguage();beep(880,.12);return true;
}
function savePlayerName(value){const clean=Array.from(String(value).replace(/[\u0000-\u001f\u007f]/g,'').trim()).slice(0,16).join('');if(!clean)return false;prefs.name=clean;const ok=persistPrefs();updatePlayerName();return ok}
function changeVolume(value){prefs.volume=Math.max(0,Math.min(1,Number(value)/100||0));$('#volumeOutput').textContent=Math.round(prefs.volume*100)+'%';persistPrefs()}
function changeMute(value){prefs.muted=!!value;soundOn=!prefs.muted;persistPrefs();musicTick()}
function changeLanguage(value){prefs.language=value==='en'?'en':'zh';persistPrefs();applyLanguage()}
$('#settingsClose').onclick=closeSettings;
$('#returnCamp').onclick=()=>{settingsResume=false;closeSettings();welcome()};
$('.settings-tabs').addEventListener('click',e=>{const b=e.target.closest('[data-settings-tab]');if(b){setSettingsTab(b.dataset.settingsTab);applyLanguage()}});
$('#nameForm').addEventListener('submit',e=>{e.preventDefault();const ok=savePlayerName($('#nameInput').value);$('#settingsStatus').textContent=ok?'已儲存':'請輸入名稱或確認瀏覽器可儲存';applyLanguage()});
$('#musicInput').addEventListener('input',e=>changeMusicVolume(e.target.value));
$('#volumeInput').addEventListener('input',e=>changeVolume(e.target.value));$('#volumeInput').addEventListener('change',()=>beep(660,.1));$('#muteInput').addEventListener('change',e=>{changeMute(e.target.checked);if(soundOn)beep(660,.1)});$('#languageInput').addEventListener('change',e=>changeLanguage(e.target.value));$('#claimWelcome').onclick=claimReward;
document.addEventListener('keydown',e=>{if($('#settingsDialog').hidden)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeSettings();return}if(e.key==='Tab'){const list=[...$('#settingsDialog').querySelectorAll('button:not(:disabled),input,select')].filter(n=>n.getClientRects().length);const a=list[0],b=list[list.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();b.focus()}else if(!e.shiftKey&&document.activeElement===b){e.preventDefault();a.focus()}}},true);
// Translate only interface text; user names and input values are never interpreted as markup.
const EN={
 '鎖定目標與四向轉身。':'Target marker and four-direction facing.',
 '武士造型、地形與介面更新。':'Samurai appearance, room terrain, and interface updates.',
 '生命':'Health',
 '遊戲控制':'Game controls','進度僅存於此瀏覽器':'Progress saved in this browser only','通關森林解鎖':'Clear Forest to unlock','尚未開放':'Coming soon','無法儲存進度':'Could not save progress','還差 ':'Need ','操作更新':'Control update','長按防護、圖示對齊與介面精簡。':'Long-press protection, aligned icons, and a simpler interface.',
 '設定，有新訊息':'Settings, new messages','新訊息':'New messages','武器':'Weapons','武士刀':'Katana','穿透劍氣波':'Piercing sword wave','魔法種子':'Magic seeds','免費試用':'Free trial','武器強化':'Weapon upgrade','攻擊傷害增加 30%':'Attack damage +30%','每次多發射一道攻擊（最多三道）':'One extra projectile per shot (max 3)','音效音量':'Sound effects volume','背景音樂':'Background music','冒險更新':'Adventure update','新增三組背景音樂、免費武士刀與回血包。':'Three music tracks, a free katana, and health packs are now available.',
 '上一大關':'Previous chapter','下一大關':'Next chapter','營地功能':'Camp navigation','角色頭像':'Player avatar','冒險者外觀預覽':'Outfit preview','像素森林營地，冒險者站在石台上，溪流與螢火蟲環繞':'Pixel camp with an adventurer, a stream and fireflies','冒險遊戲，使用方向鍵、WASD 或拖曳移動':'Adventure game. Move with arrow keys, WASD, or dragging',
 '小小冒險':'Little Adventure','設定頁面':'Settings pages','設定':'Settings','公告':'News','信箱':'Mailbox','關閉':'Close','玩家名稱':'Player name','儲存':'Save','已儲存':'Saved','請輸入名稱或確認瀏覽器可儲存':'Enter a name and allow browser storage','無法儲存，請稍後再試':'Storage unavailable. Try again later','音量':'Volume','靜音':'Mute','語言':'Language','帳號與紀錄':'Account & progress','Google 登入 · 尚未開放':'Google sign-in · Coming soon','目前紀錄僅儲存在此瀏覽器，尚未提供雲端同步。':'Progress is stored in this browser. Cloud sync is not available yet.','營地更新':'Camp update','新增玩家設定、雙語介面與獎勵信箱。':'Player settings, two languages, and reward mail are now available.','啟程禮物':'Welcome gift','試玩信箱 · 獎勵儲存在此瀏覽器。':'Demo mailbox · Rewards are stored in this browser.','已領取':'Claimed','領取':'Claim','繁體中文':'繁體中文','森林補給商店':'Supply shop','角色與裝備':'Equipment','晨露森林':'Dewdrop Forest','赤岩峽谷':'Redrock Canyon','森林旅人':'Forest Wanderer','開始冒險':'Start adventure','通過第一大關後解鎖':'Clear the first chapter to unlock','商店':'Shop','裝備':'Gear','冒險':'Adventure','換裝':'Outfits','寵物':'Pets','旅途金幣':'Coins','苔綠斗篷':'Moss Cape','暮莓斗篷':'Berry Cape','晴空斗篷':'Sky Cape','初始旅裝':'Starter outfit','溫柔的莓果色':'Soft berry tones','把天空穿在身上':'A touch of sky','金幣解鎖':'coins to unlock','穿戴中':'Equipped','穿戴':'Equip','解鎖':'Unlock','種子法杖':'Seed Wand','葉紋護符':'Leaf Charm','每級攻擊 +2':'Attack +2 per level','每級生命 +10':'HP +10 per level','出發時生效':'Applies next adventure','已滿級':'Max level','使用遊玩金幣購買，最高 5 級。':'Buy with coins. Max level 5.','森林裡的小夥伴，正在路上。':'Your companion is on the way.','寵物跟隨與撿拾將於後續版本加入。':'Following and collecting will arrive later.','暫停':'Pause','繼續':'Resume','回營地':'Camp','通關':'Cleared','挑戰結束':'Adventure over','已結束':'Finished','擊敗':'Defeated','本次獲得金幣':'Coins earned','（含過關獎勵）':' (includes clear bonus)','再玩一次':'Play again','抽選技能':'Drawing skills','選擇技能':'Choose a skill','凝聚微光':'Focused Light','魔法種子傷害增加 30%':'Seed damage +30%','輕快節奏':'Quick Rhythm','攻擊間隔縮短 18%':'Attack interval −18%','雙生嫩芽':'Twin Sprouts','每次多發射一顆種子（最多三顆）':'One extra seed per shot (max 3)','森林擁抱':'Forest Embrace','生命上限 +20，立即恢復 35 生命':'Max HP +20; heal 35 HP','風的步伐':'Windstep','移動速度增加 15%':'Movement speed +15%','露珠引力':'Dewdrop Magnet','經驗拾取範圍增加 50%':'XP collection range +50%','重抽 1 次':'Reroll once','已重抽':'Reroll used','第二大關':'Chapter 2','第一大關':'Chapter 1','通往第 ':'Room ',' 小關':'',' 大關':' Chapter','金幣':'coins',' 金':' coins','冒險者':'Adventurer','強化完成':'Upgraded','還需要 ':'Need ','再收集 ':'Need ',' 枚金幣，就能解鎖囉':' coins to unlock','換上':'Equipped: ','此瀏覽器無法儲存，進度只保留到關閉頁面':'Storage unavailable. Progress will last until this page closes.','請先通過上一大關':'Clear the previous chapter first','通過第一大關後，才能進入第二大關':'Clear Chapter 1 to enter Chapter 2','已通關':'Cleared','未解鎖':'Locked','可挑戰':'Available','古木守護者':'Ancient Guardian','岩甲巨像':'Stone Colossus','守關首領':'Boss','初階旅人':'New wanderer','森林，亮起來了':'Forest restored','設定':'Settings'
};
const sourceNodes=new WeakMap(),sourceAttrs=new WeakMap();const translationPairs=Object.entries(EN).sort((a,b)=>b[0].length-a[0].length);let localeScheduled=false,localeObserver;
function translated(source){let out=source;for(const [zh,en]of translationPairs)out=out.split(zh).join(en);return out.replace(/第 (\d+) Chapter/g,'Chapter $1')}
function applyLanguage(){
 if(!document.createTreeWalker)return;
 localeObserver?.disconnect();document.documentElement.lang=prefs.language==='en'?'en':'zh-Hant';document.title=prefs.language==='en'?'Little Adventure':'小小冒險';
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
 while(node=walker.nextNode()){
  if(!node.parentElement||node.parentElement.closest('script,style,[data-player-name],option'))continue;
  const prev=sourceNodes.get(node),source=prev&&node.nodeValue===prev.rendered?prev.source:node.nodeValue;
  const rendered=prefs.language==='en'?translated(source):source;if(node.nodeValue!==rendered)node.nodeValue=rendered;sourceNodes.set(node,{source,rendered});
 }
 for(const el of document.querySelectorAll('[aria-label]')){const prev=sourceAttrs.get(el),current=el.getAttribute('aria-label'),source=prev&&current===prev.rendered?prev.source:current,rendered=prefs.language==='en'?translated(source):source;if(current!==rendered)el.setAttribute('aria-label',rendered);sourceAttrs.set(el,{source,rendered})}
 localeObserver?.observe(document.body,{childList:true,subtree:true,characterData:true});
}
if(typeof MutationObserver!=='undefined'){localeObserver=new MutationObserver(()=>{if(localeScheduled)return;localeScheduled=true;requestAnimationFrame(()=>{localeScheduled=false;applyLanguage()})});}
syncNotifications();updatePlayerName();applyLanguage();

// Start only after every dependency has loaded. A frame may run between classic script downloads.
requestAnimationFrame(loop);
