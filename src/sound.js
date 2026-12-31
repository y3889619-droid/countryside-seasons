// Locally generated voices, combustion pulses and ambient sound. No audio requests.
function createSounds(){
  const audioScene=createSoundscape()
  let ac,output,master,buffer,muted=false,loops={},view={x:0,y:0},lastBird=0,lastGust=0,wasDriving=false
  const button=document.querySelector('#audio')
  try{muted=localStorage.getItem('meadow.muted')==='yes'}catch{}
  function display(){
    button.setAttribute('aria-pressed',String(!muted))
    button.title=muted?'打开声音':'关闭声音'
    button.querySelector('span').textContent=muted?'静音':'声音'
  }
  function start(){
    if(muted)return
    if(ac){if(ac.state==='suspended'||ac.state==='interrupted')ac.resume().catch(()=>{});return}
    if(!window.AudioContext)return
    ac=new AudioContext()
    master=ac.createGain();output=ac.createGain();output.gain.value=.68;master.connect(output)
    const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=5;output.connect(comp);comp.connect(ac.destination)
    audioScene.start(ac,output,master)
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
    // One reusable buffer keeps hundreds of roof impacts off the render thread.
    // Hit intervals, ring frequency, contact strength and rebounds vary per stone.
    const hail=ac.createBuffer(1,rate*5,rate),ice=hail.getChannelData(0)
    for(let start=0;start<ice.length;start+=Math.floor(rate*(.01+.108*Math.random()**2))){
      const hz=360+530*Math.random(),size=.1+.29*Math.random()
      for(let n=0;n<.091*rate;n++){
        const x=n/rate,tone=2*Math.PI*x*hz
        ice[(start+n)%ice.length]+=size*(Math.exp(-x*59)*(.68*Math.sin(tone)+.24*Math.sin(tone*2.14))
          +Math.exp(-x*265)*1.5*(Math.random()*2-1))
      }
    }
    loop('hail',hail,'lowpass',4200,.5)
    loop('gale',buffer,'bandpass',530,5.9)
    loop('grit',buffer,'bandpass',3130,1.78)
  }
  display()
  for(const event of ['pointerdown','keydown'])addEventListener(event,start,{passive:true})
  button.onclick=()=>{
    muted=!muted;display();start()
    if(output)output.gain.setTargetAtTime(muted?0:.68,ac.currentTime,.035)
    try{localStorage.setItem('meadow.muted',muted?'yes':'no')}catch{}
  }
  document.addEventListener('visibilitychange',()=>{if(ac)document.hidden?ac.suspend().catch(()=>{}):start()})
  function call(name,x=view.x,y=view.y,gain=1){
    audioScene.feedback(name)
    if(!ac||muted||document.hidden)return
    const d=Math.hypot(x-view.x,y-view.y)
    if(d>92)return
    const now=ac.currentTime,vol=gain*(view.sealed&&d>1?.29:1)/(.98+(d/13)**1.62),pz=ac.createStereoPanner()
    const bearing=view.panAngle||0
    pz.pan.value=Math.max(-.89,Math.min(.89,((x-view.x)*Math.cos(bearing)+(y-view.y)*Math.sin(bearing))/Math.max(5,d)));pz.connect(master)
    if(audioScene.animal(name,pz,vol))return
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
    if(name==='door'){
      emit(0,.115,.26,null,686,1.25,'triangle',.018)
      emit(.06,.14,.19,null,175,1.03,'triangle',.035)
      emit(.093,.39,.067,[208,294,407,366,277],546,1.43,'triangle',.28)
      emit(.184,.33,.077,null,346,1.2,'sine',.18)
      emit(.556,.167,.21,null,148,.99,'sine',.05)
    }else if(['jump','vault','climb','land','foot'].includes(name)){
      const impact=name==='land',wood=name==='climb'||name==='vault'
      emit(0,.104,impact?.39:wood?.23:.115,null,wood?520:148,.83,'sine',.022)
      emit(.014,impact?.19:.103,impact?.169:.085,null,wood?1430:780,1.17,'sine',.065)
      if(impact||wood)emit(.052,.115,.086,null,2440,1.31,'sine',.11)
    }else if(name==='meow'||name==='whine'){
      const cat=name==='meow',p=cat?[470,645,705,653,488,310]:[310,510,555,492,289]
      emit(0,cat?.82:.46,.23,p,650,1.2,'triangle',.26)
      emit(0,cat?.82:.46,.084,p,1480,3,'sawtooth',.22)
    }else if(name==='hen'||name==='pheasant'){
      const quick=name==='hen'
      for(const k of quick?[0,.148,.344,.527]:[0,.246]){
        emit(k,quick?.142:.21,.28,quick?[466,620,473,363]:[714,1260,1080,740],quick?880:1830,2.6,'sawtooth',.08)
        emit(k,.094,.16,null,1203,1.2)
      }
    }else if(name==='hare'||name==='wing'||name==='graze'){
      const wing=name==='wing',stamp=name==='hare'
      if(stamp)emit(0,.122,.38,null,143,1,'sine',.035)
      for(let i=0;i<(wing?5:3);i++){
        const offset=i*(wing?.126:stamp?.081:.31)
        emit(offset,wing?.124:stamp?.089:.18,.17,null,wing?396+i*82:1480+Math.random()*640,1.19,'sine',.24)
        emit(offset+.021,.078,.097,null,3170+Math.random()*1240,1.07,'sine',.1)
      }
    }else if(name==='insect'){
      const hz=3160+Math.random()*1050
      for(let j=0;j<3;j++)for(let i=0;i<4;i++)emit(j*.34+.033*i,.029,.028,[hz*.98,hz*1.04,hz],hz,3.4,'sine',.28)
    }else if(name==='moo'||name==='baa'){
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
    }else if(name==='goose'||name==='duck'||name==='honk'){
      const high=name!=='duck'
      for(const t of [0,high?.49:.28])emit(t,high?.42:.24,.31,high?[396,590,606,374]:[304,337,275,222],high?1070:736,2.7,'square')
    }else if(name==='thunder'){emit(0,2.6,.85,null,74,.7);emit(.16,2.2,.34,null,141,1.1)}
    else if(name==='fire')emit(0,.092,.15,null,1350,1.4,'sawtooth',.05)
    else if(name==='split'){
      emit(0,.096,.55,null,330,1.7,'sine',.013)
      emit(.012,.18,.38,[192,124,73],170,1.2,'triangle',.018)
      for(let i=0;i<4;i++)emit(.022+i*.031,.052,.18/(1+i*.34),null,1800+i*520,1,'sine',.04)
    }else if(name==='husk'||name==='sickle'){
      for(let i=0;i<6;i++)emit(i*.03,.089,.09,null,1280+310*i,1.2)
      if(name==='husk'){emit(.064,.074,.33,null,472,.66,'sine',.013);emit(.072,.086,.17,[621,178],419,.8,'sine',.012)}
    }else if(name==='dropcrop'||name==='dig'||name==='tie'){
      const low=name==='dropcrop'
      emit(.01,.17,low?.25:.17,null,low?153:362,.82)
      for(let i=0;i<(low?3:7);i++)emit(Math.random()*.19,.09,.074,null,(name==='tie'?1450:620)+Math.random()*1033,.93)
    }else if(name==='gong'){
      for(const [i,f] of [191,267,401,575,761,1280,2060].entries())emit(0,2.46-i*.22,.135/(1+i*.56),[f*.91,f*1.025,f],f,1.6,'sine',.009)
      emit(0,.76,.17,null,2185,.83,'sine',.012)
    }else if(name==='drum'){
      emit(0,.58,.54,[175,92,66,55],105,.85,'sine',.013)
      emit(0,.133,.3,null,321,1.33,'sine',.013)
    }else if(name==='bang'||name==='impact'){
      emit(0,.54,.47,null,98,.84,'sine',.018);emit(0,.176,.47,null,1331,.56,'sine',.009)
      emit(.137,1.2,.21,null,180,.84)
    }else if(name==='cracker'){
      for(let i=0;i<9;i++)emit(i*.064+Math.random()*.03,.105,.4,null,740+2300*Math.random(),.64,'sine',.01)
    }else if(name==='rotor'){
      for(let i=0;i<8;i++)emit(.057*i,.104,.206,null,84+i*4,.74,'sine',.176)
    }else if(name==='purr'){
      // A low fluttering purr with a slower breathing envelope.
      for(let i=0;i<46;i++)emit(i*.039,.052,.091+.066*Math.sin(Math.PI*i/46),null,134+23*Math.sin(.16*i),2.1,'sine',.26)
    }else if(name==='clink'){
      emit(0,.24,.08,[1725,1701],1700,4,'sine',.018)
      emit(.003,.13,.046,[2991,2940],2930,3.8,'sine',.018)
    }else if(name==='simmer'){
      emit(0,1.88,.075,null,3150,.68,'sine',.19)
      for(let i=0;i<10;i++)emit(.11+i*.15,.092,.08,[230+i*11,570+i*14],400,1,'sine')
    }
    else if(name==='splash')emit(0,.44,.18,null,835,.8)
    else{emit(0,.17,.35,null,112,1.1);emit(.055,.11,.13,null,610,1.85)}
  }
  let previous='',progress=0,nextInsect=0,nextStep=0
  const cues={
    wood:[[.488,'split']],cook:[[.14,'fire'],[.25,'simmer'],[.78,'clink']],
    tea:[[.1,'fire'],[.17,'simmer'],[.42,'clink']],fire:[[.13,'fire'],[.53,'fire']],
    eat:[[.18,'clink'],[.49,'clink']]
  }
  function tick(s,t){
    view=s
    if(!ac||muted)return
    if(previous!==s.action||progress>s.phase)progress=0
    const cue=cues[s.action]
    if(cue)for(const [at,key] of cue)if(progress<at&&s.phase>=at)call(key)
    previous=s.action;progress=s.phase
    const tm=ac.currentTime,set=(v,x,lag=.11)=>v.setTargetAtTime(x,tm,lag)
    const volume=(k,v)=>set(loops[k].v.gain,v)
    const speed=Math.abs(s.speed||0),geared=s.vehicle&&s.vehicle!=='trike',
      shift=geared?Math.floor(speed/9):0,
      rev=(geared?.82+.105*(speed-5.59*shift)+(s.vehicle==='m4'?.21:.03):1+.118*speed)+(s.gas?.27:0)+.027*Math.sin(t*13)
    if(s.driving&&!wasDriving)call('thud',s.x,s.y)
    wasDriving=s.driving
    set(loops.engine.s.playbackRate,rev,.064);set(loops.engine.f.frequency,580+speed*49)
    volume('engine',s.driving?.30+Math.min(.16,speed*.013)+(s.gas?.06:0):0)
    const damp=s.inside?.095:s.sealed?.18:1
    const w=s.w,type=w.type,ice=type==='冰雹',dust=type==='沙尘'?Math.min(1,w.dust??.52):0
    const whiteout=type==='大雾'&&w.glaze===true,wind=Math.min(11,Math.max(0,w.wind||0))
    const gust=.52+.24*Math.sin(.86*t+.53*Math.cos(t*.32))+.17*Math.cos(1.72*t)+.06*Math.sin(4.71*t)
    const gale=type==='大风'?1:dust>.7?1:dust*.76
    const rain=Math.min(.18,(w.shower===undefined?.045:.055*w.shower)+.049*Math.sqrt(Math.max(0,w.mm||0)))
    const drops=/雨|雷暴/.test(type)?rain:0,night=s.hour<5.25||s.hour>19.6,storm=ice||whiteout||gale>.32||drops>.13
    audioScene.tick(s,storm,drops,night)
    volume('rain',damp*(ice?rain*.25:drops*.59))
    if(t>nextInsect&&!s.inside&&!storm&&s.cal.season==='夏'&&night&&wind<5&&drops===0){
      nextInsect=t+1.92+Math.random()*3.8;call('insect',s.x+Math.random()*18-9,s.y+3,.71)
    }
    if(s.step>.43&&t>nextStep&&!s.driving&&s.mode==='play'){
      nextStep=t+Math.max(.215,.57/(1+.25*s.step))
      const mud=!s.inside&&(s.pond>.35||s.moisture>84)&&drops>0
      call(mud?'splash':'foot',s.x,s.y,s.inside?.44:s.step>3?.95:.64)
    }
    volume('wind',(s.inside?gale?.22:.095:s.sealed?.24:1)*(.016+wind**2*.005+Math.min(.24,speed*.006))*(.34+.74*gust)*(whiteout?.25:1))
    // The roof resonates indoors. Outside the impacts sound sharper and less prominent.
    volume('hail',ice?(s.inside?.66:.38)*(.72+.41*gust):0)
    set(loops.hail.f.frequency,s.inside?2670:7160)
    set(loops.hail.s.playbackRate,(s.inside?.86:1.09)+.18*gust)
    set(loops.gale.f.frequency,(s.inside?245:380)+gust*(dust?574:372))
    volume('gale',(s.sealed?.23:1)*gale*(.035+.36*gust**2)*(s.inside?.53:1))
    volume('grit',dust*(dust>.7?.29:.14)*(.16+.84*gust)*(s.inside?.23:1))
    volume('brook',s.river?(s.cal.season==='冬'?.027:s.cal.season==='春'?.18:.118):0);volume('hearth',s.inside?s.heat*.0016:0)
    if(t>lastBird&&!s.inside&&!gale&&!ice&&!whiteout&&!storm&&!night&&s.hour<19&&s.cal.season!=='冬'&&s.w.wind<6){
      lastBird=t+(s.cal.season==='夏'?2.3:5)+Math.random()*6
      call('bird',s.x+Math.random()*26-13,s.y+3,.53)
    }
    if(t>lastGust&&s.inside&&s.heat>5){lastGust=t+.44+Math.random()*1.9;call('fire')}
  }
  return {tick,call,options:audioScene.options,adjust:audioScene.adjust,pulse:audioScene.pulse,canVibrate:audioScene.canVibrate,get muted(){return muted}}
}
