'use strict';
// Original procedural scores. All voices are synthesized locally, with no audio downloads.
// Eight bars per phrase; melody, bass and soft harmony use separate envelopes.
const MUSIC_TRACKS={
 camp:{bpm:112,wave:'triangle',melody:[76,-1,79,83,81,-1,79,-1,76,74,72,-1,74,-1,79,-1,77,-1,81,84,83,-1,81,79,77,-1,76,-1,74,-1,-1,-1,76,79,83,-1,86,-1,83,81,79,-1,76,74,72,-1,74,-1,77,81,84,-1,83,81,79,-1,76,-1,74,-1,72,-1,-1,-1],chords:[[48,55,64],[45,52,60],[53,60,69],[55,62,71]]},
 forest:{bpm:124,wave:'triangle',melody:[79,-1,83,86,83,81,79,-1,76,-1,79,83,81,-1,79,-1,81,84,88,-1,86,84,81,-1,79,83,86,-1,83,81,79,-1,79,83,86,88,86,-1,83,81,76,79,83,-1,81,79,76,-1,81,84,88,86,84,-1,81,79,78,-1,81,86,83,-1,79,-1],chords:[[55,62,71],[52,59,67],[48,55,64],[50,57,66]]},
 canyon:{bpm:132,wave:'triangle',melody:[69,-1,72,76,74,-1,72,69,67,-1,69,72,71,-1,67,-1,65,69,72,-1,76,-1,74,72,71,-1,74,76,71,-1,-1,-1,69,72,76,79,76,-1,74,72,67,71,74,-1,72,71,67,-1,65,69,72,76,77,-1,76,74,71,-1,74,76,69,-1,-1,-1],chords:[[45,52,60],[43,50,59],[41,48,57],[40,47,56]]}
};
let musicTrack=null,musicBus=null,musicStep=0,musicNext=0,musicVoices=new Set();
function desiredMusicTrack(){return state==='menu'?'camp':game?.chapter===1?'canyon':'forest'}
function stopMusic(){
 if(musicBus&&audioCtx){const now=audioCtx.currentTime;musicBus.gain.cancelScheduledValues(now);musicBus.gain.setTargetAtTime(0,now,.012);for(const voice of musicVoices){try{voice.stop(now+.06)}catch{}}const bus=musicBus;setTimeout(()=>{try{bus.disconnect()}catch{}},100)}
 musicVoices.clear();musicBus=null;musicTrack=null;
}
function musicVoice(midi,at,duration,amplitude,wave='sine'){
 if(midi<0||!musicBus)return;
 const oscillator=audioCtx.createOscillator(),envelope=audioCtx.createGain();oscillator.type=wave;
 oscillator.frequency.setValueAtTime(440*Math.pow(2,(midi-69)/12),at);
 envelope.gain.setValueAtTime(.0001,at);envelope.gain.exponentialRampToValueAtTime(amplitude,at+.025);envelope.gain.exponentialRampToValueAtTime(.0001,at+duration);
 oscillator.connect(envelope);envelope.connect(musicBus);musicVoices.add(oscillator);
 oscillator.onended=()=>{musicVoices.delete(oscillator);oscillator.disconnect();envelope.disconnect()};oscillator.start(at);oscillator.stop(at+duration+.02);
}
function musicTick(){
 const enabled=soundOn&&prefs.musicVolume>0&&!document.hidden&&state!=='paused';
 if(!enabled||!audioCtx||audioCtx.state!=='running'){if(musicBus)stopMusic();return}
 const key=desiredMusicTrack(),score=MUSIC_TRACKS[key],stepDuration=60/score.bpm/2,now=audioCtx.currentTime;
 if(musicTrack!==key){stopMusic();musicTrack=key;musicBus=audioCtx.createGain();musicBus.gain.setValueAtTime(0,now);musicBus.connect(audioCtx.destination);musicStep=0;musicNext=now+.04}
 musicBus.gain.setTargetAtTime(prefs.musicVolume,now,.08);
 // A bounded lookahead prevents bursts after returning from a suspended tab.
 if(musicNext<now-.1)musicNext=now+.04;
 while(musicNext<now+.16){
  const step=musicStep%64,chord=score.chords[Math.floor(step/8)%4];
  musicVoice(score.melody[step],musicNext,stepDuration*.72,.059,score.wave);
  if(step%2===0)musicVoice(chord[step%4===0?0:1]-12,musicNext,stepDuration*1.3,.059,'triangle');
  if(step%8===0)for(const note of chord)musicVoice(note,musicNext,stepDuration*3.4,.01,'sine');
  if(step%2===1)musicVoice(chord[(step>>1)%3]+12,musicNext,stepDuration*.42,.022,'sine');
  if(step%4===0)musicVoice(36,musicNext,.09,.035,'sine');
  if(step%4===2)musicVoice(81,musicNext,.028,.008,'triangle');
  musicNext+=stepDuration;musicStep++;
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMusic();else musicTick()});
