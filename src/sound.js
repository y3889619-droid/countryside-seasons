// Locally generated voices, combustion pulses and ambient sound. No audio requests.
function createSounds(){
  let ac,master,buffer,muted=false,loops={},view={x:0,y:0},lastBird=0,lastGust=0,wasDriving=false
  const button=document.querySelector('#audio')
  try{muted=localStorage.getItem('meadow.muted')==='yes'}catch{}
  function display(){
    button.setAttribute('aria-pressed',String(!muted))
    button.title=muted?'打开声音':'关闭声音'
    button.querySelector('span').textContent=muted?'静音':'声音'
  }
  function start(){
    if(muted)return
    if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
    if(!window.AudioContext)return
    ac=new AudioContext()
    master=ac.createGain();master.gain.value=.68
    const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=5;master.connect(comp);comp.connect(ac.destination)
    const rate=ac.sampleRate
    buffer=ac.createBuffer(1,rate*2,rate)
    const noise=buffer.getChannelData(0)
    for(let k=0;k<noise.length;k++)noise[k]=Math.random()*2-1
    const motor=ac.createBuffer(1,rate,rate),pcm=motor.getChannelData(0)
    let prev=0
    for(let i=0;i<rate;i++){
      const t=i/rate,phi=2*Math.PI*(16*t+.022*Math.sin(6.283*t))
      const impulse=Math.pow((1+Math.cos(phi))*.5,10)
      prev=.81*prev+.19*noise[i]
      pcm[i]=Math.tanh(.41*Math.sin(phi*3)+.18*Math.sin(phi*6)+.09*Math.sin(phi*8)+impulse*(.79*Math.sin(phi*11)+.28*Math.sin(18*phi)+1.72*prev)+.15*prev)
    }
    function loop(name,data,band,freq,q){
      const s=ac.createBufferSource(),f=ac.createBiquadFilter(),v=ac.createGain()
      f.type=band;f.frequency.value=freq;f.Q.value=q
      s.buffer=data;s.loop=true;v.gain.value=0;s.connect(f);f.connect(v);v.connect(master);s.start()
      loops[name]={s,f,v}
    }
    loop('engine',motor,'lowpass',1200,.8);loop('wind',buffer,'bandpass',260,.63)
    loop('rain',buffer,'highpass',2300,.3);loop('brook',buffer,'bandpass',1170,1.18)
    loop('hearth',buffer,'lowpass',430,1.05)
  }
  display()
  for(const event of ['pointerdown','keydown'])addEventListener(event,start,{passive:true})
  button.onclick=()=>{
    muted=!muted;display();start()
    if(master)master.gain.setTargetAtTime(muted?0:.68,ac.currentTime,.035)
    try{localStorage.setItem('meadow.muted',muted?'yes':'no')}catch{}
  }
  document.addEventListener('visibilitychange',()=>{if(ac)document.hidden?ac.suspend().catch(()=>{}):start()})
  function call(name,x=view.x,y=view.y,gain=1){
    if(!ac||muted||document.hidden)return
    const d=Math.hypot(x-view.x,y-view.y)
    if(d>92)return
    const now=ac.currentTime,vol=gain/(.98+(d/13)**1.62),pz=ac.createStereoPanner()
    pz.pan.value=Math.max(-.89,Math.min(.89,(x-view.x)/Math.max(8,d)));pz.connect(master)
    const mod=.94+.13*Math.random()
    function emit(at,len,amp,tones,hz,quality,type='sawtooth',attack=.12){
      const o=tones?ac.createOscillator():ac.createBufferSource(),f=ac.createBiquadFilter(),v=ac.createGain()
      f.type='bandpass';f.Q.value=quality;f.frequency.value=hz*mod
      const a=now+at
      if(tones){
        o.type=type
        tones.forEach((t,i)=>o.frequency.exponentialRampToValueAtTime(Math.max(1,mod*t),a+len*i/(tones.length-1)))
      }else{o.buffer=buffer;o.loop=true}
      o.connect(f);f.connect(v);v.connect(pz)
      v.gain.setValueAtTime(.00001,a);v.gain.linearRampToValueAtTime(Math.max(.00001,vol*amp),a+len*attack)
      v.gain.setValueAtTime(Math.max(.00001,vol*amp*.77),a+len*.65);v.gain.exponentialRampToValueAtTime(.00001,a+len)
      o.start(a);o.stop(a+len+.03)
    }
    if(name==='moo'||name==='baa'){
      const cow=name==='moo',l=cow?2.16:1.19
      const pitch=cow?[76,93,122,128,125,126,122,116,112,88,70]:[218,267,289,253,291,262,281,260,251,227,204,166]
      for(const [freq,q,v] of cow?[[128,1.1,.38],[383,5,.57],[802,5,.32],[1251,7,.24]]:[[475,2,.32],[793,5,.58],[1512,4,.35]]){
        emit(0,l,v,pitch,freq,q,'sawtooth',.19)
      }
      emit(.03,l,.05,null,426,1)
    }else if(name==='bark'){
      for(const t of [0,.36]){
        emit(t,.27,.39,[172,379,248,142,98],474,2.5,'sawtooth',.045)
        emit(t,.2,.32,null,815,2,'sawtooth',.035)
        emit(t,.25,.25,[188,366,242,160,107],1116,3)
      }
    }else if(name==='leaves'){
      // A sole brushes the litter, presses down, then lifts through brittle leaves.
      // Short overlapping filtered bursts use the same noise bank as the wind.
      const grit=Math.random()
      emit(0,.081,.104,null,712+grit*315,.85,'sine',.16)
      emit(.009,.151,.166,null,2210+grit*820,1.06,'sine',.22)
      emit(.062,.115+.068*grit,.083,null,4210-grit*640,.98,'sine',.11)
      for(let j=0;j<3;j++)emit(.031+j*.041+.018*Math.random(),.019+.017*Math.random(),
        .068+.049*Math.random(),null,2800+3100*Math.random(),1.72,'sine',.055)
    }else if(name==='bird'){
      const f0=1950+Math.random()*1820
      for(let i=0;i<3;i++)emit(i*.173,.137,.124,[f0*.9,f0*1.2,f0*.81+210*i],f0,1.3,'sine',.18)
    }else if(name==='goose'||name==='duck'){
      const high=name==='goose'
      for(const t of [0,high?.49:.28])emit(t,high?.42:.24,.31,high?[396,590,606,374]:[304,337,275,222],high?1070:736,2.7,'square')
    }else if(name==='thunder'){emit(0,2.6,.85,null,74,.7);emit(.16,2.2,.34,null,141,1.1)}
    else if(name==='fire')emit(0,.092,.15,null,1350,1.4,'sawtooth',.05)
    else if(name==='splash')emit(0,.44,.18,null,835,.8)
    else{emit(0,.17,.35,null,112,1.1);emit(.055,.11,.13,null,610,1.85)}
  }
  function tick(s,t){
    view=s
    if(!ac||muted)return
    const tm=ac.currentTime,set=(v,x,lag=.11)=>v.setTargetAtTime(x,tm,lag)
    const volume=(k,v)=>set(loops[k].v.gain,v)
    const speed=Math.abs(s.speed||0),rev=1+.118*speed+(s.gas?.27:0)+.027*Math.sin(t*13)
    if(s.driving&&!wasDriving)call('thud',s.x,s.y)
    wasDriving=s.driving
    set(loops.engine.s.playbackRate,rev,.064);set(loops.engine.f.frequency,580+speed*49)
    volume('engine',s.driving?.30+Math.min(.16,speed*.013)+(s.gas?.06:0):0)
    const damp=s.inside?.095:1
    const precipitation=/雨|冰雹/.test(s.w.system||s.w.type)
    const rain=s.w.shower===undefined?Math.min(.18,.045+s.w.mm*.004):Math.min(.18,.055*s.w.shower+.049*Math.sqrt(s.w.mm))
    volume('rain',damp*(precipitation?rain:0))
    volume('wind',damp*(.016+s.w.wind**2*.006)*(.72+.25*Math.sin(t*.83)))
    volume('brook',s.river?.104:0);volume('hearth',s.inside?s.heat*.0016:0)
    if(t>lastBird&&!s.inside&&s.hour<19&&s.cal.season!=='冬'&&s.w.wind<6){
      lastBird=t+(s.cal.season==='夏'?2.3:5)+Math.random()*6
      call('bird',s.x+Math.random()*26-13,s.y+3,.53)
    }
    if(t>lastGust&&s.inside&&s.heat>5){lastGust=t+.44+Math.random()*1.9;call('fire')}
  }
  return {tick,call}
}
