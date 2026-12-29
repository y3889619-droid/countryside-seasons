// People of the village. Coordinates match the farm survey (+Y north);
// every character has an independent pose and its own visible named group.
function createVillagers(THREE,scene,root,height,setupMotion,hamlets){
  const T=THREE,V=T.Vector3,{sin,cos,PI,atan2,hypot,min,max,abs,exp,sqrt}=Math
  const tau=PI*2,clamp=(a,m=0,n=1)=>max(m,min(n,a)),lerp=(a,b,t)=>a+(b-a)*t
  const wrap=a=>atan2(sin(a),cos(a)),ease=x=>(x=clamp(x),x*x*(3-2*x))
  const rgb=h=>new T.Color(h)
  // [identity / workplace / walking endpoints / rest yaw / wardrobe].
  // Width, stature and head dimensions are independent so an older neighbour
  // can be shorter and stockier without shrinking his face or hands.
  const data=[
    ['shu','高叔','邻家农户','home',[4.52,-4.13,7.66,-4.02],-2.14,
      {age:56,build:1.069,h:.971,coat:0x766542,arms:0x635637,pants:0x353834,hair:0x413831,cap:0x293b39,stubble:.54,mouth:1,vest:0x63573d}],
    ['aunt','孙婶','菜农','home',[9.63,-3.52,12.27,-2.31],-1.02,
      {woman:1,age:49,build:.91,h:.916,coat:0x893f4e,arms:0x783745,pants:0x38313b,hair:0x282325,bun:1,scarf:0xb57562,floral:1}],
    ['vendor','周姐','菜摊摊主','market',[128.68,-66.84,130.55,-66.84],2.98,
      {woman:1,age:41,build:.954,h:.939,coat:0x335951,arms:0x3b6862,pants:0x343737,hair:0x221d1d,tail:1,apron:0xb68c56,band:0x914736}],
    ['trader','马师傅','粮食收购员','market',[133.49,-66.82,135.65,-66.82],-2.88,
      {age:52,build:1.086,h:.989,coat:0x3f4858,arms:0x8a7759,pants:0x46483d,hair:0x373433,glasses:1,vest:0x384351,flat:0x635949,stubble:.28}],
    ['tech','赵技术员','农技员','coop',[81.96,-16.46,81.38,-17.02],-2.13,
      {woman:1,age:31,build:.85,h:.965,coat:0x87a295,arms:0x759184,pants:0x3e4651,hair:0x221d1b,bob:1,glasses:1,badge:1}],
    ['porter','陈师傅','装卸工','coop',[88.81,-16.41,86.08,-16.88],2.28,
      {age:38,build:1.1,h:1.023,coat:0xac643a,arms:0x4c5245,pants:0x4d5144,hair:0x201e1a,cap:0x3a536a,vest:0x995532,gloves:1}],
    ['elder','陆爷爷','村里老人','lookout',[-119.8,7.4,-120.42,7.35],-2.98,
      {age:73,build:.949,h:.948,coat:0x444441,arms:0x393b39,pants:0x343432,hair:0xb2afa4,glasses:1,stubble:.43,flat:0x383737,scarf:0x958264,mouth:1}],
    ['walker','秀兰','返乡青年','road',[-44,1,-25],0,
      {woman:1,age:28,build:.848,h:.933,coat:0xc29457,arms:0xaa7840,pants:0x394452,hair:0x2f231e,tail:1,cap:0xc0a27b}],
    ['herder','老杨','养牛户','road',[15,-1,30],0,
      {age:62,build:.97,h:.964,coat:0x3c5143,arms:0x555744,pants:0x4a4237,hair:0x837d71,stubble:.66,mouth:1}],
    ['worker','刘师傅','农机手','road',[-88,-1,-69],0,
      {age:45,build:1.023,h:1.04,coat:0x314850,arms:0x405964,pants:0x384245,hair:0x241d19,cap:0x803c30,gloves:1}],
    ['orchard','吴姨','果农','road',[-112,1,-101],0,
      {woman:1,age:53,build:.932,h:.927,coat:0x605274,arms:0x645678,pants:0x35333d,hair:0x3b3030,bun:1,scarf:0xac8260,apron:0x5f6c53}]
  ]
  const lane=new T.CatmullRomCurve3([[-145,-10],[-90,-10],[-43,-11],[-25,-13],[-12,-15.18],[0,-16],[12,-14.81],[24,-12.7],[32,-12.35],[43,-15.47],[60,-21],[84,-25],[106,-22],[127,-46],[141,-58]].map(([x,y])=>new V(x,y,0)),false,'catmullrom',.5).getPoints(820)
  function shoulder(x,side){
    let l=0,r=lane.length-1
    while(l+1<r){const n=l+r>>1;if(lane[n].x<x)l=n;else r=n}
    const a=lane[l],b=lane[r],s=(b.y-a.y)/(b.x-a.x)
    return a.y+s*(x-a.x)+side*2.52*hypot(1,s)
  }
  const thread=new T.MeshStandardMaterial({roughness:.89,side:T.DoubleSide,vertexColors:true})
  // Assemble hats, hair, seams and other details in one draw per joint.
  function tailor(parent,label){
    const pos=[],col=[],ix=[],tint=new T.Color()
    function v(x,y,z,c,light=1){
      pos.push(x,y,z);tint.setHex(c)
      col.push(tint.r*light,tint.g*light,tint.b*light)
      return pos.length/3-1
    }
    function link(a,b,loop=true){
      const n=a.length
      for(let j=0;j<(loop?n:n-1);j++){
        const k=(j+1)%n;ix.push(a[j],a[k],b[k],a[j],b[k],b[j])
      }
    }
    // Horizontal sections [y, half width, half depth, z offset, x offset].
    function loft(rows,c,n=20,spot=null){
      let last
      rows.forEach(([y,w,d,z=0,x=0],j)=>{
        const row=[]
        for(let i=0;i<n;i++){
          const a=tau*i/n
          const pt=[x+w*sin(a),y,z+d*cos(a),c,1]
          if(spot)spot(pt,a,j,i)
          row.push(v(...pt))
        }
        if(last)link(last,row)
        last=row
      })
    }
    function oval(x,y,z,w,h,d,c,n=12,m=7){
      const rows=[]
      for(let j=0;j<=m;j++){
        const a=PI*(j/m-.5)*.995
        rows.push([y+h*sin(a),w*cos(a),d*cos(a),z,x])
      }
      loft(rows,c,n)
    }
    function cord(path,c,n=6){
      let last,u=new V(1,0,0)
      const points=path.map(p=>new V(p[0],p[1],p[2]))
      points.forEach((p,j)=>{
        const t=points[min(points.length-1,j+1)].clone().sub(points[max(j-1,0)]).normalize()
        u.addScaledVector(t,-u.dot(t))
        if(u.lengthSq()<.001)u=new V(0,0,1).cross(t)
        u.normalize()
        const b=t.clone().cross(u),row=[]
        for(let i=0;i<n;i++){
          const a=tau*i/n,h=cos(a)*path[j][3],l=sin(a)*(path[j][4]??path[j][3])
          row.push(v(p.x+u.x*h+b.x*l,p.y+u.y*h+b.y*l,p.z+u.z*h+b.z*l,c))
        }
        if(last)link(last,row)
        last=row
      })
    }
    function panel(rows,c){
      let last
      for(const line of rows){
        const row=line.map(p=>v(...p,c))
        if(last)link(last,row,false)
        last=row
      }
    }
    function finish(){
      if(!ix.length)return
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('color',new T.Float32BufferAttribute(col,3))
      g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere()
      const mesh=new T.Mesh(g,thread)
      mesh.castShadow=mesh.receiveShadow=true;mesh.name=label;parent.add(mesh)
      return mesh
    }
    return {loft,oval,cord,panel,finish}
  }
  function headwear(head,s){
    const {loft,oval,cord,panel,finish}=tailor(head,'Hair and accessories')
    const female=s.woman,hat=s.cap||s.flat
    // Build the hairline from the forehead, temples and nape separately;
    // the ear must sit in front of the hair rather than under it.
    function hair(a,j){
      const front=max(0,cos(a)),rear=max(0,-cos(a)),side=sin(a)
      const fringe=s.tail&&!hat?.023*(.45+.45*sin(a*4.6+.16)):s.bob?.023*max(0,-sin(a*2.2)):s.bun?.009*sin(3*a):0
      const low=.166+.049*front**1.31-.068*rear+.007*sin(a*2.7+.4)*front
        +(female?-.006:.003)-fringe+.003*sin(a*26)
      const bob=s.bob?.123*min(1,rear*2.4+(1-front)**6):0
      const y=[low-bob,lerp(low,.205,.51)-bob*.59,.22-bob*.21,.251,.275,.289,.294][j]
      let x=side*[.078,.084,.084,.076,.057,.031,.002][j]
      const z=[.013,.016,.021,.021,.022,.021,.021][j]+[.119,.12,.116,.103,.082,.05,.003][j]*front
        -[.075,.092,.109,.096,.079,.046,.004][j]*rear
      if(s.bob)x*=1+.18*(1-j/6)**3
      if(!female)x*=1-.05*rear
      x+=(female?-.012:.007)*j/6
      return [x,y,z]
    }
    loft(Array.from({length:7},(_,i)=>[i,1,1]),s.hair,76,
      (p,a,j,i)=>{
        const q=hair(a,j);p[0]=q[0];p[1]=q[1];p[2]=q[2]
        p[4]=.78+.22*sin(1.72*i)+.13*sin(3.01*i)+.17*cos(a*7.1)
      })
    const sheen=s.age>60?0x7d766b:s.hair===0x413831?0x53463d:0x3d312d
    for(let i=0;i<29;i++){
      const a=tau*i/29,path=[]
      for(let j=0;j<(hat?3:5);j++){
        const u=a+sin(a+.26)*j*(s.bob?.036:.087)
        const [x,y,z]=hair(u,j)
        path.push([x*1.002,y-.002*(j===0)+.0006*j,z+.00036*cos(u),j===0?.00026:.00077])
      }
      cord(path,i%4?s.hair:sheen,4)
    }
    for(const sign of [-1,1]){
      cord([[sign*.068,.204,.062,.008],[sign*.076,.177,.052,.009],
        [sign*.074,.153,.051,.005],[sign*.074,.139,.048,.001]],s.hair,8)
    }
    if(female){
      for(const sign of [-1,1]){
        if(s.bob)oval(sign*.07,.116,-.016,.024,.097,.052,s.hair,14)
        oval(sign*.077,.11,.035,.0036,.0048,.0033,0xd6bc85,8,4)
      }
      if(s.bun){
        oval(.002,.136,-.095,.058,.052,.047,s.hair,19)
        oval(.003,.136,-.11,.051,.047,.039,s.hair,19)
        oval(.006,.146,-.14,.042,.006,.005,0x88554b)
      }else if(s.tail){
        cord([[0,.162,-.063,.032],[0,.135,-.097,.017],[.008,.083,-.116,.033],[.023,.022,-.118,.025],[.037,-.026,-.106,.006]],s.hair,14)
        oval(0,.135,-.098,.025,.009,.025,s.band||0x59312d)
      }
    }
    if(hat){
      const flat=!!s.flat
      loft([[.196,.097,.123,.02],[.209,.098,.125,.02],[.231,.101,.126,.022],
          [.263,.087,.111,flat?.002:.019],[.29,.066,.085,flat?-.002:.015],
          [.304,.033,.045,.009],[.308,.003,.004,.009]],hat,32,
        (p,a,j,i)=>{
          p[1]+=(cos(a)-1)*.017*(1-j/6)
          if(flat){p[0]*=1+.092*sin(j*PI/6);p[2]+=.026*sin(j*PI/6)*max(0,cos(a))}
          p[4]=(j===1?1.27:1)*(.91+.07*cos(6*a))
        })
      const lip=[]
      for(const k of [0,.4,.85,1]){
        const row=[]
        for(let i=-12;i<=12;i++){
          const u=i/12,arc=sqrt(max(0,1-u*u))
          row.push([u*(.084+.008*k),.21-.029*u*u-k*(flat?.009:.015),
             .067+.068*arc+k*(.014+(flat?.019:.056)*arc)])
        }
        lip.push(row)
      }
      panel(lip,hat)
      cord(lip.at(-1).map(q=>[...q,.002]),hat,5)
      if(!flat){
        oval(0,.308,.009,.009,.004,.009,hat)
        for(const side of [-1,1])cord([[.042*side,.201,.133,.0009],[.036*side,.231,.14,.001],
          [.029*side,.265,.125,.001],[.016*side,.294,.097,.001],[0,.31,.009,.0008]],hat)
      }
    }
    if(s.glasses){
      const frame=s.woman?0x735446:0x3c362e
      for(const sign of [-1,1]){
        const path=[]
        for(let i=0;i<=24;i++){
          const a=tau*i/24,l=cos(a),t=sin(a)
          path.push([.003+sign*(.035+.0285*l),.158+.0185*t*(1+.22*abs(l)),.139-.007*l,.0015])
        }
        cord(path,frame)
        cord([[.003+sign*.063,.163,.13,.0018],[sign*.073,.164,.089,.0018],
          [sign*.079,.16,.048,.0022],[sign*.08,.144,.022,.0018]],frame)
      }
      cord([[-.004,.162,.142,.0016],[.004,.166,.144,.0016],[.011,.162,.142,.0016]],frame)
    }
    finish()
  }
  function dress(chest,s){
    const {cord,loft,oval,panel,finish}=tailor(chest,'Personal clothing')
    if(s.scarf){
      const c=s.scarf
      loft([[.387,.100,.122,.013],[.415,.142,.147,.007],[.445,.162,.152,.002],
        [.456,.152,.153,.002],[.475,.16,.159,.005],[.499,.143,.144,.003],
        [.512,.132,.137,.002],[.529,.135,.13,0],[.532,.088,.091,0],[.512,.071,.073,0]],c,34,
        (p,a,j)=>{p[1]+=.012*sin(.36*j+a)-.023*max(0,cos(a))
          p[4]=[.65,1,.93,.67,.95,.84,.72,1,.93,.76][j]*(1+.04*cos(a*17))})
      for(let j=0;j<2;j++){
        const strip=[]
        for(let i=-10;i<=10;i++){
          const a=i*.13
          strip.push([.16*sin(a),.448+.019*j+.01*sin(a+1.52),.161*cos(a)+.006,.002])
        }
        cord(strip,j?c:0xb4997d)
      }
      const flap=(x,y,z,w)=>[-1,-.65,0,.65,1].map(u=>[x+u*w,y+.009*u,z-.006*u*u+.003*cos(7*u)])
      const tail=[flap(.043,.211,.179,.044),flap(.047,.289,.177,.045),
         flap(.041,.357,.18,.043),flap(.023,.451,.151,.038)]
      panel(tail,c)
      for(const y of [.229,.236])cord(flap(.042,y,.18,.044).map(p=>[...p,.002]),0xc5ae8b,5)
      for(let i=0;i<13;i++)cord([[.002+i*.0065,.219,.175,.002],[i*.0065,.184+.005*cos(4*i),.177,.001]],c,3)
      oval(.021,.421,.16,.039,.026,.021,c)
    }
    if(s.apron){
      const strip=(y,w,z)=>[-1,-.65,0,.65,1].map(u=>[w*u,y+.008*cos(u*2),z-.069*u*u*w/.224])
      const rows=[strip(-.272,.222,.184),strip(-.041,.218,.166),strip(.097,.209,.17),strip(.124,.197,.166),strip(.19,.128,.162),strip(.325,.115,.184)]
      panel(rows,s.apron)
      panel([strip(-.134,.108,.191),strip(.006,.108,.183)],s.apron)
      cord(strip(.007,.108,.183).map(q=>[...q,.003]),0x9c794e)
      for(const v of [-1,1])cord([[.102*v,.31,.159,.011],[.102*v,.402,.146,.011],[.112*v,.46,.071,.008]],s.apron,7)
    }
    if(s.vest){
      for(const side of [-1,1]){
        const x=side*.106
        panel([[[x-.053,.088,.15],[x+.053,.088,.15]],[[x-.055,.18,.152],[x+.055,.18,.152]]],s.vest)
        cord([[x-.046,.187,.155,.004],[x+.046,.187,.155,.004]],s.vest)
        oval(x,.164,.157,.005,.005,.003,0x9e9078)
      }
    }
    if(s.badge){
      for(const sign of [-1,1])cord([[sign*.096,.447,.093,.004],[sign*.068,.359,.162,.004],[sign*.008,.203,.173,.004]],0x274d4f)
      panel([[[-.029,.126,.165],[.035,.126,.165]],[[-.029,.212,.178],[.035,.212,.178]]],0xf1ead9)
      panel([[[-.029,.196,.179],[.035,.196,.179]],[[-.029,.212,.18],[.035,.212,.18]]],0x2b6d63)
      for(const y of [.152,.163,.174])cord([[-.013,y,.174,.0015],[.026,y,.174,.0015]],0x496558)
    }
    finish()
  }
  // Share immutable buffers and textures. New vertex colours and changes to
  // facial proportions never touch the playable character's geometry.
  function derived(source){
    const g=new T.BufferGeometry()
    g.setIndex(source.getIndex())
    for(const k in source.attributes)g.setAttribute(k,source.attributes[k])
    g.morphAttributes=source.morphAttributes;g.morphTargetsRelative=source.morphTargetsRelative
    return g
  }
  const complexion=root.getObjectByName('Face').material.clone()
  complexion.vertexColors=true
  function sculpt(face,s,n){
    const g=derived(face.geometry),p=g.attributes.position.clone(),colors=new Float32Array(p.count*3)
    const female=!!s.woman,old=clamp((s.age-32)/40),tan=.95+.073*cos(2*n)
    const bell=x=>exp(-x*x)
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const u=abs(x-.0035),front=ease((z-.036)/.065)
      const cheek=front*bell((y-.112)/.03)*bell((u-.043)/.023)
      const nose=front*bell(u/.017)*bell((y-.118)/.021)
      const chin=front*bell((y-.067)/.04)
      const lips=front*bell(u/.024)*bell((y-.081)/.008)
      const bridge=front*bell((y-.158)/.017)*bell(u/.011)
      const eye=front*bell((y-.158)/.017)*bell((u-.032)/.027)
      const line=(.017+.022*old)*bell((y-.134)/.027)*front
      const stache=s.mouth?front*ease((.035-u)/.011)*bell((y-.097+.009*min(1,u/.031)**2)/.0057):0
      const femaleRound=s.bun?.052:s.bob?-.029:s.tail?.012:0
      const jaw=(female?-.119:.117*old)+.045*cos(n)+femaleRound
      const a=x+(x-.0035)*(jaw*chin+.039*cheek)+(x-.0035)*nose*(female?-.11:.09)
      const b=y+chin*(s.bun?.009:female?.005:-.004*old)+lips*sin(n)*.002
      const d=z+cheek*(female?.005:.002)+nose*(female?-.007:.003*sin(n+.7))
        +lips*(female?.002:-.0008)+bridge*(female?-.002:.001)-chin*.002*old
      p.setXYZ(i,a,b,d)
      const whiskers=(s.stubble||0)*front*ease((.097-y+.033*ease((u-.027)/.032))/.051)*(1-lips)
      const folds=old*front*(.115*bell((y-.138-.002*sin(80*x))/.003)*bell((u-.042)/.017)+
        .109*bell((u-.025-(.104-y)*.35)/.003)*bell((y-.097)/.018)+
        .087*bell((y-.194-.002*cos(x*89))/.0022)*bell(u/.055))
      const light=(female?1.144+.061*sin(n):tan)*(1-.53*whiskers-folds*1.34-.096*eye*old-line)
        *(1-stache*(s.age>65?.44:.78)*(.97+.07*sin(6912*x)))
      colors[3*i]=light*(1+(female?.086:0)*cheek)
      colors[3*i+1]=light*(1-(female?.20:.02)*lips)
      colors[3*i+2]=light*(1+(female?.06:.005)*front)
    }
    g.setAttribute('position',p)
    g.setAttribute('normal',g.attributes.normal.clone());g.computeVertexNormals()
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    face.geometry=g;face.material=complexion
  }
  function cloth(o,s){
    const g=derived(o.geometry),src=g.attributes.color
    if(!src)return
    const c=src.clone(),name=o.name
    const coat=/Chest|Arm|Forearm/.test(name),pants=/Thigh|Shin/.test(name),hands=/Hand/.test(name)
    if(!coat&&!pants&&!hands)return
    const dye=rgb(hands?(s.gloves?0xa79571:0xb16d4c):pants?s.pants:/Chest/.test(name)?s.coat:s.arms)
    for(let i=0;i<c.count;i++){
      const r=src.getX(i),b=src.getZ(i),green=src.getY(i)
      if((coat||pants)&&b<=r)continue
      const level=(.28*r+.60*green+.12*b)/(coat?.047:pants?.053:.186)
      const shade=clamp(level**.72,.34,1.85)*(hands&&s.woman?1.16:1)
      c.setXYZ(i,shade*dye.r,shade*dye.g,shade*dye.b)
    }
    g.setAttribute('color',c);o.geometry=g
  }
  // Keep the neutral rig even if a distant actor first appears while driving.
  const neutral=root.clone(true)
  neutral.position.set(0,0,0);neutral.quaternion.identity();neutral.visible=true
  for(const name of ['HeldPotato','HeldForage','HeldSpade'])neutral.getObjectByName(name)?.removeFromParent()
  const remove=[]
  neutral.traverse(o=>{if(o.isMesh&&/短发|发旋/.test(o.name))remove.push(o)})
  remove.forEach(o=>o.removeFromParent())
  function assemble(person,s,n){
    const rig=neutral.clone(true),get=name=>rig.getObjectByName(name)
    rig.name=person.id+'-pose'
    const head=get('Head'),face=get('Face'),chest=get('Chest')
    sculpt(face,s,n)
    rig.traverse(o=>{if(o.isMesh&&/^Clothing/.test(o.name))cloth(o,s)})
    const scale=s.woman?.967:1.
    head.scale.set((s.woman?.967:1.014)*(1+.022*cos(n*8))/s.build,scale/s.h,(s.woman?.969:1)/s.h)
    headwear(head,s);dress(chest,s)
    rig.scale.set(s.build,s.h,s.h*(s.woman?.964:1.023))
    person.group.add(rig)
    const pose=setupMotion(T,rig,{villager:true})
    // setupMotion builds two optional hand props. Villagers never use them.
    for(const k of ['HeldPotato','HeldForage','HeldSpade']){
      const ob=get(k)
      if(ob){ob.removeFromParent();ob.geometry.dispose();ob.material.dispose()}
    }
    return {rig,pose,head,face,chest,elbow:get('Forearm_R'),arm:get('UpperArm_R'),hand:get('Hand_R'),other:get('Forearm_L')}
  }
  function silhouette(parent,s){
    const {oval,loft,cord,finish}=tailor(parent,'Distant figure')
    loft([[.792,.168,.116],[.92,.192,.132],[1.17,.163,.138],[1.343,.225,.131],[1.417,.107,.081]],s.coat,9)
    for(const v of [-1,1]){
      cord([[.121*v,.068,0,.063],[.098*v,.491,.008,.079],[.078*v,.916,0,.101]],s.pants,7)
      oval(.121*v,.058,.035,.067,.048,.131,0x342e28,7,3)
      cord([[.18*v,1.342,.004,.079],[.247*v,1.04,.019,.056],[.26*v,.775,.063,.043]],s.arms,6)
      oval(.265*v,.736,.08,.033,.075,.039,0xa6704e,6,4)
    }
    oval(0,1.568,.029,.092,.143,.117,0xae7855,9,6)
    loft([[1.38,.064,.054,0],[1.51,.061,.057,0]],0x966343,7)
    for(const sign of [-1,1]){
      oval(sign*.09,1.555,.018,.017,.033,.018,0xa56b4a,6,3)
      oval(sign*.035,1.576,.135,.016,.005,.006,0x342a24,7,3)
      oval(sign*.036,1.598,.131,.023,.004,.005,0x49352b,7,3)
      cord([[.077*sign,1.406,.053,.012],[.012*sign,1.308,.134,.011]],s.vest||s.arms,5)
    }
    oval(0,1.549,.144,.014,.023,.012,0xbc8261,6,4)
    oval(0,1.511,.135,.022,.004,.007,0x713e37,6,3)
    oval(0,1.592,-.032,.096,.11,.077,s.hair||0x27211d,9,4)
    oval(0,1.657,.014,.107,.083,.124,s.cap||s.flat||s.hair,10,5)
    if(s.cap||s.flat)oval(0,1.651,.117,.088,.013,.086,s.cap||s.flat,9,3)
    const m=finish();m.scale.set(s.build,s.h,s.h);m.castShadow=false
    return m
  }
  // Two shared outfits, with a separate identity and friendship record per landing.
  // The detailed rig is only built as a player comes close.
  const locals=['梁叔','秀芳','何师傅','王婶','石叔','春玲','吴师傅','张姨','老丁','李婶','马大哥','冬梅','曹叔']
  const pools=[[],[]]
  hamlets?.sites.forEach((v,i)=>pools[i%2].push({v,name:locals[i]||'乡亲'}))
  for(const [i,pool] of pools.entries())if(pool.length){
    const {v,name}=pool[0]
    const style=i?{...data[1][6],coat:0x31596a,arms:0x35556b,scarf:0xbc8168}:{...data[0][6],cap:0x565041,coat:0x364a54,vest:0x364a54,arms:0x465662}
    data.push(['resident_'+v.id,name,'村民','hamlet',[v.x,v.y,v.x,v.y],0,style,pool])
  }
  function placeLocal(a,x,y){
    const p=a.p
    if(a.placed&&hypot(p.x-x,p.y-y)<63)return
    for(const {v,name} of a.pool){
      if(hypot(v.x-x,v.y-y)>59)continue
      for(const r of [2.03,1.6,1.21])for(const turn of [.88,-.88,1.46,-1.46,.34,-.34,2.2,-2.2,3.14]){
        const yaw=(v.az||0)+PI+turn,dx=sin(yaw),dy=-cos(yaw)
        const u=v.x+dx*r,t=v.y+dy*r,z=height(u,t)
        if(!hamlets.ok(u,t)||abs(z-v.z)>.75||!hamlets.clear(v,{x:u,y:t}))continue
        const rest=wrap(yaw+PI)
        Object.assign(p,{id:'resident_'+v.id,name,role:v.name+'农户',village:v,x:u,y:t,z,yaw:rest})
        p.group.name='Villager_'+p.id
        a.placed=true;a.trail=[u,t,u-.47*dx,t-.47*dy];a.rest=rest;a.pause=5;a.walk=0
        return
      }
    }
  }
  const people=[],actors=[]
  for(let n=0;n<data.length;n++){
    const [id,name,role,area,trail,rest,s]=data[n],street=area==='road'
    const x=trail[0],y=street?shoulder(x,trail[1]):trail[1],z=height(x,y)
    const group=new T.Group()
    group.name='Villager_'+id;group.position.set(x,z,-y);group.rotation.y=rest
    group.visible=false;scene.add(group)
    const p={id,name,role,area,x,y,z,yaw:rest,group}
    if(area==='hamlet')p.village=data[n][7][0].v
    people.push(p)
    const low=silhouette(group,s)
    actors.push({p,s,n,street,trail,rest,low,pool:data[n][7],full:null,reverse:false,
      pause:street?0:n===0?11:2+.95*n,walk:0,talk:0,offset:2.43*n+.7,
      sign:street?trail[1]:0})
  }
  function seat(person,car){
    const a=actors.find(a=>a.p===person)
    if(!a)return
    const f=a.full||(a.full=assemble(person,a.s,a.n))
    a.low.visible=false;f.rig.visible=true;person.riding=true
    const o=person.group;car.add(o);o.visible=true;o.position.set(.338,0,-.833);o.rotation.set(0,-1.47,0)
    f.pose(0,.1,0,'',0,'');return f.rig
  }
  function drop(person,x,y){
    const a=actors.find(a=>a.p===person)
    if(!a)return
    const o=person.group;scene.add(o);person.riding=false
    a.trail=[x,y,x,y];a.street=false;a.pause=9;a.walk=0
    Object.assign(person,{x,y,z:height(x,y),yaw:0})
    o.position.set(x,person.z+.008,-y);o.rotation.set(0,0,0)
    if(a.full)a.full.rig.position.set(0,0,0)
  }
  function tick(dt,time,state){
    dt=clamp(dt||0,0,.24)
    const {x,y,focus,car,w,mode}=state,driving=mode==='ride'&&car
    const px=driving?car.x:x,py=driving?car.y:y
    const raining=/雨|雪|冰雹|沙尘/.test(w?.type||'')
    for(const a of actors){
      const {p,n,s,street}=a,g=p.group,active=focus===p.id
      if(p.riding)continue
      if(a.pool&&!active&&mode!=='map')placeLocal(a,px,py)
      const trail=a.trail
      const distance=hypot(p.x-px,p.y-py)
      g.visible=mode!=='map'&&(active||distance<52)
      if(!g.visible)continue
      const T0=time+a.offset
      let goal=active?atan2(x-p.x,p.y-y):a.rest
      let speed=0
      const dx=car?p.x-car.x:99,dy=car?p.y-car.y:99
      const radius=hypot(dx,dy),avoid=radius<2.26
      if(avoid){
        // Yield sideways, even when the trike is reversing from a stop.
        let ax=dx/(radius||1),ay=dy/(radius||1)
        if(street){ax=0;ay=a.sign}
        else if(radius<.01){ax=cos(car.yaw||0);ay=sin(car.yaw||0)}
        const step=min(2.30-radius,dt*1.78)
        // Follow the open strip between the steps, kitchen and flower beds
        // when the trike backs a resident against an edge of the courtyard.
        if(p.area==='home'&&trail[0]!==trail[2]){
          const west=n===0?4.25:9.55,east=n===0?8.78:13.62
          const clear=(u,v)=>u>=west&&u<=east&&v>=-4.36&&v<=-1.89
          if(!clear(p.x+ax*step,p.y+ay*step)){
            const side=dx<0?-1:1
            const options=[[side,0],[-side,0],[0,dy<0?-1:1],[0,dy<0?1:-1]]
            const turn=options.find(([u,v])=>dx*u+dy*v>=0&&clear(p.x+u*step,p.y+v*step))
            ;[ax,ay]=turn||[0,0]
          }
        }
        p.x+=ax*step;p.y+=ay*step
        if(ax||ay){speed=1.4;goal=atan2(ax,-ay)}
      }else if(!active){
        const near=!driving&&distance<2.34
        if(near)goal=atan2(px-p.x,p.y-py)
        else if(a.pause>0)a.pause-=dt
        else{
          const tx=a.reverse?trail[0]:trail[2]
          const ty=street?shoulder(tx,a.sign):a.reverse?trail[1]:trail[3]
          const rx=tx-p.x,ry=ty-p.y,left=hypot(rx,ry)
          if(left<.034){
            a.reverse=!a.reverse
            a.pause=street?2+n*.37:6.8+2.27*(n%4)+3*cos(T0)
          }else{
            goal=atan2(rx,-ry)
            const turn=clamp(1-abs(wrap(goal-p.yaw))*.86)
            const gait=(street?1.07:s.age>62?.48:.72)*(raining?1.15:1)
            const step=min(left,dt*gait*turn)
            p.x+=step*rx/left
            p.y=street?shoulder(p.x,a.sign):p.y+step*ry/left
            speed=step/max(.00001,dt)
          }
        }
      }
      const facing=wrap(goal-p.yaw)
      p.yaw=wrap(p.yaw+clamp(facing,-dt*3.42,dt*3.42))
      p.z=height(p.x,p.y)
      a.walk+=(speed-a.walk)*(1-exp(-10*dt))
      a.talk+=((active?1:0)-a.talk)*(1-exp(-6.1*dt))
      g.rotation.y=p.yaw
      g.position.set(p.x,p.z+.004,-p.y)
      const close=active||distance<(driving?4.6:a.full?.rig.visible?9.1:7.8)
      a.low.visible=!close
      if(!close){
        if(a.full)a.full.rig.visible=false
        a.low.position.y=-.019*a.walk*abs(sin(T0*6))
        a.low.rotation.z=.017*a.walk*sin(T0*5)
        continue
      }
      const f=a.full||(a.full=assemble(p,s,n))
      f.rig.visible=true
      const gesture=f.pose(T0,dt,a.walk/s.h,'',0,'',{
        w,cal:state.cal,hour:state.hour,near:!driving&&distance<2.34,
        busy:active||avoid||abs(facing)>.36||a.talk>.15
      })
      const talk=a.talk,listen=clamp(1-a.walk*1.7)*(1-gesture)
      const conversing=talk*clamp(.53+.88*sin(T0*2.15))
      const reach=listen*(.107+.11*sin(T0*.9)+.52*conversing)
      const stoop=clamp((s.age-49)/20)*.085+(raining?.046:0)
      f.chest.rotation.x+=stoop
      f.head.rotation.y+=clamp(wrap(goal-p.yaw),-.51,.51)*.74
      f.head.rotation.x+=-.55*stoop+.053*talk*sin(T0*4.95)+.025*listen*cos(T0*1.19)
      f.arm.rotation.x-=reach*.46
      f.arm.rotation.y-=reach*.3
      f.elbow.rotation.x-=reach*1.43+listen*(n%3)*.19
      f.other.rotation.x-=listen*(.12+.10*(n%4))
      f.hand.rotation.z-=reach*.73
      if(f.face.morphTargetInfluences){
        const q=(T0+1.8)%(3.25+(n%5)*.39)
        f.face.morphTargetInfluences[0]=clamp(1-abs(q-.17)/.118)
        f.face.morphTargetInfluences[1]=clamp(.08+.066*(n%4)+talk*.29+.13*conversing*sin(9.2*T0))
      }
    }
  }
  const family=(group,style,id)=>assemble({id:'house-'+id,group},style,id+27)
  return {people,tick,seat,drop,family}
}
