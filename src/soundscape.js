// Each compressed track is stored with the game. Nothing is fetched at play time.
function createSoundscape(){
  const encoded=@@BANK@@
  const options={music:42,effects:85,vibration:true}
  try{
    const opt=JSON.parse(localStorage.getItem('seasons.sound.v2'))
    if(typeof opt?.vibration==='boolean')options.vibration=opt.vibration
    for(const k of ['music','effects'])if(Number.isFinite(opt?.[k]))options[k]=Math.min(100,Math.max(0,opt[k]))
  }catch{}
  let decoder,ac,output,effects,music,playing=false,nextSong=0,lastPulse=-10,nextTick=0,lastCat=1
  const bank={},beds={},until={}
  const bridge=window.webkit?.messageHandlers?.seasonsHaptic
  const canVibrate=()=>!!bridge||typeof navigator.vibrate==='function'
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  function pulse(strength){
    const now=performance.now()
    if(!options.vibration||document.hidden||now-lastPulse<130)return
    lastPulse=now
    try{
      if(bridge){bridge.postMessage(strength);return}
      if(navigator.vibrate?.(strength==='heavy'?46:strength==='medium'?23:12))return
    }catch{}
    if(strength==='light'||reduced.matches)return
    const stage=document.querySelector('#stage canvas')
    const lift=strength==='heavy'?3:1.5
    stage?.animate?.([{transform:'translateY(0)'},{transform:'translateY('+lift+'px)'},{transform:'translateY(0)'}],{duration:145,easing:'ease-out'})
  }
  const impacts={jump:'light',land:'medium',vault:'light',climb:'light',impact:'heavy',dig:'medium',split:'medium',husk:'light',tie:'light',dropcrop:'light',bang:'heavy',purr:'light'}
  function feedback(key){if(impacts[key])pulse(impacts[key])}
  function adjust(k,v){
    options[k]=v
    try{localStorage.setItem('seasons.sound.v2',JSON.stringify(options))}catch{}
    if(!ac)return
    if(k==='effects')effects.gain.setTargetAtTime(v/85,ac.currentTime,.045)
    if(k==='music'){music.gain.setTargetAtTime(v/100,ac.currentTime,.07);if(v&&bank.hills&&!playing)playSong()}
  }
  function playSong(){
    if(!options.music||playing||!bank.hills||document.hidden)return
    const source=ac.createBufferSource()
    source.buffer=bank.hills;source.connect(music)
    playing=true
    source.onended=()=>{source.disconnect();playing=false;nextSong=ac.currentTime+34+Math.random()*43}
    source.start()
  }
  function bed(name,data){
    // Overlap the two ends before looping to avoid a click or silent seam.
    const n=Math.floor(data.sampleRate*.52),arr=data.getChannelData(0)
    for(let i=0;i<n;i++){
      const j=arr.length-n+i,t=(i+.5)/n*Math.PI*.5
      arr[j]=arr[j]*Math.cos(t)+arr[i]*Math.sin(t)
    }
    const source=ac.createBufferSource(),gain=ac.createGain()
    source.buffer=data;source.loop=true;source.loopStart=n/data.sampleRate;source.loopEnd=data.duration
    gain.gain.value=0;source.connect(gain);gain.connect(effects);source.start(0,source.loopStart)
    beds[name]=gain.gain
  }
  async function decode(key){
    try{
      const raw=atob(encoded[key]),bytes=new Uint8Array(raw.length)
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
      const data=await decoder.decodeAudioData(bytes.buffer)
      delete encoded[key]
      bank[key]=data
      if(key==='grass'||key==='eaves')bed(key,data)
      if(key==='hills')playSong()
    }catch{/* Keep the existing procedural effects on devices without an MP3 decoder. */}
  }
  function start(context,out,bus){
    ac=context;output=out;effects=bus
    // Keep decoded tracks at 24 kHz on phones instead of upsampling to the device rate.
    decoder=ac
    if(phoneGraphics&&window.OfflineAudioContext){try{decoder=new OfflineAudioContext(2,1,24000)}catch{}}
    music=ac.createGain();music.gain.value=options.music/100;music.connect(output)
    effects.gain.value=options.effects/85
    // Stagger decode so the first touch and joystick stay responsive.
    const queue=['hills','cat1','hen','cow','sheep','cat2','dog','duck','goose','grass','eaves']
    const load=()=>{if(queue.length){decode(queue.shift());setTimeout(load,58)}}
    setTimeout(load,25)
  }
  const sounds={moo:'cow',baa:'sheep',meow:'cat1',hen:'hen',whine:'dog',duck:'duck',goose:'goose',honk:'goose'}
  function animal(name,pan,vol){
    let key=sounds[name]
    if(!key||!bank[key])return false
    const t=ac.currentTime
    if(until[key]>t)return true
    until[key]=t+({cow:1.8,sheep:1.4,hen:1.55,goose:1.3,duck:1.12,dog:.78}[key]||1.43)
    if(name==='meow'&&bank.cat2){lastCat=3-lastCat;key='cat'+lastCat}
    const src=ac.createBufferSource(),gain=ac.createGain()
    src.buffer=bank[key]
    src.playbackRate.value=(name==='honk'?.72:name==='moo'?.96:1)*(.93+Math.random()*.15)
    gain.gain.value=vol*(key==='cow'?.87:key==='dog'?.53:.61)
    src.connect(gain);gain.connect(pan)
    src.onended=()=>{src.disconnect();gain.disconnect();pan.disconnect()}
    src.start()
    return true
  }
  function tick(s,storm,rain,night){
    if(!ac||ac.currentTime<nextTick)return
    const t=ac.currentTime,summer=s.cal.season==='夏',spring=s.cal.season==='春'
    nextTick=t+.17
    const shelter=s.inside?.135:s.sealed?.18:s.driving?.8:1
    const busy=s.driving||s.action||s.mode==='map'
    if(t>nextSong&&!busy)playSong()
    music.gain.setTargetAtTime(options.music/100*(s.action==='nap'?.14:storm?.38:busy?.55:night?.66:1),t,.72)
    const insects=(summer?1:spring?.23:s.cal.season==='秋'?.33:0)
    const calm=storm?0:Math.max(0,1-rain*7)*Math.max(0,1-s.w.wind*.095)
    beds.grass?.setTargetAtTime(insects*calm*shelter*(night?.16:.65),t,.58)
    beds.eaves?.setTargetAtTime(Math.min(3.5,rain*19)*(s.inside?1.08:s.sealed?.41:s.driving?.94:.8),t,.43)
  }
  return {options,adjust,start,feedback,pulse,canVibrate,animal,tick}
}
