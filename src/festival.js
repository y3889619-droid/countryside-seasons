  // The normal world clock owns the day, hour and movement throughout a celebration.
  // Each letter stores one 29/30-day month and its number. Month zero marks an intercalary month (no repeat feast).
  const traditions=(()=>{
    const T=THREE,{PI,sin,cos,hypot}=Math
    const dates='DEHIKNAPQTVXYDEHIKNOQTVXZCFGJKMPQSVXYDFHILAMPQSVXYDFGJKNORSUXYDFGJLMPQTUXYCFHAJKNPQTUXYDEGJKNPQTVWZCFGILMPQTVXAZCFGILMPQTVWZDEHIKNOQTVWZDFGJKMBOQTUXZDFGJKMPQSVWZDFGJKNORSUXYDFGJLANORSVWYDEHJKNORTUXYCFGJKNPQTVWZCFAGJKNORTUXZCFGILMORTUXZDEHIKNOARSVXZDEHIKNOQTUXZDEHILMPQSVWZDEHJKBMPQSVWZCFHILNORSUXYDEHILNORTUXYCFGBILMPRSVXYDEGJKMPRSVXZCFGILMORATVXZCFGILMORSVXZCFHIKNOQTUXZCFHILMBOQTUXYDFHILMPQSVWZCFHILMPRSUXYDEHIBKNPQTVWYDEHILMPQTVXYDEGJKMPQTVXYDFGAJKMPQTVXYDFGILMORSVXYDFGJKNOARSVWZDFGJKNOQTUXYDFGJLMPQSVWZCFGJLANORSVWZCFGJKNPQTUXYDEHIKNPQTVWZCFGJAKNORTVWZDEGJKMPQTVWZDEHILMORATUXZDEHILMORSVWZDEHJKNOQTUXYDEHJKNAPQTUXYDEHILNORSVWZCFGJKNORTUXYDEHIALMPRTUXYDEHIKNORTUXZCFGJKMPQTUXZDEHAJKMPQSVXZCFHILMORSUXZCFHJKMPARSUXZCFHILMPQTUXYDEHILNORSVWZCFGILBMPRSVWZCFGILMPRSVXYDEHIKNORSVXZCFGJAKNOQTVXYDFGJKMORSVXYDFHILMORASVXYDFGJKNORSUXYDFGJLMPQTUXYCFHILMBPQTUXYCFGJKNPQTVWZCFGILMPQTVXYDEHIALMORTVWZDEHIKMPQTVWZDFGJKMORSVWZDFAHJKMPQSVWZDFGJKNORSUXYDFGJKNPA'
    const lunarDays=new Map()
    let end=-6
    for(const c of dates){
      const a=c.charCodeAt(0)-65
      lunarDays.set(end,a>>1)
      end+=29+(a&1)
    }
    const events={
      eve:['除夕','白天到正房门口贴春联，16 时备年饭，18 时院门口放烟花'],
      spring:['春节','白天找村民拜年，18 时后到自家院门放烟花'],
      lantern:['元宵节','灶边煮元宵，18 时后到自家院门赏灯、猜灯谜'],
      clear:['清明','白天到正房门口插柳、在院里献花祭祖'],
      boat:['端午节','白天在正房门前挂艾，再到灶边包粽子'],
      seven:['七夕','入夜到自家院里穿针乞巧、仰望星河'],
      moon:['中秋节','傍晚到自家院里摆月饼，入夜向天赏月'],
      high:['重阳节','白天找老人问好，到山顶或观景台登高望远'],
      winter:['冬至','在灶边包饺子，趁热端上桌'],
      eight:['腊八节','到灶边煮腊八粥，盛好端上桌'],
      little:['小年','白天扫院子，晚上回到灶边摆糖瓜']
    }
    const feasts={101:'spring',115:'lantern',505:'boat',707:'seven',815:'moon',909:'high',1208:'eight',1223:'little'}
    const lunarName={'正月':1,'一月':1,'五月':5,'七月':7,'八月':8,'九月':9,'腊月':12,'十二月':12}
    function onDay(d){
      const a=F.c.calendar(d)
      if(a.offset===0&&a.term===4)return 'clear'
      if(a.offset===0&&a.term===21)return 'winter'
      if(d<end-1){
        if(lunarDays.get(d+1)===1)return 'eve'
        for(const offset of [0,4,6,7,8,14,22]){
          const month=lunarDays.get(d-offset)
          if(month)return feasts[month*100+offset+1]||''
        }
        return ''
      }
      const l=valleyLunar(d),m=lunarName[l.month]||parseInt(l.month)
      if(l.date===l.len&&m===12)return 'eve'
      return feasts[100*m+l.date]||''
    }
    let day=-1,event='',next=null
    function schedule(){
      if(day!==g.day){
        day=g.day;event=onDay(day);next=null
      }
      return event
    }
    function calendar(){
      schedule()
      if(next)return next
      next=[]
      for(let days=0;days<=750&&next.length<16;days++){
        const k=onDay(day+days)
        if(k)next.push({name:events[k][0],days,hint:events[k][1]})
      }
      return next
    }
    function hint(){return schedule()?events[event].join(' · '):''}
    const records=g.customs??={}
    const done=id=>records[id]===g.day
    const aroundDoor=()=>!inside()&&hypot(g.x-2.52,g.y+1.84)<3.45&&g.y<0
    const courtyard=()=>!inside()&&g.x>=-3.92&&g.x<=8.85&&g.y>=-6.03&&g.y<=-.3
    const atGate=()=>!inside()&&hypot(g.x,g.y+6.1)<3.92
    const kitchen=()=>inside()&&hypot(g.x-9002.53,g.y-9001.23)<2
    function finishMark(id,message){
      records[id]=g.day
      F.write((events[event]?.[0]||'')+' · '+message)
      forceFrame=true;save();toast(message,3.2)
    }
    function orient(x,h,z){
      cancel();release();camStyle=6;az=Math.atan2(g.x-x,-g.y-z)
      distance=2.07+Math.max(0,g.y+3.94)*.41;pitch=-Math.atan2(h-distance,hypot(g.x-x,g.y+z))
      camFollow(1,true);forceFrame=true
    }
    function riddle(){
      const set=[
        ['一根青竹竿，挂满金黄牙。层层绿衣裳，顶上长胡须。',['小麦','玉米','高粱'],1],
        ['白天忙着捉老鼠，入夜窝在暖炕头。',['花猫','喜鹊','野兔'],0],
        ['一粒种子藏在土中，秋来一家挤在垄中。',['南瓜','苹果','土豆'],2]
      ]
      const [q,choices,answer]=set[Math.floor(day/365)%set.length]
      showDepot('元宵灯谜','猜一样农家常见的事物','<p>'+q+'</p><div class="loftRow">'+choices.map((s,i)=>'<button data-guess="'+i+'">'+s+'</button>').join('')+'</div><p id="guessFeedback">选一个谜底</p>')
      for(const b of loft.querySelectorAll('[data-guess]'))b.onclick=()=>{
        if(+b.dataset.guess!==answer){b.disabled=true;setText('#guessFeedback','再想想，还可以猜一次');return}
        closeDepot();finishMark('riddle','猜中了！谜底是'+choices[answer]);sounds.call('gong')
      }
    }
    function threading(){
      showDepot('穿针乞巧','七夕 · 看准针眼再穿线','<p>把红线穿过三枚针眼。等线头与金圈重合时，点「穿针」。</p><div class="needlework"><div></div><i></i></div><div class="loftRow"><button id="threadNow" class="primary">穿针</button><strong id="threadCount">0 / 3</strong></div>')
      let count=0
      $('#threadNow').onclick=()=>{
        const eye=loft.querySelector('.needlework i').getBoundingClientRect(),line=loft.querySelector('.needlework div').getBoundingClientRect()
        if(Math.abs(eye.x+eye.width*.5-line.right)>eye.width*.58){setText('#threadCount',count+' / 3 · 再试一次');return}
        if(++count===3){closeDepot();finishMark('thread','三针都穿好了，彩线系在门楣上');return}
        setText('#threadCount',count+' / 3 · 穿好了')
        loft.querySelector('.needlework i').style.left=count===1?'71%':'35%'
      }
    }
    const dishes={
      eve:['备年夜饭','年夜饭'],lantern:['煮元宵','元宵'],boat:['包粽子','粽子'],
      winter:['包饺子','冬至饺子'],eight:['熬腊八粥','腊八粥'],little:['摆糖瓜','灶糖']
    }
    function allowed(){
      return mode==='play'&&!job&&!chatting&&!testSky&&!outing&&!trip&&!rowSession&&!harvest.active
    }
    function actions(){
      if(!schedule()||!allowed())return []
      const out=[],h=g.time,daylight=h>=6&&h<18,night=h>=18
      const front=aroundDoor(),yard=courtyard(),gate=atGate(),fest=event
      function add(id,label,act,ongoing=false){
        if(!ongoing&&done(id))return
        out.push({id:'fest-'+id,label,run:()=>{
          if(!allowed()||schedule()!==fest||!ongoing&&done(id))return
          if(!actions().some(a=>a.id==='fest-'+id))return
          if(panel.open)closePanel()
          if(depot.open)closeDepot()
          act()
        }})
      }
      function mark(id,label,msg){add(id,label,()=>{finishMark(id,msg);sounds.call('thump',g.x,g.y,.43)})}
      if((yard||gate)&&((['eve','spring','lantern'].includes(fest)&&night)||(fest==='spring'&&h<1.5))){
        add('salute','放烟花',()=>{
          lanternNight.signal('salute')
          orient(0,23,-40)
          if(!done('salute'))finishMark('salute','烟花升空了，拖动环顾夜空')
        },true)
        if(gate){
          add('snap','点鞭炮',()=>{lanternNight.signal('snap');if(!done('snap'))finishMark('snap','院门前响起鞭炮声')},true)
          add('drum','敲锣鼓',()=>{lanternNight.signal('drum');if(!done('drum'))finishMark('drum','锣鼓声传遍了院子')},true)
          if(fest==='lantern')add('riddle','猜灯谜',riddle)
        }
      }
      if(fest==='eve'&&front&&h>=6&&h<18)mark('couplet','贴春联','贴上春联，门上贴了福字')
      if(fest==='clear'&&daylight){
        if(front)mark('willow','门前插柳','新柳垂在门边，愿一家平安')
        if(yard)mark('offer','献花祭祖','摆上清茶与菊花，静静追思先人')
      }
      if(fest==='boat'&&daylight&&front)mark('moxa','门前挂艾','在正房门前挂好了两束艾草')
      if(fest==='little'&&daylight&&yard)mark('sweep','扫尘迎新','扫净院子，准备过年')
      if(fest==='seven'&&night&&yard)add('thread','穿针乞巧',threading)
      if(fest==='moon'&&h>=16&&yard)mark('mooncake','摆月饼','月饼和瓜果摆好了，等家人来一起吃')
      if((fest==='moon'||fest==='seven')&&night&&!inside())add('sky',fest==='moon'?'赏月':'看星河',()=>{
        const moon=valleyLunar(day,h,cal.term)
        if(fest==='moon'&&moon.dir[1]<.025)return toast('月亮还在山后，再晚些来看看')
        if(fest==='moon')orient(g.x+moon.dir[0]*80,1.58+moon.dir[1]*80,-g.y+moon.dir[2]*80)
        else orient(g.x+15,43,-g.y-12)
        if(!done('sky'))finishMark('sky',fest==='moon'?'中秋望月 · '+moon.phase:'仰看星河')
      },true)
      if(fest==='high'&&daylight&&!inside()&&(g.area==='lookout'||spots.some(s=>s.id==='peak'&&d2(s,g)<19)))add('summit','登高望远',()=>{
        setCam(5);camFollow(1,true);finishMark('summit','登高看秋色，记下这一年的山河')
      })
      if(fest==='high'&&daylight&&!inside()){
        const elder=people.find(n=>['elder','herder'].includes(n.id)&&!n.riding&&d2(n,g)<2.7)
        if(elder)mark('respect'+elder.id,'给'+elder.name+'送菊花',elder.name+'收下了菊花，祝你岁岁平安')
      }
      if(fest==='spring'&&daylight&&!inside()){
        const person=people.find(n=>!n.riding&&d2(n,g)<2.7&&!done('visit'+n.id))
        if(person)add('visit'+person.id,'给'+person.name+'拜年',()=>{finishMark('visit'+person.id,person.name+'说「新年好，祝你五谷丰登！」');sounds.call('gong',g.x,g.y,.34)})
      }
      if(dishes[fest]&&h>=(['eve','little'].includes(fest)?16:5)&&h<23.5){
        const [verb,meal]=dishes[fest]
        if(kitchen()&&!done('recipe'))add('recipe',verb,()=>{
          finishMark('recipe',meal+'备好了，可以端上桌')
          sounds.call('clink');g.heat=Math.max(21,g.heat);save()
        })
        if(kitchen()&&done('recipe'))add('serve','端上桌',()=>{
          g.hotMeal=day;g.meals+=2
          finishMark('serve',meal+'上桌了，家里添了两份热饭')
          sounds.call('clink')
        })
      }
      return out
    }
    // A celebration prop is a single merged mesh. Build only when a festival
    // is active and the player can see its location. Reuse it on return visits.
    const props=new Map()
    let solids,block,sphere,round
    function decoration(kind){
      if(!solids){
        solids=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.89})
        block=new T.BoxGeometry();sphere=new T.SphereGeometry(1,9,6)
        round=new T.CylinderGeometry(1,1,1,12)
      }
      const pos=[],rgb=[],norm=[],indices=[],p=new T.Vector3(),q=new T.Vector3(),o=new T.Object3D(),col=new T.Color()
      function part(shape,c,x,y,z,w,h,d,spin=0,tilt=0,pitch=0){
        const attrs=shape.attributes,idx=shape.index,base=pos.length/3
        o.position.set(x,y,z);o.rotation.set(pitch,spin,tilt,'YZX');o.scale.set(w,h,d);o.updateMatrix()
        col.setHex(c)
        for(let i=0;i<attrs.position.count;i++){
          p.fromBufferAttribute(attrs.position,i).applyMatrix4(o.matrix)
          q.fromBufferAttribute(attrs.normal,i).divide(o.scale).applyQuaternion(o.quaternion).normalize()
          pos.push(p.x,p.y,p.z);norm.push(q.x,q.y,q.z);rgb.push(col.r,col.g,col.b)
        }
        for(let i=0;i<idx.count;i++)indices.push(base+idx.getX(i))
      }
      const gold=0xeab24a,red=0xb32219,wood=0x824724,white=0xffefca
      if(kind==='willow'||kind==='moxa'){
        const willow=kind==='willow'
        for(const side of [-1,1]){
          const x=2.52+side*1.037,z=.522
          for(let l=-2;l<=2;l++){
            const len=willow?.72+.17*cos(l*5):.59+.079*sin(l*8),a=.26*l
            part(round,0x89572b,x-.5*len*sin(a),2.52-.5*len*cos(a),z+l*.014,.009,len,.009,0,-a)
            for(let i=0;i<8;i++){
              const k=i%2?1:-1,t=.16+i*.115
              part(sphere,willow?[0xa9c844,0x91b034,0x599536][i%3]:[0x7e9b64,0x779265,0x627b50][i%3],x-len*t*sin(a)+k*.046,2.49-len*t*cos(a),z+.014*l+.015,willow?.021:.045,.108,.013,.26*k,-a+k*(willow?.49:.93))
            }
          }
          part(block,red,x,2.458,z+.062,.16,.055,.058)
          part(block,gold,x,2.47,z+.095,.158,.009,.006)
        }
      }else if(kind==='offer'||kind==='mooncake'){
        const x=4.83,y=ground(x,-1.65),z=1.65
        part(block,wood,x,y+.72,z,1.28,.073,.65)
        for(const a of [-1,1])for(const b of [-1,1])part(block,0x75452b,x+.52*a,y+.36,z+.23*b,.064,.72,.064)
        part(block,red,x,y+.762,z,.54,.02,.67)
        part(block,red,x,y+.615,z+.333,.54,.305,.02)
        for(let k=-1;k<=1;k++){
          part(round,white,x+k*.39,y+.785,z,.173,.029,.173)
          for(let j=0;j<(k?4:3);j++){
            const u=x+k*.39+.086*cos(j*2.093),v=z+.077*sin(j*2.093),h=y+.86+(j===3?.079:0)
            if(k)part(sphere,k<0?0xc64013:0xefba37,j===3?x+k*.39:u,h,j===3?z:v,.069,.071,.067)
            else if(kind==='mooncake'){
              part(round,0xb85a15,u,h-.022,v,.073,.068,.073)
              for(let r=0;r<8;r++)part(sphere,0xffb84f,u+.048*sin(.785*r),h+.013,v+.048*cos(.785*r),.017,.008,.017)
            }else{
              part(round,0x819695,u,h,v,.036,.198,.036)
              part(round,0x627641,u,h+.121,v,.006,.168,.006)
              for(let r=0;r<12;r++)part(sphere,0xfff2c6,u+.042*sin(.524*r),h+.205,v+.042*cos(.524*r),.022,.019,.057,r*.524)
              part(sphere,gold,u,h+.217,v,.034,.021,.034)
            }
          }
        }
        for(const side of [-1,1]){
          part(round,0x6c839f,x+.126*side,y+.819,z+.215,.061,.107,.061)
          part(round,0x835329,x+.126*side,y+.874,z+.215,.056,.009,.056)
        }
      }else if(kind==='thread'){
        for(let j=0;j<24;j++){
          const u=j/23
          part(sphere,[0xffdc42,0xf64a61,0x62c098,0xbf69df][j%4],1.52+u*2,2.562-.18*sin(PI*u),.522,.055,.035,.032)
        }
      }else if(kind==='sweep'){
        for(let j=0;j<48;j++)part(sphere,j%2?0xab804e:0xe4b453,-2.7+5.5*((.618*j)%1),.037,1.6+3.4*((.775*j)%1),.115,.011,.049,j)
      }else{
        const serve=kind.startsWith('serve')
        const x=serve?8996.745:9002.142,h=serve?.849:1.082,z=serve?-8998.32:-9002.414
        part(round,0x552b15,x,h,z,.19,.043,.19)
        part(round,white,x,h+.051,z,.188,.068,.188)
        part(round,kind.endsWith('eight')?0x934e35:0xe4bf80,x,h+.09,z,.176,.022,.176)
        for(let j=0;j<8;j++){
          const a=j*PI/4
          part(sphere,kind.endsWith('boat')?0x637b36:kind.endsWith('eight')?j%2?red:0x46281c:white,x+.116*cos(a),h+.11,z+.116*sin(a),.05,.042,.036,j)
        }
        for(const k of [0,.021])part(round,wood,x+.08+k,h+.163,z,.007,.441,.007,0,.19,PI/2)
      }
      const geom=new T.BufferGeometry()
      for(const [key,values] of [['position',pos],['normal',norm],['color',rgb]])geom.setAttribute(key,new T.Float32BufferAttribute(values,3))
      geom.setIndex(indices);geom.computeBoundingSphere()
      const obj=new T.Mesh(geom,solids)
      obj.name='Holiday '+kind;obj.receiveShadow=true;obj.castShadow=true;obj.userData.weather=false
      if(kind.startsWith('serve')||kind.startsWith('pot'))obj.traverse(o=>o.layers.enable(3))
      scene.add(obj);props.set(kind,obj)
      return obj
    }
    function tick(){
      const k=schedule(),room=inside(),local=!room&&Math.abs(g.x)<55&&Math.abs(g.y)<45
      if(!k&&!props.size)return
      const kind=room&&k&&done('recipe')?(done('serve')?'serve':'pot')+k:''
      for(const [name,obj] of props){
        const active=local&&(name==='sweep'?k==='little'&&!done('sweep'):done(name))||name===kind
        if(obj.visible!==active){obj.visible=active;forceFrame=true}
      }
      if(local&&k){
        for(const key of ['willow','moxa','thread','offer','mooncake'])if(done(key)&&!props.has(key))decoration(key)
        if(k==='little'&&!done('sweep')&&!props.has('sweep'))decoration('sweep')
      }
      if(kind&&!props.has(kind))decoration(kind)
    }
    function lights(){
      const k=schedule()
      if(!k)return 0
      if(k==='eve')return g.time>=18?2:done('couplet')?1:0
      if(k==='spring')return g.time>=18||g.time<1.5?2:1
      if(k==='lantern'&&g.time>=18)return 2
      return 0
    }
    return {calendar,actions,hint,tick,lights}
  })()
  function festivalDates(){return traditions.calendar()}
  function festivalHint(){return traditions.hint()}
  function festivalActions(){return traditions.actions()}
  const lanternNight=(()=>{
    const T=THREE,{sin,cos,PI,random,min,max}=Math
    let show=null
    function build(){
      const group=new T.Group()
      group.name='Lantern evening';group.userData.weather=false;scene.add(group)
      const basic=hex=>new T.MeshBasicMaterial({color:hex,toneMapped:false})
      const gold=basic(0xffc969),silk=basic(0xdc2912),wood=basic(0x70211b)
      const unit=new T.BoxGeometry(),cord=new T.CylinderGeometry(1,1,1,8)
      function mesh(g,m,x,y,z,parent=group){
        const o=new T.Mesh(g,m);o.userData.weather=false
        o.position.set(x,y,z);parent.add(o);return o
      }
      function pole(x,y,z,r,h,m,parent=group){
        const o=mesh(cord,m,x,y,z,parent);o.scale.set(r,h,r);return o
      }
      const scripts=new Map()
      function banner(text,x,y,z,w,h,angle=0){
        if(!scripts.has(text)){
          const c=document.createElement('canvas'),vertical=h>w
          c.width=vertical||text.length===1?160:800;c.height=vertical?1120:160
          const pen=c.getContext('2d'),W=c.width,H=c.height
          const paper=pen.createLinearGradient(0,0,W,H)
          paper.addColorStop(0,'#a50b09');paper.addColorStop(.45,'#e72810');paper.addColorStop(1,'#9c0b09')
          pen.fillStyle=paper;pen.fillRect(0,0,W,H)
          pen.strokeStyle='#ffcc70';pen.lineWidth=3;pen.strokeRect(6,6,W-12,H-12)
          pen.lineWidth=1.2;pen.strokeRect(11,11,W-22,H-22)
          pen.font='bold 118px KaiTi, STKaiti, "Noto Serif SC", serif'
          pen.textAlign='center';pen.textBaseline='middle'
          pen.shadowColor='#71140c';pen.shadowBlur=5;pen.shadowOffsetY=3
          pen.fillStyle='#ffe68b'
          if(angle){
            pen.translate(W/2,H/2);pen.rotate(angle);pen.scale(.86,.86);pen.translate(-W/2,-H/2)
          }
          ;[...text].forEach((v,i)=>pen.fillText(v,vertical?W/2:W*(i+.5)/text.length,vertical?H*(i+.5)/text.length+6:H/2+7))
          const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
          scripts.set(text,new T.MeshBasicMaterial({map:tex,toneMapped:false}))
        }
        const o=mesh(new T.PlaneGeometry(w,h),scripts.get(text),x,y,z)
        o.rotation.z=angle
      }
      // Cover the existing red paper on both door jambs and lintel.
      banner('福满农家岁岁安',1.48,1.46,.385,.213,1.865)
      banner('春回大地年年好',3.56,1.46,.385,.213,1.865)
      banner('迎春接福',2.52,2.695,.407,1.216,.204)
      banner('福',2.13,1.66,.494,.385,.385,PI/4)
      banner('福',2.91,1.66,.494,.385,.385,PI/4)
      const lanterns=[],ribbon=new T.SphereGeometry(1,32,17)
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256
      const pen=canvas.getContext('2d'),shade=pen.createLinearGradient(0,0,0,256)
      for(const [t,c] of [[0,'#76100b'],[.26,'#e72009'],[.48,'#ff6521'],[.68,'#f02a09'],[1,'#8e0906']])shade.addColorStop(t,c)
      pen.fillStyle=shade;pen.fillRect(0,0,512,256)
      for(let j=0;j<512;j+=32){
        pen.fillStyle='#850a0555';pen.fillRect(j,0,4,256)
        pen.fillStyle='#ffc05096';pen.fillRect(j+4,0,2,256)
      }
      const skin=new T.CanvasTexture(canvas);skin.colorSpace=T.SRGBColorSpace
      const globe=new T.MeshBasicMaterial({map:skin,toneMapped:false})
      function lamp(x,y,z,size){
        const anchor=new T.Group();anchor.position.set(x,y,z);anchor.scale.setScalar(size)
        group.add(anchor);lanterns.push(anchor)
        pole(0,-.091,0,.009,.184,gold,anchor)
        mesh(ribbon,globe,0,-.382,0,anchor).scale.set(.316,.25,.306)
        for(const offset of [-.615,-.152]){
          pole(0,offset,0,.123,.048,wood,anchor)
          pole(0,offset,0,.126,.019,gold,anchor)
        }
        pole(0,-.703,0,.016,.126,gold,anchor)
        for(let i=-3;i<=3;i++)pole(i*.011,-.806,0,.006,.179+.043*cos(i*.7),i%2?silk:gold,anchor)
      }
      for(const side of [-1,1]){
        const x=side*2.22
        banner(side===1?'五谷丰登迎富岁':'六畜兴旺贺新春',x,1.005,6.324,.346,1.55)
        pole(x,2.614,6.027,.032,1.221,wood)
        mesh(unit,gold,x,3.192,6.286).scale.set(.046,.043,.587)
        lamp(x,3.2,6.538,1.12)
        lamp(2.52+side*1.55,3.05,.71,.8)
      }
      for(const x of [-3.05,-1.83,-.61,.61,5.12,6.34,7.56,8.78])lamp(x,3.118,.72,.55)
      // Batch the small cylinders of all silk lanterns by colour.
      for(const m of [wood,gold,silk]){
        const parts=[]
        for(const a of lanterns)for(const c of a.children)if(c.material===m)parts.push(c)
        const merged=new T.InstancedMesh(cord,m,parts.length)
        for(let i=0;i<parts.length;i++){
          const c=parts[i]
          c.parent.updateMatrix();c.updateMatrix()
          merged.setMatrixAt(i,c.matrix.premultiply(c.parent.matrix))
          c.removeFromParent()
        }
        group.add(merged)
      }
      const lintel=mesh(unit,wood,0,3.16,6.036)
      lintel.scale.set(4.51,.052,.044)
      for(const x of [-.62,.62])pole(x,3.034,6.05,.009,.24,gold)
      banner('五福临门',0,2.824,6.056,1.48,.34)
      // Billboard halos avoid re-linking every lit material when night begins.
      const gradient=document.createElement('canvas');gradient.width=gradient.height=64
      const g2=gradient.getContext('2d'),sunset=g2.createRadialGradient(32,32,0,32,32,32)
      sunset.addColorStop(0,'#ffac39b0');sunset.addColorStop(.5,'#f37a1e31');sunset.addColorStop(1,'#ff6c1000')
      g2.fillStyle=sunset;g2.fillRect(0,0,64,64)
      const halo=new T.SpriteMaterial({map:new T.CanvasTexture(gradient),transparent:true,depthWrite:false,blending:T.AdditiveBlending})
      for(const s of [-1,1]){
        const o=new T.Sprite(halo);o.position.set(s*2.22,2.765,6.603);o.scale.setScalar(2.4);group.add(o)
      }
      const windows=[]
      world.traverse(o=>{
        if(o.isMesh&&(o.name==='HouseGlass'||o.name.includes('双层隔热玻璃'))&&o.material.emissive)windows.push(o.material)
      })
      const cracker=[]
      for(let i=0;i<24;i++){
        const x=-1.72+.068*(i%2?1:-1),y=1.882-i*.058
        const o=mesh(unit,silk,x,y,6.422)
        o.scale.set(.064,.126,.064);o.rotation.z=i%2?.84:-.84;cracker.push(o)
      }
      pole(-1.72,1.352,6.425,.009,1.72,gold)
      mesh(unit,wood,-1.96,2.19,6.425).scale.set(.548,.03,.035)
      // Bounded point buffer. Analytic trajectories let a slow device draw
      // fewer frames without slowing the fuse or detaching the spark tails.
      const small=navigator.maxTouchPoints>0||navigator.hardwareConcurrency<=4
      const cap=small?7200:15800,geo=new T.BufferGeometry(),positions=new Float32Array(cap*3)
      const hues=new Float32Array(cap*3),sizes=new Float32Array(cap)
      for(const [key,a,n] of [['position',positions,3],['hue',hues,3],['diameter',sizes,1]])
        geo.setAttribute(key,new T.BufferAttribute(a,n).setUsage(T.DynamicDrawUsage))
      geo.setDrawRange(0,0)
      const particleMaterial=new T.ShaderMaterial({
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        uniforms:{px:{value:1}},
        vertexShader:`
          attribute vec3 hue;attribute float diameter;uniform float px;varying vec3 tone;
          void main(){
            tone=hue;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            gl_PointSize=max(1.25,px*diameter);
          }`,
        fragmentShader:`
          varying vec3 tone;
          void main(){
            vec2 q=gl_PointCoord-.5;float d=dot(q,q);
            gl_FragColor=vec4(tone*(exp(-52.*d)+.28*exp(-13.*d)),1.);
          }`
      })
      const stars=new T.Points(geo,particleMaterial);stars.frustumCulled=false
      stars.renderOrder=14;group.add(stars)
      let cursor=0
      function spark(x,y,z,c,l,size){
        if(cursor>=cap||l<.017)return
        const k=cursor*3
        positions[k]=x;positions[k+1]=y;positions[k+2]=z
        hues[k]=c[0]*l;hues[k+1]=c[1]*l;hues[k+2]=c[2]*l;sizes[cursor++]=size
      }
      const amber=[1,.62,.17],ivory=[1,.91,.68],tones=[amber,[1,.12,.24],[.19,.63,1],[.3,1,.67],[.8,.32,1],[1,.34,.065]]
      const bursts=[],beats=[]
      let t=0,auto=0,serial=0,fuse=-1,lastTick=-1,salvo=-1,flash=0
      function launch(x,y,z,wait=0){
        if(bursts.length>=(small?6:9))return
        const id=serial++,palette=tones[id%tones.length],willow=id%4===0
        const n=small?90:142,particles=[]
        for(let i=0;i<n;i++){
          const u=2*(i+random())/n-1,angle=i*2.39996+.15*random()
          const r=Math.sqrt(1-u*u),v=(willow?14:12)*(.79+random()*.29)*(i%6===0?.54:1)
          particles.push({x:cos(angle)*r*v,y:u*v,z:sin(angle)*r*v,d:1.41+random()*.97+(willow?.53:0),c:i%6===0?ivory:palette})
        }
        bursts.push({x,y,z,start:t+wait,particles,willow,lit:false})
      }
      function salute(){
        if(t-salvo<.5)return
        salvo=t
        launch(-19+random()*9,23+6*random(),-38,.79)
        launch(14+random()*5,22+5*random(),-41,1.07)
        launch(-4+9*random(),31+random()*4,-48,1.46)
      }
      function snap(){if(t-fuse>1.56||fuse<0){fuse=t;lastTick=-1}}
      function drum(){
        if(beats.length)return
        for(const [offset,sound] of [[0,'drum'],[.16,'drum'],[.36,'gong'],[.79,'drum'],[1.03,'drum'],[1.31,'gong']])
          beats.push({time:t+offset,sound})
      }
      function begin(night){
        group.visible=true;t=0;auto=3;salvo=-1;fuse=-1;flash=0
        bursts.length=0;beats.length=0
        if(!night){geo.setDrawRange(0,0);return}
        launch(-19,24,-37,-.46);launch(18,27,-39,-.12);launch(2,31,-43,.45)
      }
      function animate(dt,night){
        if(!night){halo.opacity=0;return}
        t+=dt;cursor=0;flash*=Math.exp(-5*dt)
        for(const mat of windows){mat.emissive.setHex(0xffa84f);mat.emissiveIntensity=1.04;mat.opacity=.755}
        if(t>auto){
          auto=t+2.48+random()*2.28
          launch((random()-.5)*42,22+11*random(),-39-random()*13,.79)
        }
        while(beats.length&&beats[0].time<=t){
          const b=beats.shift();sounds.call(b.sound,0,-6.4,.79);flash=max(flash,.37)
        }
        const burning=fuse>=0&&t-fuse<1.74,burn=burning?(t-fuse)/1.74:0
        for(const [i,o] of cracker.entries())o.visible=i<24*(1-burn)
        if(burning){
          const tick=Math.floor((t-fuse)/.58)
          if(tick>lastTick){lastTick=tick;sounds.call('cracker',-1.72,-6.42,.72)}
          const y=.52+burn*1.36
          spark(-1.72,y,6.46,amber,.8,60)
          for(let j=0;j<62;j++){
            const q=(29*t+j*.61)%1,a=j*2.4,r=q*.69
            spark(-1.72+r*cos(a),y+r*sin(a)-.36*q*q,6.47+.31*q,j%3?amber:ivory,1-q,4+4*(1-q))
          }
        }
        for(let j=bursts.length-1;j>=0;j--){
          const b=bursts[j],age=t-b.start
          if(age>3.35){bursts.splice(j,1);continue}
          if(age<0){
            for(let k=0;k<19;k++){
              const u=1+(age-k*.012)/.82
              if(u<0)break
              spark(b.x-1.35*(1-u),1+(b.y-1)*u*(1.31-.31*u),b.z,ivory,1-k/19,k===0?10:4.5)
            }
            continue
          }
          if(!b.lit){b.lit=true;flash=1;sounds.call('bang',b.x*.34,-5,.51)}
          spark(b.x,b.y,b.z,amber,Math.exp(-age*6),98)
          const trails=small?8:12
          for(let k=0;k<trails;k++){
            const ageK=age-k*(b.willow?.042:.027)
            if(ageK<0)break
            const reach=(1-Math.exp(-ageK*1.02))/.99,down=ageK*ageK*(b.willow?2.49:1.86)
            for(const p of b.particles){
              const l=(1-k/trails)*(1-ageK/p.d)
              if(l<.02)continue
              spark(b.x+p.x*reach+.61*ageK,b.y+p.y*reach-down,b.z+p.z*reach,p.c,
                l*(k===0?1.68:.94)*(.92+.27*sin(t*29+p.y)),k===0?7.8:4.2)
            }
          }
        }
        halo.opacity=.47+.34*flash+(burning?.14:0)
        particleMaterial.uniforms.px.value=clamp(renderer.domElement.height/714,.72,2.25)
        geo.setDrawRange(0,cursor)
        for(const a of Object.values(geo.attributes))a.needsUpdate=true
      }
      return {group,begin,animate,salute,snap,drum}
    }
    function tick(dt){
      const level=traditions.lights()
      const p=self(),nearby=Math.abs(p.x)<106&&Math.abs(p.y)<135
      if(!level||!nearby||inside()||testSky||mode==='map'){
        if(show)show.group.visible=false
        return
      }
      if(!show)show=build()
      if(!show.group.visible||show.level!==level){show.level=level;show.begin(level===2)}
      show.animate(dt,level===2)
    }
    function signal(name){
      tick(0)
      if(show?.group.visible&&show.level===2)show[name]()
    }
    return {tick,signal}
  })()
  function eveTick(dt){traditions.tick();lanternNight.tick(dt)}
