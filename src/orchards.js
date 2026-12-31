/* Local planting plan in east / north metres. The orchard outlines guide
   stand placement. Individual trunks, species and canopy sizes are inferred. */
function createOrchards(THREE,scene,ground,valley,transit,settlements){
  const T=THREE,V=T.Vector3,{sin,cos,max,min,abs,hypot,floor,PI}=Math
  let seed=4782931
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const smooth=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
  const group=new T.Group();group.name='Farm trees and orchards';group.userData.weather=false;scene.add(group)
  const texN=384,texW=texN*5,data=new Uint8Array(texW*texN*4)
  // Draw pointed serrated leaves and five-petalled flowers. Red stores luminance,
  // green selects the heart of a flower, blue the grass flower heads.
  function oval(slot,x,y,w,h,a,l,g=0,b=0){
    const scale=texN/128
    x*=scale;y*=scale;w*=scale;h*=scale
    const r=max(w,h),u=cos(a),v=sin(a),leaf=slot===0||slot>2
    const flicker=sin(x*.37+y*.17)
    for(let j=max(0,floor(y-r));j<=min(texN-1,y+r);j++){
      for(let i=max(0,floor(x-r));i<=min(texN-1,x+r);i++){
        const dx=i-x,dy=j-y,s=(dx*u+dy*v)/w,t=(dy*u-dx*v)/h
        const k=4*(slot*texN+j*texW+i)
        let lum=l
        if(leaf){
          if(abs(s)>1)continue
          const fold=t+.127*(1-s*s)*flicker,dist=abs(fold)
          const rim=(1-abs(s)**1.72)*(.785+.082*cos(s*39))
          if(dist>rim)continue
          const vein=max(0,1-11*abs(abs(s-dist*.364)*4.8-Math.round(abs(s-dist*.364)*4.8)))
          const face=fold>0?1.08:.86
          lum*=face*(.83+.18*s+.24*dist+.42*max(0,1-dist*14)+.24*vein)
          b=128+83*flicker
        }else{
          if(s*s+t*t>1)continue
          lum*=1+.216*t-.124*s*s
        }
        data[k]=min(255,lum);data[k+1]=g;data[k+2]=b;data[k+3]=255
      }
    }
  }
  function flower(slot,x,y,r,b=0){
    const a=rand()*PI,l=157+rand()*74
    for(let j=0;j<5;j++){
      const t=a+2*PI*j/5
      oval(slot,x+.60*r*cos(t),y+.60*r*sin(t),.64*r,.51*r,t,l,0,b)
    }
    oval(slot,x,y,.198*r,.198*r,0,221,255,b)
  }
  function twig(slot,x,y,u,v){
    const steps=Math.ceil(hypot(x-u,y-v)*texN/128)
    for(let i=0;i<steps;i++){
      const a=floor((x+(u-x)*i/steps)*texN/128),b=floor((y+(v-y)*i/steps)*texN/128)
      if(a<0||b<0||a>=texN||b>=texN)continue
      for(let j=0;j<2&&a+j<texN;j++){
        const k=4*(slot*texN+b*texW+a+j)
        if(data[k+3])continue
        data[k]=91;data[k+2]=218;data[k+3]=232
      }
    }
  }
  for(let j=0;j<22;j++){
    const a=j*2.40,h=24+rand()*33
    let u=64,v=64
    for(let i=0;i<8;i++){
      const t=i/8,r=h*(.086+t*.96)
      const x=64+r*cos(a)+rand()*13-6,y=64+r*sin(a)+rand()*13-6
      twig(0,u,v,x,y);u=x;v=y
      oval(0,x,y,3.7+rand()*2.75,1.92+rand()*1.45,a+(i%2?1:-1)*.82,124+rand()*128)
      if(i%2===0)flower(1,x,y,1.89+rand()*2.15)
    }
  }
  for(let i=0;i<31;i++){
    const a=(rand()-.5)*1.22,h=40+rand()*70,x=37+rand()*56
    oval(2,x+.45*h*sin(a),.44*h*cos(a),.59*h,1.2+rand()*1.6,PI/2-a,100+rand()*135)
    if(i%5===0)flower(2,x+h*sin(a),h*cos(a),3+rand()*3,255)
  }
  // The fourth tile has long, narrow blades carried on hanging shoots.
  for(let j=0;j<16;j++){
    const x0=15+rand()*97,d=rand()*24-12
    let u=64,v=105
    for(let i=0;i<11;i++){
      const y=113-i*9-rand()*7,x=x0+d*(1-y/120)+2*sin(j*2+i*.59)
      twig(3,u,v,x,y);u=x;v=y
      const l=4.2+rand()*5.18,w=1.08+rand()*1.12,a=-PI*.5+(i%2?1:-1)*(.27+rand()*.72)
      oval(3,x+l*cos(a)*.83,y+l*sin(a)*.83,l,w,a,101+rand()*145)
    }
  }
  // An airy fan of alternating leaves, with open seams between the twigs.
  // Fruit itself is attached to the bearing wood in forage.js.
  {
    const saved=seed
    for(let j=0;j<14;j++){
      const a=j*2.4+.21*rand(),length=26+31*rand(),curve=rand()-.5
      let u=64,v=64
      for(let i=0;i<10;i++){
        const r=(i+1)*length*.1,t=a+curve*r*.031,f=t+(i%2?1:-1)*(.64+rand()*.76)
        const x=64+r*cos(t),y=64+r*sin(t)
        twig(4,u,v,x,y);u=x;v=y
        oval(4,x+4*cos(f),y+4*sin(f),4.7+rand()*2.8,2.23+rand()*1.04,f,129+i*6+rand()*70)
      }
    }
    seed=saved
  }
  const tex=new T.DataTexture(data,texW,texN,T.RGBAFormat)
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.anisotropy=2;tex.needsUpdate=true
  const shift={value:new T.Vector4()},climate={value:new T.Vector4()},growth={value:new T.Vector4()}
  const uniforms={orchardShift:shift,orchardClimate:climate,orchardState:growth}
  const pre='uniform vec4 orchardShift, orchardClimate, orchardState;\n'
  const limbShader=pre+`attribute vec4 rootStem;
    vec3 swayFork(vec3 p){
      if(rootStem.w<.01)return p;
      float level=clamp((p.y-rootStem.y)/rootStem.w,0.,1.);
      vec2 arm=p.xz-rootStem.xz;
      float tip=smoothstep(.035,.33,length(arm)/rootStem.w)*level;
      float load=tip*orchardClimate.z;
      float gust=sin(orchardClimate.x*1.76+rootStem.x*.073+rootStem.z*.2);
      p.xz+=arm*load*.067+vec2(1.,.37)*level*level*gust*orchardClimate.y*.009*rootStem.w;
      p.y-=rootStem.w*.103*load;
      return p;
    }
  `
  // Use the exact same gust and load as the branch for each fruit and
  // its stalk. Apply one translation to both, preserving their shape.
  function attachFruit(material){
    const hook=material.onBeforeCompile
    material.onBeforeCompile=function(s,renderer){
      hook.call(this,s,renderer)
      Object.assign(s.uniforms,uniforms)
      s.vertexShader=limbShader+'attribute vec3 bearingPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
        vec3 offset=swayFork(bearingPoint)-bearingPoint;
        transformed+=offset/vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
        #include <project_vertex>`)
    }
  }
  // Continuous wood grain in each tree's local frame. Broken, tapering
  // furrows give the bole roughness without a seam at every branch joint.
  const grain=document.createElement('canvas');grain.width=grain.height=256
  const gc=grain.getContext('2d')
  gc.fillStyle='#aeaeae';gc.fillRect(0,0,256,256);gc.lineCap='round'
  for(let i=0;i<870;i++){
    const x=(i*43.7)%256,y=(i*81.21)%256,len=5+53*(.5+.5*sin(i*3.23))
    for(const b of [y,y-256]){
      gc.beginPath();gc.moveTo(x,b)
      gc.bezierCurveTo(x+6*sin(i),b+len*.21,x+4*cos(i*.41),b+len*.76,x+3*sin(i*2.31),b+len)
      gc.strokeStyle=i%3?'rgba(53,53,53,.52)':'rgba(252,252,252,.8)'
      gc.lineWidth=.5+1.47*(1+sin(i*2.4));gc.stroke()
    }
  }
  // Bark fissures consist of an irregular dark channel, a sunward lip and
  // short flakes bridging adjacent ridges. The texture stays world-scaled.
  let fissureSeed=84858
  function gn(){return (fissureSeed=fissureSeed*16807%2147483647)/2147483647}
  for(let i=0;i<2010;i++){
    const x=gn()*256,y=gn()*256,L=4+gn()**2*68,w=.44+gn()**3*3.21,a=6*gn()
    const path=[]
    for(let j=0;j<9;j++)path.push([x+1.7*sin(j*.94+a)+gn()*2,y+j*L/8])
    for(const h of [0,-256])for(let j=0;j<2;j++){
      gc.lineWidth=w*(j?.76:1.29);gc.strokeStyle=j?'rgba(26,26,26,.51)':'rgba(236,236,236,.43)'
      gc.beginPath()
      for(const [i,k] of path)gc.lineTo(i+j*w*.73,k+h)
      gc.stroke()
    }
  }
  const image=gc.getImageData(0,0,256,256),pixels=image.data
  for(let i=0;i<pixels.length;i+=4){
    pixels[i]=pixels[i]*(.76+gn()*.46)
    pixels[i+1]=132+max(-110,min(110,1.09*(pixels[i]-pixels[(i+4)%pixels.length])))
  }
  gc.putImageData(image,0,0)
  const grainMap=new T.CanvasTexture(grain)
  grainMap.wrapS=grainMap.wrapT=T.RepeatWrapping
  grainMap.anisotropy=2
  const wood=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  wood.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms)
    s.uniforms.furrows={value:grainMap}
    s.vertexShader='varying vec3 barkPos;\n'+limbShader+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=swayFork(position);barkPos=vec3(uv.x,position.y-rootStem.y,uv.y);')
      .replace('#include <color_vertex>',`
      #include <color_vertex>
      vColor.rgb*=1.0-orchardClimate.w*.28;
      vColor.rgb=mix(vColor.rgb,vec3(.82,.85,.88),smoothstep(.21,.76,normal.y)*orchardClimate.z);`)
    s.fragmentShader='varying vec3 barkPos;uniform sampler2D furrows;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 barkUV=barkPos.xz*vec2(1.63,.79);
      vec2 flake=texture2D(furrows,barkUV).rg;
      float ridge=texture2D(furrows,barkPos.xz*vec2(.79,.46)+.32).r;
      float crack=texture2D(furrows,barkUV*.431).r;
      float detail=clamp((flake.r-.55)*.74+(ridge-.52)*.77+(crack-.53)*.86,-1.,.92);
      diffuseColor.rgb*=vec3(1.10,1.18,1.21)*clamp(.94+detail*1.29+(flake.g-.5)*.79,.21,2.02);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.247,.137),.39*smoothstep(.52,.81,crack)*smoothstep(.57,.88,ridge));
      diffuseColor.rgb*=.46+.54*smoothstep(-.08,.65,barkPos.y+.13*(ridge-.5));
    `)
  }
  const APRICOT=0,PEACH=1,POPLAR=4,ELM=5,WILLOW=6,APPLE=7
  // The bloom, bud-break and leaf drop are offset by species and stand.
  // Compact irregular whorls live inside the sprays for distant views.
  const cardVertex=`
    float kind=mod(treeType,16.);
    bool grass=kind>1.5&&kind<3.5;
    float phase=orchardState.x+.21*sin(dot(rootStem.xz,vec2(.49,.72)));
    float bloom=kind<1.5||kind>6.5?1.:0.;
    float start=kind>6.5?4.85:kind>.5?4.26:3.82;
    bloom*=smoothstep(start-.8,start+.52,phase)*(1.-smoothstep(start+1.05,start+1.93,phase));
    float bud=kind>5.5&&kind<6.5?3.25:kind>3.5&&kind<5.5?3.92:start+1.04;
    float leaf=smoothstep(bud-.64,bud+1.14,phase)*(1.-smoothstep(16.15,18.41,phase));
    float size=grass?orchardShift.w*1.18:max(leaf*1.13,bloom*1.08);
    size*=1.-orchardState.y*(grass?.41:.12);
    float fall=smoothstep(12.88,16.14,phase+.27*sin(rootStem.x));
    plant=vec4(treeType,bloom,fall,phase);
    #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
    if(!grass){
      vec3 offset=(position-rootStem.xyz)/max(.12,rootStem.w);
      float rim=length(offset.xz)*(kind>3.5&&kind<4.5?1.87:.79);
      float core=offset.y+rim+.09*sin(dot(pivot,vec3(.9,2.7,3.1)));
      vColor.rgb*=mix(vec3(.31,.42,.52),vec3(1.32,1.28,1.22),smoothstep(.51,1.03,core));
    }
    #endif
    vec3 transformed=swayFork(pivot)+(position-pivot)*size;
    transformed.x+=orchardClimate.y*(.017+.031*float(grass))*uv.y*size*
      sin(orchardClimate.x*2.68+position.x*.83-position.z*1.26+uv.y*.6);
  `
  const colorMap=`
    float kind=mod(plant.x,16.);
    bool grass=kind>1.5&&kind<3.5;
    bool willow=kind>5.5&&kind<6.5;
    float bloom=plant.y;
    bool singleLeaf=plant.x>=16.&&plant.x<32.;
    float slot=grass?2.:willow?3.:4.*step(32.,plant.x);
    vec4 spray;
    {
      vec2 st=vec2((vMapUv.x+slot)*.2,vMapUv.y);
      spray=texture2D(map,st);
      if(bloom>.001)spray=mix(spray,texture2D(map,vec2((vMapUv.x+1.)*.2,vMapUv.y)),bloom);
    }
    spray.rgb/=max(.34,spray.a);
    if(!grass)spray.a*=1.-smoothstep(.355,.498,length(vMapUv-.5));
    if(singleLeaf)spray=vec4(.66+.27*vMapUv.y,0.,.5,1.);
    vec3 spring=willow?vec3(.216,.318,.131):kind<4.5?vec3(.234,.35,.104):vec3(.163,.278,.073);
    vec3 summer=willow?vec3(.144,.241,.098):kind>4.5?vec3(.107,.207,.071):vec3(.137,.235,.077);
    vec3 autumn=kind>3.5&&kind<4.5?vec3(.772,.482,.064):willow?vec3(.452,.348,.082):vec3(.563,.245,.036);
    vec3 leaf=mix(mix(spring,summer,smoothstep(5.2,8.4,plant.w)),autumn,plant.z);
    leaf=mix(leaf,vec3(.332,.262,.094),orchardState.y*(grass?.73:.36));
    vec3 petal=kind>6.5?vec3(.98,.862,.81):kind>.5?vec3(.956,.46,.507):vec3(.975,.757,.681);
    petal=mix(petal,vec3(.63,.153,.042),spray.g);
    vec3 tone=mix(leaf,petal,bloom);
    if(!grass)tone*=mix(vec3(.77,.89,1.04),vec3(1.22,1.08,.81),spray.b);
    if(singleLeaf){
      float vein=1.-smoothstep(.016,.056,abs(vMapUv.x-.5));
      tone*=.83+.33*vein+.16*vMapUv.y;
    }
    if(grass)tone=mix(leaf,mix(vec3(1.,.7,.15),vec3(1.,.92,.7),step(2.5,kind)),spray.b);
    tone*=spray.r*1.44*(1.-.29*orchardClimate.w);
    diffuseColor.rgb*=mix(tone,vec3(.91,.95,.96),orchardClimate.z*.81);
    diffuseColor.a*=spray.a;
  `
  const sprays=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:tex,alphaTest:.274})
  const depth=new T.MeshDepthMaterial({map:tex,alphaTest:.274,depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  const depthMap=`
    {
      float slot=plant.x>5.5&&plant.x<6.5?3.:plant.y>.5?1.:4.*step(32.,plant.x);
      if(plant.x<16.||plant.x>=32.)diffuseColor.a*=texture2D(map,vec2((vMapUv.x+slot)*.2,vMapUv.y)).a*(1.-smoothstep(.355,.498,length(vMapUv-.5)));
    }
  `
  function paint(s,fragment){
    Object.assign(s.uniforms,uniforms)
    s.vertexShader=limbShader+'attribute vec3 pivot;attribute float treeType;varying vec4 plant;\n'+
      s.vertexShader.replace('#include <begin_vertex>',cardVertex)
    s.fragmentShader=pre+'varying vec4 plant;\n'+s.fragmentShader.replace('#include <map_fragment>',fragment)
  }
  sprays.onBeforeCompile=s=>{
    paint(s,colorMap)
    // Each leaf spray catches light on the outside of its own crown.
    // Keep that orientation on both sides to prevent dark card-shaped facets.
    s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      if(rootStem.w>.01){
        vec3 crown=position-rootStem.xyz;
        crown.y=1.36*(crown.y-.55*rootStem.w);
        vec3 cluster=position-pivot;
        objectNormal=normalize(crown+cluster*3.6+vec3(0.,.31*rootStem.w,0.));
      }`)
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      if(!grass)normal*=faceDirection;`)
    if(typeof openCanopyView==='function')openCanopyView(s)
  }
  depth.onBeforeCompile=s=>paint(s,depthMap)
  const contact=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const trunks=new Map(),zones=[],key=(i,j)=>i*32768+j
  function free(x,y,r=.22){
    const a=floor(x/8),b=floor(y/8)
    for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
      const cell=trunks.get(key(i,j))
      if(cell)for(const p of cell)if((x-p.x)**2+(y-p.y)**2<(r+p.radius)**2)return false
    }
    return true
  }
  const up=new V(0,1,0),col=new T.Color()
  
  // Track spans while building the merged meshes. Removing a plant blanks only
  // its indices in both LODs. No individual draw call or geometry per tree.
  const fresh=()=>({p:[],stem:[],c:[],i:[],lo:[],uv:[],pivot:[],type:[],plants:[]})
  const forageGrid=new Map(),vergeHidden=new Set()
  let vergeStamp=0,vergeRefresh=false,plantVersion=0
  function plantID(x,y,k){return k+':'+Math.round(x*100)+':'+Math.round(y*100)}
  function register(p,id){
    const k=key(floor(p.x/8),floor(p.y/8))
    if(!forageGrid.has(k))forageGrid.set(k,[])
    p.id=id;p.spans=[];forageGrid.get(k).push(p)
    return p
  }
  function gatherable(x,y,r,visit){
    for(let i=floor((x-r)/8);i<=floor((x+r)/8);i++)
    for(let j=floor((y-r)/8);j<=floor((y+r)/8);j++){
      const cell=forageGrid.get(key(i,j))
      if(cell)for(const p of cell){
        if(p.verge&&p.stamp!==vergeStamp)continue
        const d=(x-p.x)**2+(y-p.y)**2
        if(d<=r*r)visit(p,d)
      }
    }
  }
  function markStart(b,p){
    b.plants.push({p,i:b.i.length,lo:b.lo.length})
  }
  function bind(b,high,low){
    for(let i=0;i<b.plants.length;i++){
      const a=b.plants[i],next=b.plants[i+1]||{i:b.i.length,lo:b.lo.length}
      a.end=next.i;a.last=next.lo
      if(a.i<next.i)a.p.spans.push({attr:high,first:a.i,end:next.i})
      if(low&&low!==high&&a.lo<next.lo)a.p.spans.push({attr:low,first:a.lo,end:next.lo})
    }
  }
  function setPlant(p,removed){
    p.removed=removed
    if(p.verge){
      if(removed)vergeHidden.add(p.id);else vergeHidden.delete(p.id)
      vergeRefresh=true;return
    }
    plantVersion++;cullKey=''
    for(const s of p.spans){
      if(removed&&!s.copy){
        s.copy=s.attr.array.slice(s.first,s.end)
        s.attr.array.fill(0,s.first,s.end);s.attr.needsUpdate=true
      }else if(!removed&&s.copy){
        s.attr.array.set(s.copy,s.first);s.attr.needsUpdate=true;s.copy=null
      }
    }
  }
  let bark=fresh(),cards=fresh(),shade=fresh(),barkTone=0x664c31
  // Follow the measured ground surface. A tight contact ring remains
  // under the bole after the directional shadow pass leaves the area.
  function shadeRoot(x,y,z,r){
    const base=shade.p.length/3,n=10
    shade.p.push(x,z+.015,-y);shade.c.push(.015,.011,.006,.82)
    for(let j=0;j<3;j++){
      for(let i=0;i<n;i++){
        const a=i*2*PI/n,reach=(.83+rand()*.33)*[.104,.38,1.11][j]*r
        const u=x+cos(a)*reach,v=y+sin(a)*reach
        shade.p.push(u,ground(u,v)+.015,-v)
        shade.c.push(.019,.023,.009,[.58,.19,0][j])
        const l=base+1+j*n+i,m=base+1+j*n+(i+1)%n
        if(!j)shade.i.push(base,l,m)
        else shade.i.push(l-n,l,m,l-n,m,m-n)
      }
    }
  }
  function finishShade(){
    if(!shade.i.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(shade.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(shade.c,4))
    g.setIndex(shade.i);bind(shade,g.index);g.computeBoundingSphere()
    const o=new T.Mesh(g,contact);o.name='Root contact';o.renderOrder=1;group.add(o)
    zones.push({o,range:153,bounds:g.boundingSphere,shadow:true})
    shade=fresh()
  }

  function batch(name,range){
    for(const b of [bark,cards]){
      if(!b.i.length)continue
      const g=new T.BufferGeometry(),isCard=b===cards
      function add(n,d,k=3){g.setAttribute(n,new T.Float32BufferAttribute(d,k))}
      add('position',b.p);add('color',b.c);add('rootStem',b.stem,4);g.setIndex(b.i)
      add('uv',b.uv,2)
      if(isCard){add('pivot',b.pivot);add('treeType',b.type,1)}
      g.computeVertexNormals();g.computeBoundingSphere()
      const o=new T.Mesh(g,isCard?sprays:wood);o.name=name+(isCard?'_flowers':'_branches')
      o.receiveShadow=true;if(isCard)o.customDepthMaterial=depth
      group.add(o)
      const low=b.lo.length?new T.BufferAttribute(new g.index.array.constructor(b.lo),1):g.index
      bind(b,g.index,low)
      zones.push({o,isCard,range,bounds:g.boundingSphere,high:g.index,low,plants:b.plants})
    }
    finishShade()
    bark=fresh();cards=fresh()
  }
  function branch(a,b,r,t,n){
    const k=bark.p.length/3,d=b.clone().sub(a).normalize()
    // Collar overlap closes wedges where two tapered cylinders meet.
    const start=a.clone().addScaledVector(d,-.39*r),end=b.clone().addScaledVector(d,.29*t)
    const u=new V().crossVectors(d,abs(d.y)>.97?new V(1,0,0):up).normalize()
    const v=new V().crossVectors(d,u)
    const rings=closeCrown&&n>3?4:2,length=start.distanceTo(end)
    const phase=a.x*3.79+a.z*6.92+b.y*3.96
    const bend=length*(n>=7?.054:.108),side=sin(phase),back=cos(phase*1.49)
    const spine=[start]
    for(let j=1;j<rings-1;j++){
      const f=j/(rings-1),s=start.clone().lerp(end,f)
      s.addScaledVector(u,bend*(side+.35*(j-1.5)))
      s.addScaledVector(v,bend*(back+.55*sin(phase+j*2.1)))
      spine.push(s)
    }
    spine.push(end)
    col.setHex(barkTone).multiplyScalar(.83+rand()*.3)
    for(let i=0;i<n;i++){
      const angle=2*i*PI/n,q=u.clone().multiplyScalar(cos(angle)).addScaledVector(v,sin(angle))
      const l=i*rings+k,m=((i+1)%n)*rings+k,s=.79+.32*rand()
      for(let j=0;j<rings;j++){
        const f=j/(rings-1),p=spine[j],w=r+(t-r)*f
        const size=w*(1+.106*sin(p.x*7.49+angle*3.11+p.z*4.99)+.084*cos(angle*5+a.y)+(n>3&&j===0?.19:0))
        bark.p.push(p.x+size*q.x,p.y+size*q.y,p.z+size*q.z)
        bark.uv.push((cos(angle)*1.18+sin(angle)*.75)*size+phase*.08,length*f+phase*.14)
        const light=s*(.74+.26*f+.12*q.y)
        bark.c.push(col.r*light,col.g*light,col.b*light)
        if(j)barrel(bark.i,l+j-1,m+j-1,1)
      }
      if(n>3||r>.048){
        // At a distance use the same joints with a triangular or square section.
        const sides=n>=6?4:3
        if(i<sides)barrel(bark.lo,k+floor(i*n/sides)*rings,k+floor(((i+1)%sides)*n/sides)*rings,rings-1)
      }
    }
    function barrel(indices,l,m,d){indices.push(l,m,m+d,l,m+d,l+d)}
    return spine
  }
  let closeCrown=false
  function spray(p,w,h,a,f,kind){
    const k=cards.p.length/3,b=kind===2||kind===3,shade=.72+rand()*.52
    if(!b){
      const variation=sin(p.x*19.54+p.y*7.9+p.z*11.37+a*.34)
      w*=.924+.168*variation;h*=.896-.109*variation
      f+=.188*variation
      if(kind===WILLOW)f*=.39
    }
    const u=new V(cos(a)*w,0,sin(a)*w)
    const v=new V(-sin(a)*sin(f)*h,cos(f)*h,cos(a)*sin(f)*h)
    const patina=sin(.69*p.x+.32*p.z+kind*2.4)
    const tile=!b&&kind!==WILLOW&&cos(a*8.91+p.x+p.y)>.18?kind+32:kind
    function vertex(x,y,q,light){
      cards.p.push(q.x,q.y,q.z);cards.pivot.push(p.x,p.y,p.z)
      if(b)cards.stem.push(0,0,0,0)
      cards.type.push(tile);cards.c.push(light*(1+.17*patina),light,light*(1-.16*patina));cards.uv.push(.012+(patina<0?1-x:x)*.976,b?y:.012+y*.976)
    }
    const depth=new V().crossVectors(u,v).normalize().multiplyScalar(min(w,h))
    for(let i=0;i<4;i++){
      const x=i%2,y=i>>1,q=p.clone().addScaledVector(u,x-.5).addScaledVector(v,y-(b?0:.5))
      q.addScaledVector(depth,.124*sin(a+i*4.1)*(b?y:1))
      vertex(x,y,q,shade*(.84+.25*y))
    }
    if(closeCrown||b){
      const mid=p.clone().addScaledVector(depth,.205+.072*sin(a*5.3))
      if(b)mid.addScaledVector(v,.47)
      vertex(.5,.5,mid,shade*1.14)
      cards.i.push(k,k+1,k+4,k+1,k+3,k+4,k+3,k+2,k+4,k+2,k,k+4)
    }else cards.i.push(k,k+1,k+3,k,k+3,k+2)
    if(k%12<8)cards.lo.push(k,k+1,k+3,k,k+3,k+2)
  }
  // Separate folded leaves on outer twigs. Their seasonal pivots, sway
  // and depth pass follow the same branch as the finer interior sprays.
  function terminal(tip,a,r,kind){
    const willow=kind===WILLOW
    for(let j=0;j<4;j++){
      const k=cards.p.length/3,t=a+2.4*j+.29*sin(tip.y*11+j)
      const size=min(willow?.212:.108,r*.182)*(.84+.22*sin(3.7*t)),w=size*(willow?.091:.233)
      const u=cos(t),v=sin(t),l=size*(willow?.49:.95),rise=size*(willow?-.91:.46*cos(2.3*t))
      for(const [x,z,y,light] of [[0,0,0,.68],[.45,1,.08,.85],[1,0,0,1.15],[.46,-1,.04,1],[.44,0,.098,1.25]]){
        cards.p.push(tip.x+x*l*u-z*w*v,tip.y+rise*x+y*size,tip.z+x*l*v+z*w*u)
        cards.pivot.push(tip.x,tip.y,tip.z);cards.type.push(kind+16)
        cards.c.push(light*.97,light,light*.87);cards.uv.push(.5+.5*z,x)
      }
      cards.i.push(k,k+1,k+4,k+1,k+2,k+4,k+2,k+3,k+4,k+3,k,k+4)
    }
  }
  function heart(p,w,h,kind,a,near){
    for(let i=0;i<(near?5:3);i++){
      const t=a+2.4*i,q=p.clone()
      q.x+=cos(t)*w*.296;q.z+=sin(t)*w*.296
      q.y+=sin(i*3.7+a)*h*.19
      spray(q,w*(.73+.16*cos(t)),h*(.91+.17*sin(t)),t+1.36,.51*sin(t*.39),kind)
    }
  }
  const plantings=[]
  function tree(x,y,h,kind,close=false,homeRoot=false){
    const column=kind===POPLAR,elm=kind===ELM,willow=kind===WILLOW
    const fruit=kind===APRICOT||kind===PEACH||kind===APPLE
    const radius=h*(column?.156:willow?.45:elm?.42:.49)
    if(!homeRoot&&(!free(x,y,max(2.96,radius*1.38))||!plantable(x,y,max(1.55,radius*.67))))return false
    const z=ground(x,y)
    if(!Number.isFinite(z)||valley.water(x,y)!=null)return false
    const cell=key(floor(x/8),floor(y/8))
    if(!trunks.has(cell))trunks.set(cell,[])
    const thick=h*(column?.014:elm?.025:willow?.028:.025)
    const record=register({x,y,z,h,kind,radius:thick*1.24,fruit,anchors:fruit?[]:null},plantID(x,y,'t'+kind))
    for(const b of [bark,cards,shade])markStart(b,record)
    trunks.get(cell).push(record);plantings.push(record)
    const foot=new V(x,z-.22,-y),start=new V(x,z,-y)
    closeCrown=close
    // The apricot beside the kitchen has been pruned back on the wall side.
    const byKitchen=homeRoot&&kind===APRICOT
    const crownBias=sin(x*3.53+y*.792),asymmetry=cos(x*.71-y*2.35)
    const step=(p,a,l,r)=>{
      if(!homeRoot)l*=1+.17*crownBias+.16*asymmetry*cos(a)
      if(close&&!byKitchen&&l>.03){
        const t=sin(p.x*.97+p.z*1.61+a*3.21)
        l*=1+.199*t
        a+=.22*t
        r*=1+.27*cos(a*3.93+asymmetry*5.1+p.y)
      }
      const q=p.clone().add(new V(l*cos(a)*h,r*h,l*sin(a)*h))
      if(byKitchen)q.x=max(q.x,x-.11+min(.59,(q.y-z)*.31))
      return q
    }
    const theta=rand()*6.283
    const lower=step(start,theta,column?.007:.036,.176+rand()*.032)
    const joint=step(lower,theta+1.6,column?.009:.055,fruit?.109:willow?.119:.149)
    record.bole=[lower.x,lower.y,-lower.z,joint.x,joint.y,-joint.z]
    barkTone=column?0x8c836c:willow?0x776c53:elm?0x746455:kind===APPLE?0x6e5647:0x705b4b
    branch(foot,lower,thick*1.29,thick,close?10:7)
    branch(lower,joint,thick,thick*.82,close?9:6)
    if(close)for(let j=0;j<5;j++){
      const a=theta+j*1.257,r=thick*(1.6+1.6*rand())
      const u=x+r*cos(a),v=y+r*sin(a)
      branch(step(start,a,0,.053),new V(u,ground(u,v)-.04,-v),thick*.66,.013,5)
    }
    function tuft(tip,a,w,r,fill){
      w*=(column?1.15:1.11)*(homeRoot?1:1.08+.128*asymmetry+.12*sin(a*2.1+theta))
      const height=w*r
      if(close){
        terminal(tip,a,w,kind)
        // Fine laterals and leaf whorls extend the canopy without moving
        // orchard roots, collectible IDs or the parcel random sequence.
        const saved=seed
        for(let j=0;j<(column?1:3);j++){
          const t=a+j*2.4+sin(tip.y*1.834+j)*.8
          const length=w*(.25+.21*rand())
          const up=willow?-.54:(j===0?-.29:.28)+.26*sin(a*3+j)
          const end=tip.clone().add(new V(length*cos(t),length*up,length*sin(t)))
          const turn=tip.clone().lerp(end,.55)
          turn.y+=w*(.016+.059*rand())
          branch(tip,turn,.013,.007,3);branch(turn,end,.007,.003,3)
          if(j===0||!column&&j===2)spray(end,.36*w,.31*w,t+.31,rand()*.92-.27,kind)
          if(!column&&j===1)terminal(end,t,.52*w,kind)
        }
        seed=saved
      }
      if(fill)heart(tip,w,height,kind,a,close)
      spray(tip,w,height,a,.48*rand()-.26,kind)
      spray(tip,w*.96,height*.91,a+1.66,.32+rand()*.49,kind)
      if(close||fill)spray(tip,w*.88,w*.86,a-.63,1.17+rand()*.55,kind)
    }
    if(column){
      // Straight leader with short rising laterals; mature trees narrow at
      // the top and keep a long clear lower trunk along the field edge.
      let p=joint
      const n=close?12:9
      for(let j=0;j<n;j++){
        const t=j/n,a=theta+2.401*j+rand()*.33
        const q=step(p,a,.003+.004*rand(),.555/n)
        const b=step(p,a,(.037+.032*sin(t*PI))*(1.02-t*.46),.038+.042*rand())
        const tip=step(b,a+.47*rand(),(.018+rand()*.023)*(1-t*.41),.069+rand()*.047)
        branch(p,q,thick*(.82-.71*t),thick*(.75-.69*t),5)
        branch(p,b,thick*(.34-.18*t),thick*.154,4)
        branch(b,tip,thick*.16,thick*.046,3)
        tuft(tip,a+.65,(.136+rand()*.062)*h*(1-.41*t*t),1.56,true)
        if(close||j%2===0){
          const u=step(b,a-1.3,.043,.083)
          branch(b,u,thick*.117,thick*.031,3)
          tuft(u,a-1.02,.134*h,1.61,false)
        }
        p=q
      }
      tuft(p,theta,.114*h,1.6,true)
    }else{
      const limbs=close?6:4
      for(let j=0;j<limbs;j++){
        const a=theta+j*2.4+(rand()-.5)*.55,top=j===limbs-1
        const base=j||!fruit?joint:lower
        const elbow=step(base,a,top?.053:.121+rand()*.064,.092+rand()*.091)
        const fork=step(elbow,a+rand()-.46,top?.028:.114+rand()*.071,top?.201:.082+rand()*.085)
        const main=branch(base,elbow,thick*(top?.71:.54+.086*sin(a*6.7)),thick*.383,5)
        const bearer=branch(elbow,fork,thick*.397,thick*.206,4)
        if(close&&!byKitchen&&j%2===0){
          // Short asymmetric side shoots and an occasional pruned spur
          // break up the clear bole below the oldest scaffolds.
          const saved=seed,angle=a+1.06+.57*asymmetry
          const spur=step(main[2],angle,.066,.066)
          const end=step(spur,angle-.44,.041,.042)
          branch(main[2],spur,thick*.21,thick*.094,4)
          branch(spur,end,thick*.102,.004,3)
          terminal(end,angle,.56,kind)
          spray(end,h*.089,h*.064,angle,.42,kind)
          seed=saved
        }
        
        const span=(willow?.295:fruit?.253:.309)*h*(.91+rand()*.25)
        tuft(fork,a,span,.86,true)
        for(let t=0;t<(close?4:2);t++){
          const angle=a+(t-.72)*1.44+rand()*.63,origin=t===2?elbow:fork
          const tip=step(origin,angle,.074+rand()*.088,(t===0?.008:.082)+rand()*.128)
          branch(origin,tip,thick*.242,thick*.07,3)
          if(fruit&&t===0){
            let from=origin,to=tip
            if(close&&j%2===0){
              const saved=seed,side=a-1.09
              from=bearer[2];to=step(from,side,.143,.012)
              branch(from,to,.023,.006,3)
              spray(to,.36,.28,side,-.27,kind);terminal(to,side,.55,kind)
              seed=saved
            }else if(!close&&j%2===0){from=elbow;to=fork}
            record.anchors.push([from.x,from.y,from.z,to.x,to.y,to.z])
          }
          const w=span*(.68+rand()*.24)
          tuft(tip,angle,w,.87,t===1)
          if(willow){
            const bend=step(tip,angle,.055+rand()*.034,-.069)
            const low=step(bend,angle,.018,-.085-rand()*.093)
            branch(tip,bend,thick*.076,thick*.044,3);branch(bend,low,thick*.044,thick*.012,3)
            const center=bend.clone().lerp(low,.37)
            if(close)terminal(low,angle,w,kind)
            spray(center,w*.61,w*1.27,angle,.03,kind)
            spray(center,w*.63,w*1.18,angle+1.45,.12,kind)
          }else if(close){
            for(let q=0;q<2;q++){
              const off=step(tip,angle+q*2.7,.043+rand()*.056,.023+.075*rand())
              branch(tip,off,thick*.093,thick*.023,3)
              spray(off,.61*w,.51*w,angle+q*1.25+.52,rand()*.81-.34,kind)
            }
          }
        }
      }
    }
    for(const b of [bark,cards])while(b.stem.length/4<b.p.length/3)b.stem.push(x,z,-y,h)
    shadeRoot(x,y,z,radius)
    closeCrown=false
    return true
  }
  function grass(x,y){
    const kind=rand()<.6?2:3
    for(let j=0;j<4;j++){
      const a=rand()*6.283,u=x+.48*cos(a),v=y+.32*sin(a)
      if(!plantable(u,v,.26))continue
      const h=.17+.24*rand(),p=new V(u,ground(u,v)-.022,-v)
      markStart(cards,register({x:u,y:v,z:p.y,herb:true,kind},plantID(u,v,'g')))
      spray(p,h*1.22,h,a,.18,kind);spray(p,h,h,a+1.47,-.24,kind)
    }
  }
  const region=valley.region
  const wallTrees=[[14.53,2.1,3.43,APRICOT],[17.61,3.43,12.69,POPLAR],[19.34,-4.66,8.92,ELM]]
  function protectedSite(x,y,r){
    if(region?.homeBeds?.contains(x,y,r+.72))return true
    if((x> -5.6&&x<10.5&&y> -25.5&&y< -20)||(abs(x)<1.3&&y> -30&&y< -19))return true
    if(hypot(x-40,y-18)<16+r)return true
    if(x> -27-r&&x<44+r&&y> -99-r&&y< -43+r)return true
    if(x> -93-r&&x< -45+r&&y> -10-r&&y<21+r)return true
    if(x>176-r&&x<196+r&&y> -233-r&&y< -213+r)return true
    if(x>232-r&&x<254+r&&y> -34-r&&y< -15+r)return true
    if(region.spots?.some(p=>hypot(x-p.x,y-p.y)<6+r))return true
    if(landings.some(p=>hypot(x-p.x,y-p.y)<7.25+r))return true
    // Keep a clear apron on either side of each entry, even for courts
    // without a generated lane. No planting inside a walled farmstead.
    for(const p of localYards.get(key(floor(x/32),floor(y/32)))||[]){
      const a=(x-p.x)*p.u+(y-p.y)*p.v,b=(y-p.y)*p.u-(x-p.x)*p.v
      if(abs(a)<p.hw+2.1&&abs(b)<p.hd+2.1)return true
      if(abs(a-(p.gateX||0))<3.4+r&&abs(b+p.hd)<6.1+r)return true
    }
    return false
  }
  const landings=Object.values(settlements?.landings||{}),localYards=new Map()
  for(const p of settlements?.yards||[]){
    const r=hypot(p.hw,p.hd)+12
    for(let i=floor((p.x-r)/32);i<=floor((p.x+r)/32);i++)
    for(let j=floor((p.y-r)/32);j<=floor((p.y+r)/32);j++){
      const k=key(i,j)
      if(!localYards.has(k))localYards.set(k,[])
      localYards.get(k).push(p)
    }
  }
  function plantable(x,y,r){
    if(!region)return true
    if(!region.clear(x,y,r)||valley.water(x,y)!=null||protectedSite(x,y,r))return false
    if(settlements&&!settlements.free(x,y,max(2.22,r)))return false
    const z=ground(x,y)
    if(!Number.isFinite(z))return false
    for(const d of [.58,1.91]){
      const dx=max(abs(ground(x+d,y)-z),abs(z-ground(x-d,y)))
      const dy=max(abs(ground(x,y+d)-z),abs(z-ground(x,y-d)))
      if(!(hypot(dx,dy)<=.42*d))return false
    }
    return true
  }
  function plantRegion(){
    // The imported model includes an old continuous windbreak across the
    // new back lane and trees beneath the west wing. Keep its low flowers.
    scene.traverse(o=>{
      if(/^Grove/.test(o.name)&&(/苹果树|白杨/.test(o.name)||o.position.x< -11))o.visible=false
    })
    for(const p of wallTrees){
      const [x,y]=p
      if((valley.lane(x,y,true)?.edge??99)>2.5&&(!settlements||settlements.free(x,y,.6)))tree(...p,true,true)
    }
    // Stagger the trunks on the gable sides. The view through the front
    // gate, northern path, vegetable beds and threshing ground stays open.
    for(const [x,y,h,k] of [[15.76,20.82,12.1,POPLAR],[15.4,26.1,8.42,POPLAR],
      [-23.18,22.57,10.13,ELM],[-28.67,25.74,5.23,APRICOT],[-32.96,8.81,8.86,POPLAR],
      [10.4,41.08,9.36,ELM],[-7.82,-22.31,5.09,APRICOT]])tree(x,y,h,k,true)
    // Bracket the bend without obstructing the drive or the east-west concrete lane.
    const savedTreeSeed=seed
    for(const [x,y,h,k] of [[-10.84,-11.19,8.13,WILLOW],[-20.64,-17.52,7.85,ELM],[20.14,-16.64,6.87,WILLOW]]){
      if(free(x,y,2.05)&&(valley.lane(x,y,true)?.edge??0)>.84&&settlements.free(x,y,.7))tree(x,y,h,k,true,true)
    }
    seed=savedTreeSeed
    batch('Courtyard canopy',440)
    // Short runs following each field's own axis. Skip individual trees and
    // occasional whole sections, so the terraces remain open between rows.
    const orchards=(region.groves||[]).filter(({x,y})=>hypot(x-9,y+29)<3||x< -380||y< -337)
    for(const [index,{x,y,rx,ry,a=0}] of orchards.entries()){
      if(!(rx>0&&ry>0))continue
      const strip=hypot(x-9,y+29)<3,u=cos(a),v=sin(a)
      const pitch=strip?4.32:6.8+rand()*2.44,across=strip?5.03:7.3+rand()*2.81
      const type=strip?APRICOT:[APRICOT,APRICOT,APPLE,APRICOT,PEACH][index%5]
      const rows=strip?2:max(1,floor(ry*1.64/across))
      for(let j=0;j<rows;j++){
        const b=(j-(rows-1)*.5)*across,l=rx*Math.sqrt(max(0,1-(b/ry)**2))
        const count=strip?(j?5:4):max(1,floor(l*1.92/pitch))
        const gap=rand()<.4?floor(rand()*count):-4
        const base=(rand()-.5)*(strip?1.1:pitch*.57)
        for(let i=0;i<count;i++){
          if(!strip&&(rand()<.16||abs(i-gap)<1.01))continue
          const along=(i-(count-1)*.5)*pitch+base+.65*(rand()-.5)
          const cross=b+.6*(rand()-.5)+sin(along*.11)*.44
          if((along/rx)**2+(cross/ry)**2>.99)continue
          const X=x+u*along-v*cross,Y=y+v*along+u*cross
          const kind=strip&&j===1?APPLE:type
          tree(X,Y,3.21+rand()*1.47,kind,strip||hypot(X,Y)<54)
        }
      }
      batch('Orchard '+index,505)
    }
    // Narrow orchard plots run parallel to the field, including the bend above the inlet.
    for(const [index,[shade,fruit,poly]] of (region.parcels||[]).entries()){
      if(!fruit)continue
      const [u,v]=region.plotAxis(poly)
      const uv=poly.map(([x,y])=>[x*u+y*v,y*u-x*v]),ys=uv.map(q=>q[1])
      const a=min(...ys),b=max(...ys),rows=max(1,Math.round((b-a)/11.9))
      const species=[APRICOT,PEACH,APPLE,APRICOT,APPLE][index%5]
      for(let j=0;j<rows;j++){
        const t=a+(j+.5)*(b-a)/rows,ends=[]
        for(let i=0;i<uv.length;i++){
          const [m,k]=uv[i],[w,h]=uv[(i+1)%uv.length]
          if((k>t)!==(h>t))ends.push(m+(w-m)*(t-k)/(h-k))
        }
        ends.sort((a,b)=>a-b)
        for(let i=1;i<ends.length;i+=2){
          const width=ends[i]-ends[i-1],n=floor(width/(9+rand()*2))
          for(let l=0;l<n;l++){
            if(rand()<.18)continue
            const r=ends[i-1]+(l+.5)*width/n+.61*(rand()-.5),q=t+sin(r*.086)*.43
            const x=u*r-v*q,y=v*r+u*q
            if(hypot(x-9,y+29)<23)continue
            tree(x,y,2.91+rand()*1.33,species,hypot(x,y)<67)
          }
        }
      }
      batch('Cropped orchard '+index,611)
    }
    // Small discontinuous stands on the sheltered east and south-east
    // flanks. No added forest on the open northern hilltop.
    const patches=[[105,58,7],[109,91,4],[138,21,8],[65,1,6],[59,-7,3],[145,-15,5],
      [40,-113,6],[157,-122,5],[73,-147,4],[201,-58,5],[-54,-38,4],[-118,33,4]]
    for(const [x,y,n] of patches)for(let i=0;i<n;i++){
      const a=2.4*i+rand()*.52,r=Math.sqrt(i)*5.87
      const k=i===0||rand()<.44?ELM:rand()<.64?POPLAR:APRICOT
      tree(x+cos(a)*r,y+sin(a)*r,k===POPLAR?7.72+rand()*4.99:k===ELM?5.66+rand()*2.17:3.56+rand()*1.24,k,hypot(x,y)<82)
    }
    batch('Sheltered slopes',620)
    // Riparian groups grow above the maximum seasonal water surface.
    // Follow the actual bank, then reject rocky cuts or submerged roots.
    const line=region.waterline||[],level=region.level-region.base
    let nextBank=23
    for(let j=0;j<line.length;j++){
      const [x,y]=line[j],[u,v]=line[(j+1)%line.length]
      const length=hypot(u-x,v-y)
      if(length<.2)continue
      const dx=(u-x)/length,dy=(v-y)/length
      for(;nextBank<length;nextBank+=42+rand()*86){
        for(const side of [-1,1]){
          const n=1+floor(rand()*4)
          for(let i=0;i<n;i++){
            const t=nextBank+(i?5.8*i+rand()*3:0),r=side*(4.6+rand()*8.9)
            const a=x+t*dx+dy*r,b=y+t*dy-dx*r,h=ground(a,b)-level
            if(h<.7||h>7.2)continue
            const species=h<4.3?WILLOW:rand()<.65?POPLAR:ELM
            tree(a,b,(species===POPLAR?8.6:5.6)+3.38*rand(),species,hypot(a+291,b+116)<38)
          }
        }
      }
      nextBank-=length
      if(j%24===23)batch('Shore copse '+j,530)
    }
    batch('Shore copse end',530)
    // Scattered rows follow one shoulder of a road for a few metres.
    const choices=[],tufts=[]
    for(const road of region.roads||[]){
      const line=road.points,width=road.width
      if(!line?.length||!(width>=2.65))continue
      let next=21+rand()*62,atGrass=rand()*3
      for(let i=1;i<line.length;i++){
        const [x,y]=line[i-1],dx=line[i][0]-x,dy=line[i][1]-y
        const len=hypot(dx,dy)
        if(!(len>.001))continue
        const u=dx/len,v=dy/len
        for(;next<len;next+=81+rand()*145){
          const side=rand()<.5?1:-1,offset=side*(width*.5+3.47+rand()*1.42)
          const a=x+u*next-v*offset,b=y+v*next+u*offset,d=hypot(a,b)
          if(d<57||b>120&&abs(a)<250||d>600&&rand()<.68)continue
          choices.push({a,b,u,v,priority:rand()+.00007*d})
        }
        next-=len
        for(;atGrass<len;atGrass+=1.31+rand()*2.33){
          const side=rand()<.5?1:-1,offset=side*(width*.5+1.42+rand()*.88)
          const a=x+u*atGrass-v*offset,b=y+v*atGrass+u*offset,d=hypot(a,b)
          if(d>280||d<24||rand()<.34)continue
          if(tufts.length<298)tufts.push([a,b])
        }
        atGrass-=len
      }
    }
    const blocks=new Map()
    for(const c of choices.sort((a,b)=>a.priority-b.priority).slice(0,69)){
      const id=key(floor(c.a/840),floor(c.b/840))
      if(!blocks.has(id))blocks.set(id,[])
      blocks.get(id).push(c)
    }
    for(const [id,points] of blocks){
      for(const {a,b,u,v} of points){
        const kind=rand()<.64?POPLAR:ELM,n=rand()<.51?1:2+floor(rand()*3)
        for(let j=0;j<n;j++){
          const t=j*6.34+rand()*1.1
          const k=j&&rand()<.17?ELM:kind
          tree(a+u*t+.46*rand(),b+v*t+.63*rand(),(k===POPLAR?8.25:5.7)+rand()*3.37,k,hypot(a,b)<77)
        }
      }
      batch('Shelterbelt '+id,635)
    }
    // Orchard fragments belong to rear or side walls, not every house.
    let hamlet=''
    for(const p of settlements?.yards||[]){
      if(hamlet!==p.id){
        if(hamlet)batch('Back garden '+hamlet,390)
        hamlet=p.id
      }
      const central=hypot(p.x,p.y)<202
      if(!central&&rand()>(p.recorded?.43:.23)||central&&(rand()<.28||p.y>115))continue
      const side=rand()<.5?-1:1,n=central?3:p.recorded?2:1
      const type=rand()<.59?APRICOT:rand()<.57?APPLE:PEACH
      for(let i=0;i<n;i++){
        const offset=3.47+rand()*1.62
        const a=i===2?side*(p.hw+offset):(i-.5)*5.72+rand()-.5
        const b=i===2?1.28+rand()*1.27:p.hd+offset
        tree(p.x+a*p.u-b*p.v,p.y+a*p.v+b*p.u,3.67+rand()*1.49,type,hypot(p.x,p.y)<58)
      }
    }
    if(hamlet)batch('Back garden '+hamlet,390)
    for(const [x,y] of tufts)grass(x,y)
    batch('Edge grasses',94)
  }
  if(region)plantRegion()
  else {
    const open=(x,y)=>!valley.paths.some((path,i)=>path.some(([a,b])=>
      abs(a-x)<4&&abs(b-y)<4&&(a-x)**2+(b-y)**2<(i<3?12:4)))
    // Keep the gate, both crop approaches and the roadside footpaths clear.
    for(const p of wallTrees)tree(...p,true)
    for(const s of [-1,1])for(let x=-96;x<100;x+=6+rand()*7){
      const y=transit.road(x)+s*(4.12+.83*rand())
      if((s>0&&abs(x)<19)||abs(x-40)<8||!open(x,y))continue
      tree(x,y,3.44+rand()*1.21,.08+.83*rand(),abs(x)<37)
    }
    batch('VillageApricots',235)
    for(const [a,b,n,m,tilt] of [[-35,38,5,3,-.42],[-68,73,6,4,-.48],
      [-115,93,5,4,.28],[-157,144,7,3,-.19],[-235,191,7,4,-.13],[-337,277,7,3,-.09]]){
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        if(rand()<.16)continue
        const x=a+(i-n*.5)*4.72+rand()*1.3,y=b+(j-m*.5)*4.65+(x-a)*tilt+rand()*1.34
        if(open(x,y))tree(x,y,3.2+rand()*1.53,(j%2?.78:.13)+rand()*.15)
      }
      batch('MountainApricots'+a,201)
    }
    for(let x=-94;x<106;x+=.63+rand()*1.34){
      for(const s of [-1,1]){
        const y=transit.road(x)+s*(3.19+rand()*1.74)
        if((s>0&&abs(x)<16)||abs(x-40)<6||!open(x,y))continue
        grass(x,y)
      }
    }
    for(let x=-10;x<14;x+=.78)if(abs(x)>3&&abs(x-5.23)>1.4)grass(x,-6.73)
    batch('RoadsideWildflowers',94)
  }
  // Different seed mixes occupy the dry cut, the shoulder, and sheltered
  // banks. Draw only nearby clumps. Tiles store roots, not per-plant meshes.
  function createVerges(){
    const small=typeof navigator!=='undefined'&&(navigator.maxTouchPoints>0||navigator.hardwareConcurrency<=4)
    const tiles=new Map(),mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms)
      s.vertexShader=pre+'attribute float habit;\n'+s.vertexShader.replace('#include <begin_vertex>',[
        '#include <begin_vertex>',
        'vec2 root=instanceMatrix[3].xz;',
        'float wave=sin(orchardClimate.x*2.17+dot(root,vec2(.347,.631))+position.x*2.4);',
        'float drift=orchardClimate.y*max(0.,position.y)*(.039*wave+.016);',
        'float season=orchardState.x+.37*sin(dot(root,vec2(.47,.54)));',
        'float growth=orchardShift.w;',
        'if(habit>2.5)growth*=smoothstep(3.4,5.35,season)*(1.-smoothstep(13.,16.,season));',
        'if(habit>1.5){',
        ' transformed.y*=mix(.31,1.26,growth)*(1.-.28*orchardClimate.z);',
        ' transformed.xz*=mix(.83,1.31,growth);',
        ' transformed.xz+=drift*vec2(instanceMatrix[0].x,instanceMatrix[2].x);',
        '}',
        'if(habit>2.5&&growth<.1)transformed.y=-.3;'
      ].join('\n')).replace('#include <color_vertex>',[
        '#include <color_vertex>',
        'if(habit>1.5){',
        ' float fall=smoothstep(12.4,16.3,orchardState.x)+.65*orchardState.y;',
        ' vColor.rgb=mix(vColor.rgb,vec3(.34,.225,.092)*(.63+position.y*.38),clamp(fall,0.,1.));',
        '}',
        'vColor.rgb*=1.-.28*orchardClimate.w;',
        'vColor.rgb=mix(vColor.rgb,vec3(.85,.89,.93),orchardClimate.z*(.55+.26*abs(normal.y)));'
      ].join('\n'))
    }
    mat.customProgramCacheKey=()=>'verge-grasses-v2'
    const TAU=2*PI
    function brush(style,name,cap,range){
      const p=[],c=[],idx=[],type=[],stone=style===0,shrub=style===1,bloom=style>=3
      function point(x,h,z,tint,f=1,habit=2){
        col.setHex(tint);c.push(col.r*f,col.g*f,col.b*f)
        p.push(x,h,z);type.push(habit);return type.length-1
      }
      function stem(x,y,z,u,h,v,r,tint,habit=2){
        const first=type.length
        for(let i=0;i<3;i++){
          const a=i*TAU/3,dx=r*cos(a),dz=r*sin(a)
          point(x+dx,y,z+dz,tint,.59+.16*cos(a),habit)
          point(x+u+dx*.44,y+h,z+v+dz*.44,tint,.99+.11*sin(a),habit)
          const j=first+2*i,k=first+2*((i+1)%3)
          idx.push(j,k,k+1,j,k+1,j+1)
        }
      }
      for(let i=0;i<(stone?8:shrub?9:26);i++){
        const a=i*2.4+rand()*.56,u=cos(a),v=sin(a),extent=.06+rand()*(shrub?.34:.49)
        const x=extent*u,z=extent*v
        if(stone){
          const w=.029+.162*rand()**2,tint=[0xa18772,0x887365,0x827766,0xb29b7f][i%4]
          const j=point(x,.73*w,z,tint,1.18,0)
          for(let m=0;m<5;m++){
            const t=a+TAU*m/5,r=w*(.66+rand()*.45)
            point(x+r*cos(t),-.054,z+r*.81*sin(t),tint,.48,0)
            point(x+r*.67*cos(t),w*(.34+.34*rand()),z+r*.55*sin(t),tint,.79+rand()*.3,0)
            const q=j+1+m*2,b=j+1+(m+1)%5*2
            idx.push(q,b,q+1,q+1,b,b+1,q+1,b+1,j)
          }
          continue
        }
        const tint=shrub?i%2?0x6c803a:0x7c8a50:i%3?0x828937:0xad9d4c
        if(shrub){
          const h=.42+rand()*.52,tx=x*1.46,tz=z*1.46
          stem(0,-.069,0,tx,h+.07,tz,.022,0x775939,1)
          for(let j=0;j<13;j++){
            const t=j*2.4+rand(),f=.38+.63*j/13,w=.041+.043*rand(),l=.13+rand()*.14
            const X=tx*f,H=h*f,Z=tz*f,dx=l*cos(t),dz=l*sin(t)
            const b=point(X,H,Z,tint,.54)
            point(X+dx*.49+w*sin(t),H+.086,Z+dz*.49-w*cos(t),tint,.78)
            point(X+dx,H+.122+rand()*.053,Z+dz,tint,1.23)
            point(X+dx*.49-w*sin(t),H+.104,Z+dz*.49+w*cos(t),tint,.98)
            idx.push(b,b+1,b+2,b,b+2,b+3)
          }
          continue
        }
        const h=.108+.24*rand(),w=.008+.015*rand(),l=.09+.09*rand()
        const b=point(x-w*v,-.041,z+w*u,tint,.35)
        point(x+w*v,-.041,z-w*u,tint,.5)
        point(x+.28*l*u-.76*w*v,h*.7,z+.28*l*v+.76*w*u,tint,.82)
        point(x+.28*l*u+.76*w*v,h*.7,z+.28*l*v-.76*w*u,tint,.91)
        point(x+l*u,h,z+l*v,tint,1.31)
        idx.push(b,b+1,b+2,b+1,b+3,b+2,b+2,b+3,b+4)
        if(i>=5)continue
        const H=.27+rand()*.3,X=x+.089*u,Z=z+.089*v
        stem(x,-.03,z,X-x,H+.03,Z-z,.006,0x7f893f)
        if(!bloom){
          stem(X,H,Z,.066*u,.109,.066*v,.017,0xd1b777)
          continue
        }
        const color=style===3?0xffe9bc:style===4?0xf6b52c:0xa0a9ea
        for(let j=0;j<7;j++){
          const a=TAU*j/7,s=sin(a),c=cos(a),d=.052+.016*rand()
          const v=point(X,H,Z,0xe08421,1.16,3)
          point(X+d*c-.021*s,H+.024+.025*s,Z+d*s+.021*c,color,1.16,3)
          point(X+d*c+.021*s,H+.019+.025*s,Z+d*s-.021*c,color,.91,3)
          point(X+1.13*d*c,H+.035+.027*s,Z+1.13*d*s,color,1.26,3)
          idx.push(v,v+1,v+2,v+1,v+3,v+2)
        }
      }
      const g=new T.BufferGeometry()
      for(const [n,a,k] of [['position',p,3],['color',c,3],['habit',type,1]])g.setAttribute(n,new T.Float32BufferAttribute(a,k))
      g.setIndex(idx);g.computeVertexNormals()
      const mesh=new T.InstancedMesh(g,mat,small?Math.floor(cap*.48):cap)
      mesh.name=name;mesh.frustumCulled=false;mesh.userData.weather=false;mesh.receiveShadow=true
      mesh.count=0;mesh.visible=false;mesh.setColorAt(0,col);group.add(mesh)
      return {mesh,range:range*(small?.66:1)}
    }
    const palette=[brush(0,'Shale',146,48),brush(1,'Dry scrub',191,86),brush(2,'Foxtails',410,51),
      brush(3,'Field daisies',124,46),brush(4,'Buttercups',107,42),brush(5,'Blue flax',106,44)]
    function scatter(x,y,kind,w){
      if(!region.clear(x,y,.41*w)||protectedSite(x,y,.24*w)||!settlements.free(x,y,.55))return
      const h=ground(x,y)
      if(!Number.isFinite(h))return
      const id=key(floor(x/40),floor(y/40))
      if(!tiles.has(id))tiles.set(id,[])
      const p={x,y,h,w,kind,a:TAU*rand(),r:.72+.51*rand(),t:.72+.47*rand()}
      if(kind>1){p.herb=p.verge=true;p.z=h;register(p,plantID(x,y,'v'))}
      tiles.get(id).push(p)
    }
    const wild=(x,y)=>3+floor(1.48*(1+.51*sin(.13*x-.18*y)+.48*cos(.16*x+.05*y)))
    for(const {points,width} of region.roads){
      for(let i=1;i<points.length;i++){
        const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y,d=hypot(dx,dy)
        if(d<.01||hypot(x,y)>460&&rand()<.67)continue
        const u=dx/d,v=dy/d,side=rand()<.5?1:-1
        for(let j=0;j<4;j++){
          const kind=j===0?0:j===1&&rand()<.3?1:rand()<.52?2:wild(x,y)
          const t=d*rand(),r=side*(width*.5+(kind===0?.49:kind===1?1.76:.91)+rand()*.69)
          scatter(x+u*t-v*r,y+v*t+u*r,kind,.64+.73*rand())
        }
      }
    }
    // Banks divide plots. Use the perimeter rather than the cultivated strips.
    for(const [,,poly] of region.parcels){
      for(let j=0;j<poly.length;j++){
        const [x,y]=poly[j],[X,Y]=poly[(j+1)%poly.length]
        const d=hypot(X-x,Y-y)
        for(let t=rand()*4;t<d;t+=3+rand()*5){
          const a=x+(X-x)*t/d,b=y+(Y-y)*t/d
          scatter(a,b,rand()<.65?2:wild(a,b),.85+rand()*.66)
        }
      }
    }
    for(let i=0;i<1850;i++){
      const x=rand()*1120-560,y=rand()*1120-560,z=ground(x,y)
      const grade=hypot(ground(x+2,y)-z,ground(x,y+2)-z)
      if(grade<.51||grade>1.96)continue
      for(let j=0;j<5;j++){
        const a=x+rand()*7,b=y+rand()*7
        scatter(a,b,j===0?1:j===1?0:j===2?wild(a,b):2,.72+rand()*1.07)
      }
    }
    // Fill uncultivated banks underneath the local trees, leaving trunk
    // clearance, paths, courtyards and planted rows undisturbed. Append only
    // after the original placements so old forage IDs stay put.
    for(const p of plantings){
      if(hypot(p.x,p.y)>274)continue
      for(let j=0;j<7;j++){
        const a=rand()*TAU,r=.68+1.41*rand(),x=p.x+cos(a)*r,y=p.y+sin(a)*r
        if((valley.lane(x,y)?.edge??3)<.57||valley.water(x,y)!=null||abs(p.z-ground(x,y))>.58)continue
        scatter(x,y,j%3?2:wild(x,y),.73+.38*rand())
      }
    }
    const matrix=new T.Matrix4(),size=new V()
    let lastX=Infinity,lastY=Infinity,oldTier=-1,wasHidden=false
    return function tickVerge(x,y,hide,tier){
      if(hide&&wasHidden||!vergeRefresh&&!hide&&oldTier===tier&&hypot(x-lastX,y-lastY)<5)return
      oldTier=tier;wasHidden=hide
      vergeStamp++;vergeRefresh=false
      lastX=hide?Infinity:x;lastY=y
      for(const {mesh} of palette)mesh.count=0
      if(!hide)for(let i=floor(x/40)-3;i<=floor(x/40)+3;i++)for(let j=floor(y/40)-3;j<=floor(y/40)+3;j++){
        const list=tiles.get(key(i,j))
        if(!list)continue
        for(const p of list){
          const {mesh,range}=palette[p.kind]
          if(mesh.count>=mesh.instanceMatrix.count||(p.x-x)**2+(p.y-y)**2>(range*(1-tier*.113))**2)continue
          if(p.verge){p.stamp=vergeStamp;if(vergeHidden.has(p.id))continue}
          matrix.makeRotationY(p.a).scale(size.set(p.w,p.w*p.r,p.w)).setPosition(p.x,p.h,-p.y)
          mesh.setMatrixAt(mesh.count,matrix)
          mesh.setColorAt(mesh.count++,col.setRGB(p.t,p.t*(.97+.1*sin(p.x)),p.t*(.9+.13*cos(p.y))))
        }
      }
      for(const {mesh} of palette){
        mesh.visible=mesh.count>0
        if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
      }
    }
  }
  const verge=region?createVerges():null
  const seasonal=orchardFlight(T,group,ground,valley,gatherable)
  let cullX=Infinity,cullY=Infinity,cullKey=''
  // Long roadside runs can straddle the viewer and a distant slope. Select
  // detail per tree within those batches, repacking only on a band crossing
  // or a harvest. All views retain one submission per existing material.
  function selectDetail(zone,x,y,tier,mapDistance){
    const {o,high,low,plants}=zone,g=o.geometry
    let near=0,dirty=zone.version!==plantVersion
    const mult=(1+.28*tier)**2
    for(const row of plants){
      const {p}=row,range=(row.full?44:36)+p.h
      const full=mapDistance<range&&((x-p.x)**2+(y-p.y)**2)*mult<range*range
      if(full!==row.full){row.full=full;dirty=true}
      if(full)near++
    }
    if(!dirty)return
    zone.version=plantVersion
    if(!near||near===plants.length){
      g.setIndex(near?high:low);g.setDrawRange(0,Infinity)
      return
    }
    const mixed=zone.mixed??=new T.BufferAttribute(new high.array.constructor(high.count),1).setUsage(T.DynamicDrawUsage)
    let count=0
    for(const row of plants){
      const part=row.full?high.array.subarray(row.i,row.end):low.array.subarray(row.lo,row.last)
      mixed.array.set(part,count);count+=part.length
    }
    mixed.needsUpdate=true;g.setIndex(mixed);g.setDrawRange(0,count)
  }

  function tick(dt,time,s={},hillsides){
    const {cal={},w={},snow=0,x=0,y=0}=s
    const tier=s.tier||0
    if(verge)verge(x,y,s.mode==="map"||s.mode==="inside"||s.mode==="indoor",tier)
    const stage=(cal.term??({春:4,夏:8,秋:15,冬:21}[cal.season]||0))+(cal.offset||0)/(cal.length||15)
    seasonal(time,s,stage,hillsides,plantVersion)
    const leaf=smooth(2.51,4.72,stage)*(1-smooth(16,18.74,stage))
    const grass=smooth(2.18,5,stage)*(1-smooth(16.4,19.2,stage))
    const dry=1-smooth(12,39,(s.moisture??46)+(w.mm||0))
    const wet=min(1,(w.mm||0)/12+(s.pond||0)/130)
    shift.value.set(0,leaf,0,grass)
    growth.value.set(stage,dry,wet,0)
    climate.value.set(time||0,min(2.5,.26+(w.wind||0)*.271),w.glaze?.98:min(1,Math.sqrt(snow/25)+(w.frost?.166:0)),wet)
    contact.opacity=(.53+.38*leaf)*(1-.28*wet)
    const viewKey=(s.mode==='map'?1+floor((s.range||0)/9):0)+'/'+tier+'/'+(leaf>.001)+'/'+(grass>.001)
    if(cullKey===viewKey&&(cullX-x)**2+(cullY-y)**2<4)return
    cullKey=viewKey;cullX=x;cullY=y
    for(const zone of zones){
      const {o,isCard,range,bounds,shadow,high,low}=zone
      const c=bounds.center,d=hypot(x-c.x,y+c.z)-bounds.radius
      o.visible=(!isCard||(range<100?grass:leaf)>.001)&&(s.mode==='map'?range>=100:d<range)
      o.castShadow=o.visible&&!shadow&&range>=100&&d<38&&s.mode!=='map'
      if(o.visible&&!shadow&&range>=100){
        // Reuse the same vertices and animated branch anchors at both scales.
        const mapDistance=s.mode==='map'?(s.range??220)*.69:0
        if(bounds.radius>17)selectDetail(zone,x,y,tier,mapDistance)
        else{
          const distance=max(mapDistance,d*(1+.28*tier))
          const index=distance>52?low:distance<43?high:o.geometry.index
          if(o.geometry.index!==index)o.geometry.setIndex(index)
        }
      }
    }
  }
  return {tick,free,gatherable,setPlant,attachFruit,findPlant:(x,y,id)=>forageGrid.get(key(floor(x/8),floor(y/8)))?.find(p=>p.id===id)}
}

// Windfall and pollinators use the same tree and herb roots as gathering.
// The two wings of each insect turn around the thorax. All insects share a
// single draw, with one additional batch for drifting leaves or petals.
function orchardFlight(T,parent,ground,valley,gatherable){
  const {sin,cos,min,max,abs,PI,floor}=Math,tau=2*PI
  const seed=n=>{const v=sin(n*63.3481+3.727)*32525.976;return v-floor(v)}
  const ramp=t=>{const u=max(0,min(t,1));return u*u*(3-2*u)}
  const matrix=new T.Object3D(),tint=new T.Color()
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  // A butterfly passing the first-person camera must not fill the screen.
  mat.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed*=smoothstep(.22,.89,length(instanceMatrix[3].xyz-cameraPosition));
    `)
  }
  mat.customProgramCacheKey=()=>'orchard-flights-v1'
  function surface(wing){
    const pos=[],col=[],idx=[]
    function dot(x,y,z,tone){
      const n=pos.length/3
      pos.push(x,y,z);col.push(tone,tone,tone)
      return n
    }
    if(wing){
      // A scalloped dark border, radiating veins and a narrow body.
      const rim=[[.006,-.026],[.046,-.055],[.081,-.05],[.073,-.008],[.057,.005],
        [.069,.021],[.061,.041],[.03,.047],[.006,.019]]
      const c=dot(.024,.005,-.006,.81)
      for(let i=0;i<rim.length;i++){
        const [x,z]=rim[i],[dx,dz]=rim[(i+1)%rim.length]
        const j=dot(x*.81,.006+z*.12,z*.8,.31)
        for(const f of [.065,.93]){
          const u=x+(dx-x)*f,v=z+(dz-z)*f
          dot(u*.81,.006+v*.12,v*.8,1.14+.21*sin(i*3))
        }
        dot(dx*.81,.006+dz*.12,dz*.8,.31)
        dot(x*.83,.006+z*.12,z*.82,.051);dot(dx*.83,.006+dz*.12,dz*.82,.051)
        dot(x,.006+z*.16,z,.018);dot(dx,.006+dz*.16,dz,.018)
        idx.push(c,j,j+1,c,j+1,j+2,c,j+2,j+3,j,j+4,j+3,j+3,j+4,j+5,j+4,j+6,j+5,j+6,j+7,j+5)
      }
      const b=dot(.001,0,-.039,.033)
      dot(.006,.006,-.008,.044);dot(.001,0,.038,.021);dot(.001,-.005,0,.031)
      dot(.017,0,-.054,.016);dot(.004,0,-.031,.031)
      idx.push(b,b+1,b+2,b,b+2,b+3,b,b+4,b+5)
    }else{
      // Fold along the midrib so even the grounded leaf catches light.
      dot(0,.007,-.078,.64);dot(0,.014,.004,1.13);dot(0,.006,.081,1.05)
      for(const sign of [-1,1]){
        const a=dot(sign*.021,0,-.028,.58)
        dot(sign*.037,.001,.019,.83);dot(sign*.018,.009,.053,.92)
        idx.push(0,a,1,a,a+1,1,1,a+1,a+2,1,a+2,2)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(col,3))
    g.setIndex(idx);g.computeVertexNormals();return g
  }
  function stream(name,geometry,cap){
    const mesh=new T.InstancedMesh(geometry,mat,cap)
    mesh.name=name;mesh.userData.weather=false;mesh.frustumCulled=false
    mesh.count=0;mesh.visible=false;mesh.setColorAt(0,tint)
    for(const a of [mesh.instanceMatrix,mesh.instanceColor])a.setUsage(T.DynamicDrawUsage)
    parent.add(mesh);return mesh
  }
  const leaf=surface(false),wings=stream('Meadow butterflies',surface(true),32)
  const falling=stream('Canopy windfall',leaf,58),litter=stream('Fallen leaves',leaf,496)
  litter.receiveShadow=true
  function draw(mesh,x,h,z,pitch,yaw,roll,size,color){
    if(mesh.count>=mesh.instanceMatrix.count)return
    matrix.position.set(x,h,z)
    matrix.rotation.set(pitch,yaw,roll,'YXZ')
    matrix.scale.setScalar(size);matrix.updateMatrix()
    mesh.setMatrixAt(mesh.count,matrix.matrix)
    mesh.setColorAt(mesh.count++,tint.setHex(color))
  }
  function upload(mesh){
    mesh.visible=mesh.count>0
    if(mesh.visible)for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
      a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true
    }
  }
  // Stable origins, with small flower beds on the edges of the courtyard and
  // along the garden path where the nearest wildflower may be far away.
  const nectar=[[7.3,-5.25,.51],[-2.1,-.86,.92],[-2.2,-21.5,.99],[2.6,-21.5,.52],
    [2.1,-23.48,1.09],[-4.5,-25.47,.55],[8.5,-23.48,.5]].map(([x,y,h])=>({x,y,h,z:ground(x,y),herb:true}))
  const insects=[],drift=[]
  const autumn=[0xca6924,0xffba3e,0xe6891e,0xbc4e22,0xc59b32,0xe7b454]
  const spring=[0xffe7d9,0xffadbd,0xffe5e6,0xfac2b5,0xffd6e0,0xfff1e4]
  const colors=[0xffad22,0xffefba,0xf5d553,0xe98b24,0x85c6ef]
  let last='',cx=Infinity,cy=Infinity,prev=-1
  return (time,state,phase,hills,version)=>{
    const {x=0,y=0,w={},snow=0,hour=12,tier=0,mode}=state
    const petals=phase>=3.6&&phase<6.72,fall=phase>=12.8&&phase<18.8
    const calm=(w.wind||0)<6&&(w.mm||0)<.3&&!/雨|雷|雪|沙尘|雹|大风/.test(w.type||'')
    const flight=phase>=4.5&&phase<14.17&&hour>6.9&&hour<18.93&&calm&&(w.high??22)>12&&snow<.4
    const hidden=mode==='map'||state.inside||snow>=4||!(flight||petals||fall)
    if(hidden){
      wings.visible=falling.visible=litter.visible=false
      last='';return
    }
    const sign=[floor(phase*4),tier,flight,petals,fall,version,Math.round(snow)].join('/')
    if(sign!==last||(x-cx)**2+(y-cy)**2>3.7**2||drift.some(d=>d.p.removed)){
      cx=x;cy=y;last=sign;prev=-1
      insects.length=drift.length=litter.count=0
      const trees=[],blooms=[],reach=24-3*tier
      function nearby(p,d){
        if(p.removed||!Number.isFinite(p.z))return
        if(p.herb){if(flight&&d<=154)blooms.push({p,d})}
        else if(p.h>1&&((petals&&p.fruit)||fall))trees.push({p,d})
      }
      gatherable(x,y,reach,nearby)
      hills?.gatherable(x,y,reach,nearby)
      for(const p of nectar)nearby(p,(p.x-x)**2+(p.y-y)**2)
      const byNear=(a,b)=>a.d-b.d
      if(flight)for(const {p} of blooms.sort(byNear).slice(0,8-tier*2)){
        const a=p.x*.93-p.y*2.61
        for(let i=0;i<(phase<6?1:2);i++){
          const q=seed(a+i)
          insects.push({p,q,span:.63+1.17*q,size:.71+.42*seed(a*7+i),
            color:colors[floor(seed(a*2+i)*colors.length)]})
        }
      }
      const palette=fall?autumn:spring
      const amount=fall?.24+.76*ramp((phase-12.8)/3.5):.66
      const scatter=fall?amount*(1-ramp((phase-17.3)/1.21)):.81
      for(const {p} of trees.sort(byNear).slice(0,8-2*tier)){
        const start=p.kind===7?4.85:p.kind===1?4.26:3.82
        if(petals&&(phase<start||phase>start+1.91))continue
        const q=p.x*3.1+p.y*1.9
        const spread=p.h*(p.kind===4?.22:.39)
        for(let i=0;i<floor((62-7*tier)*amount);i++){
          const a=seed(q+i)*tau,r=spread*(.18+1.3*seed(q-i*2.74))
          const u=p.x+r*cos(a),v=p.y+r*sin(a),z=ground(u,v)
          if(!Number.isFinite(z)||abs(z-p.z)>1.44||valley.water(u,v)!=null)continue
          const lane=valley.lane(u,v)
          const surface=z+(!lane||lane.edge>.08?.009:lane.road.surface==='asphalt'?.05:.039)
          const size=(petals?.34:.97)*(.72+.49*seed(q+i*7.27))
          const color=palette[floor(seed(q+i*5.57)*palette.length)]
          const dx=ground(u+.08,v)-z,dz=ground(u,v-.08)-z
          draw(litter,u,surface,-v,-Math.atan2(sin(a)*dx+cos(a)*dz,.08),a,
            Math.atan2(cos(a)*dx-sin(a)*dz,.08),size,color)
          if(i<Math.ceil(7*scatter)&&scatter>.025){
            drift.push({p,a,u,v,surface,size,color,q:seed(q+i),top:p.z+p.h*(.55+.33*seed(q-i))})
          }
        }
      }
      upload(litter)
    }
    if(time-prev<.026&&time>=prev)return
    prev=time;wings.count=falling.count=0
    const wind=min(1,(w.wind||0)/7),dir=w.bearing??.68
    for(const {p,a,u,v,surface,size,color,q,top} of drift){
      const t=(q+time*(.126+.11*q+.046*wind))%1
      const arc=sin(t*PI),wave=sin(t*18+a),sway=arc*(.36+.46*q)
      const dx=sway*wave+.93*arc*wind*cos(dir),dz=sway*cos(11*t+a)+.93*arc*wind*sin(dir)
      const h=top+(surface-top)*t+.141*arc*wave
      draw(falling,u+.58*(1-t)*(p.x-u)+dx,h,-v+.58*(1-t)*(v-p.y)+dz,
        arc*(a+11*t),a+t*7,arc*wave*1.42,size*ramp(12*t)*ramp(11*(1-t)),color)
    }
    for(const {p,q,span,size,color} of insects){
      if(p.removed)continue
      const a=tau*q+time*(.73+.33*q),t=(q+time*(.081+.039*q))%1
      const fly=ramp(t*8)*(1-ramp((t-.76)*7))
      const u=p.x+span*fly*cos(a),v=p.y+span*fly*sin(a*1.81)
      const lift=.54+.32*sin(2.3*a)+.082*sin(8.1*a)
      const h=p.z+min(1.07,p.hill?p.h*.77:p.verge?p.w*.49:p.h??.38)+.08+fly*lift
      const flap=.5+.5*sin(time*(29+q*13)+q*19)
      const open=.87+.28*flap+fly*(.93*flap-.99)
      const yaw=Math.atan2(-sin(a),-1.81*cos(a*1.81)),bank=.33*fly*sin(a*2)
      for(const roll of [open,PI-open])draw(wings,u,h,-v,.16*fly*sin(2.3*a),yaw,roll+bank,size,color)
    }
    upload(wings);upload(falling)
  }
}
