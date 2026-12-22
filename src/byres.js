// Open stock shelters, yard fittings and bundled fodder. Distances are metres.
function createByres(THREE,scene,ground,settlements){
  const T=THREE,{min,max,hypot,ceil,floor,cos,sin,PI}=Math,tau=2*PI
  const root=new T.Group(),weather={value:new T.Vector4()}
  root.name='Farm outbuildings'
  root.userData.settlement=true;scene.add(root)
  let rng=613
  const random=()=>((rng=rng*16807%2147483647)/2147483647)
  const clamp=n=>min(1,max(0,n))
  const obstacles=new Map()
  function frame(x,y,a=0){
    const c=cos(a),s=sin(a)
    const xy=(u,v)=>[x+c*u-s*v,y+s*u+c*v]
    const pt=(u,v,z)=>new T.Vector3(x+c*u-s*v,z,-y-s*u-c*v)
    const h=(u,v)=>ground(...xy(u,v))
    function block(u,v,w,d,r=0){
      const [px,py]=xy(u,v),range=hypot(w,d)*.5+3
      const q={px,py,c,s,w:w*.5,d:d*.5,r}
      for(let j=floor((py-range)/8);j<=floor((py+range)/8);j++){
        for(let i=floor((px-range)/8);i<=floor((px+range)/8);i++){
          const key=j*65536+i
          if(!obstacles.has(key))obstacles.set(key,[])
          obstacles.get(key).push(q)
        }
      }
    }
    return {x,y,c,s,xy,pt,h,block}
  }
  function free(x,y,r=.22){
    const bucket=obstacles.get(floor(y/8)*65536+floor(x/8))
    if(!bucket)return true
    for(const q of bucket){
      const u=x-q.px,v=y-q.py
      const dx=max(0,Math.abs(u*q.c+v*q.s)-q.w),dy=max(0,Math.abs(v*q.c-u*q.s)-q.d)
      if(dx*dx+dy*dy<=(q.r+r)**2)return false
    }
    return true
  }

  // Steel, brick, straw and woven covers share the same wetness and snow.
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  mat.customProgramCacheKey=()=>'byres-weather-1'
  mat.onBeforeCompile=s=>{
    s.uniforms.byreWeather=weather
    const vars='varying vec3 barnUV,barnP;varying float barnUp;uniform vec4 byreWeather;\n'
    s.vertexShader=vars+'attribute vec3 byreProfile;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbarnUV=byreProfile;barnP=position;barnUp=objectNormal.y;')
    s.fragmentShader=vars+s.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'vec3 albedo=diffuseColor.rgb;',
      'vec2 uv=barnUV.xy;',
      'float kind=barnUV.z;',
      'float detail=1.-smoothstep(36.,138.,distance(cameraPosition,barnP));',
      'float tilt=smoothstep(.09,.88,barnUp);',
      'float wet=byreWeather.y;',
      'float mottled=.5+.25*sin(1.73*barnP.x+3.14*barnP.z)+.25*sin(3.25*barnP.z-.3*barnP.x);',
      'if(kind>.5&&kind<1.5){',
      '  float flute=cos(42.5*uv.x);',
      '  albedo*=1.+detail*(.112*flute-.072*step(.937,fract(uv.x*.92)));',
      '  albedo+=detail*wet*.073*max(0.,flute);',
      '}else if(kind>1.5&&kind<2.5){',
      '  vec2 brick=uv/vec2(.255,.092);',
      '  brick.x+=.5*mod(floor(brick.y),2.);',
      '  vec2 edge=abs(fract(brick)-.5);',
      '  float tone=fract(sin(dot(floor(brick),vec2(9.412,1.781)))*4717.3);',
      '  albedo=mix(albedo,albedo*(.82+.32*tone),detail);',
      '  albedo=mix(albedo,vec3(.32,.247,.167),.52*detail*smoothstep(.416,.49,max(edge.x*.944,edge.y)));',
      '}else if(kind>2.5&&kind<4.5){',
      '  float straw=sin(uv.y*103.+2.8*sin(uv.x*5.+uv.y*7.));',
      '  float fold=sin(uv.x*15.+1.7*uv.y+sin(uv.x*9.));',
      '  albedo*=.89+.14*mottled+detail*(kind<3.5?.14*straw:.068*fold);',
      '}else if(kind>4.5){',
      '  albedo=mix(vec3(.041,.026,.014),albedo,byreWeather.w);',
      '  tilt=0.;',
      '}',
      'albedo*=1.-wet*(.13+.19*tilt);',
      'float ice=max(byreWeather.z,byreWeather.x*(1.19-.27*mottled));',
      'diffuseColor.rgb=mix(albedo,vec3(.76,.82,.875)*(.86+.2*mottled),clamp(tilt*ice,0.,1.));'
    ].join('\n'))
  }
  const colors=new Map(),v1=new T.Vector3(),v2=new T.Vector3()
  const buffers=()=>({p:[],rgb:[],attr:[],normals:[],index:[]})
  const main=buffers(),trim=buffers(),film=buffers()
  function face(g,a,b,c,d,paint,type=0,w=1,h=1,u=0,v=0){
    if(!colors.has(paint))colors.set(paint,new T.Color(paint))
    const tint=colors.get(paint),start=g.p.length/3
    const n=v1.subVectors(b,a).cross(v2.subVectors(d,a)).normalize()
    let j=0
    for(const e of [a,b,c,d]){
      g.p.push(e.x,e.y,e.z);g.normals.push(n.x,n.y,n.z)
      g.rgb.push(tint.r,tint.g,tint.b)
      g.attr.push(u+(j===1||j===2?w:0),v+(j>1?h:0),type);j++
    }
    g.index.push(start,start+1,start+2,start,start+2,start+3)
  }
  function box(g,f,x,y,z,w,d,h,c,profile=0){
    const l=x-w/2,r=x+w/2,b=y-d/2,t=y+d/2,pt=f.pt
    const a=pt(l,b,z),e=pt(r,b,z),j=pt(r,t,z),k=pt(l,t,z)
    const A=pt(l,b,z+h),E=pt(r,b,z+h),J=pt(r,t,z+h),K=pt(l,t,z+h)
    face(g,a,e,E,A,c,profile,w,h);face(g,e,j,J,E,c,profile,d,h)
    face(g,j,k,K,J,c,profile,w,h);face(g,k,a,A,K,c,profile,d,h)
    face(g,A,E,J,K,c,0,w,d)
  }
  function beam(g,a,b,r,color){
    const axis=b.clone().sub(a).normalize()
    const up=Math.abs(axis.y)>.975?new T.Vector3(1,0,0):new T.Vector3(0,1,0)
    const s=up.cross(axis).normalize().multiplyScalar(r),t=s.clone().cross(axis)
    const ring=v=>[v.clone().add(s).add(t),v.clone().add(s).sub(t),v.clone().sub(s).sub(t),v.clone().sub(s).add(t)]
    const l=ring(a),q=ring(b)
    for(let j=0;j<4;j++)face(g,l[j],q[j],q[(j+1)%4],l[(j+1)%4],color)
  }
  const steel=0x4a555b,oxide=0x824b36,cement=0x968873,galv=0x849298
  function shelter(x,y,a,w,d,color,style){
    const f=frame(x,y,a),{pt,h,block}=f,A=w*.5,B=d*.5
    const back=B-.41,front=-B+.39,span=A-.42,count=ceil(w/4.22)
    const tall=style==='cattle',fold=style==='fold'
    let low=Infinity,high=-Infinity
    for(let j=0;j<=4;j++)for(let i=0;i<=10;i++){
      const z=h((i*.2-1)*A,(j*.5-1)*B)
      low=min(low,z);high=max(high,z)
    }
    const eave=high+(tall?3.03:2.76),rise=B*(tall?.176:.15),peak=eave+rise
    const girder=tall?steel:0x70483f
    const roofY=v=>peak-Math.abs(v)*rise/B
    // Ridge, paired corrugated sheets, folded eaves and exposed truss webs.
    for(const s of [-1,1]){
      const v=s*B
      face(main,pt(-A,min(0,v),roofY(min(0,v))),pt(A,min(0,v),roofY(min(0,v))),
        pt(A,max(0,v),roofY(max(0,v))),pt(-A,max(0,v),roofY(max(0,v))),color,1,w,B)
      box(main,f,0,v-s*.038,eave-.126,w,.078,.129,0x536579)
      beam(main,pt(A*s,v,eave-.06),pt(A*s,0,peak-.06),.056,0x526379)
      for(let j=1;j<=4;j++){
        const k=v*j/5
        box(trim,f,0,k,roofY(k)-.092,w-.08,.065,.086,galv)
      }
    }
    box(main,f,0,0,peak-.022,w,.205,.079,0x9eabb0)
    const rear=back-.03,top=eave-(fold?.63:.34)
    const skirt=high+.49
    box(main,f,0,rear,low-.23,2*span,.231,skirt-low+.23,0xa86145,2)
    box(main,f,0,rear,skirt,2*span,.211,top-skirt,fold?0xddd4bd:style==='storage'?0xb88963:0xab6746,tall?2:0)
    if(fold){
      // In the cold season clear film is tied up above head height. Leave
      // the middle bay open all year so the animals can reach water.
      for(let k=0;k<count;k++)if(k!==floor(count/2)){
        const left=span*(2*k/count-1)+.064,spanX=2*span/count-.128
        const bottom=high+1.944
        const edge=(j,z)=>pt(left+spanX*j/16,front-.118-.042*cos(PI*j),z)
        for(let j=0;j<16;j++){
          face(film,edge(j,bottom),edge(j+1,bottom),edge(j+1,eave-.108),edge(j,eave-.108),
            j%2?0xdbebf9:0xbacdd6)
        }
        box(film,f,left+spanX/2,front-.112,bottom-.018,spanX,.093,.061,0xe1ddcf)
      }
    }
    box(main,f,0,rear,top,span*2+.05,.262,.104,cement)
    block(0,rear,2*span,.22)
    for(let i=0;i<=count;i++){
      const u=span*(2*i/count-1)
      for(const v of [front,back]){
        const z=h(u,v)-.21
        box(main,f,u,v,z,.139,.136,eave-z,girder)
        box(trim,f,u,v,z,.336,.349,.48,cement)
        block(u,v,.32,.34)
        box(trim,f,u,v,z+.483,.267,.268,.034,galv)
        box(trim,f,u,v,eave-.26,.207,.188,.224,steel)
      }
      beam(main,pt(u,front,eave-.117),pt(u,back,eave-.117),.06,girder)
      for(const sign of [-1,1]){
        const end=sign>0?back:front
        beam(main,pt(u,end,eave-.024),pt(u,0,peak-.058),.052,girder)
        beam(trim,pt(u,end,eave-.875),pt(u,end-sign*1.02,eave-.126),.049,girder)
        for(let j=0;j<3;j++){
          const v=j*end/3,l=(j+1)*end/3
          beam(trim,pt(u,v,eave-.116),pt(u,(l+v)*.5,roofY((l+v)*.5)-.085),.029,steel)
          beam(trim,pt(u,l,eave-.116),pt(u,(l+v)*.5,roofY((l+v)*.5)-.085),.029,steel)
        }
      }
    }
    // Low return walls with clear sightlines into the open pens.
    for(const s of [-1,1]){
      const px=s*span,m=fold?1.06:.66,z=h(px,0)
      const wall=min(max(z+.88,high+.53),high+1.35)
      box(main,f,px,0,low-.27,.181,d-.79,wall-low+.27,0x985d43,2)
      box(main,f,px,0,wall,.224,d-.75,.091,cement)
      block(px,0,.19,d-.77)
      for(const v of [.23,.59])box(trim,f,px,0,wall+v,.049,d-.84,.053,galv)
      for(const v of [-B*.45,0,B*.45])box(trim,f,px,v,wall,.084,.086,.64,steel)
      box(trim,f,px,back-m,wall+.142,.112,1.93*m,eave-wall-.24,0x8999a4,1)
    }
    // Bound rectangular bales sit against the rear wall, clear of the bays.
    const side=style==='storage'?1:-1
    const x0=side*(span-1.43),y0=back-1.025
    const rows=fold?2:tall?3:4
    for(let j=0;j<rows;j++)for(let i=0;i<rows-j;i++){
      const cx=x0-side*(i+j*.5)*1.39
      const z=h(cx,y0)-.058+j*.552
      box(main,f,cx,y0,z,1.361,1.18,.567,(i+j)%2?0xb09051:0xc49e59,3)
      for(const k of [-.39,.39])box(trim,f,cx+k,y0,z+.004,.039,1.194,.573,0x765b3a)
    }
    block(x0-side*(rows-1)*.695,y0,rows*1.39,1.2)
    return f
  }
  const farmAngle=-.16
  const pen=shelter(10,-56,farmAngle,20,11,0x99aebe,'fold')
  shelter(-10.8,-52.8,farmAngle,20,12,0x85929a,'storage')
  shelter(31.1,-59,farmAngle,20,10,0x7c9eb8,'storage')
  // The long cross-wing sits against the west face of the home enclosure.
  shelter(-14.37,2.77,-PI*.5,14.12,5.56,0x8ba4bd,'storage')
  const west=frame(-62,6,-.085)
  for(const row of [-1,1])for(const col of [-1,1]){
    const [x,y]=west.xy(col*6.12,row*5.71)
    shelter(x,y,-.085,11.76,9.56,row===col?0x658abd:0x899eaf,'cattle')
  }

  // Steel pipe rails sit on individual feet so they follow the fall of the
  // outdoor run. The south-west double gate and the west wicket stay open.
  function rail(from,to){
    const [x,y]=from,[a,b]=to,l=hypot(a-x,b-y)
    if(l<.09)return
    const f=frame(x,y,Math.atan2(b-y,a-x)),n=ceil(l/2.56)
    let prev
    for(let j=0;j<=n;j++){
      const u=l*j/n,z=f.h(u,0),end=j===0||j===n
      box(main,f,u,0,z-.2,.09,.094,end?1.42:1.34,0x6a7472)
      box(trim,f,u,0,z-.148,.191,.201,.286,cement)
      box(trim,f,u,0,z+(end?1.214:1.135),.126,.132,.042,0x596061)
      if(prev){
        for(const height of [.29,.663,1.024]){
          beam(main,f.pt(prev.u,0,prev.z+height),f.pt(u,0,z+height),.029,galv)
        }
        if(n>=3&&(j===1||j===n)){
          beam(trim,f.pt(prev.u,0,prev.z+.289),f.pt(u,0,z+1.022),.023,0x777469)
        }
      }
      prev={u,z}
    }
    f.block(l*.5,0,l+.116,.125)
  }
  const SW=pen.xy(-9.58,-5.11),SE=pen.xy(9.58,-5.11)
  rail(SW,[-1,-64.81]);rail([-1,-67.31],[-1,-78])
  rail([-1,-78],[1.9,-78]);rail([6.13,-78],[19,-78]);rail([19,-78],SE)

  // Slatted hay manger close to the pen's service point. It is independent
  // of the timber drinking trough in the animal simulation.
  {
    const f=frame(13.06,-65.35,-.06),W=3.73
    const bed=max(f.h(-W*.5,0),f.h(W*.5,0),f.h(0,0))+.225
    box(main,f,0,0,bed,W,.606,.082,0x614936)
    for(const s of [-1,1]){
      box(main,f,0,s*.29,bed,W,.068,.199,0x886143)
      box(main,f,0,s*.423,bed+.477,W,.077,.077,0x755942)
      for(let i=0;i<=10;i++){
        const x=W*(i*.1-.5)
        beam(trim,f.pt(x,s*.284,bed+.16),f.pt(x,s*.423,bed+.495),.026,0x866244)
      }
      for(const j of [-1,1]){
        const x=j*(W*.5-.123),y=s*.243,z=f.h(x,y)-.133
        box(main,f,x,y,z,.098,.097,bed-z+.165,0x664732)
      }
      box(main,f,s*(W*.5-.035),0,bed,.076,.66,.324,0x846245)
    }
    face(main,f.pt(-1.78,-.259,bed+.161),f.pt(1.78,-.259,bed+.161),
      f.pt(1.78,.259,bed+.161),f.pt(-1.78,.259,bed+.161),0xc1a04d,5)
    f.block(0,0,W,.83)
  }

  // Tied round stacks: a broad compressed foot, tapering straw waist, a
  // peaked rain cover and individual cords. Each base is set into the slope.
  function stack(x,y,r,H,cover){
    const f=frame(x,y,random()*tau),n=12,lean=(random()-.5)*.246
    const z=f.h(0,0)
    const straw=[0xa68240,0xbe994d,0xc1a059][floor(random()*3)]
    const canvas=[0xe0d7b8,0xd6cdb3,0xe6dcbb,0xcdbf9e][floor(random()*4)]
    const bands=[[.89,-.05],[1,.16],[.915,.42],[.732,.634],[.373,.886],[.076,1]]
    let last
    const shape=Array.from({length:n},()=>.97+random()*.056)
    for(let k=0;k<bands.length;k++){
      const [wide,t]=bands[k],curr=[]
      for(let i=0;i<n;i++){
        const a=tau*i/n,rad=r*shape[i]*wide
        const u=cos(a)*rad+lean*t,v=sin(a)*rad
        curr.push(f.pt(u,v,k===0?f.h(u,v)-.123:z+H*t+.024*sin(3*a+1.51*k)))
      }
      if(last)for(let i=0;i<n;i++){
        const j=(i+1)%n,cloth=cover&&k>=3
        face(main,last[i],last[j],curr[j],curr[i],cloth?canvas:straw,cloth?4:3,
          tau*r/n,H*(t-bands[k-1][1]),tau*r*i/n,H*bands[k-1][1])
        if(k===2||k===3)beam(trim,curr[i],curr[j],.014,k===3?0x957849:0x89673a)
        if(k>=3&&i%3===0)beam(trim,last[i],curr[i],.016,cover?0x8e7a57:0x90723b)
      }
      last=curr
    }
    const apex=f.pt(lean,0,z+H+.034)
    for(let j=0;j<n;j++)face(main,last[j],last[(j+1)%n],apex,apex,cover?canvas:straw)
    f.block(0,0,0,0,r*.966)
  }
  for(let row=0;row<6;row++)for(let col=0;col<4;col++){
    const x=-13.61+4.13*col+(row%2)*.72+(random()-.5)*.46
    const y=-91.52+3.006*row+(random()-.5)*.247
    stack(x,y,1.19+.176*random(),2.27+.65*random(),random()>.172)
  }

  function finish(g,name,material){
    const geom=new T.BufferGeometry()
    for(const [key,values] of [['position',g.p],['normal',g.normals],['color',g.rgb],['byreProfile',g.attr]]){
      geom.setAttribute(key,new T.Float32BufferAttribute(values,3))
    }
    geom.setIndex(g.index);geom.computeBoundingSphere()
    const mesh=new T.Mesh(geom,material)
    mesh.name=name;mesh.userData.settlement=true;mesh.receiveShadow=true
    root.add(mesh)
    return mesh
  }
  const solids=finish(main,'Stock shelters and fodder',mat)
  const hardware=finish(trim,'Steel braces and bindings',mat)
  const cover=finish(film,'Winter shelter film',new T.MeshLambertMaterial({
    vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.36,depthWrite:false
  }))
  function tick(dt,elapsed,state={}){
    const {x=0,y=0,w={},snow=0,pond=0,mode='play',cal={}}=state
    const map=mode==='map',d=min(hypot(x-9,y+70),hypot(x+62,y-6))
    root.visible=map||d<2340
    if(!root.visible)return
    hardware.visible=map?(state.range??0)<340:d<142
    solids.castShadow=!map&&d<103
    hardware.castShadow=!map&&d<55
    const white=max(Math.sqrt(max(0,snow)/50),w.type==='大雪'?.74:w.type==='小雪'?.31:0)
    const rain=/雨|雷|冰雹/.test(w.type||'')?max(.36,Math.sqrt(max(0,w.mm||0)/24)):0
    weather.value.set(clamp(white),clamp(max(rain,pond/135)),w.type==='霜冻'?.48:w.frost?.18:0,state.sheepFeed?1:.083)
    const term=cal.term??state.term??5
    cover.visible=(term>=18||term<2||cal.season==='冬'||white>.17)&&hardware.visible
  }
  tick(0,0)
  return {tick,free}
}
