// The harvesting interaction lives directly in the valley scene. A node's
// local X follows the row, Z points to its right, and Y is height above soil.
function createGlean(T,scene,ground){
  const {PI,cos,sin,sqrt,abs,max,min,floor,hypot,atan2}=Math,tau=2*PI
  const clamp=t=>max(0,min(1,t)),V=(x,y,z)=>new T.Vector3(x,y,z)
  const root=new T.Group();root.name='Fieldwork';scene.add(root)
  const plant=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide})
  const cut=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  // The loess grain is anchored in world space, so it does not shimmer as
  // the player crosses from a close-up to the ordinary walking camera.
  cut.customProgramCacheKey=()=>'dry-loess-glean'
  cut.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 scarPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nscarPoint=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader='varying vec3 scarPoint;\nfloat clodNoise(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvClod=scarPoint.xz+vec2(.45,.18)*scarPoint.y;
      float fineGrain=clodNoise(floor(uvClod*164.))-.5;
      float broadGrain=clodNoise(floor(uvClod*49.))-.5;
      diffuseColor.rgb*=1.+(1.-smoothstep(.003,.019,length(fwidth(uvClod))))*(.36*fineGrain+.23*broadGrain);
    `)
  }
  const steel=new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.43,side:T.DoubleSide})
  const tints=new Map()
  const soil=[0x543222,0x6d4227,0x80492c,0x98643c,0x92613a,0x684432]
  const straw=[0xc79c4c,0xd3ab63,0xd9b362,0xbd9653,0x8b893b,0xdfbe73]
  const id=n=>n.source+'|'+n.crop+'|'+n.id
  let seed=483298
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const range=(a,b)=>a+(b-a)*rnd(),pick=list=>list[floor(rnd()*list.length)]
  const at=(n,l=0,w=0,h=0)=>{
    const x=n.x+l*n.u+w*n.v,y=n.y+l*n.v-w*n.u
    return {x,y,z:ground(x,y)+h}
  }
  const near=n=>n.source==='home'
  const tuber=(n,i)=>max(.036,min(.15,(Number(n.sizes?.[i])||[12,17,9][i])*.011))
  function points(n){
    if(n.crop==='corn')return [at(n,.047,.19,.101)]
    const spacing=near(n)?.377:.53
    return [0,1,2].map(i=>at(n,(i-1)*spacing,i===1?.224:.028,tuber(n,i)*.704+(i===1?.086:.058)))
  }
  const grip=n=>n.crop==='corn'?at(n,.036,.286,1.18):at(n,.144,.146,.355)
  function batch(){
    const p=[],rgb=[],ix=[]
    function pt(x,y,z,hex,light=1){
      let c=tints.get(hex);if(!c)tints.set(hex,c=new T.Color(hex))
      p.push(x,y,z);rgb.push(c.r*light,c.g*light,c.b*light);return p.length/3-1
    }
    function quad(a,b,c,d){ix.push(a,b,c,a,c,d)}
    function ball(x,y,z,w,h,d,t,n=7,rough=.025){
      const r=max(3,Math.round(n*.65))
      for(let i=0;i<=r;i++){
        const a=PI*i/r
        for(let j=0;j<n;j++){
          const b=tau*j/n,s=sin(a)*range(1-rough,1+rough)
          const k=pt(x+w*s*cos(b),y+h*cos(a),z+d*s*sin(b),t,(.91+.21*cos(a))*range(1-rough,1+rough))
          if(i){const l=j?k-1:k+n-1;quad(l-n,k-n,k,l)}
        }
      }
    }
    function stem(x,y,z,X,Y,Z,a,b,t,n=6){
      const h=V(X-x,Y-y,Z-z).normalize(),u=V().crossVectors(h,abs(h.z)>.962?V(0,1,0):V(0,0,1)).normalize()
      const v=V().crossVectors(h,u)
      for(let i=0;i<n;i++){
        const A=tau*i/n,dx=u.x*cos(A)+v.x*sin(A),dy=u.y*cos(A)+v.y*sin(A),dz=u.z*cos(A)+v.z*sin(A)
        const k=pt(x+dx*a,y+dy*a,z+dz*a,t,.8)
        pt(X+dx*b,Y+dy*b,Z+dz*b,t,1.18)
        const l=i?k-2:k+2*n-2;quad(l,k,k+1,l+1)
      }
    }
    function blade(x,y,z,angle,len,width,rise,sag,hex,steps=6){
      const curve=range(-.32,.32)
      for(let j=0;j<=steps;j++){
        const t=j/steps,d=len*t,w=width*(.015+sin(PI*t)**.64),a=angle+curve*t
        for(let i=-1;i<=1;i++){
          const h=y+t*(rise-sag*t)+(!i?.32*w:.14*i*w*sin(6*t))
          const k=pt(x+cos(a)*d-sin(a)*w*i,h,z+sin(a)*d+cos(a)*w*i,hex,(.67+.51*t)*(i?1:1.28))
          if(j&&i!==-1)quad(k-4,k-1,k,k-3)
        }
      }
    }
    function geometry(){
      const g=new T.BufferGeometry()
      for(const [attr,a] of [['position',p],['color',rgb]])g.setAttribute(attr,new T.Float32BufferAttribute(a,3))
      g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere()
      return g
    }
    return {pt,quad,ball,stem,blade,geometry}
  }
  function mesh(g,parent,mat=plant){
    const obj=new T.Mesh(g,mat);obj.castShadow=obj.receiveShadow=true;parent.add(obj);return obj
  }
  // A cob has offset, tapered rows of kernels, split husk leaves, and silk.
  function makeEar(detail){
    const b=batch(),rows=detail?19:8,cols=detail?13:7
    b.stem(0,.021,0,0,.409,0,.065,.038,0xd28b13,14)
    b.ball(0,.019,0,.056,.031,.052,0xd3aa57,10)
    b.ball(0,.399,0,.042,.035,.042,0xebae38,10)
    for(let i=0;i<rows;i++){
      const t=i/(rows-1),r=.063+.007*sin(t*PI)-.021*t**5
      for(let j=0;j<cols;j++){
        const a=j*tau/cols+i*.011,x=r*sin(a),z=r*cos(a)
        const tone=pick([0xffc630,0xe89d17,0xffcf43,0xffdd60,0xf7ab1f])
        b.ball(x,.05+.346*t+.002*sin(a),z,r*(detail?.26:.48),detail?.0123:.028,r*(detail?.26:.48),tone,detail?6:4)
      }
    }
    for(let i=0;i<9;i++){
      const a=i*tau/9
      b.blade(0,0,0,a,.101,.051,.463,.292+.147*abs(sin(a)),pick([0xabb14d,0xe4bf64,0xf3d384,0xab8935]),detail?11:4)
    }
    for(let i=0;i<(detail?31:7);i++){
      const a=i*2.398,r=range(.026,.054),y=range(.454,.507)
      const x=cos(a)*r,z=sin(a)*r,c=pick([0x6f351b,0x9d5421,0xb56321,0x773819])
      b.stem(x*.42,.404,z*.42,x,y,z,.0036,.0024,c,4)
      if(detail)b.stem(x,y,z,x*1.46+.012,y+range(-.025,.035),z*1.66,.0024,.0007,c,3)
    }
    return b.geometry()
  }
  function makePotato(i){
    const b=batch(),skin=[0xe0a355,0xdca95c,0xe7bf78][i]
    // Uneven golden skin, inset dark eyes with a lighter lip, adhered soil.
    const w=1,h=.715,d=.787,rows=14,cols=22
    const form=(s,a)=>{
      const bend=.038*sin(3*a+.37*i)*sin(4*s)+.045*cos(4*a+.5*i)*sin(3*s)+.031*sin(6*s)
      const r=sin(s)*(1+bend)
      return [w*r*cos(a),h*cos(s)+.059*cos(a)*r,d*r*sin(a)]
    }
    for(let j=0;j<=rows;j++)for(let k=0;k<cols;k++){
      const s=PI*j/rows,xyz=form(s,k*tau/cols)
      const idx=b.pt(...xyz,skin,(.88+.285*cos(s))*range(.91,1.06))
      if(j){const l=k?idx-1:idx+cols-1;b.quad(l-cols,idx-cols,idx,l)}
    }
    for(let j=0;j<73;j++){
      const a=tau*rnd(),s=range(.19,2.96),[x,y,z]=form(s,a),r=j<10?.041:range(.009,.022)
      if(j<10)b.ball(x*.995,y*.996,z*.995,.081,.054,.056,0xbf893e,6)
      b.ball(x*1.015,y*1.014,z*1.015,r*1.22,r,r,pick([0x7f5025,0x976532,0xac6e38]),4,.13)
    }
    for(let j=0;j<19;j++){
      const [x,y,z]=form(range(1.64,2.47),range(0,tau))
      b.ball(x,y,z,.083,.07,.051,pick(soil),5,.37)
    }
    return b.geometry()
  }
  const corn=new T.Group(),spade=new T.Group(),pivot=new T.Group()
  root.add(corn,spade);corn.add(pivot);corn.visible=spade.visible=false
  const ear=makeEar(true),coarseEar=makeEar(false),potatoes=[0,1,2].map(makePotato)
  mesh(ear,pivot);pivot.scale.set(1.35,1.15,1.35)
  {
    const b=batch()
    b.stem(0,.004,0,.012,1.925,-.027,.031,.014,0xa5a045,9)
    for(let i=0;i<11;i++){
      const t=i/11,h=.174+1.61*t
      b.ball(.009*t,h,-.027*t,.035-.013*t,.021,.035-.013*t,0x928233)
      // The leaves around the ear sweep away from the interaction.
      b.blade(0,h,-.025*t,i*PI-.23+sin(i*1.13)*.21,.573-.18*t,.07-.018*t,.55+.21*t,.733-.13*t,pick(straw),11)
    }
    for(let i=0;i<13;i++){
      const a=i*2.4,r=range(.012,.165)
      b.stem(.012,1.872,-.027,r*cos(a),range(1.97,2.232),r*sin(a)-.027,.007,.001,0xb68a42,5)
    }
    b.stem(0,.825,0,.022,.912,.157,.028,.036,0x9e8132)
    for(const s of [-1,1])b.blade(.021,.865,.1,s>0?.282:2.87,.185,.042,.48,.31,0x968c39,10)
    mesh(b.geometry(),corn)
  }
  {
    const b=batch(),c=batch()
    // Shallow dished steel blade with two folded shoulders and a bright bevel.
    for(let i=0;i<=8;i++)for(let j=0;j<=10;j++){
      const h=i/8,s=(j-5)/5
      const k=b.pt(s*(.126-.018*h),.279*h+(1-h)*.087*s*s,.042*s*s-.017*h*h,
        i===0?0xd7dee1:j===0||j===10?0x889397:0x69747b,.82+.2*cos(s*4))
      if(i&&j)b.quad(k-12,k-1,k,k-11)
    }
    b.stem(0,.112,.007,0,.342,-.019,.012,.032,0x6a7270,10)
    b.stem(0,.342,-.019,0,.412,-.023,.032,.031,0x7b8486,12)
    b.ball(0,.371,.011,.006,.006,.005,0xe0d8c9)
    for(const side of [-1,1]){
      b.stem(side*.113,.272,.015,side*.025,.272,-.018,.01,.013,0x4f5453)
      b.stem(0,1.133,-.023,side*.083,1.255,-.023,.019,.014,0x404540)
    }
    c.stem(0,.409,-.023,0,1.148,-.023,.026,.022,0xad7138,13)
    c.stem(-.091,1.255,-.023,.091,1.255,-.023,.023,.023,0xb67941,10)
    for(const side of [-1,1])c.ball(side*.089,1.255,-.023,.008,.023,.023,0x895428,10)
    for(let i=0;i<6;i++)c.stem(.025*cos(tau*i/6),.411,-.023+.025*sin(tau*i/6),.022*cos(tau*i/6),1.137,-.023+.022*sin(tau*i/6),.0014,.001,0x805027,3)
    mesh(b.geometry(),spade,steel);mesh(c.geometry(),spade)
  }
  const mound=batch()
  for(let i=0;i<23;i++){
    const a=rnd()*tau,r=rnd()*.125,size=(.165-r)*.479
    mound.ball(r*cos(a),.135+.084*rnd(),r*sin(a)-.094,size,size*.9,size,pick(soil),5,.36)
  }
  for(let i=0;i<8;i++){
    const x=range(-.093,.093),z=range(-.17,-.058)
    mound.stem(x,.16,z,x*1.39,.22,z*1.46,.004,.001,0xc4964b,4)
  }
  const heave=mesh(mound.geometry(),spade,cut)
  let focusNode=null,progress=0,clock=0,origin
  function focus(n,p=0){
    corn.visible=n?.crop==='corn';spade.visible=n?.crop==='potato'
    if(!n){focusNode=origin=null;progress=0;return}
    if(!focusNode||id(focusNode)!==id(n)){
      const group=corn.visible?corn:spade
      origin=at(n);group.rotation.y=atan2(n.v,n.u)
      group.position.set(n.x,origin.z,-n.y)
    }
    focusNode=n;progress=clamp(p)
    if(progress>.04){lastFocus=id(n);lastTouched=clock}
    if(corn.visible){
      pivot.position.set(.022,.91-.053*p,.15+.064*p)
      pivot.rotation.set(.472+p*(1.24+.33*p),.088*sin(PI*p),-.082+.23*sin(PI*p))
      corn.rotation.z=-.045*sin(PI*p)
    }else{
      const lift=clamp((p-.24)/.76),press=sin(min(1,p/.44)*PI*.5)
      spade.position.set(n.x+.066*n.u+.135*n.v,origin.z+.083-.181*press+.33*lift*lift,-n.y-.066*n.v+.135*n.u)
      spade.rotation.order='YXZ'
      spade.rotation.set(.22+.51*lift,atan2(n.v,n.u),-.566+.405*press-.348*lift)
      heave.visible=p>.28;heave.scale.setScalar(.35+.65*lift)
    }
  }
  // A small local height grid lets soil, roots and dry leaves follow a sloping
  // terrace without a terrain query for each vertex. Keep the old plot surface
  // intact, darkening the bottom of each hole and raising its broken lip.
  function scar(b,n,detail){
    const maize=n.crop==='corn',half=near(n)?.635:1.097
    seed=(Math.round(n.x*4312)^Math.imul(81233,Math.round(n.y*415)))>>>0
    const samples=detail?6:2,f=[]
    for(let i=0;i<=samples;i++){
      const a=half*(2*i/samples-1)
      f.push([at(n,a,-.33).z,at(n,a,0).z,at(n,a,.33).z])
    }
    function pos(l,h,w){
      const a=clamp((l/half+1)*.5)*samples,i=min(samples-1,floor(a)),k=w>=0?2:0,t=abs(w)/.33
      const g=f[i][1]+t*(f[i][k]-f[i][1]),G=f[i+1][1]+t*(f[i+1][k]-f[i+1][1])
      return [n.x+l*n.u+w*n.v,h+g+(G-g)*(a-i),-n.y-l*n.v+w*n.u]
    }
    const stem=(a,h,w,A,H,W,r,s,c,N=4)=>b.stem(...pos(a,h,w),...pos(A,H,W),r,s,c,N)
    const count=near(n)?3:5
    const holes=maize?0:near(n)?2:3
    const cols=maize?2:detail?10:4,rows=detail?(maize?7:holes*8):4
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const t=i/rows,edge=abs(j/cols*2-1),l=(t*2-1)*half
      const w=(j/cols*2-1)*(maize?.135:.301)*range(.926,1.11)
      const a=abs(cos(holes*t*PI)),rim=sin(edge*PI*.848)
      let h=maize?.018:.025+.082*rim**3+.049*a**5
      if(edge===1)h=-.013
      else h+=range(-.009,.013)*(1+rim*.66)
      const light=maize?.851:.40+.46*rim+.24*a
      const k=b.pt(...pos(l,h,w),maize?0x986841:pick(soil),light)
      if(i&&j)b.quad(k-cols-2,k-1,k,k-cols-1)
    }
    if(maize){
      for(let i=0;i<count;i++){
        const a=half*((i+.52)*2/count-1)+range(-.036,.036),w=range(-.041,.041)
        const H=range(.118,.303),A=a+range(-.067,.067),W=w+range(-.065,.065)
        stem(a,-.044,w,A,H,W,.029,.021,pick(straw),detail?6:4)
        if(!detail)continue
        // Hollow torn pith, splayed husk fibres and brace roots.
        b.ball(...pos(A,H,W),.021,.008,.021,0xecdca1,6)
        for(let j=0;j<3;j++){
          const r=range(-.032,.032),t=range(-.023,.023)
          stem(A+.48*r,H-.03,W+t*.56,A+r,H+range(.011,.081),W+t,.009,.001,pick(straw),3)
          stem(a,.077,w,a+3*r,.008,w+3*t,.007,.002,0x92612e,3)
          const leaf=pos(a,.053,w)
          b.blade(...leaf,atan2(-n.v,n.u)+(j%2?PI:0)+range(-.71,.71),range(.143,.33),.036,.184,.201,pick(straw),5)
        }
      }
      if(detail){
        const a=half*-.52
        stem(a,.034,-.15,a+.6,.057,-.124,.022,.014,0xcfac5f,6)
        stem(a+.59,.056,-.124,a+.68,.046,-.05,.013,.004,0xe6c478)
      }
    }else if(detail){
      for(let i=0;i<holes*12;i++){
        const a=range(-half,half),w=(i%2?1:-1)*range(.134,.331),r=range(.018,.063)
        b.ball(...pos(a,.065+range(-.026,.032),w),r*1.22,r,r*.91,pick(soil),5,.33)
      }
      for(let j=0;j<holes;j++){
        const a=half*((j+.5)*2/holes-1)
        for(let k=0;k<5;k++){
          const l=a+range(-.192,.175),w=range(-.269,-.161)
          stem(a,.054,-.112,l,.132,w,.007,.0014,pick([0x7b6c37,0xb39452,0x7d5029]),4)
          if(k<3)b.blade(...pos(l,.119,w),rnd()*tau,.093,.031,.051,.076,pick([0x8e7e3e,0x625e21,0xb48e3c]),4)
        }
      }
    }
  }
  const marks=new Map(),cells=new Map(),bursts=[],lifts=[]
  let px=Infinity,py=Infinity,lastFocus='',lastTouched=-1,dirty=true
  // Harvested food is instanced: a battered cob or a speckled tuber costs
  // one draw per variety even with many rows lying on the ground.
  const plain=batch()
  plain.ball(0,0,0,1,.73,.786,0xd7a25a,8,.07)
  const types=[ear,coarseEar,...potatoes,plain.geometry()],instances=[],capacity=48
  function reserve(i,size){
    const old=instances[i]
    if(old&&old.instanceMatrix.count>=size)return old
    const m=new T.InstancedMesh(types[i],plant,max(capacity,size*2))
    m.count=0;m.castShadow=m.receiveShadow=true;m.frustumCulled=false
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.name=i<2?'Corn cob':'Dug potatoes'
    if(old){old.removeFromParent();old.dispose()}
    root.add(m);instances[i]=m
    return m
  }
  let total=0
  function sync(nodes){
    const keep=new Set()
    for(const n of nodes){
      if((n.crop!=='corn'&&n.crop!=='potato')||n.mask<0)continue
      const k=id(n),prev=marks.get(k),mask=n.mask|0
      keep.add(k)
      if(prev&&prev.mask===mask)continue
      if(prev){
        for(let j=0;j<prev.items.length;j++)if((mask&~prev.mask)&(1<<j)){
          const p=prev.items[j]
          if(hypot(p.x-px,p.y-py)<8)lifts.push({mark:prev,j,start:clock})
        }
        prev.mask=mask;continue
      }
      const key=floor(n.x/5)+','+floor(n.y/5)
      let cell=cells.get(key)
      if(!cell){
        cell={x:floor(n.x/5)*5+2.5,y:floor(n.y/5)*5+2.5,nodes:new Set(),mesh:null,detail:0}
        cells.set(key,cell)
      }
      const fresh=focusNode&&k===id(focusNode)||lastFocus===k&&clock-lastTouched<.32
      const mark={k,n:{...n},mask,items:points(n),birth:fresh?clock:-99,cell}
      if(fresh)bursts.push(mark)
      cell.nodes.add(mark);cell.detail=-1;marks.set(k,mark)
    }
    for(const [k,m] of marks)if(!keep.has(k)){
      marks.delete(k);m.cell.nodes.delete(m);m.cell.detail=-1
    }
    for(const [k,c] of cells)if(!c.nodes.size){
      if(c.mesh){c.mesh.removeFromParent();c.mesh.geometry.dispose()}
      cells.delete(k)
    }
    total=marks.size;dirty=true
    if(!total){bursts.length=lifts.length=0;for(const o of instances)if(o)o.visible=false}
  }
  const transform=new T.Object3D()
  function instance(i,x,z,y,a,b,c,size){
    const m=instances[i]
    transform.position.set(x,z,-y);transform.rotation.set(a,b,c,'YXZ')
    transform.scale.setScalar(size);transform.updateMatrix();m.setMatrixAt(m.count++,transform.matrix)
  }
  function drawItem(m,i,lift=0){
    const p=m.items[i],{n}=m,corn=n.crop==='corn'
    const t=clamp((clock-m.birth)/.44),fall=t*t
    let x=p.x,y=p.y,z=p.z,angle=atan2(n.v,n.u)
    const d=hypot(px-x,py-y)
    if(d>17)return
    if(t<1){
      const q=at(n,0,.218,corn?.80:.06)
      x=q.x+(x-q.x)*t;y=q.y+(y-q.y)*t
      z=q.z+(z-q.z)*fall+sin(t*PI)*(corn?.049:.291+i*.037)
    }
    if(lift>0){
      x+=(px-x)*.23*lift;y+=(py-y)*.23*lift;z+=.79*lift
    }
    const scale=1-.91*lift
    if(corn){
      const a=angle+.11
      const slope=(ground(p.x+n.u*.18,p.y+n.v*.18)-ground(p.x-n.u*.18,p.y-n.v*.18))/.36
      const pitch=-PI*.5+Math.atan(slope)
      instance(d<3.7?0:1,x-.199*cos(a)*t,z-.199*sin(pitch+PI*.5)*t,y-.199*sin(a)*t,1.43*(1-t),a,pitch*t,.933*scale)
    }else{
      instance(d<4.1?i+2:5,x,z,y,.43*(1-t),angle+sin(i*4)*.46,(1-t)*1.16-.113+i*.089,tuber(n,i)*scale)
    }
  }
  function tick(dt,x,y){
    clock+=max(0,min(.1,dt||0))
    if(focusNode&&progress>.04){lastFocus=id(focusNode);lastTouched=clock}
    const moved=hypot(px-x,py-y)>.329
    if(!dirty&&!moved&&!bursts.length&&!lifts.length)return
    px=x;py=y;dirty=false
    if(!total)return
    for(let i=0;i<types.length;i++)reserve(i,(i===5?3:1)*total+lifts.length+1).count=0
    for(const c of cells.values()){
      const d=hypot(c.x-x,c.y-y)
      const detail=d<(c.detail===2?8.6:7.25)?2:d<39?1:0
      if(detail!==c.detail){
        if(c.mesh){c.mesh.removeFromParent();c.mesh.geometry.dispose();c.mesh=null}
        c.detail=detail
        if(detail){
          const b=batch()
          for(const {n} of c.nodes)scar(b,n,detail===2)
          c.mesh=mesh(b.geometry(),root,cut);c.mesh.name='Harvested rows'
          c.mesh.castShadow=detail===2
        }
      }
      if(d>21)continue
      for(const m of c.nodes)for(let i=0;i<m.items.length;i++)if(!(m.mask&(1<<i)))drawItem(m,i)
    }
    for(let i=lifts.length-1;i>=0;i--){
      const l=lifts[i],a=(clock-l.start)/.245
      if(a>=1)lifts.splice(i,1);else drawItem(l.mark,l.j,a)
    }
    for(let i=bursts.length-1;i>=0;i--)if(clock-bursts[i].birth>=.44)bursts.splice(i,1)
    for(const m of instances){
      m.visible=m.count>0
      if(m.visible)m.instanceMatrix.needsUpdate=true
    }
  }
  return {focus,sync,tick,points,grip}
}

