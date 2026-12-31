// Roadside compounds sit within the provided settlement envelopes only.
// Placement and architecture are illustrative. They are not surveyed parcels.
// Plan coordinates in metres: east +x, north +y. GPU coordinates (x,height,-y).
function createSettlements(THREE,scene,world,ground,region={}){
  const T=THREE,{sin,cos,hypot,min,max,floor,ceil,sqrt,atan2,abs,PI}=Math
  const limit=region.limit??5200,villages=region.villages||[]
  const group=new T.Group()
  group.name='Settlement courtyards';group.userData.settlement=true;scene.add(group)
  const anchors=new Map()
  for(const source of region.yardAnchors||[]){
    if(!anchors.has(source.id))anchors.set(source.id,[])
    anchors.get(source.id).push(source)
  }
  const valid=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)
  const clamp=(x,a=0,b=1)=>max(a,min(b,x))
  let seed=70433
  function hashed(text){
    let h=563
    for(const ch of String(text))h=(h*157+ch.charCodeAt(0))%2147483647
    return h||1
  }
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const range=(lo,hi)=>lo+(hi-lo)*rand(),pick=list=>list[floor(list.length*rand())]
  function cells(){
    const data=new Map(),key=(x,y)=>x*65536+y
    return {
      put(o,x0,y0,x1,y1){
        for(let j=floor(y0/32);j<=floor(y1/32);j++)
          for(let i=floor(x0/32);i<=floor(x1/32);i++){
            const k=key(i,j)
            if(!data.has(k))data.set(k,[])
            data.get(k).push(o)
          }
      },
      get(x,y){return data.get(key(floor(x/32),floor(y/32)))||[]}
    }
  }
  const roadMap=cells(),routes=[],plots=cells(),obstacles=cells()
  const yards=[],landings=Object.create(null)
  for(const road of region.roads||[]){
    const line=road.points||road,half=max(.6,(road.width??5)*.5),path=[]
    let length=0,l=Infinity,b=l,r=-l,t=-l
    for(const p of line){
      const x=p[0]??p.x,y=p[1]??p.y
      if(!valid(x,y))continue
      if(path.length){
        const prev=path[path.length-1],dx=x-prev.x,dy=y-prev.y,d=hypot(dx,dy)
        if(d<.005)continue
        length+=d
        const h=half+14
        roadMap.put({x:prev.x,y:prev.y,dx,dy,half},min(prev.x,x)-h,min(prev.y,y)-h,max(prev.x,x)+h,max(prev.y,y)+h)
      }
      path.push({x,y,length})
      l=min(l,x);b=min(b,y);r=max(r,x);t=max(t,y)
    }
    if(length>8&&!road.excludeHomes)routes.push({path,half,l,r,b,t,length})
  }
  function along({path,length},d){
    d=clamp(d,0,length)
    let i=0,j=path.length-1
    while(j-i>1){const m=(i+j)>>1;if(path[m].length>d)j=m;else i=m}
    const a=path[i],b=path[j],q=(d-a.length)/(b.length-a.length)
    return {x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q}
  }
  function local(p,x,y){
    return [p.x+p.u*x-p.v*y,p.y+p.v*x+p.u*y]
  }
  function level(p,x,y){const [xx,yy]=local(p,x,y);return ground(xx,yy)}
  function separate(p,q){
    const dx=q.x-p.x,dy=q.y-p.y
    const c=abs(p.u*q.u+p.v*q.v),s=abs(p.v*q.u-p.u*q.v)
    return abs(dx*p.u+dy*p.v)>p.hw+q.hw*c+q.hd*s+1.46||
      abs(dy*p.u-dx*p.v)>p.hd+q.hw*s+q.hd*c+1.46||
      abs(dx*q.u+dy*q.v)>q.hw+p.hw*c+p.hd*s+1.46||
      abs(dy*q.u-dx*q.v)>q.hd+p.hw*s+p.hd*c+1.46
  }
  function meetsRoad(p){
    for(const s of roadMap.get(p.x,p.y)){
      const dx=s.x-p.x,dy=s.y-p.y
      const x=dx*p.u+dy*p.v,y=dy*p.u-dx*p.v
      const u=s.dx*p.u+s.dy*p.v,v=s.dy*p.u-s.dx*p.v
      const l=p.hw+s.half+.83,b=p.hd+s.half+.83
      // Separating axes of a line segment against a rotated building envelope.
      if(abs(x+u*.5)>l+.5*abs(u)||abs(y+v*.5)>b+.5*abs(v))continue
      if(abs(x*v-y*u)<=l*abs(v)+b*abs(u)+.001)return true
    }
    return false
  }
  function clear(x,y,r){
    if(abs(x)+r>limit-1||abs(y)+r>limit-1)return false
    if(region.clear&&region.clear(x,y,r)===false)return false
    if(region.water&&region.water(x,y)!=null)return false
    return true
  }
  function measure(p,x,y,hw,hd,n=3){
    let low=Infinity,high=-Infinity
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const z=level(p,x+hw*(2*i/n-1),y+hd*(2*j/n-1))
      low=min(low,z);high=max(high,z)
    }
    return {low,high,diff:high-low}
  }
  const exclusions=[...villages.map(s=>({x:s.x,y:s.y,radius:6})),...(region.areas||[])]
  function check(p){
    const {x,y,hw,hd}=p
    if(abs(x)>limit-10||abs(y)>limit-10||meetsRoad(p))return false
    for(const q of plots.get(x,y))if(!separate(p,q))return false
    for(const area of exclusions){
      const dx=area.x-x,dy=area.y-y
      const e=max(0,abs(dx*p.u+dy*p.v)-hw),f=max(0,abs(dy*p.u-dx*p.v)-hd)
      if(e*e+f*f<(area.radius??area.r??7)**2)return false
    }
    let lo=Infinity,hi=-Infinity
    for(const i of [-1,0,1])for(const j of [-1,0,1]){
      const [a,b]=local(p,i*hw,j*hd)
      if(!clear(a,b,.62))return false
      const h=ground(a,b)
      lo=min(lo,h);hi=max(hi,h)
      if(hi-lo>3.44)return false
    }
    const gate=level(p,0,-hd)
    if(abs(gate-p.entry.z)>1.52||!Number.isFinite(hi-lo))return false
    const {house}=p
    const bed=measure(p,house.x,house.y,house.w/2,house.d/2,5)
    if(bed.diff>1.93)return false
    p.z=ground(x,y);p.low=lo;p.high=hi
    house.floor=bed.high+.17;house.bottom=bed.low-.30
    return true
  }
  // Hand-registered courtyard centres take priority. Do not shift or procedurally
  // repopulate a settlement when even one of its footprints has been supplied.
  const omitted=[]
  for(const [id,sources] of anchors){
    const village=villages.find(s=>s.id===id)||{}
    const style=hashed([sources[0].x,sources[0].y].join('/'))%4
    for(const [n,item] of sources.entries()){
      const {x,y,a=0,w=17,d=14}=item
      const rectangle=r=>Array.isArray(r)&&r.length>=4&&r.slice(0,4).every(Number.isFinite)&&r[2]>=1.02&&r[3]>=1.02
      const main=rectangle(item.main)&&item.main[2]>=3.4&&item.main[3]>=2?item.main:null
      if(!valid(x,y)||!Number.isFinite(a)||w<(main?4:11)||d<(main?4:9)){
        omitted.push({id,n,why:'bad footprint'});continue
      }
      seed=hashed([n,y,x].join(','))
      const u=cos(a),v=sin(a),flip=item.flip??(rand()>.5?1:-1)
      const p={id,name:village.name,x,y,a,u,v,w,d,hw:w/2,hd:d/2,flip,seed,style,recorded:true,
        roofHint:item.roof,dist:hypot(x-(village.x??x),y-(village.y??y))}
      p.gateX=Number.isFinite(item.gateX)?clamp(item.gateX,1.7-p.hw,p.hw-1.7):0
      // The northern passage is between the west wall and the roof at the
      // foot of the court. Align the walking path with this narrow opening.
      if(main&&sources.length===26){
        p.planIndex=n
        if(n===0)p.gateX=-8.4
      }
      p.main=main
      if(Array.isArray(item.wings))p.wings=item.wings.filter(rectangle)
      let reason=''
      for(const i of [-1,-.5,0,.5,1])for(const j of [-1,-.5,0,.5,1]){
        const [xx,yy]=local(p,i*(p.hw-.1),j*(p.hd-.1))
        if(abs(xx)>limit||abs(yy)>limit)reason='boundary'
        else if(region.water&&region.water(xx,yy)!=null)reason='water'
        else if(region.anchorClear&&region.anchorClear(xx,yy,min(w,d)*.113)===false)reason='protected area'
      }
      if(reason){omitted.push({id,n,why:reason});continue}
      const houseWidth=clamp(item.run??w*range(.63,.82),min(8.6,w-1.43),w-1.43)
      const houseDepth=min(d*.406,max(4.37,d*range(.31,.364)))
      const house=p.house={x:flip*((w-houseWidth)*.5-.76),y:(d-houseDepth)*.5-.57,w:houseWidth,d:houseDepth}
      // Explicit dimensions are measured to eaves, not the structural wall.
      if(main)Object.assign(house,{x:main[0],y:main[1],w:main[2]-.495,d:main[3]-.56})
      const grade=measure(p,0,0,p.hw,p.hd,6)
      let bed=measure(p,house.x,house.y,house.w*.5,house.d*.5,6)
      // On a steep corner keep the outer gable against its original boundary
      // and shorten the uphill/downhill end of the room by part of one bay.
      if(!main&&bed.diff>1.93&&house.w>10.5){
        const shrink=min(1.22,house.w-9.9)
        const sx=house.x+shrink*p.flip*.5
        const next=measure(p,sx,house.y,(house.w-shrink)*.5,house.d*.5,6)
        if(next.diff+.14<bed.diff){
          house.x=sx;house.w-=shrink;bed=next
        }
      }
      if(!Number.isFinite(grade.diff+bed.diff)){omitted.push({id,n,why:'non-finite grade'});continue}
      p.z=ground(x,y);p.low=grade.low;p.high=grade.high
      house.floor=bed.high+.155;house.bottom=bed.low-.36
      // The landing is an open road-side position looking back at this gate.
      for(const t of [2.62,1.24,.46,-.65]){
        const [xx,yy]=local(p,p.gateX,-p.hd-t)
        if(!clear(xx,yy,.36))continue
        p.entry={x:xx,y:yy,z:ground(xx,yy),yaw:atan2(x+p.u*p.gateX-xx,yy-y-p.v*p.gateX)};break
      }
      yards.push(p);plots.put(p,p.x-32,p.y-32,p.x+32,p.y+32)
    }
  }
  // Each centre is associated with a road only where that road crosses the
  // envelope. No fallback row on a mountain, in a river or at the map edge.
  for(const [index,village] of villages.entries()){
    const {x:cx,y:cy,id=index}=village,radius=village.radius??110
    if(anchors.has(id)||!valid(cx,cy)||radius<20)continue
    seed=hashed([cx,cy,index].join('/'))
    const candidates=[],style=floor(rand()*4)
    for(const route of routes){
      const {half,l,b,r,t,length}=route
      if(l>cx+radius||r<cx-radius||b>cy+radius||t<cy-radius)continue
      const phase=range(-PI,PI),spacing=range(14.5,20.5)
      for(let trial=0;trial<2;trial++)for(const side of [-1,1]){
        for(let d=range(3,13);d<=length-3;d+=spacing*range(.81,1.21)+(rand()<.086?range(5,20):0)){
          const a=along(route,d)
          if(abs(a.x-cx)>radius+12||abs(a.y-cy)>radius+12)continue
          const e=along(route,d-7),f=along(route,d+7)
          if(hypot(f.x-e.x,f.y-e.y)<8)continue
          const direction=atan2(f.y-e.y,f.x-e.x)+(side<0?PI:0)
          // Neighbouring doorways share a lane. Individual foundations turn
          // towards the local contour and step around bends and garden plots.
          const w=range(12.76,19.34),depth=range(10.94,15.26)
          const recess=sin(.041*d+phase+side)
          const move=half+depth*.5+2.4+1.57*recess+range(.25,3.35)+(trial?range(.61,4.87):0)
          const gx=ground(a.x+5,a.y)-ground(a.x-5,a.y)
          const gy=ground(a.x,a.y+5)-ground(a.x,a.y-5)
          const slope=hypot(gx,gy)
          const turn=atan2(-gx,gy)-direction
          const ang=direction+clamp(.5*sin(turn*2)*min(1,slope*.78),-.31,.31)+range(-.132,.132)
          const x=a.x-sin(direction)*move,y=a.y+cos(direction)*move
          const dist=hypot(x-cx,y-cy)
          if(dist+max(w,depth)*.5>radius)continue
          const u=cos(ang),v=sin(ang)
          const entry={x:a.x,y:a.y,z:ground(a.x,a.y),yaw:atan2(x-a.x,a.y-y)}
          // Arrivals intentionally lie on the road. The plot exclusion field
          // includes the road itself and must only be tested off the lane.
          if(!Number.isFinite(entry.z)||region.water?.(entry.x,entry.y)!=null)continue
          const hh=range(3.97,5.03),hw=range(max(8.73,w*.59),min(14.79,w-1.62)),flip=rand()<.5?-1:1
          const house={x:flip*((w-hw)*.5-.78),y:(depth-hh)*.5-.57,w:hw,d:hh}
          const p={id,name:village.name,x,y,a:ang,u,v,w,d:depth,hw:w/2,hd:depth/2,
            house,flip,entry,style,seed:floor(rand()*2147483466)+1,dist}
          if(check(p))candidates.push(p)
        }
      }
    }
    // Visit close, level sites first. Reject isolated, disjoint outliers.
    const score=p=>p.dist+10*(p.high-p.low)+11*sin(p.x*.048+phaseShift)*cos(p.y*.044)
    const phaseShift=style*1.45
    candidates.sort((a,b)=>score(a)-score(b))
    const accepted=[]
    for(const p of candidates){
      if(accepted.length>=(village.maxYards??32))break
      if(!candidates.some(q=>q!==p&&hypot(q.x-p.x,q.y-p.y)<50&&separate(p,q)))continue
      if(accepted.some(q=>!separate(p,q)))continue
      accepted.push(p)
    }
    for(const p of accepted){
      if(!accepted.some(q=>q!==p&&hypot(q.x-p.x,q.y-p.y)<50))continue
      yards.push(p)
      plots.put(p,p.x-26,p.y-26,p.x+26,p.y+26)
      if(!landings[id])landings[id]=p.entry
    }
  }

  function free(x,y,r=.22){
    if(r>2){
      for(const p of plots.get(x,y)){
        const a=x-p.x,b=y-p.y
        if(hypot(max(0,abs(a*p.u+b*p.v)-p.hw),max(0,abs(b*p.u-a*p.v)-p.hd))<=r)return false
      }
    }
    for(const q of obstacles.get(x,y)){
      const dx=x-q.x,dy=y-q.y
      const u=max(0,abs(dx*q.u+dy*q.v)-q.hw),v=max(0,abs(dy*q.u-dx*q.v)-q.hd)
      if(u*u+v*v<=r*r)return false
    }
    return true
  }
  function block(p,x,y,w,d,wall=null){
    const [a,b]=local(p,x,y),half=hypot(w,d)*.5+2
    obstacles.put({x:a,y:b,u:p.u,v:p.v,hw:w/2,hd:d/2,wall},a-half,b-half,a+half,b+half)
  }

  // One material for opaque walls, trim, plants and roofs. The per-vertex
  // surface profile keeps the map and pedestrian view on the same weather.
  const weather={value:new T.Vector4()},plant={value:new T.Vector4()},clock={value:0}
  const lights={value:new T.Vector2(0,0)}
  // Each channel retains its own grain at window, wall and courtyard scales.
  // A shared mip chain keeps grit stable on thin silhouettes and at distance.
  const grit=(()=>{
    const size=256,d=new Uint8Array(size*size*4)
    let k=35539
    for(let i=0;i<d.length;i++)d[i]=((k=k*16807%2147483647)>>>12)&255
    const m=new T.DataTexture(d,size,size,T.RGBAFormat)
    m.wrapS=m.wrapT=T.RepeatWrapping;m.magFilter=T.LinearFilter
    m.minFilter=T.LinearMipmapLinearFilter;m.generateMipmaps=true;m.needsUpdate=true
    return {value:m}
  })()
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  material.customProgramCacheKey=()=>'settlement-v9'
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{wallSeed:grit,houseRain:weather,houseSeason:plant,houseTime:clock,homeLights:lights})
    const vars='uniform vec4 houseRain,houseSeason;uniform float houseTime;uniform vec2 homeLights;varying vec4 houseSurface;varying vec3 housePos;varying vec4 wallRelief;\n'
    s.vertexShader=vars+'attribute vec3 homeProfile;attribute vec4 wearProfile;\n'+s.vertexShader.replace('#include <begin_vertex>',[
      '#include <begin_vertex>',
      'houseSurface=vec4(homeProfile,objectNormal.y);',
      'if(homeProfile.z==9.){',
      '  transformed.x+=homeProfile.y*.074*houseRain.w*sin(1.5*houseTime+position.z);',
      '  transformed.y-=homeProfile.y*.122*houseRain.x;',
      '}',
      'housePos=transformed;wallRelief=wearProfile;'
    ].join('\n')).replace('#include <shadowmap_vertex>', T.ShaderChunk.shadowmap_vertex.replace('directionalLightShadows[ i ].shadowNormalBias','(directionalLightShadows[ i ].shadowNormalBias + (homeProfile.z>12.5 && homeProfile.z<13.5 ? .021 : 0.))'))
    s.fragmentShader=vars+'uniform sampler2D wallSeed;\n'+s.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'float surfaceID=houseSurface.z;',
      'vec2 st=houseSurface.xy;',
      'vec3 tone=diffuseColor.rgb;',
      'float closeFade=1.-smoothstep(20.,69.,length(cameraPosition-housePos));',
      'float top=smoothstep(.15,.92,houseSurface.w);',
      'float grain=.5+.25*sin(housePos.x*3.2+housePos.z*1.8)+.25*sin(housePos.z*4.7);',
      'if(surfaceID>.5&&surfaceID<2.5&&closeFade>0.){',
      '  bool earth=surfaceID>1.5;',
      '  vec2 uv=st/(earth?vec2(.44,.202):vec2(.268,.096));',
      '  uv.x+=.5*mod(floor(uv.y),2.);',
      '  float unit=fract(sin(dot(floor(uv),vec2(3.4,6.2)))*2437.5);',
      '  vec2 gap=min(fract(uv),1.-fract(uv));',
      '  float line=1.-smoothstep(.017,.066,min(gap.x*2.,gap.y));',
      '  tone=mix(tone,mix(tone*(.83+.29*unit),vec3(.38,.30,.20),line*(earth?.34:.63)),closeFade);',
      '}',
      'if(surfaceID>2.5&&surfaceID<3.5)tone*=.961+.049*grain+.012*sin(st.x+2.*st.y);',
      'if(surfaceID>3.5&&surfaceID<5.5){',
      '  float sheet=fract(st.x*.897);',
      '  float tinShade=fract(sin(floor(st.x*.897)*13.85+49.07)*179.74);',
      '  float bleaching=.039+.128*grain+.05*tinShade;',
      '  tone=mix(tone,vec3(.368,.383,.39),bleaching);',
      '  if(surfaceID<4.5){',
      '    tone*=.92+.12*tinShade+closeFade*(.101*cos(37.*st.x)-.096*step(.966,sheet));',
      '    tone=mix(tone,vec3(.28,.12,.059),.48*step(.82,tinShade)*smoothstep(.72,.934,grain));',
      '  }else{',
      '    vec2 tile=fract(st*vec2(5.6,3.8));',
      '    tone*=.984+closeFade*(.117*cos(6.283*tile.x)-.223*smoothstep(.858,.972,tile.y));',
      '  }',
      '}',
      'if(surfaceID>15.5&&surfaceID<17.5){',
      '  float patina=.51+.214*sin(housePos.y*2.14+housePos.z*.72)+.273*cos(housePos.x*.93-3.01*housePos.y);',
      '  float flake=fract(sin(dot(floor(st*32.),vec2(2.91,6.28)))*723.61);',
      '  float stains=.156*smoothstep(.35,.88,patina)+.078*grain;',
      '  if(surfaceID<16.5){',
      '    float seam=smoothstep(.929,.998,fract(st.y*3.17+.061*sin(st.x*2.+st.y)));',
      '    tone*=1.018-stains+closeFade*(.075*flake-.082*seam);',
      '  }else{',
      '    float lime=smoothstep(.694,.949,patina+.122*flake)*(1.-.828*smoothstep(.19,1.78,st.y));',
      '    tone=mix(tone*(1.-stains*.73),vec3(.303,.186,.096),lime*.76);',
      '  }',
      '}',
      'if(surfaceID>17.5&&surfaceID<19.5){',
      '  bool timber=surfaceID<18.5;',
      '  float along=fract(st.x*(timber?8.:15.));',
      '  float edge=step(.921,along);',
      '  float plank=sin(st.x*112.+1.35*sin(8.11*st.y));',
      '  tone*=1.-closeFade*(edge*.285+.063*plank);',
      '  if(timber&&abs(st.x-.5)<.008)tone*=.52;',
      '}',
      // The fractional portion carries one persistent room identifier.
      'if(surfaceID>6.5&&surfaceID<7.5){',
      '  float family=clamp((surfaceID-7.)*2.2,0.,1.);',
      '  float lamp=smoothstep(.01+.25*family,.73+.26*family,homeLights.x);',
      '  float shut=smoothstep(family*.51,family*.51+.36,homeLights.y);',
      '  lamp*=mix(1.,step(.838,family)*.48,shut);',
      '  vec2 f=abs(st-.5);',
      '  float trim=max(max(f.x,f.y*.99),(1.-abs(st.y-.704)*3.3)*.49);',
      '  float frameMask=smoothstep(.459,.473,trim);',
      '  tone=mix(tone*(.68+.56*st.y),vec3(.412,.411,.349),frameMask);',
`
      // Drapes are inside the sash. Daylight picks out the upper lights;
      // a downcast view sees more of the dark room, not a painted sky.
      if(closeFade>.0){
        vec3 gaze=normalize(housePos-cameraPosition);
        float angle=gaze.x+gaze.z*.47;
        float band=.025+.026*sin(angle*7.)+.016*sin(19.*angle)+.009*sin(72.*angle);
        float sky=smoothstep(band-.009,band+.01,gaze.y);
        vec3 reflected=mix(vec3(.046,.065,.06),vec3(.188,.258,.326),sky)*(.92+.145*sin(angle*33.+gaze.y*27.));
        float opening=.15+.265*fract(family*2.21);
        float curtains=smoothstep(opening-.022,opening,abs(st.x-.50+.11*(family-.5)));
        float pleat=.53+.35*sin(67.*st.x)+.107*cos(139.*st.x+.78*st.y);
        vec3 cloth=mix(vec3(.24,.186,.103),vec3(.406,.375,.319),family)*(.8+.62*pleat);
        float daylight=1.-homeLights.x;
        vec3 velvet=mix(tone*.42,cloth,curtains*.76*(1.-step(.68,st.y)));
        float inset=smoothstep(.012,.086,.5-max(f.x,f.y));
        tone=mix(tone,velvet*(.46+.54*inset),closeFade*(1.-frameMask));
        totalEmissiveRadiance+=reflected*(1.-frameMask)*(.21+.19*family)*daylight*closeFade;
      }
`,
      '  float fabric=.86+.09*sin(57.*st.x)+.05*sin(32.*st.x);',
      '  float pane=mix(.84,(1.-.967*frameMask)*fabric*(1.16-.59*f.y),smoothstep(0.,.24,closeFade));',
      '  vec3 tungsten=mix(vec3(1.,.397,.093),vec3(1.,.689,.33),fract(family*3.49));',
      '  totalEmissiveRadiance+=tungsten*lamp*pane*(1.15+.45*family);',
      '}',
      'if(surfaceID>7.5&&surfaceID<8.5){',
      '  vec2 f=abs(st-.5);',
      '  if(f.x<.01||f.x>.47||f.y>.47)tone*=.46;',
      '  if(st.y>.83&&f.x<.45&&f.x>.015){',
      '    tone=vec3(.063,.102,.127);',
      '    totalEmissiveRadiance+=vec3(.76,.385,.12)*homeLights.x*(1.-homeLights.y);',
      '  }',
      '  if(abs(f.x-.23)+abs(st.y-.55)*1.43<.085)tone=vec3(.635,.035,.022);',
      '}',
      'if(surfaceID>8.5&&surfaceID<9.5){',
      '  vec2 f=2.*(st-.5);',
      '  float dots=fract(sin(dot(floor(st*49.),vec2(4.37,1.59)))*2731.4);',
      '  float edge=length(f)+.089*cos(f.x*15.+sin(f.y*8.))+.103*cos(f.y*14.+sin(f.x*11.));',
      '  if(edge>.634+.287*dots || dots>houseSeason.x*.913)discard;',
      '  tone=mix(tone,vec3(.47,.257,.054),houseSeason.y);',
      '  tone=mix(tone,vec3(.872,.548,.459),.76*houseSeason.z*smoothstep(.54,.878,dots));',
      '  tone*=(.71+.51*st.y)*(.9+.24*dots);',
      '  top=.14+.81*st.y;',
      '}',
      'if(surfaceID>9.5&&surfaceID<10.5){if(houseSeason.w<.001)discard;tone*=houseSeason.w;}',
      'if(surfaceID>10.5&&surfaceID<11.5)tone*=1.+.095*sin(st.x*13.);',
      'if(surfaceID>11.5&&surfaceID<12.5)tone=mix(tone,vec3(.44,.47,.51),step(.867,fract(st.x*12.))*.76);',
      'if(surfaceID>12.5&&surfaceID<13.5){',
      '  float soilPatch=.5+.249*cos(housePos.z*2.55+sin(housePos.x*2.66))+.239*cos(housePos.x*3.85);',
      '  float water=smoothstep(.47,.76,houseRain.y-.58*soilPatch);',
      '  if(surfaceID>13.067){',
      '    bool clearing=surfaceID>13.212;',
      '    float entryX=(surfaceID-(clearing?13.25:13.10))*25.;',
      '    float side=min(st.x,1.-st.x);',
      '    float margin=1.-smoothstep(.041,.179,abs(st.x-entryX));',
      '    float ragged=.023+soilPatch*.089+.05*grain;',
      '    float outside=min(side*1.73,min(st.y+.24*margin,(1.-st.y)*2.6));',
      '    if(outside<ragged*(clearing?1.:.367))discard;',
      '    tone*=.874+.125*smoothstep(.042,.189,outside);',
      '  }',
      '  tone*=.929+.091*soilPatch;',
      '  tone=mix(tone,vec3(.153,.177,.174),water*.86);',
      '}',
      'if(surfaceID>14.5&&surfaceID<15.5)totalEmissiveRadiance+=vec3(2.7,1.33,.48)*homeLights.x*(1.-homeLights.y);',
      'if(surfaceID>13.5&&surfaceID<14.5){',
      '  vec2 uv=st/vec2(.511,.252);',
      '  uv.x+=.5*mod(floor(uv.y),2.);',
      '  vec2 seam=min(fract(uv),1.-fract(uv));',
      '  float line=1.-smoothstep(.017,.048,min(seam.x*2.,seam.y));',
      '  tone*=1.-.23*line*closeFade;',
      '}',
`
      // Patched lime, fired masonry, old timber and rain runs on sheet-metal.
      if(closeFade>.001&&surfaceID<19.5){
        vec2 p=housePos.xz+housePos.y*vec2(.472,1.011);
        vec3 speck=texture2D(wallSeed,p*.3587).rgb-.5;
        vec3 sand=texture2D(wallSeed,p*.0616+.03).rgb-.5;
        vec3 stain=texture2D(wallSeed,p*.00811+.28).rgb-.5;
        bool masonry=surfaceID>.5&&surfaceID<3.5||surfaceID>15.5&&surfaceID<17.5||surfaceID>13.5&&surfaceID<14.5;
        float falloff=1.-smoothstep(.035,.18,length(fwidth(p)));
        if(masonry){
          float chalk=surfaceID>2.5&&surfaceID<3.5?1.:0.;
          float salt=smoothstep(.391,.76,.94*stain.g+.71*sand.b+.39*speck.g);
          float rain=texture2D(wallSeed,vec2(housePos.x*.077-housePos.z*.027,housePos.y*.006)).b;
          float foot=1.-smoothstep(.04,.72+.31*stain.g,st.y);
          float shade=1.-smoothstep(.015,.51,max(0.,wallRelief.w-st.y));
          float age=.18*stain.r+.098*sand.r+.154*speck.g+.082*speck.b;
          float marks=shade*(.28+.18*rain)+foot*(.13+.096*stain.r);
          tone*=1.+closeFade*(age*(1.06-.51*chalk)+salt*.15-marks-.021);
          if(chalk>.5){
            vec2 tile=fract(st/vec2(.294,.10));
            vec2 edge=min(tile,1.-tile);
            float fw=clamp(length(fwidth(st))*4.,.006,.19);
            float crease=(1.-smoothstep(.011,.024+fw,min(edge.x*2.94,edge.y)))*(.028/(.028+fw));
            tone*=1.-crease*falloff*.34;
          }else if(surfaceID<2.5){
            bool earth=surfaceID>1.5;
            vec2 brick=(st+.004*(speck.gr+stain.gb))/(earth?vec2(.44,.202):vec2(.268,.096));
            brick.x+=.5*mod(floor(brick.y),2.);
            vec2 f=fract(brick);
            // Thin rounded lips left by worn mortar.
            float lip=1.-smoothstep(.046,.11,min((1.-f.x)*2.,1.-f.y));
            float under=1.-smoothstep(.034,.109,min(f.x*2.,f.y));
            tone*=1.+falloff*closeFade*(.15*lip-.21*under);
          }
        }else if(surfaceID>12.5&&surfaceID<13.5){
          vec2 dh=abs(wallRelief.xy)-wallRelief.zw;
          float shade=1.-smoothstep(.0,1.43,length(max(dh,vec2(0.))));
          vec2 joint=abs(fract(p/2.14+.13)-.5);
          float crack=smoothstep(.495,.499,max(joint.x,joint.y)+.00056*speck.r);
          float stone=smoothstep(.38,.53,speck.g+.27*sand.b+.15*stain.g);
          tone*=1.+closeFade*(.23*speck.r+.14*sand.g+.11*stain.r-.45*shade-.16*stone-.08*crack*falloff);
        }else if(surfaceID>3.5&&surfaceID<5.5){
          float rust=texture2D(wallSeed,vec2(st.x*.067,st.y*.004)).r;
          tone*=1.+closeFade*(.12*speck.g+.17*stain.b+.08*sand.b+.15*(rust-.5));
          if(surfaceID<4.5)tone+=vec3(.007,.012,.019)*falloff*smoothstep(.16,.99,cos(st.x*37.));
        }else if(surfaceID>17.5||surfaceID>7.5&&surfaceID<8.5){
          float grainY=texture2D(wallSeed,vec2(st.x*.82+.018*sin(st.y*8.),st.y*.05)).r-.5;
          tone*=1.+closeFade*(.29*grainY+.14*speck.r+.12*stain.g);
        }else if(surfaceID<.5)tone*=1.+closeFade*(.18*speck.r+.12*stain.b);
      }
`,
      'tone*=1.-houseRain.y*(.164+.239*top);',
      'float snow=clamp(houseRain.x*(1.23-.29*grain),0.,1.);',
      'tone=mix(tone,vec3(.76,.82,.875)*(.86+.2*grain),top*max(snow,houseRain.z));',
      'diffuseColor.rgb=tone;'
    ].join('\n'))
  }

  // Prevent hidden leaves casting rectangular shadows through winter.
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  depth.customProgramCacheKey=()=>'settlement-v9-depth'
  depth.onBeforeCompile=s=>{
    s.uniforms.houseSeason=plant
    s.vertexShader='attribute vec3 homeProfile;varying vec3 homeCast;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nhomeCast=homeProfile;')
    s.fragmentShader='uniform vec4 houseSeason;varying vec3 homeCast;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',[
      '#include <clipping_planes_fragment>',
      'if(homeCast.z>8.5&&homeCast.z<9.5&&length(homeCast.xy-.5)>.44*houseSeason.x)discard;',
      'if(homeCast.z>9.5&&homeCast.z<10.5&&houseSeason.w<.001)discard;'
    ].join('\n'))
  }
  const cache=new Map(),clusters=[],V=T.Vector3
  const v1=new V(),v2=new V()
  function color(c){
    if(!cache.has(c))cache.set(c,new T.Color(c))
    return cache.get(c)
  }
  function batch(){
    const verts=[],normals=[],col=[],attr=[],wear=[],index=[],closeIndex=[]
    let p,distant=true
    function keep(visible){distant=visible}
    function set(yard){p=yard}
    function point(x,y,z){return new V(p.x+x*p.u-y*p.v,z,-p.y-x*p.v-y*p.u)}
    function quad(a,b,c,d,paint,type=0,width=1,height=1){
      const first=verts.length/3,tint=color(paint)
      const normal=v1.subVectors(b,a).cross(v2.subVectors(d,a)).normalize()
      const tone=type===13?1:1+.044*sin(first*31)
      if(type===7)type+=.45*((p.seed%879+first*37)%883)/883
      let j=0
      for(const v of [a,b,c,d]){
        verts.push(v.x,v.y,v.z)
        normals.push(normal.x,normal.y,normal.z)
        col.push(tint.r*tone,tint.g*tone,tint.b*tone)
        if(type===13&&p.house){
          const dx=v.x-p.x,dy=-v.z-p.y
          wear.push(dx*p.u+dy*p.v-p.house.x,dy*p.u-dx*p.v-p.house.y,p.house.w*.5,p.house.d*.5)
        }else wear.push(0,0,0,height)
        if(type===13&&p.apron!=='gate'){
          const dx=v.x-p.x,dy=-v.z-p.y,entry=p.gateX/p.w+.5
          attr.push((dx*p.u+dy*p.v)/p.w+.5,(dy*p.u-dx*p.v)/p.d+.5,
            (p.apron==='open'?13.25:13.10)+entry*.04)
        }else attr.push(j===1||j===2?width:0,j>=2?height:0,type)
        j++
      }
      const target=distant?index:closeIndex
      target.push(first,first+1,first+2,first,first+2,first+3)
    }
    function box(x,y,z,w,d,h,c,type=0,noTop=false){
      const l=x-w/2,r=x+w/2,f=y-d/2,b=y+d/2
      const a=point(l,f,z),q=point(r,f,z),e=point(r,b,z),u=point(l,b,z)
      const A=point(l,f,z+h),Q=point(r,f,z+h),E=point(r,b,z+h),U=point(l,b,z+h)
      quad(a,q,Q,A,c,type,w,h);quad(q,e,E,Q,c,type,d,h)
      quad(e,u,U,E,c,type,w,h);quad(u,a,A,U,c,type,d,h)
      if(!noTop)quad(A,Q,E,U,c,0,w,d)
    }
    function panel(x,y,z,w,h,c,type=0){
      quad(point(x-w*.5,y,z),point(x+w*.5,y,z),point(x+w*.5,y,z+h),point(x-w*.5,y,z+h),c,type)
    }
    function top(x,y,z,w,d,c,type=0,slope=0){
      quad(point(x-w/2,y-d/2,z-slope/2),point(x+w/2,y-d/2,z-slope/2),
        point(x+w/2,y+d/2,z+slope/2),point(x-w/2,y+d/2,z+slope/2),c,type,type===12?1:w,d)
    }
    function rod(x1,y1,z1,x2,y2,z2,r,c,n=5,tip=r){
      const start=point(x1,y1,z1),end=point(x2,y2,z2),axis=end.clone().sub(start).normalize()
      const U=new V(0,1,0)
      if(abs(axis.y)>.95)U.set(1,0,0)
      const side=new V().crossVectors(axis,U).normalize(),across=new V().crossVectors(axis,side)
      const frustum=(q,k,theta)=>q.clone().addScaledVector(side,k*cos(theta)).addScaledVector(across,k*sin(theta))
      let a=frustum(start,r,0),b=frustum(end,tip,0)
      for(let i=1;i<=n;i++){
        const t=2*PI*i/n,s=frustum(start,r,t),e=frustum(end,tip,t)
        quad(a,s,e,b,c);a=s;b=e
      }
    }
    function finish(name,detail){
      if(!verts.length)return null
      const g=new T.BufferGeometry()
      for(const [k,values] of [['position',verts],['normal',normals],['color',col],['homeProfile',attr]]){
        g.setAttribute(k,new T.Float32BufferAttribute(values,3))
      }
      g.setAttribute('wearProfile',new T.Float32BufferAttribute(wear,4))
      g.userData.silhouette=index.length
      for(const k of closeIndex)index.push(k)
      g.setIndex(index);g.computeBoundingSphere()
      const mesh=new T.Mesh(g,material)
      mesh.name='Settlement '+name
      mesh.userData.settlement=true;mesh.customDepthMaterial=depth
      mesh.castShadow=detail;mesh.receiveShadow=true;group.add(mesh)
      return mesh
    }
    return {set,keep,quad,point,box,panel,top,rod,finish,count:()=>index.length}
  }

  // The measured roof rectangles stay fixed. The openings, wall finishes
  // and state of repair below are interpretations at courtyard scale.
  // Each row gives enclosure, facade, wall height, room height, roof tone,
  // front door position as a fraction of frontage and the porch treatment.
  const courtPlans=[
    ['court','wash',1.57,3.07,0x9f9d94,-.16,'lintel'],
    ['bank','adobe',.89,2.79,0x985138,.19,'timber'],
    ['yard','lime',.92,3.19,0x88a8bd,.29,'bay'],
    ['return','earth',1.12,2.91,0x989488,.15,'store'],
    ['bare','adobe',.68,2.73,0xa89c83,.21,'plain'],
    ['lime','wash',1.54,3.12,0x934942,.14,'lintel'],
    ['stakes','brick',.84,2.86,0x6588a1,-.09,'plain'],
    ['corner','brick',1.74,3.29,0x8e4937,.055,'timber'],
    ['return','lime',1.24,3.14,0x85a6bc,-.223,'store'],
    ['breach','earth',.96,2.85,0x8c4c37,.155,'timber'],
    ['court','wash',1.63,3.24,0xb4aea1,-.115,'lintel'],
    ['bank','adobe',.81,2.91,0xa79b88,-.253,'plain'],
    ['wood','earth',.93,2.71,0x92816e,.19,'timber'],
    ['return','brick',1.29,2.83,0x849fb7,.02,'plain'],
    ['yard','lime',.77,3.26,0x618ab2,-.214,'bay'],
    ['break','earth',1.01,2.86,0x948b77,-.067,'timber'],
    ['bare','brick',.74,2.98,0x889fae,.14,'store'],
    ['brick','cream',1.72,3.21,0x749ac2,-.24,'lintel'],
    ['bank','adobe',.84,2.79,0x738eaa,.213,'plain'],
    ['lime','lime',1.47,3.36,0x7497b4,.107,'bay'],
    ['breach','earth',1.06,2.89,0xafa089,-.219,'timber'],
    ['return','adobe',1.23,2.92,0x985741,.185,'store'],
    ['brick','brick',1.51,3.13,0xa49e8e,-.081,'lintel'],
    ['yard','wash',.78,3.11,0x8eabbd,.226,'bay'],
    ['wood','earth',1.02,2.87,0xab9f88,-.193,'timber'],
    ['bare','brick',.71,3.11,0x7b9cb1,.211,'store']
  ]
  // Small fruit trees in the few wider, uncovered corners. Keep a clear line
  // between the street and the main door of the smaller courts.
  const fruitCorners={0:[3.79,-2.91],5:[-1.83,-6.36],7:[9.94,-8.03],
    10:[-8.01,-7.24],12:[4.04,-2.64],19:[-8.94,-7.21]}
  // Heights in metres. Side/rear coverage follows the lot extents.
  // Front returns are lengths relative to the available space to each jamb.
  const fences={
    court: ['gate','brick',1,1,1,1,1],
    brick: ['gate','brick',1,1,.87,1,1],
    lime:  ['gate','lime',1,1,1,1,1],
    corner:['gate','brick',.19,1,.42,1,1],
    return:['gap','brick',.82,1,.65,.46,.73],
    breach:['gap','loess',1,.61,.92,.69,.52],
    break: ['gap','loess',.55,.88,.69,.41,1],
    wood:  ['gap','wood',1,.62,.84,.58,.92],
    bank:  ['open','loess',.54,.24,1,0,0],
    yard:  ['open','stone',.22,.49,.72,0,0],
    stakes:['open','wood',.71,.29,.78,0,0],
    bare:  ['open','none',0,0,0,0,0]
  }
  const finishes={
    wash:[3,[0xe5e1d5,0xd6d4c8,0xe0dccc],[0x334d5c,0x495a60,0x744031]],
    lime:[17,[0xdacfb5,0xe2dcc4,0xd4c8b3],[0x495e5b,0x586665,0x764632]],
    cream:[3,[0xdbbf96,0xe3cda4,0xe0c6a1],[0x744334,0x784239]],
    brick:[1,[0xb57155,0xaa6345,0x96543c,0xb77758],[0x354f52,0x793f36,0x583f34]],
    adobe:[2,[0xb89365,0xbaa17c,0xb49670],[0x6c4c37,0x5e4538,0x594532]],
    earth:[16,[0xba986d,0xb29369,0xc3a378],[0x664532,0x584233,0x6e4833]]
  }
  const roofTiles=[0x8b523f,0xa85839,0x7b4837,0x875344,0x955f46]
  const concrete=[0x9b9588,0xa3978a,0x978d82,0xa69c8f,0xa59f94]
  const roofing=[0x6e88a0,0x8b9792,0x58769b,0x9e735f]
  const blueSheets=[0x819ba8,0x627e9e,0x7794b8,0x708da1,0x4d77a9,0x839fb8]
  function style(p){
    const plan=p.design
    const surface=plan?.[1]??pick([
      ['brick','lime','brick','earth','cream'],
      ['adobe','brick','earth','lime','adobe'],
      ['wash','lime','brick','wash','brick'],
      ['wash','cream','brick','adobe','lime']
    ][p.style])
    const old=surface==='earth'||surface==='adobe'
    const [skin,walls,doors]=finishes[surface]
    p.facade=surface;p.type=skin;p.wall=pick(walls)
    p.belt=old?pick([0x907353,0x85735a,0x977e5a]):pick([0x797369,0x6a655a,0x7d6755,0x896e5d])
    p.trim=old?pick([0x8c6f52,0x766148,0x9f865e]):pick([0xdacfb8,0xbeb5a6,0xc1afa6,0xe0dbca])
    p.door=pick(doors);p.sash=old?pick([0x735139,0x745945,0x526460]):pick([0xd4d6cc,0xa8b6b4,0x555e62,0x73503c])
    p.tile=old?rand()<.71:rand()<.22
    p.metal=p.roofHint==='blue'||(!p.roofHint&&rand()<[.46,.21,.41,.28][p.style])
    if(p.metal||p.roofHint==='brick')p.tile=true
    if(p.roofHint==='flat')p.tile=false
    p.roof=plan?.[4]??pick(p.metal?blueSheets:p.tile?roofTiles:concrete)
    p.fenceMode=plan?.[0]??pick(old?['wood','breach','bank','return','break','court','bare']:
      ['court','lime','brick','return','stakes','corner','yard','brick','wood','bare'])
    const [apron,material]=fences[p.fenceMode]
    p.apron=apron;p.fenceMaterial=material
    p.fence=material==='brick'?pick(finishes.brick[1]):material==='lime'?pick(finishes.lime[1]):
      material==='wood'?0x866442:material==='stone'?0x8c7962:pick(finishes.earth[1])
    p.cap=pick([0x918779,0x80796c,0x817865,0x8b5e47])
    p.hwall=plan?.[2]??(apron==='gate'?range(1.39,1.87):range(.72,1.17))
    p.house.h=plan?.[3]??(old?range(2.76,3.03):range(2.96,3.37))
    p.porch=plan?.[6]??pick(old?['plain','timber','plain','store']:['lintel','timber','lintel','plain','store'])
    p.solar=!old&&!p.tile&&rand()<.49
    p.shed=p.w>=12.4&&p.d>=10.7&&rand()<(p.recorded?.71:.56)
    p.fwidth=range(1.48,1.97)
    p.openHouse=p.porch==='bay'||p.porch==='store'
    p.old=old
    p.floorPaint=old?pick([0xb59f7c,0xae966e,0xb69d7b]):pick([0xb5a38e,0xab997e,0xaf9f8f,0xb7ab98])
    // Keep steps, door and eaves in register. In narrow courts the widest
    // uncluttered bay takes priority over a decorative entrance.
    const h=p.house,aim=h.x+h.w*(plan?.[5]??range(-.193,.193))
    let score=Infinity
    for(const u of [aim,h.x,h.x+h.w*.18,h.x-h.w*.18,p.gateX??0]){
      if(abs(u-h.x)>h.w*.5-1.16)continue
      const conflict=(p.wings||[]).some(([a,b,w,d])=>abs(a-u)<w*.5+1.16&&abs(b-h.y+h.d*.5+.88)<d*.5+.99)
      const d=abs(aim-u)+(conflict?30:0)
      if(d<score){p.entrance=u;score=d}
    }
    p.entrance??=h.x
  }
  const terrainAxis=region.axis||(()=>{
    const samples=[]
    scene.traverse(o=>{
      const match=/^LoessTile_(\d+)_0$/.exec(o.name)
      if(!match)return
      const data=o.geometry.attributes.position
      for(let i=0;i<data.count&&data.getZ(i)===data.getZ(0);i++)samples[+match[1]+i]=data.getX(i)
    })
    return samples.length===region.n?samples:null
  })()
  // Clip the packed-earth courtyard to every underlying DEM triangle.
  // The porch, driving surface and the walker's feet share an exact grade.
  function courtyard(p,m,paint){
    const {point,quad}=m,A=p.hw-.158,B=p.hd-.158,axis=terrainAxis
    const corner=(a,b)=>point(a,b,level(p,a,b)+.016)
    if(!axis){
      const nx=ceil(A*.91),ny=ceil(B*.91),grid=[]
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        grid.push(corner(A*(2*i/nx-1),B*(2*j/ny-1)))
        if(!i||!j)continue
        const k=grid.length-1
        quad(grid[k-nx-2],grid[k-nx-1],grid[k],grid[k-1],paint,13)
      }
      return
    }
    groundCells(p,A,B,polygon=>{
      const v=polygon.map(q=>corner(q[0],q[1]))
      for(let j=1;j+1<v.length;j+=2)quad(v[0],v[j],v[j+1],v[j+2]||v[j+1],paint,13)
    })
  }
  // An extremum of a piecewise-linear terrain patch can occur where the
  // footprint crosses a mesh edge. Checking only room corners misses it.
  function footing(p,x,y,w,d){
    if(!terrainAxis)return measure(p,x,y,w*.5,d*.5,18)
    const [cx,cy]=local(p,x,y),q={x:cx,y:cy,u:p.u,v:p.v}
    let low=Infinity,high=-Infinity
    groundCells(q,w*.5,d*.5,vertices=>{
      for(const [a,b] of vertices){
        const h=level(q,a,b)
        low=min(low,h);high=max(high,h)
      }
    })
    return Number.isFinite(low+high)?{high,low,diff:high-low}:measure(p,x,y,w*.5,d*.5,18)
  }
  function groundCells(p,A,B,visit){
    const axis=terrainAxis
    function index(a){
      let i=0,j=axis.length-1
      while(i+1<j){const n=(i+j)>>1;if(a<axis[n])j=n;else i=n}
      return i
    }
    function clip(list,k,sign,extent){
      const out=[]
      if(!list.length)return out
      let q=list[list.length-1],a=sign*q[k]-extent
      for(const r of list){
        const b=sign*r[k]-extent
        if((a<0)!==(b<0)){
          const t=a/(a-b)
          out.push([q[0]+(r[0]-q[0])*t,q[1]+(r[1]-q[1])*t])
        }
        if(b<0)out.push(r)
        a=b;q=r
      }
      return out
    }
    const toLocal=(u,v)=>[(u-p.x)*p.u+(v-p.y)*p.v,(v-p.y)*p.u-(u-p.x)*p.v]
    function facet(polygon){
      for(const sign of [-1,1])polygon=clip(clip(polygon,0,sign,A),1,sign,B)
      if(polygon.length>=3)visit(polygon)
    }
    const da=abs(p.u)*A+abs(p.v)*B,db=abs(p.u)*B+abs(p.v)*A
    const right=index(p.x+da),back=index(p.y+db)
    for(let i=index(p.x-da);i<=right;i++)for(let j=index(p.y-db);j<=back;j++){
      const l=axis[i],r=axis[i+1],b=axis[j],t=axis[j+1]
      const sw=toLocal(l,b),ne=toLocal(r,t)
      facet([sw,toLocal(r,b),ne]);facet([sw,ne,toLocal(l,t)])
    }
  }
  // A side building has its own local frame. Its long wall faces the open
  // courtyard, so doors and windows work even when the compound is rotated.
  function wingBuilding(p,m,part){
    const [x,y,w,d,kind]=part
    const vertical=d>w,sign=vertical?(x<0?1:-1):(y<0?-1:1)
    const [a,b]=local(p,x,y)
    const q={x:a,y:b,u:sign*(vertical?-p.v:p.u),v:sign*(vertical?p.u:p.v),seed:p.seed}
    const {box,quad,top,panel,point,rod}=m
    const W=vertical?d:w,D=vertical?w:d
    const wallW=W-.26,wallD=D-.31,front=-wallD*.5,rear=-front
    const grade=footing(q,0,0,wallW+.055,wallD+.065)
    const base=grade.high+.103,foot=grade.low-.28
    const open=kind==='shed',metal=kind==='blue',utility=metal||open
    const c=open?pick(roofing):metal?pick(blueSheets):kind==='brick'?pick(roofTiles):pick(concrete)
    const old=kind==='brick'||p.old
    const surface=old?pick(['adobe','earth','brick']):metal?pick(['brick','lime','brick']):pick(['lime','wash','brick'])
    const [profile,plasters,doors]=finishes[surface]
    const wall=pick(plasters),door=pick(doors),bar=old?0x6e5035:0x565a57
    const roof=base+(open?range(2.17,2.47):utility?range(2.57,2.95):range(2.54,2.84))
    m.set(q);m.keep(true)
    if(open){
      // A lean-to sheds water away from the masonry house. The bay is open
      // between posts, with a narrow foot embedded under the uneven floor.
      const y1=front+.09,y2=rear-.07,n=max(1,ceil(wallW/3.56))
      box(0,y2,foot,wallW,.14,roof-foot+.161,wall,profile)
      block(q,0,y2,wallW,.14)
      for(let j=0;j<=n;j++){
        const u=(j/n-.5)*(wallW-.18)
        box(u,y1,foot,.122,.122,roof-foot-.11,bar)
        block(q,u,y1,.14,.14)
      }
      box(0,y1,roof-.26,wallW,.147,.15,bar)
      top(0,0,roof,W,D,c,4,.33)
      panel(0,-D/2,roof-.25,W,.096,0x546268)
      m.keep(false)
      for(let j=0;j<=n;j++){
        const u=(j/n-.5)*(wallW-.18)
        if(j<n)rod(u,y1,roof-.698,u+min(.465,wallW*.36),y1,roof-.212,.041,bar,4)
        if(j>0)rod(u,y1,roof-.698,u-min(.465,wallW*.36),y1,roof-.212,.041,bar,4)
        rod(u,y1,roof-.18,u,y2,roof+.112,.056,bar,4)
      }
    }else{
      block(q,0,0,wallW+.07,wallD+.08)
      box(0,0,foot,wallW+.04,wallD+.04,base-foot+.18,p.belt,14,true)
      box(0,0,base+.18,wallW,wallD,roof-base-.18,wall,profile,true)
      if(kind==='flat'){
        box(0,0,roof-.09,W,D,.154,c)
        box(0,rear-.027,roof+.059,wallW+.098,.129,.132,wall,profile)
      }else{
        const ridge=roof+min(metal?.576:.823,D*(metal?.112:.154))
        for(const side of [-1,1]){
          const u=side*wallW/2
          quad(point(u,front,roof),point(u,rear,roof),point(u,0,ridge),point(u,0,ridge),wall)
          top(0,D*side*.25,(ridge+roof)*.5,W,D*.5,c,metal?4:5,(roof-ridge)*side)
          panel(0,side*D*.5,roof-.11,W,.118,metal?0x57666f:0x5e4b41)
        }
        box(0,0,ridge-.045,W,.148,.082,metal?0x899597:0x7c4a39)
      }
      // Long storage rooms have repeated loading bays, while a short
      // masonry wing has a single timber door and a small raised window.
      const n=max(1,floor(wallW/(metal?6.75:6.36)+.49)),span=wallW/n
      const offset=rand()>.5?1:-1
      for(let j=0;j<n;j++){
        const cx=span*(j+.5-n*.5)
        const dw=min(metal?2.19:old?1.007:1.293,span*.508)
        const faceHeight=metal?2.26:old?1.97:2.089
        const doorX=cx+(span>2.79?offset*span*.197:0)
        panel(doorX,front-.024,base+.008,dw,faceHeight,door,metal?19:old?18:8)
        box(doorX,front-.048,base+faceHeight+.002,dw+.167,.179,.085,old?bar:p.trim)
        if(span>2.79){
          const ww=min(metal?1.276:1.64,span*.299)
          const u=cx-offset*span*.243,bottom=base+(metal?1.106:.87),wh=metal?.888:1.145
          panel(u,front-.032,bottom,ww,wh,0x405862,7)
          m.keep(false)
          box(u,front-.039,bottom-.064,ww+.083,.132,.069,old?bar:p.trim)
          box(u,front-.06,bottom,.041,.04,wh,old?bar:p.sash)
          m.keep(true)
        }
      }
    }
    m.set(p);m.keep(false)
  }

  // A real opening has no hidden blocker. Record only physical wall, rail
  // and post segments. Interpolate the footing separately under each bay.
  function enclose(p,m,busy){
    const {box,rod,point,quad}=m,A=p.hw,B=p.hd
    const {fwidth:g,gateX:door,hwall:height,fenceMode:kind}=p
    const [apron,material,left,right,rear,fl,fr]=fences[kind]
    const wood=material==='wood',soil=material==='loess',rock=material==='stone'
    const width=wood?.118:soil?.356:rock?.29:.212
    const step=width*.5+.025
    const texture=soil?16:rock?14:material==='lime'?17:1
    const rough=kind==='breach'||kind==='break'
    p.walls=[]
    function wall(ax,ay,bx,by,broken=false){
      const len=hypot(bx-ax,by-ay)
      if(len<.086)return
      const x=bx-ax,y=by-ay,along=abs(x)>abs(y)
      const put=(cx,cy,z,L,W,H,col,type=0)=>box(cx,cy,z,along?L:W,along?W:L,H,col,type)
      // Preserve the actual height of every bay, including broken ends on slopes.
      const span={ax,ay,bx,by,width,material,tops:[],forward:along?x>0:y>0,along}
      p.walls.push(span)
      block(p,(ax+bx)/2,(ay+by)/2,abs(x)+(along?0:width),abs(y)+(along?width:0),span)
      if(wood){
        const n=ceil(len/1.98)
        let prev
        for(let j=0;j<=n;j++){
          const u=ax+x*j/n,v=ay+y*j/n,z=level(p,u,v)
          box(u,v,z-.185,.104,.106,height+.143+range(-.027,.093),p.fence,18)
          if(prev){
            span.tops.push(max(z,prev.z)+height+.05)
            for(const h of [.31,.763]){
              const z0=h*height
              rod(prev.u,prev.v,prev.z+z0,u,v,z+z0,.048,0x806143,5)
            }
            if(j%3===2)rod(prev.u,prev.v,prev.z+.28*height,u,v,z+.769*height,.039,0x755a43,4)
          }
          prev={u,v,z}
        }
        return
      }
      const n=max(1,ceil(len/(soil?1.47:rock?2.17:3.51)),ceil(abs(level(p,ax,ay)-level(p,bx,by))/.212))
      const run=len/n
      for(let j=0;j<n;j++){
        const cx=ax+x*(j+.5)/n,cy=ay+y*(j+.5)/n
        let low=Infinity,high=-Infinity
        for(let k=0;k<=4;k++){
          const z=level(p,ax+x*(j+k*.25)/n,ay+y*(j+k*.25)/n)
          low=min(low,z);high=max(high,z)
        }
        const toe=low-.217,wear=broken&&j+2>=n?(j+1===n?.49:.78):1
        const cap=high+height*wear+(soil?range(-.083,.04):rock?range(-.026,.024):0)
        span.tops.push(cap+(soil?.025:rock?0:.067))
        if(soil){
          // The lower courses of a weathered earth wall are broader.
          const lo=width*.5,hi=width*.361,r=run*.5+.004
          const at=(a,b,h)=>along?point(cx+a,cy+b,h):point(cx-b,cy+a,h)
          const l=at(-r,-lo,toe),q=at(r,-lo,toe),e=at(r,lo,toe),u=at(-r,lo,toe)
          const edge=cap+range(-.026,.025)
          const L=at(-r,-hi,cap),Q=at(r,-hi,edge),E=at(r,hi,edge),U=at(-r,hi,cap)
          quad(l,q,Q,L,p.fence,16,run,cap-toe);quad(q,e,E,Q,p.fence,16,width,cap-toe)
          quad(e,u,U,E,p.fence,16,run,cap-toe);quad(u,l,L,U,p.fence,16,width,cap-toe)
          quad(L,Q,E,U,0xb2946d)
          continue
        }
        put(cx,cy,toe,run,width,cap-toe,p.fence,texture)
        if(!rock){
          put(cx,cy,cap-.007,run,width+.054,.065,p.cap)
          if(material==='lime')put(cx,cy,toe-.008,run,width+.018,high-toe+.192,p.belt,14)
          if(!broken&&height>1.43&&j+1<n){
            const u=ax+x*(j+1)/n,v=ay+y*(j+1)/n
            box(u,v,level(p,u,v)-.13,.286,.286,height+.24,p.fence,texture)
          }
        }
      }
    }
    const back=B-step,front=-B+step
    const sides=A-step
    for(const s of [-1,1]){
      const span=s<0?left:right
      if(span>0)wall(s*sides,back,s*sides,back-span*(back-front),rough||span<.98)
      const leg=s<0?fl:fr
      if(leg>0){
        const x=s*(A-width-.021),end=door+s*g
        if((x-end)*s>.097)wall(x,front,x+(end-x)*leg,front,rough)
      }
      if(apron!=='gate')continue
      const xx=door+s*g,z=level(p,xx,-B)
      const leaf=door+(g+.264)*s
      if(!busy(leaf,-B+1.03,.108,1.762,true,false)){
        const bottom=max(level(p,leaf,-B+.218),level(p,leaf,-B+1.03),level(p,leaf,-B+1.872))+.029
        block(p,leaf,-B+1.03,.108,1.762)
        box(leaf,-B+1.03,bottom,.075,1.71,1.402,p.door)
      }else (p.folded??={})[s]=true
      box(xx,-B+.09,z-.26,.413,.424,height+.77,p.fence,texture)
      block(p,xx,-B+.09,.42,.43)
    }
    if(rear>0){
      const l=-A+width+.021,r=-l
      const offset=p.flip>0?0:1-rear
      wall(l+(r-l)*offset,back,l+(r-l)*(offset+rear),back,rough)
    }
  }

  // Room widths vary from utility sheds to long rows of occupied bays.
  // Give the front door a clear pier and split wide spans at masonry piers.
  function faceRooms(p,m){
    const {x,y,w,d}=p.house,z=p.house.floor,f=y-d*.5,b=y+d*.5
    const {panel}=m,entrance=p.entrance
    const old=p.old,store=p.openHouse
    const dw=p.doorWidth=min(store?1.93:old?1.13:1.452,w*.375)
    const dh=p.doorHeight=store?2.45:old?2.142:2.334
    const countX=store?4.17:old?3.13:3.61
    p.windows=[]
    function span(l,r){
      if(r-l<.729)return
      const n=max(1,floor((r-l)/countX+.51)),spacing=(r-l)/n
      for(let i=0;i<n;i++){
        const u=l+(i+.5)*spacing
        const width=min(old?1.405:store?1.614:2.394,spacing*(store?.51:old?.645:.764))
        const h=old?1.267:store?1.081:1.613,base=old?.858:store?1.154:.762
        const blocked=(p.wings||[]).some(([a,b,w,d])=>abs(u-a)<(w+width)*.5&&abs(f-b)<.27+d*.5)
        if(blocked)continue
        p.windows.push({u,width,h,base})
        panel(u,f-.032,z+base,width,h,old?0x455156:store?0x4c5e60:0x3e5662,7)
      }
    }
    span(x-w*.5+.23,entrance-dw*.5-.195)
    span(entrance+dw*.5+.195,x+w*.5-.23)
    const n=max(1,floor(w/(old?5.41:4.13)))
    for(let j=0;j<n;j++){
      const xx=x+w*((j+.5)/n-.5)
      panel(xx,b+.026,z+(store?1.384:1.113),min(1.48,w*.283),store?.746:1.127,0x45545c,7)
    }
    panel(entrance,f-.037,z+.01,dw,dh,p.door,old?18:store?19:8)
  }

  // Keep the whole edge on the bank side of an existing wall. The road-facing
  // edge and gate are open. Only lots cut into a slope need this masonry.
  function underpin(p,m){
    if(p.planIndex===undefined)return
    const {quad,point}=m
    for(const side of [-1,1,0]){
      const span=(side?p.hd:p.hw)-.41
      const at=(u,d)=>side?[side*(p.hw+d),u]:[u,p.hd+d]
      const cnt=ceil(2*span/.94)
      for(let j=0;j<cnt;j++){
        const u=-span+(j+.5)*span*2/cnt
        const rim=level(p,...at(u,0)),lo=level(p,...at(u,2.18))
        if(rim-lo<.39)continue
        const w=span/cnt-.008
        const z0=level(p,...at(u-w,0)),z1=level(p,...at(u+w,0))
        const end=min(1.26,.72*(rim-lo))
        const courses=ceil(end/.227)
        const pt=(s,t)=>point(...at(u+s*w,.03+.095*t),s===1?z1+.11-t*end:z0+.11-t*end)
        for(let r=0;r<courses;r++){
          const col=[0x92765c,0x95846c,0x836f58,0xa99278,0x99826c][(r+j*7+p.planIndex)%5]
          quad(pt(-1,(r+1)/courses),pt(1,(r+1)/courses),pt(1,r/courses),pt(-1,r/courses),col,14)
        }
      }
    }
  }
  function build(p,m){
    const {box,panel,top,point,quad,rod}=m
    const room=p.house
    const pad=footing(p,room.x,room.y,room.w+.053,room.d+.052)
    room.bottom=pad.low-.26
    room.floor=pad.high+.15
    p.design=courtPlans[p.planIndex]
    seed=p.seed;style(p);m.set(p)
    const {x,y,w,d,h}=p.house,z=p.house.floor,f=y-d/2,b=y+d/2
    const roof=z+h,base=p.house.bottom
    const A=p.hw,B=p.hd,door=p.gateX??0
    p.gateX=door
    const gate=p.fwidth=min(p.fwidth,A-abs(door)-.432)
    const planned=p.main||p.wings||door!==0
    const parts=p.wings||[]
    const busy=(cx,cy,width,depth,checkHouse=true,checkGate=true)=>{
      if(!planned)return false
      const hits=(u,v,a,b)=>abs(cx-u)<(width+a)*.5+.06&&abs(cy-v)<(depth+b)*.5+.06
      return abs(cx)+width*.5>A||abs(cy)+depth*.5>B||
        (checkHouse&&(hits(x,y,w+.46,d+.49)||hits(p.entrance,f-.78,2.58,1.62)))||
        (checkGate&&hits(door,-B+1.15,2*gate+.71,2.38))||
        parts.some(r=>hits(r[0],r[1],r[2],r[3]))
    }
    m.keep(false)
    courtyard(p,m,p.floorPaint)
    m.keep(true);underpin(p,m)
    m.keep(true)
    block(p,x,y,w+.25,d+.23)
    box(x,y,base,w+.052,d+.05,z-base+.235,p.belt,14,true)
    box(x,y,z+.235,w,d,h-.235,p.wall,p.type,true)
    if(!p.old||p.tile)box(x,y,roof-.194,w+.115,d+.115,.105,p.old?0x796249:p.trim,0,true)
    if(p.tile){
      const depth=d*.5+.28,ridge=roof+depth*(p.metal?range(.132,.216):range(.218,.318))
      p.crest=ridge
      for(const s of [-1,1]){
        const u=x+s*w*.5
        // The two coincident ridge vertices close the gable as a triangle.
        quad(point(u,f,roof),point(u,b,roof),point(u,y,ridge),point(u,y,ridge),p.wall)
        top(x,y+depth*s/2,(ridge+roof)*.5,w+.495,depth+(p.main?0:.04),p.roof,p.metal?4:5,(roof-ridge)*s)
        panel(x,y+s*depth,roof-.135,w+.493,.15,p.metal?0x596979:0x59453a)
      }
      box(x,y,ridge-.047,w+.489,.141,.086,p.metal?0x8fa6b7:0x794d3e)
    }else{
      box(x,y,roof-.103,p.main?p.main[2]:w+.34,p.main?p.main[3]:d+.36,.219,p.roof)
    }
    m.keep(false)
    enclose(p,m,busy)
    m.keep(true)
    faceRooms(p,m)
    m.keep(false)
    const stepHeight=max(.07,z-level(p,p.entrance,f-.784))
    const span=.302*min(5,max(1,ceil(stepHeight/.182)))+.139
    const stepWidth=p.doorWidth+.696
    p.hasSteps=!busy(p.entrance,f-span*.5-.025,stepWidth,span,false)
    if(p.hasSteps)block(p,p.entrance,f-span*.5-.025,stepWidth,span)
    for(const part of parts)wingBuilding(p,m,part)
    const awningDepth=min(1.32,(p.d-d)*.167)
    if((p.porch==='timber'||p.porch==='bay'||p.seed%7===3)&&p.d>11.6&&p.w>13.2&&
       awningDepth>.42&&!busy(x,f-awningDepth*.5,w+.228,awningDepth,false)){
      m.keep(true)
      const c=p.metal&&rand()<.72?p.roof:pick([0x688391,0x7a756a,0x786853,0x72878a])
      box(x,f-awningDepth*.5,z+2.65,w+.228,awningDepth,.103,c)
      for(const s of [-1,1]){
        const ex=x+s*(w*.5-.242),ey=f-awningDepth+.118,bot=level(p,ex,ey)-.21
        box(ex,ey,bot,.121,.121,z+2.65-bot,0x63534b)
        block(p,ex,ey,.126,.126)
      }
      if(w>=11.5&&!p.wings){
        const ww=min(3.23,p.w-w-1.96),dd=d-.54
        const [gx,gy]=[-p.flip*(A-.57-ww*.5),y+.25]
        if(ww>1.59&&!busy(gx,gy,ww+.27,dd+.28)){
          const bed=footing(p,gx,gy,ww,dd)
          const lo=bed.low-.22,hi=bed.high+2.47
          box(gx,gy,lo,ww,dd,hi-lo,p.fence,p.type,true)
          box(gx,gy,hi,ww+.27,dd+.28,.171,pick(roofing))
          panel(gx,gy-dd*.5-.02,bed.high+.08,1.16,2.14,p.door,8)
          block(p,gx,gy,ww+.12,dd+.13)
        }
      }
    }
    m.keep(false)
    if(p.shed&&!p.wings&&(!planned||f>-.1)&&!busy(-p.flip*(A-1.81),-1.47,2.91,5.78)){
      const sx=-p.flip*(A-1.81),sy=-1.47
      const length=min(range(3.1,5.4),2*(B-2.91),2*(f-sy-.48)),shed=footing(p,sx,sy,2.74,length)
      const edge=shed.high+2.12,low=shed.low-.29
      p.lean={sx,sy,length,edge,low}
      m.keep(true)
      const rear=sx-p.flip*1.302
      box(rear,sy,low,.13,length,edge-low+.038,p.fence,p.type)
      block(p,rear,sy,.15,length)
      for(const s of [-1,1]){
        const ey=sy+s*(length*.5-.089),ex=sx+1.23*p.flip
        box(ex,ey,low,.127,.127,edge-low+.19+s*.165*(length-.178)/(length+.38),0x695036)
        block(p,ex,ey,.18,.18)
      }
      top(sx,sy,edge+.19,2.91,length+.38,pick(roofing),4,.33)
      block(p,sx-.64*p.flip,sy,.884,min(2.78,length-.19))
    }
    m.keep(false)
    // Short branches carry many small angled sprays. The dry winter crown
    // keeps its fine twigs after the leaves have dropped.
    const marked=fruitCorners[p.planIndex]
    const chance=rand(),tx=marked?.[0]??p.flip*(A-1.76),ty=marked?.[1]??-.97
    const canPlant=marked||(!p.design&&chance<(p.old?.35:.427)&&p.d>=12.1&&p.w>=12.7)
    if(canPlant&&!busy(tx,ty,marked?2.56:3.41,marked?2.56:3.82)){
      const tz=level(p,tx,ty)
      const th=range(2.18,2.86),bend=range(-.16,.16),stem=tz+th*.48
      p.tree={tx,ty,tz,th}
      rod(tx,ty,tz-.223,tx+bend,ty,stem,.105,0x765845,6,.069)
      rod(tx+bend,ty,stem,tx-bend,ty+.21,tz+th*.94,.069,0x70553f,5,.027)
      block(p,tx,ty,.212,.212)
      for(let j=0;j<7;j++){
        const theta=j*2.399,dist=range(.51,1.04)*(1-j*.036)
        const base=stem+th*.061*j
        const start=tx+bend*(1-.26*j),north=ty+j*.026
        const u=start+dist*.69*cos(theta),v=north+dist*.69*sin(theta)
        const z=base+range(.305,.497)
        rod(start,north,base,u,v,z,.035,0x70523d,4,.016)
        for(let i=0;i<3;i++){
          const a=theta+range(-1.45,1.45),reach=range(.196,.416)
          const cx=u+reach*cos(a),cy=v+reach*sin(a),cz=z+range(.156,.47)
          rod(u,v,z,cx,cy,cz,.017,0x75583e,3,.005)
          for(let k=0;k<2;k++){
            const phi=a+k*1.53,r=range(.218,.397),rise=range(.18,.396)
            const dx=r*cos(phi),dy=r*sin(phi),tilt=range(-.147,.147)
            quad(point(cx-dx,cy-dy,cz-rise*.54),point(cx+dx,cy+dy,cz-rise*.45),
              point(cx+dx*.94-tilt*sin(phi),cy+dy*.91+tilt*cos(phi),cz+rise*.93),
              point(cx-dx*.81-tilt*sin(phi),cy-dy*.86+tilt*cos(phi),cz+rise),
              pick([0x687e3e,0x526634,0x637b37,0x788c4e,0x587340]),9)
          }
        }
      }
    }
    // Raised plots stay to one side of the entrance and clear of the doorway.
    const gx=p.flip*(A-2.4),gy=-B+1.36
    const gw=min(3.14,2*(A-gate-2.71)),gd=1.38
    p.beds=[]
    if(gw>1.66&&p.seed%5<2&&!busy(gx,gy,gw,gd)&&measure(p,gx,gy,gw*.5,gd*.5).diff<.4&&
       (!p.tree||abs(p.tree.tx-gx)>gw*.5+.37||abs(p.tree.ty-gy)>gd*.5+.37)){
      for(let j=0;j<3;j++){
        const ex=gx+gw*(j-1)/3,grade=measure(p,ex,gy,gw/6,gd/2,2)
        const z0=grade.low-.16,z1=grade.high+.096
        box(ex,gy,z0,gw/3-.019,gd,z1-z0,0x704b31,0,true)
        top(ex,gy,z1,gw/3-.019,gd,0x84583e,11)
        p.beds.push([ex,gy,z1])
      }
      block(p,gx,gy,gw,gd)
    }
  }

  function finishHouse(p,m){
    const {box,panel,top,rod,quad,point}=m
    m.set(p);seed=p.seed*3%2147483647
    const {x,y,w,d,h}=p.house,z=p.house.floor,f=y-d/2,b=y+d/2
    const roof=z+h
    if(!p.tile){
      for(const s of [-1,1]){
        box(x,y+s*(d*.5+.038),roof+.113,w+.22,.134,.218,p.trim)
        box(x+s*(w*.5+.048),y,roof+.113,.108,d+.018,.218,p.trim)
      }
      if(p.solar&&d>2.86&&w>3.8){
        const a=x+w*.2,t=y-.83,low=roof+.113
        top(a,t,low+.383,1.68,1.09,0x29394b,12,.651)
        for(const s of [-1,1]){
          const q=a+s*.765
          box(q,t+.52,low,.054,.054,.815,0x4a5558)
          rod(q,t-.55,low+.079,q,t+.51,low+.782,.034,0xacbab8,4)
        }
        rod(a-.904,t+.54,low+.872,a+.904,t+.54,low+.872,.184,0xbfc5bb,10)
        for(const s of [-1,1])box(a+.897*s,t+.54,low+.711,.035,.314,.322,0x434f54)
      }
    }
    const u=p.entrance,dw=p.doorWidth,dh=p.doorHeight
    const stackX=x-p.flip*w*.356
    if(!p.openHouse||p.seed%3===0){
      const height=p.old?.751:1.015
      box(stackX,b-.63,roof-.074,.369,.353,height+.074,p.belt,p.old?2:1)
      box(stackX,b-.63,roof+height-.021,.465,.446,.091,p.belt)
      rod(stackX,b-.63,roof+height+.058,stackX,b-.63,roof+height+.27,.119,0x544a40,7)
    }
    // Lintels, recessed jambs and low sills adapt to each bay and door.
    const timber=p.porch==='timber',trim=timber?0x70513b:p.trim
    const shade=p.porch==='lintel'?.688:timber?.479:.246
    const cornice=z+dh+.052
    box(u,f-shade*.34,cornice,dw+.504,shade,.122,trim)
    box(u,f-.104,z+dh-.061,.214,.157,.079,0xf3d6a7,15)
    const couplets=!p.openHouse&&p.seed%9<2
    if(couplets)panel(u,f-shade*.86,cornice+.014,dw+.119,.097,0x932c22)
    for(const s of [-1,1]){
      const side=u+s*(dw*.5+.058)
      box(side,f-.068,z,.108,.143,dh+.071,trim)
      if(couplets)panel(side,f-.143,z+.131,.103,dh-.143,0x942d20)
      if(!p.old&&!p.openHouse)box(x+s*(w*.5-.107),f-.039,z+.176,.182,.111,h-.299,p.belt)
      if(p.seed%4!==1){
        const e=x+s*w/2+s*.009
        quad(point(e,y-.57,z+1.169),point(e,y+.57,z+1.169),
          point(e,y+.57,z+2.196),point(e,y-.57,z+2.196),0x3e5561,7)
      }
    }
    if(p.old){
      for(const h of [.401,1.635])box(u,f-.065,z+h,dw-.083,.046,.068,0x614732)
    }else if(p.openHouse){
      for(const side of [-1,1])box(u+side*.046,f-.067,z+.826,.041,.063,.316,p.belt)
    }
    for(const {u:cx,width,h:wh,base} of p.windows){
      const bottom=z+base
      box(cx,f-.069,bottom-.071,width+.138,.209,.082,p.trim)
      if(p.porch!=='plain')box(cx,f-.04,bottom+wh,width+.142,.139,.058,trim)
      for(const s of [-1,1])box(cx+s*width*.5,f-.043,bottom,.047,.07,wh,p.sash)
      const bars=p.old?3:width>1.68?2:1
      for(let j=1;j<=bars;j++){
        const offset=width*(j/(bars+1)-.5)
        box(cx+offset,f-.045,bottom,.031,.048,wh,p.sash)
      }
      if(p.old)box(cx,f-.064,bottom+wh*.52,width,.045,.027,p.sash)
    }
    const edgeX=x+p.flip*(w*.5-.128)
    if(!p.old&&p.seed%3!==0){
      const bottom=level(p,edgeX,f-.157)+.083
      rod(edgeX,f-.157,bottom,edgeX,f-.157,roof-.116,.049,0x969992,5)
      box(edgeX,f-.132,roof-.194,.147,.21,.176,0x898e88)
    }
    // Threshold treads touch the local surface, including sloping approaches.
    const foot=level(p,u,f-.784)
    const total=max(.07,z-foot),n=min(5,max(1,ceil(total/.182)))
    for(let j=0;p.hasSteps&&j<n;j++){
      const width=dw+.696-.066*j,span=.302*(n-j)+.139
      const low=min(foot-.24,level(p,u,f-span)-.22)
      box(u,f-span/2-.025,low,width,span,z-(n-j-1)*total/n-low,p.old?0x94765b:0xb2a38f)
    }
    if(p.apron==='gate'){
      const gate=p.fwidth,B=p.hd,door=p.gateX
      const lanterns=p.seed%7===1
      if(p.fenceMode==='lime'||p.seed%7===2){
        const lower=level(p,door-gate,-B),higher=level(p,door+gate,-B)
        const beam=max(lower,higher)+max(2.53,p.hwall+.74)
        for(const s of [-1,1]){
          const foot=(s<0?lower:higher)+p.hwall+.44
          box(door+s*gate,-B+.09,foot,.297,.312,beam-foot,p.trim)
        }
        box(door,-B+.07,beam,gate*2+.613,.721,.166,p.belt)
        for(const s of [-1,1])top(door,-B+.07+s*.35,beam+.275,gate*2+.774,.71,0x545859,5,-.22*s)
        box(door,-B+.07,beam+.339,gate*2+.893,.126,.114,0x51504c)
      }
      for(const s of [-1,1]){
        const z=level(p,door+s*gate,-B)+p.hwall+.51
        box(door+s*gate,-B+.09,z-.042,.534,.514,.117,p.cap)
        box(door+s*gate,-B+.09,z+.075,.347,.343,.065,p.trim)
        if(lanterns)panel(door+s*gate,-B-.132,z-1.59,.175,1.286,0xad3124)
        if(p.folded?.[s])continue
        const sx=door+(gate+.264)*s,sy=-B+1.03,mid=level(p,sx,sy)
        const bot=max(mid,level(p,sx,sy+.812),level(p,sx,sy-.812))+.029
        for(const h of [.152,1.247])box(sx,sy,bot+h,.103,1.76,.064,0x53463f)
        for(let j=-3;j<=3;j++)box(sx,sy+j*.212,bot,.087,.024,1.382,0x633e33)
      }
    }
    if(p.lean){
      const {sx,sy,length,edge,low}=p.lean
      for(const s of [-1,1]){
        const ey=sy+s*(length*.5-.089),ex=sx+1.23*p.flip
        const z=edge+.19+s*.165*(length-.178)/(length+.38)
        box(sx,ey,z-.144,2.845,.15,.119,0x725942)
        rod(ex,ey,z-.47,ex-.382*p.flip,ey,z-.11,.045,0x705035,4)
      }
      // Split firewood stacked within the covered bay, fitted on its own footing.
      const bx=sx-.64*p.flip
      const base=measure(p,bx,sy,.30,1.29,2)
      const size=min(2.69,length-.21)
      box(bx,sy,base.low-.138,.71,size,base.diff+.213,0x77543a)
      const total=min(10,floor(size/.233))
      for(let j=0;j<min(total,4);j++)for(let i=0;i<total-j;i++){
        const y0=sy+(i-(total-j-1)*.5)*.227
        const top=base.high+.184+j*.157
        const end=bx+(.412+.069*rand())*p.flip
        rod(bx-.411*p.flip,y0,top,end,y0,top,.11,0x7c5738,5)
        const face=pick([0x9f734b,0xc69763,0xb2814a])
        for(let n=0;n<5;n++){
          const a=n*PI*.4,b=a+PI*.4
          quad(point(end,y0,top),point(end,y0+.11*cos(a),top+.11*sin(a)),
            point(end,y0+.11*cos(b),top+.11*sin(b)),point(end,y0+.11*cos(b),top+.11*sin(b)),face)
        }
      }
    }
    for(const [x,y,z] of p.beds){
      for(let j=-1;j<=1;j++)for(const s of [-1,1]){
        const cx=x+s*.208,cy=y+j*.443
        for(let i=0;i<6;i++){
          const a=i*2.399+.18*j,u=cos(a),v=sin(a),r=range(.142,.223),h=range(.121,.211)
          const w=.076
          quad(point(cx,cy,z-.018),point(cx+.56*u*r-w*v,cy+.56*v*r+w*u,z+h*.64),
            point(cx+u*r,cy+v*r,z+h),point(cx+.56*u*r+w*v,cy+.56*v*r-w*u,z+h*.64),
            pick([0x72903f,0x718d46,0x4b782e,0x849944]),10)
        }
      }
    }
  }

  const perVillage=new Map()
  for(const p of yards){
    if(!perVillage.has(p.id))perVillage.set(p.id,[])
    perVillage.get(p.id).push(p)
  }
  for(const [id,groupYards] of perVillage){
    const basic=batch()
    for(const p of groupYards)build(p,basic)
    // Detached utility roofs visible on the upper approach to the store and the western bend.
    if(groupYards.some(p=>p.planIndex===0)){
      const ref=groupYards.find(p=>p.planIndex===10)
      const returns=[
        [75.25,-7.53,.79,14.6,5.91,'blue'],
        [65.32,.18,-.79,8.48,4.38,'brick'],
        [97.51,-6.26,-.67,7.12,4.42,'brick'],
        [143.92,-13.52,-.7,8.88,4.37,'flat'],
        [-127.82,4.64,-.24,6.93,5.23,'blue']
      ]
      for(const [x,y,a,w,d,kind] of returns){
        const frame={...ref,x,y,a,u:cos(a),v:sin(a),old:kind==='brick'}
        wingBuilding(frame,basic,[0,0,w,d,kind])
      }
    }
    const base=basic.finish(id,false)
    const {center,radius}=base.geometry.boundingSphere
    if(hypot(center.x,center.z)-radius<300)farmVisibility(T,base,28,base.geometry.userData.silhouette)
    clusters.push({base,yards:groupYards,id,detail:null,center,radius})
  }
  // Separate near index for fittings. Only items within sight are submitted;
  // nearby courtyards keep a single shared draw even while driving.
  function fitNeighbour(p,m){
    m.set(p)
    const {box,panel,rod,top,point,quad}=m
    const {x,y,w,d,h,floor:z}=p.house
    const f=y-d*.5,dw=p.doorWidth,dh=p.doorHeight,u=p.entrance,roof=z+h
    const dark=p.old?0x392d21:0x354042,steel=p.old?0x645543:0x858982
    const brass=p.old?0x987144:0xbb935d
    const isTin=p.metal,lip=p.tile?f-.278:f-.14
    // Eaves: underside strip, rafter ends, visible lip, rolled clay tile ends.
    box(x,f-.104,roof-.131,w+.24,.195,.109,p.tile?0x514238:0x706b5e)
    if(p.tile){
      for(let j=0,n=ceil(w/.62);j<=n;j++){
        const a=x+(j/n-.5)*(w-.15)
        box(a,f-.137,roof-.226,.089,.264,.106,p.old?0x5e4430:0x766450)
      }
      const crest=p.crest
      for(const s of [-1,1])for(const l of [-1,1]){
        const a=x+s*(w*.5+.183)
        rod(a,y+l*(d*.5+.284),roof+.018,a,y,crest+.027,.057,p.metal?0x707f85:0x804539,5)
      }
      if(!isTin){
        const n=ceil((w+.41)/.186)
        for(let j=0;j<n;j++){
          const a=x+((j+.5)/n-.5)*(w+.4),r=.068
          const low=point(a-r,lip-.052,roof-.031),high=point(a+r,lip-.052,roof-.031)
          const r1=point(a-r*.65,lip-.055,roof+.028),r2=point(a+r*.65,lip-.055,roof+.028)
          quad(low,high,r2,r1,j%3?0x603b2e:0x724330)
          rod(a,lip-.037,roof-.013,a,lip+.303,roof-.018+(crest-roof)*.29/(d*.5+.28),.047,p.roof,5)
        }
      }
    }
    if(!p.old&&p.seed%3!==0){
      const ax=x+p.flip*(w*.5-.128),foot=level(p,ax,f-.157)+.09
      box(x,lip-.072,roof-.153,w+.207,.083,.082,0x787f7e)
      box(x,lip-.118,roof-.083,w+.225,.018,.016,0xadb1ac)
      rod(ax,lip-.072,roof-.13,ax,f-.157,roof-.21,.053,steel,6)
      for(const yy of [foot+.35,roof-.54])box(ax,f-.12,yy,.164,.187,.033,steel)
      rod(ax,f-.155,foot+.047,ax,f-.303,foot-.048,.046,steel,6)
    }
    // Set the lintels and the glazing beads proud of the glass.
    for(const {u:a,width:r,h:wh,base} of p.windows){
      const b=z+base
      const bars=p.old?3:r>1.68?2:1
      for(const t of [0,.701,1])box(a,f-.078,b+t*wh-.018,r+.055,.052,.038,p.sash)
      for(let j=0;j<=bars+1;j++){
        const q=a+r*(j/(bars+1)-.5)
        box(q,f-.079,b,.031,.049,wh,p.sash)
        panel(q-.011,f-.105,b,.009,wh,p.old?0x99795b:0xc9cdc6)
        if(j===1)box(q+.023,f-.116,b+wh*.32,.027,.041,.118,steel)
      }
      box(a,f-.121,b-.028,r+.161,.172,.033,p.old?0xa88d70:0xb1aa99)
    }
    if(!p.openHouse){
      for(const s of [-1,1]){
        const a=u+s*dw*.25,v=f-.067
        if(!p.old){
          for(const ht of [.113,.84]){ 
            const ww=dw*.401,hh=ht<.3?.563:.984,t=z+ht
            for(const side of [-1,1]){
              box(a+side*ww*.5,v,t,.027,.052,hh,p.door)
              panel(a+side*ww*.5+.01,v-.028,t,.006,hh,dark)
            }
            for(const yy of [t,t+hh])box(a,v,yy,ww+.027,.055,.029,p.door)
            panel(a,v-.031,t+hh+.007,ww,.009,0xa99478)
          }
        }
        const k=u+s*.084
        box(k,f-.08,z+.928,.063,.067,.231,dark)
        rod(k,f-.153,z+.981,k,f-.153,z+1.112,.014,brass,6)
        for(const yy of [.981,1.112])rod(k,f-.086,z+yy,k,f-.159,z+yy,.012,brass,5)
        for(const yy of [.292,1.751])rod(u+s*(dw*.5-.018),f-.081,z+yy,u+s*(dw*.5-.018),f-.081,z+yy+.118,.019,steel,4)
      }
    }
    box(u,f-.102,z+.014,dw,.123,.045,0x857960)
    // Wall-mounted power box, drip loop and porcelain insulator.
    const sx=x-p.flip*(w*.5-.285)
    if(w>5&&p.seed%3!==1&&!p.windows.some(q=>abs(sx-q.u)<q.width*.5+.165)){
      box(sx,f-.079,z+1.53,.253,.155,.354,steel)
      panel(sx,f-.159,z+1.72,.173,.103,dark)
      panel(sx,f-.162,z+1.747,.123,.044,0x8a9b91)
      rod(sx,f-.078,z+1.84,sx,f-.078,roof-.265,.017,steel,4)
      rod(sx,f-.078,roof-.258,sx+p.flip*.44,f-.075,roof-.27,.013,dark,4)
      rod(sx+p.flip*.438,f-.075,roof-.295,sx+p.flip*.438,f-.075,roof-.19,.043,0xaba992,5)
    }
    // Occasional pairs of glazed clay pots. Keep the passage between them clear.
    if(!p.hasSteps||p.openHouse||p.planIndex%3===1)return
    for(const sign of [-1,1]){
      if(sign<0&&p.planIndex%2===0)continue
      const a=u+sign*(dw*.5+.63),b=f-.24,r=.147+.031*(p.seed%3)
      if(abs(a-x)>w*.5-.16||p.wings?.some(([x,y,w,d])=>abs(a-x)<w*.5+.29&&abs(b-y)<d*.5+.29))continue
      const foot=level(p,a,b),top=foot+.281
      const tint=p.planIndex%2===1?0x825441:0x675239
      rod(a,b,foot-.045,a,b,top-.033,r*.64,tint,9,r)
      rod(a,b,top-.049,a,b,top,r+.013,tint,9)
      for(let i=0;i<9;i++){
        const t=i*PI*2/9,s=(i+1)*PI*2/9
        const mid=point(a,b,top-.022)
        const A=point(a+r*cos(t),b+r*sin(t),top),B=point(a+r*cos(s),b+r*sin(s),top)
        quad(A,B,mid,mid,0x483323)
        const ht=.139+.019*(i%4)
        const l=point(a+r*.62*cos(t)-.05*sin(t),b+r*.62*sin(t)+.05*cos(t),top+ht)
        const k=point(a+r*.62*cos(t)+.05*sin(t),b+r*.62*sin(t)-.05*cos(t),top+ht-.012)
        const tip=point(a+1.02*r*cos(t),b+1.02*r*sin(t),top+ht*1.28)
        quad(mid,k,tip,l,i%2?0x58713f:0x405e3e,10)
      }
    }
  }
  const extras=(()=>{
    const m=batch(),parts=[]
    for(const p of yards){
      if(hypot(p.x,p.y)>300||p.planIndex===undefined)continue
      const start=m.count()
      fitNeighbour(p,m)
      parts.push({x:p.x,y:p.y,extent:hypot(p.hw,p.hd),start,end:m.count()})
    }
    if(!parts.length)return ()=>{}
    const model=m.finish('courtyard fittings',true),geo=model.geometry,src=geo.index.array.slice()
    geo.index.setUsage(T.DynamicDrawUsage);model.visible=false
    let prev=''
    return (x,y,state)=>{
      const tier=state.tier||0
      const key=[floor(x/7),floor(y/7),tier,state.mode].join('_')
      if(prev===key)return
      prev=key
      if(state.mode==='map'||state.mode==='inside'){model.visible=false;return}
      let count=0
      for(const p of parts){
        if(hypot(x-p.x,y-p.y)>p.extent+(tier===2?32:tier?45:58))continue
        geo.index.array.set(src.subarray(p.start,p.end),count)
        count+=p.end-p.start
      }
      geo.setDrawRange(0,count);geo.index.needsUpdate=true
      model.castShadow=!tier;model.visible=count>0
    }
  })()
  function tick(dt,time,state={}){
    const {w={},cal={},snow=0,pond=0,x=0,y=0,mode='play'}=state
    const season=cal.term??({春:4,夏:9,秋:15,冬:20}[cal.season]??4)
    const t=season+(cal.offset??0)/(cal.length||15)
    const white=clamp(max(sqrt(max(0,snow)/50),w.type==='大雪'?.74:w.type==='小雪'?.31:0))
    const rain=/雨|雷|冰雹/.test(w.type||'')?max(.36,sqrt((w.mm??0)/24)):0
    weather.value.set(white,clamp(max(rain,pond/135)),w.type==='霜冻'?.48:w.frost?.18:0,clamp((w.wind||0)/6))
    plant.value.set(clamp((t-2.2)*.73)*clamp((18.1-t)*.59),
      clamp((t-12.4)*.346),clamp(1-abs(t-4.42)*.54),clamp(t-4.1)*clamp(17-t))
    // Lit windows fade up at local dusk. Some rooms keep a low lamp after
    // midnight, then the village wakes before sunrise. No per-house draw calls.
    const hour=Number.isFinite(state.hour)?state.hour:12
    const h=(hour%24+24)%24
    const altitude=typeof meadowSunDirection==='function'?meadowSunDirection(h,season)[1]:.8*cos((h-13)*PI/12)
    lights.value.set(clamp((.082-altitude)/.21),clamp(min((h<12?h+24:h)-21.77,(h<12?6.46-h:9))/2.42))
    extras(x,y,state)
    clock.value=time||0
    for(const c of clusters){
      const d=hypot(x-c.center.x,y+c.center.z)-c.radius,near=mode==='map'?state.range<540&&d<228:d<132
      // Core house walls and roofs occupy the first part of each index buffer.
      // At valley scale foliage, trim and tiny courts are subpixel.
      const geo=c.base.geometry
      const far=mode==='map'?d>965&&(state.range??0)>1270:d>488
      geo.setDrawRange(0,far?geo.userData.silhouette:geo.index.count)
      c.base.visible=d<2450||mode==='map'
      c.base.castShadow=d<64&&mode!=='map'
      if(near&&!c.detail){
        const m=batch()
        for(const p of c.yards)finishHouse(p,m)
        c.detail=m.finish(c.id+' trim',true)
        if(c.detail&&hypot(c.center.x,c.center.z)-c.radius<300)farmVisibility(T,c.detail,22)
      }
      if(c.detail){
        c.detail.visible=near
        if(d>280){
          group.remove(c.detail);c.detail.geometry.dispose();c.detail=null
        }
      }
    }
  }
  tick(0,0,{})
  // A neighbouring yard built later can block the first approach. Check again
  // after assembling every wall, keeping the house and its gate fixed.
  for(const p of yards){
    if(p.entry&&free(p.entry.x,p.entry.y,.36))continue
    approach: for(const t of [1.25,.65,.1,-.55,-1.05])for(const s of [0,.38,-.38,.7,-.7]){
      const [x,y]=local(p,p.gateX+s,-p.hd-t)
      if(!free(x,y,.36)||region.water?.(x,y)!=null)continue
      p.entry={x,y,z:ground(x,y),yaw:atan2(p.x+p.u*p.gateX-x,y-p.y-p.v*p.gateX)}
      break approach
    }
  }
  for(const p of yards.filter(q=>q.recorded&&q.entry).sort((a,b)=>a.dist-b.dist)){
    if(!landings[p.id]&&free(p.entry.x,p.entry.y,.53))landings[p.id]=p.entry
  }
  // At a village stop face along the inhabited lane, leaving the near
  // courtyard to one side and the hillside behind the roofs in view.
  for(const [id,array] of perVillage){
    const town=villages.find(a=>a.id===id)||{}
    let high=-Infinity,best
    for(const p of array){
      if(!p.entry||!free(p.entry.x,p.entry.y,.49)||p.dist>max(62,(town.radius||115)*.85))continue
      const {x,y,z}=p.entry
      for(const shift of [-1.46,1.46,-1.18,1.18,-.84,.84,-.6,.6]){
        const yaw=p.entry.yaw+shift,u=sin(yaw),v=-cos(yaw)
        const eye=ground(x-u*13.27,y-v*13.27)
        if(eye>z+4.0||!Number.isFinite(eye))continue
        let score=-.72*p.dist/max(75,town.radius||110)
        for(const q of array){
          const a=q.x-x,b=q.y-y,t=a*u+b*v,side=abs(a*v-b*u)
          if(t<-15||t>135)continue
          if(t<1&&side<8){score-=2.6;continue}
          if(side>(t+14)*.737)continue
          score+=1.37/(1+t/43)
          if(t>18&&side<.21*(t+14))score+=.136
        }
        if(score>high){high=score;best={x,y,z,yaw}}
      }
    }
    if(best)landings[id]=best
  }
  return {tick,free,landings,yards,omitted,nearbyObstacles:obstacles.get}
}
