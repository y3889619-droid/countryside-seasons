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
    if(y>-84-r&&y<-74+r&&x>-15-r&&x<33+r){
      for(const wing of leaves){
        const dx=(x-wing.hx)*wing.sign,dy=wing.y-y
        const t=max(0,min(2.155,dx*wing.c+dy*wing.s))
        if((dx-wing.c*t)**2+(dy-wing.s*t)**2<=(r+.066)**2)return false
      }
    }
    const bucket=obstacles.get(floor(y/8)*65536+floor(x/8))
    if(!bucket)return true
    for(const q of bucket){
      const u=x-q.px,v=y-q.py
      const dx=max(0,Math.abs(u*q.c+v*q.s)-q.w),dy=max(0,Math.abs(v*q.c-u*q.s)-q.d)
      if(dx*dx+dy*dy<=(q.r+r)**2)return false
    }
    return true
  }

  // A metre of dry, overlapping stalks. A changing lay across each patch
  // prevents continuous stripes. Mipmaps average the fine tips at a distance.
  function dryStems(){
    const side=256,texels=new Uint8Array(side*side*4)
    let seed=547
    const rand=()=>((seed=seed*16807%2147483647)/2147483647)
    for(let i=0;i<texels.length;i+=4){
      texels[i]=39+rand()*112;texels[i+1]=rand()*255
      texels[i+2]=0;texels[i+3]=255
    }
    for(let i=0;i<4000;i++){
      const x=rand()*side,y=rand()*side
      const angle=.83*sin(x*tau/side*2)+.58*cos(y*tau/side*3+x*tau/side)+1.14*(rand()-.5)
      const dx=sin(angle),dy=cos(angle),l=21+floor(rand()*62)
      const colour=36+rand()*174,bend=(rand()-.5)*.004
      for(let j=0;j<l;j++){
        const k=j*(l-j)*bend
        const X=floor(x+dx*j+dy*k),Y=floor(y+dy*j-dx*k)
        const idx=((X&255)+((Y&255)<<8))*4
        texels[idx]=colour+rand()*21+(j===l-4?23:0)
        if(j>4&&j<l-7&&i%3===1)texels[(((X+1)&255)+((Y&255)<<8))*4]=colour*.72
      }
    }
    const map=new T.DataTexture(texels,side,side,T.RGBAFormat)
    map.wrapS=map.wrapT=T.RepeatWrapping;map.minFilter=T.LinearMipmapLinearFilter
    map.magFilter=T.LinearFilter;map.generateMipmaps=true;map.needsUpdate=true
    return map
  }
  const fibres=dryStems()
  // Steel, brick, straw and woven covers share the same wetness and snow.
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const daylight={value:.77}
  mat.customProgramCacheKey=()=>'byres-weather-4'
  mat.onBeforeCompile=s=>{
    s.uniforms.byreWeather=weather
    s.uniforms.byreSun=daylight
    s.uniforms.byreStraw={value:fibres}
    const vars='varying vec3 barnUV,barnP;varying float barnUp;uniform vec4 byreWeather;\n'
    s.vertexShader=vars+'attribute vec3 byreProfile;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbarnUV=byreProfile;barnP=position;barnUp=objectNormal.y;')
    s.fragmentShader=vars+'uniform sampler2D byreStraw; uniform float byreSun;\n'+s.fragmentShader.replace('#include <color_fragment>',[
      '#include <color_fragment>',
      'vec3 albedo=diffuseColor.rgb;',
      'vec2 uv=barnUV.xy;',
      'float kind=barnUV.z;',
      'float detail=1.-smoothstep(36.,138.,distance(cameraPosition,barnP));',
      'float tilt=smoothstep(.09,.88,barnUp);',
      'float wet=byreWeather.y;',
      'float mottled=.5+.25*sin(1.73*barnP.x+3.14*barnP.z)+.25*sin(3.25*barnP.z-.3*barnP.x);',
      'if(kind>7.5&&kind<8.5){',
      '  vec2 fibre=texture2D(byreStraw,uv*.76).rg-.5;',
      '  float crush=texture2D(byreStraw,uv*vec2(.136,.085)).r-.5;',
      '  float bank=abs(uv.y-5.);',
      '  float shade=(.58+.42*smoothstep(.31,.86,abs(bank-1.25)))*(.63+.29*smoothstep(3.26,5.2,bank));',
      '  albedo*=shade*(.91+.12*mottled+detail*(.89*fibre.r+.28*fibre.g+.58*crush));',
      '}else if(kind>5.5&&kind<6.5){',
      '  albedo*=.96+detail*(.104*cos(42.5*uv.x)+.042*sin(135.*uv.x));',
      '}else if(kind>6.5&&kind<7.5){',
      '  vec2 block=uv/vec2(.411,.203);',
      '  block.x+=.5*mod(floor(block.y),2.);',
      '  vec2 edge=abs(fract(block)-.5);',
      '  float k=fract(sin(dot(floor(block),vec2(13.637,2.315)))*6875.1);',
      '  albedo*=1.+detail*(.37*k-.19-.29*smoothstep(.446,.501,max(edge.x*.974,edge.y)));',
      '}else if(kind>.5&&kind<1.5){',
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
      '  if(kind<3.5){',
      '    vec2 straw=texture2D(byreStraw,uv*.806).rg-.5;',
      '    float tuft=texture2D(byreStraw,uv*vec2(.239,.179)+.21).r-.5;',
      '    albedo*=.987+.168*mottled+detail*(.97*straw.r+.144*straw.g+.46*tuft);',
      '  }else{',
      '    float fold=sin(uv.x*15.+1.7*uv.y+sin(uv.x*9.));',
      '    albedo*=.86+.24*mottled+detail*.081*fold;',
      '  }',
      '}else if(kind>8.5){',
      '  albedo*=1.+detail*(.23*sin(uv.x*6.283)+.17*(texture2D(byreStraw,uv*vec2(.074,.31)).r-.5));',
      '}else if(kind>4.5){',
      '  albedo=mix(vec3(.041,.026,.014),albedo,byreWeather.w);',
      '  tilt=0.;',
      '}',
`      // Steel oxidation, cement pores and damp near the bottom of the troughs.
      if(detail>.001){
        vec2 uvG=barnP.xz+barnP.y*vec2(.372,.937);
        float grit=texture2D(byreStraw,uvG*.313).g-.5;
        float mott=texture2D(byreStraw,uvG*.0146).g-.5;
        float broad=texture2D(byreStraw,uvG*.003).g-.5;
        if(kind<.5||abs(kind-7.)<.5||abs(kind-2.)<.5){
          albedo*=1.+detail*(.228*grit+.163*mott+.198*broad);
          if(kind>.5){
            float worn=1.-smoothstep(.018,.47+.22*mott,uv.y);
            albedo*=1.-detail*(.24+.12*broad)*worn;
          }
        }else if(abs(kind-1.)<.5){
          float crease=texture2D(byreStraw,uv*vec2(.11,.006)).g;
          float end=1.-smoothstep(.06,.36,abs(uv.y-.09));
          float mark=smoothstep(.71,.93,.89*crease+.51*mott+.42*broad+.36*end);
          albedo=mix(albedo,vec3(.179,.099,.051),detail*.55*mark);
          albedo*=1.+detail*(.14*grit+.094*mott+.107*broad);
        }
        if(kind<7.6&&(kind<.5||kind>1.5)&&(kind<5.5||kind>6.5)&&barnP.z>46.&&barnP.z<68.){
          vec2 d=vec2(barnP.x-10.,56.-barnP.z);
          vec2 local=abs(vec2(dot(d,vec2(.987227,-.159318)),dot(d,vec2(.159318,.987227))));
          float under=1.-smoothstep(-1.6,.74,max(local.x-9.95,local.y-5.43));
          albedo*=1.-under*detail*.26;
        }
      }
`,
      'albedo*=1.-wet*(.13+.19*tilt);',
      'float ice=max(byreWeather.z,byreWeather.x*(1.19-.27*mottled));',
      // Use the centre shed's actual rotation and eave footprint. Snow
      // drifts a little under the overhang but cannot land in the mangers.
      'if(barnP.y < -3.05 && barnP.z>49. && barnP.z<64.){',
      '  vec2 d=vec2(barnP.x-10.,56.-barnP.z);',
      '  vec2 uvBarn=abs(vec2(dot(d,vec2(.987227,-.159318)),dot(d,vec2(.159318,.987227))));',
      '  ice*=smoothstep(-.84,.14,max(uvBarn.x-9.92,uvBarn.y-5.3));',
      '}',
      'diffuseColor.rgb=mix(albedo,vec3(.76,.82,.875)*(.86+.2*mottled),clamp(tilt*ice,0.,1.));'
    ].join('\n')).replace('#include <emissivemap_fragment>',[
      '#include <emissivemap_fragment>',
      'if(barnUV.z>5.5&&barnUV.z<6.5) totalEmissiveRadiance += vec3(.39,.364,.295)*byreSun*(1.-byreWeather.x)*(.87+.11*cos(42.5*barnUV.x))*(gl_FrontFacing?.1:1.);'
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
  function shelter(x,y,a,w,d,color,style,openWest=false){
    const f=frame(x,y,a),{pt,h,block}=f,A=w*.5,B=d*.5
    const back=B-.41,front=-B+.39,span=A-.42,count=ceil(w/4.22)
    const tall=style==='cattle',fold=style==='fold',central=tall&&w>16
    let low=Infinity,high=-Infinity
    for(let j=0;j<=4;j++)for(let i=0;i<=10;i++){
      const z=h((i*.2-1)*A,(j*.5-1)*B)
      low=min(low,z);high=max(high,z)
    }
    const eave=high+(tall?3.03:2.76),rise=B*(tall?.176:.15),peak=eave+rise
    const girder=central?0x403e3a:tall?steel:0x70483f
    const roofY=v=>peak-Math.abs(v)*rise/B
    // Ridge, paired corrugated sheets, folded eaves and exposed truss webs.
    for(const s of [-1,1]){
      const v=s*B
      const sheet=(l,r,light)=>{
        const b=min(0,v),t=max(0,v)
        face(main,pt(l,b,roofY(b)),pt(r,b,roofY(b)),pt(r,t,roofY(t)),pt(l,t,roofY(t)),
          light?0xe0dbc0:color,light?6:1,r-l,B,l+A)
      }
      if(central){
        // Continuous translucent corrugated strips, laid between the rafters.
        let l=-A
        for(let i=0;i<count;i++){
          const mid=span*((2*i+1)/count-1)
          sheet(l,mid-.413,false);sheet(mid-.413,mid+.413,true)
          l=mid+.413
        }
        sheet(l,A,false)
        for(const u of [-A,A])beam(main,pt(u,v,eave-.06),pt(u,0,peak-.06),.056,girder)
      }else{
        sheet(-A,A,false)
        beam(main,pt(A*s,v,eave-.06),pt(A*s,0,peak-.06),.056,0x526379)
      }
      box(main,f,0,v-s*.038,eave-.126,w,.078,.129,central?0x606769:0x536579)
      for(let j=1;j<=4;j++){
        const k=v*j/5
        box(trim,f,0,k,roofY(k)-.092,w-.08,.065,.086,central?girder:galv)
      }
    }
    box(main,f,0,0,peak-.022,w,.205,.079,0x9eabb0)
    const rear=back-.03,top=central?high+1.062:eave-(fold?.63:.34)
    const skirt=high+.49
    if(central){
      box(main,f,0,rear,low-.2,2*span,.216,top-low+.2,0x91897b,7)
      for(const dh of [.345,.817])box(main,f,0,rear,top+dh,2*span,.056,.052,0x614332)
    }else{
      box(main,f,0,rear,low-.23,2*span,.231,skirt-low+.23,0xa86145,2)
      box(main,f,0,rear,skirt,2*span,.211,top-skirt,fold?0xddd4bd:style==='storage'?0xb88963:0xab6746,tall?2:0)
    }
    if(fold||tall&&w>16){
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
    // Rolled eave, galvanized outlet and weathered straps on the roadside sheds.
    // The western exercise gates and the central passage must stay fully open.
    if(w>16){
      const tint=tall?0x787b73:0x838d91, near=-B-.075
      box(trim,f,0,near,eave-.124,w,.14,.063,tint)
      box(trim,f,0,near-.068,eave-.102,w,.024,.102,0x697678)
      box(trim,f,0,near-.074,eave-.018,w,.034,.018,0xaaa99e)
      const side=tall?1:(x<0?-1:1),x1=side*(span-.115),z0=h(x1,front)+.128
      const down=front-.138
      beam(trim,pt(x1,near,eave-.09),pt(x1,down,eave-.39),.05,tint)
      beam(trim,pt(x1,down,eave-.34),pt(x1,down,z0),.051,tint)
      beam(trim,pt(x1,down,z0),pt(x1,down-.149,z0-.077),.047,galv)
      for(const level of [z0+.177,eave-.802])box(trim,f,x1+.051*side,down+.034,level,.218,.189,.024,steel)
      for(let j=0;j<=count;j++){
        const u=span*(2*j/count-1),base=h(u,front)
        // Gusset plates and paired bolt ends below the gutter.
        box(trim,f,u,front-.078,eave-.435,.175,.033,.263,0x65524a)
        for(const dz of [.238,.39])box(trim,f,u,front-.104,eave-dz,.042,.027,.037,0x968e7b)
        for(const s of [-1,1]){
          if(j===0&&s<0||j===count&&s>0)continue
          beam(trim,pt(u,front,eave-.638),pt(u+s*.621,front,eave-.11),.026,steel)
        }
        box(trim,f,u,front,base+.307,.172,.179,.064,oxide)
      }
      // Sheet seams and ridge flashing retain their silhouette along both gables.
      for(const sign of [-1,1]){
        for(let k=1;k<12;k++){
          const q=sign*B*k/12,ix=sign*(A-.026)
          beam(trim,pt(ix,q,roofY(q)+.016),pt(ix,q-sign*.12,roofY(q-sign*.12)+.022),.016,galv)
        }
        for(let i=1;i<18;i++){
          const q=sign*B,u=w*i/18-A
          beam(trim,pt(u,q,eave+.003),pt(u,0,peak+.003),.009,0x677075)
        }
      }
      if(central){
        for(const side of [-1,1]){
          const x=side*(span-2.18),v=front+.341
          beam(trim,pt(x,v,eave-.106),pt(x,v,eave-.43),.012,steel)
          box(trim,f,x,v,eave-.446,.505,.214,.056,0x535a58)
          box(trim,f,x,v,eave-.488,.457,.173,.04,0xe0dac0)
        }
      }
    }
    // Low return walls with clear sightlines into the open pens.
    for(const s of [-1,1]){
      const px=s*span,m=fold?1.06:.66,z=h(px,0)
      const wall=min(max(z+.88,high+.53),high+1.35)
      // The two west bays open directly into the exercise yard.
      const cut=openWest&&s<0?3.84:0,mid=cut*.5,len=d-cut
      box(main,f,px,mid,low-.27,.181,len-.79,wall-low+.27,central?0x948c81:0x985d43,central?7:2)
      box(main,f,px,mid,wall,.224,len-.75,.091,cement)
      block(px,mid,.19,len-.77)
      for(const v of [.23,.59])box(trim,f,px,mid,wall+v,.049,len-.84,.053,central?0x604432:galv)
      for(const v of [-B*.45,0,B*.45])box(trim,f,px,mid+v*len/d,wall,.084,.086,.64,steel)
      if(!central)box(trim,f,px,back-m,wall+.142,.112,1.93*m,eave-wall-.24,0x8999a4,1)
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
      // Dry ends project past the twine, varying the silhouette of each bale.
      for(let k=0;k<19;k++){
        const seed=i*310+j*27.3+k*7.62
        const a=cx+.622*sin(seed*1.5),b=y0-.59,c=z+.281+.231*cos(seed*4.27)
        const e=pt(a+.072*sin(seed),b-.064-.061*cos(seed*4.),c-.038+.06*cos(seed))
        face(trim,pt(a,b+.022,c),pt(a+.017,b+.022,c+.007),e,e,k%2?0xb69a65:0x927047)
      }
    }
    block(x0-side*(rows-1)*.695,y0,rows*1.39,1.2)
    return f
  }
  const farmAngle=-.16
  const pen=shelter(10,-56,farmAngle,20,11,0x626665,'cattle')
  const left=shelter(-10.8,-52.8,farmAngle,20,12,0x85929a,'fold')
  const right=shelter(31.1,-59,farmAngle,20,10,0x7c9eb8,'fold')
  // Two brick mangers run down the length of the cattle shed. Both ends
  // stay open so a person can walk around the rails into the feed alley.
  const cutFodder=buffers()
  {
    const f=pen,{pt}=f,base=f.h(0,0),Z=(x,y,z)=>pt(x,y,base+z)
    const edge=6.49,span=edge*2,chestnut=0x684a37
    let seed=54835
    const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
    const flakes=[0xc4a66b,0xb69257,0xae8947,0xceb57d,0x92603e,0x81633f]
    // Pressed chaff under the canopy stays dry where unroofed ground
    // would collect snow. Keep it below the animated footprint batch.
    face(main,Z(-9.55,-5,.002),Z(9.55,-5,.002),Z(9.55,5,.002),Z(-9.55,5,.002),
      0xb99b6e,8,19.1,10)
    function stalk(g,x,y,z,len,d){
      const t=rnd()*tau,ux=cos(t)*len,uy=sin(t)*len,vx=sin(t)*d,vy=-cos(t)*d
      face(g,Z(x-ux+vx,y-uy+vy,z),Z(x+ux+vx,y+uy+vy,z+.003),
        Z(x+ux-vx,y+uy-vy,z+.007),Z(x-ux-vx,y-uy-vy,z+.004),flakes[floor(rnd()*6)])
    }
    for(const side of [-1,1]){
      const y=side*1.248
      // The rolled lips cap a sloped cement liner. Block crosspieces split
      // each continuous trough into three bays, avoiding double end walls.
      box(main,f,0,y,base-.04,span,.773,.206,0x74654f)
      for(const sign of [-1,1]){
        const b=y+.333*sign
        box(main,f,0,b,base-.044,span,.116,.548,sign===side?0x99573d:0xa86244,2)
        box(main,f,0,b,base+.504,span+.013,.131,.055,0xaba18e)
        face(main,Z(-edge,y+.182*sign,.16),Z(edge,y+.182*sign,.16),Z(edge,y+.275*sign,.514),Z(-edge,y+.275*sign,.514),0x857d6c)
        const x=sign*(edge-.064)
        box(main,f,x,y,base-.022,.126,.552,.539,0x8e5439,2)
        box(trim,f,x,y,base+.516,.126,.538,.042,0xb4ad9f)
        box(main,f,x*.396,y,base+.165,.109,.54,.364,0x998f7f)
      }
      const railY=y+side*.327
      for(let i=0;i<=5;i++){
        const u=(i*.4-1)*(edge-.071)
        box(main,f,u,railY,base+.556,.06,.06,1.228,chestnut)
        box(trim,f,u,railY,base+.564,.106,.098,.071,steel)
        box(trim,f,u,railY,base+1.683,.072,.076,.085,0x81604d)
      }
      beam(main,Z(-edge,railY,1.731),Z(edge,railY,1.731),.031,chestnut)
      for(const [x,w] of [[-4.502,3.673],[0,4.953],[4.502,3.673]]){
        const steps=ceil(w/.19)
        const point=(i,k)=>Z(x+w*(i/steps-.5),y+k*.186,.235+.043*(1-k*k)+.018*sin(i*1.67))
        for(let i=0;i<steps;i++)for(let j=-1;j<1;j++){
          face(cutFodder,point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),0xb09353,3,w/steps,.236,i*w/steps,j*.236)
        }
        for(let i=0;i<w*36;i++){
          const u=rnd(),v=rnd()*2-1
          stalk(cutFodder,x+w*(u-.5),y+v*.142,.236+.044*(1-v*v)+.022*rnd(),.039+rnd()*.069,.007+rnd()*.008)
        }
      }
      // A light scattering inside the aisle, thicker mats under the cattle
      // and some spill below the roof edge. Follow the actual ground outside.
      for(let i=0;i<1370;i++){
        const u=rnd()*17.4-8.7,v=side*(i<975?1.8+2.6*rnd():.83*rnd())
        stalk(trim,u,v,.005+rnd()*.006,.028+rnd()*.084,.0028+rnd()*.0068)
      }
    }
    for(let i=0;i<840;i++){
      const u=rnd()*18-9,v=-5.22-rnd()*2.13
      stalk(trim,u,v,f.h(u,v)-base+.005+rnd()*.006,.044+rnd()*.092,.003+rnd()*.007)
    }
    for(const side of [-1,1])f.block(0,side*1.248,span,.793)
    for(const side of [-1,1]){
      const x=1.916*side
      beam(trim,Z(x,0,2.922),Z(x,0,2.691),.014,steel)
      box(trim,f,x,0,base+2.618,.147,.327,.102,0x363a3a)
      box(trim,f,x,0,base+2.605,.153,.303,.078,0xc4bfab)
    }
  }
  const west=frame(-62,6,-.085)
  for(const row of [-1,1])for(const col of [-1,1]){
    const [x,y]=west.xy(col*6.12,row*5.71)
    shelter(x,y,-.085,11.76,9.56,row===col?0x658abd:0x899eaf,'cattle',col<0)
  }

  // The pens share two continuous partitions. Each partition joins both
  // outside walls of the adjoining sheds, including the short uphill jog.
  function rail(from,to,cattle=false){
    const [x,y]=from,[a,b]=to,l=hypot(a-x,b-y)
    if(l<.045)return
    const f=frame(x,y,Math.atan2(b-y,a-x)),n=ceil(l/(cattle?2.16:2.5))
    const height=cattle?1.55:1.21,post=cattle?.143:.099
    let prev
    for(let j=0;j<=n;j++){
      const u=l*j/n,z=f.h(u,0),top=z+height+(j===0||j===n?.075:0)
      box(main,f,u,0,z-.213,post,post,top-z+.213,cattle?0x684638:0x6a7472)
      box(trim,f,u,0,z-.148,post+.099,post+.106,.286,cement)
      box(trim,f,u,0,top,post+.027,post+.029,.041,0x596061)
      if(prev){
        for(const h of cattle?[.235,.538,.842,1.146,1.45]:[.212,.46,.75,1.061]){
          beam(main,f.pt(prev.u,0,prev.z+h),f.pt(u,0,z+h),cattle?.031:.026,cattle?0x724d39:galv)
        }
        if(n>=3&&(j===1||j===n)){
          beam(trim,f.pt(prev.u,0,prev.z+.241),f.pt(u,0,z+height-.119),cattle?.035:.023,0x777469)
        }
      }
      prev={u,z}
    }
    f.block(l*.5,0,l+post,post+.034)
  }
  const W=[-1,-60.29],E=[19,-63.13]
  rail(pen.xy(-9.58,-5.11),W,true);rail(pen.xy(9.58,-5.11),E,true)
  rail(W,[-1,-78],true);rail(E,[19,-78],true)
  rail([-1,-78],[6.8,-78],true);rail([11.2,-78],[19,-78],true)
  rail(left.xy(9.58,-5.61),W,true)
  rail(left.xy(-9.58,-5.61),[-21.5,-57.45]);rail([-21.5,-57.45],[-21.5,-75])
  rail([-21.5,-75],[-14,-75]);rail([-9.6,-75],[-1,-75])
  rail(right.xy(-9.58,-4.61),E,true);rail([19,-78],[19,-81])
  rail(right.xy(9.58,-4.61),[41.6,-65.31]);rail([41.6,-65.31],[41.6,-81])
  rail([19,-81],[28,-81]);rail([32.4,-81],[41.6,-81])

  // Open-air run alongside the four covered bays. Short breaks in the
  // south rail are for the two walkways, not a vehicle entrance.
  const stockRail=(a,b,c,d)=>rail(west.xy(a,b),west.xy(c,d),true)
  stockRail(11.58,10.08,12.08,10.08)
  stockRail(12.08,10.08,12.08,-10.84)
  stockRail(12.08,-10.84,1.38,-11.56)
  stockRail(-.66,10.08,.66,10.08)
  stockRail(-11.58,10.08,-27.44,9.24)
  stockRail(-27.44,9.24,-27.44,-11.56)
  stockRail(-27.44,-11.56,-19.86,-11.56)
  stockRail(-16.06,-11.56,-14.48,-11.56)
  stockRail(-12.15,-11.56,-10.71,-11.56)
  stockRail(-1.55,-11.56,-1.22,-11.56)
  // The hay bunk and water trough form the rest of the lane-side barrier.
  const westHay=buffers(),westWater=buffers()
  function bunk(u,v,w,water){
    const p=west.xy(u,v),f=frame(...p,-.085),half=w/2
    const z=max(f.h(-half,0),f.h(0,0),f.h(half,0))+.125
    for(const s of [-1,1]){
      const foot=f.h(s*(half-.33),0)-.22
      box(main,f,s*(half-.33),0,foot,.27,.77,z-foot,0x837967)
      box(main,f,s*(half-.058),0,z,.116,.88,.504,0x978d79)
      box(main,f,0,s*.391,z,w,.099,.459,0xaba08d)
      box(trim,f,0,s*.391,z+.448,w+.014,.123,.06,0xc4bea9)
    }
    box(main,f,0,0,z,w-.06,.724,.091,0x4e4539)
    f.block(0,0,w,.921)
    if(water){
      const L=half-.115
      face(westWater,f.pt(-L,-.343,z),f.pt(L,-.343,z),f.pt(L,.343,z),f.pt(-L,.343,z),0x588e92)
    }else{
      for(let i=0;i<=4;i++){
        const u=(i-2)*(w-.17)*.25
        box(main,f,u,0,f.h(u,0)-.14,.19,.65,z-f.h(u,0)+.14,cement)
      }
      // A dark bed of cut stems remains when the loose feed is gone.
      box(main,f,0,0,z+.091,w-.234,.69,.086,0x8b6637,3)
      for(let j=0;j<37;j++){
        const a=(j-18)*(w-.47)/36,t=z+.561+.048*sin(2.23*j)
        box(westHay,f,a,0,z+.163,.237,.671,t-z-.127,0xb39b50,3)
        for(let k=0;k<9;k++){
          const l=a+.099*cos(j*7+k*2),q=.28*sin(3.74*k+3*j)
          beam(westHay,f.pt(l,q,t-.036),f.pt(l+.11*sin(j+k),q+.065*cos(j-k),t+.16+.073*sin(j*k)),.014,
            [0xb99347,0xd7bd77,0x98884a,0xcba463][(j+k)%4])
        }
      }
    }
  }
  bunk(-6.13,-11.12,9.16,false)
  bunk(-17.96,-11.12,3.8,true)

  // Each pair of steel leaves is drawn in the same dynamic batch. Collision
  // follows the moving steel and is independent of distance or camera mode.
  const gates=[['west',-11.8,-75],['center',9,-78],['east',30.2,-81]].map(([id,x,y])=>
    ({id,x,y,open:false,progress:0,passable:false,sheepOut:0}))
  const leaves=[],gateParts=buffers()
  for(const gate of gates){
    const {x,y}=gate,cattle=gate.id==='center'
    const z=max(ground(x-2.2,y),ground(x,y),ground(x+2.2,y)),height=cattle?1.45:1.082
    for(const sign of [-1,1]){
      const hx=x-sign*2.2,f=frame(hx,y)
      const start=gateParts.p.length,tint=cattle?0x624436:0x667b7a
      for(const h of [.32,height-.076])box(trim,f,0,0,z+h-.074,.207,.203,.154,0x4e5759)
      const l=.106*sign,r=2.139*sign
      for(const edge of [l,r])box(gateParts,f,edge,0,z+.143,.072,.094,height-.109,tint)
      for(const h of cattle?[.182,.483,.81,1.129,height]:[.182,.479,.781,height]){
        beam(gateParts,f.pt(l,0,z+h),f.pt(r,0,z+h),cattle?.036:.028,tint)
      }
      beam(gateParts,f.pt(l,0,z+.192),f.pt(r,0,z+height),.024,galv)
      box(gateParts,f,r-.136*sign,-.058,z+height-.175,.299,.054,.068,0xb49c6a)
      leaves.push({gate,hx,y,sign,start,end:gateParts.p.length,c:1,s:0})
    }
  }
  const doors=finish(gateParts,'Stockyard gates',mat)
  const pos=doors.geometry.attributes.position,nrm=doors.geometry.attributes.normal
  pos.setUsage(T.DynamicDrawUsage);nrm.setUsage(T.DynamicDrawUsage)
  doors.geometry.boundingSphere.radius+=2.5
  function swing(dt){
    let changed=false
    for(const gate of gates){
      const target=gate.open||gate.sheepOut>0?1:0
      if(gate.progress===target)continue
      const jump=max(0,dt||0)/.69
      const t=gate.progress=clamp(gate.progress+(target?jump:-jump))
      gate.passable=t>.72
      const angle=PI*.5*t*t*(3-2*t)
      for(const wing of leaves){
        if(wing.gate!==gate)continue
        const {hx,y,start,end,sign}=wing
        const c=wing.c=cos(angle),s=wing.s=sin(angle)
        for(let k=start;k<end;k+=3){
          const dx=gateParts.p[k]-hx,dz=gateParts.p[k+2]+y
          pos.array[k]=hx+c*dx-sign*s*dz
          pos.array[k+2]=-y+sign*s*dx+c*dz
          nrm.array[k]=c*gateParts.normals[k]-sign*s*gateParts.normals[k+2]
          nrm.array[k+2]=sign*s*gateParts.normals[k]+c*gateParts.normals[k+2]
        }
      }
      changed=true
    }
    if(changed){pos.needsUpdate=true;nrm.needsUpdate=true}
  }

  // The sheep racks and water troughs are drawn with the flock. Keep them
  // solid for people and vehicles even outside the animal rendering range.
  for(const [x,y] of [[-11.7,-61],[30,-67]]){
    const f=frame(x,y)
    f.block(0,0,3.72,.67)
    f.block(3.56,0,2.33,.74)
  }
  // The cattle trough has a concrete rim and a separate moving water line.
  const tank=frame(8.5,-64.6),waterSurface=buffers()
  const tankFloor=max(tank.h(-1.85,0),tank.h(0,0),tank.h(1.85,0))+.126
  {
    const f=tank,z=tankFloor
    for(const sign of [-1,1]){
      const x=sign*1.26,foot=f.h(x,0)-.176
      box(main,f,x,0,foot,.36,.62,z-foot+.04,0x817766)
      box(main,f,0,.327*sign,z,3.7,.081,.442,0x9f9787)
      box(main,f,1.808*sign,0,z,.084,.577,.442,0x8a8579)
      box(trim,f,0,.327*sign,z+.431,3.717,.098,.039,0xc2baa8)
      box(trim,f,1.808*sign,0,z+.431,.096,.571,.039,0xaea692)
    }
    box(main,f,0,0,z,3.69,.596,.088,0x595647)
    f.block(0,0,3.707,.743)
    const a=f.pt(-1.776,-.293,z),b=f.pt(1.776,-.293,z)
    const c=f.pt(1.776,.293,z),d=f.pt(-1.776,.293,z)
    face(waterSurface,a,b,c,d,0x6c98a2)
  }
  const drinking=finish(waterSurface,'Cattle water',new T.MeshStandardMaterial({
    vertexColors:true,roughness:.235,metalness:.077,side:T.DoubleSide
  }))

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

  // Settled straw is widest just above the foot. Compress each course
  // differently, with a ragged shoulder under the ties and folded cover.
  const anchors=[]
  function stack(x,y,r,H,cover,g=main,fine=trim){
    const f=frame(x,y,random()*tau),n=15,lean=(random()-.5)*r*.34
    const z=f.h(0,0),topWidth=.053+random()*.123,broad=random()*.14
    const straw=[0xdab15e,0xe8c376,0xcfa454,0xd8b263,0xe4bd6a][floor(random()*5)]
    const canvas=[0xe0d7bd,0xccbea0,0x97a8aa,0xbeb796,0xe2dac4][floor(random()*5)]
    const shape=Array.from({length:n},()=>.933+random()*.102)
    const hem=Array.from({length:n},()=>random()*.067)
    const ridge=topWidth>.142,peak=cover||broad<.052
    const bands=[[.908,-.08],[.99,.095],[.947,.297],[.974,.366],[.884+broad*.47,.554],
      [.892+broad*.48,.613],[.732+broad,.735],[peak?.395+broad:.526+broad,.888],[topWidth,1]]
    // Use a separate stream for loose chaff so adding individual stems never
    // moves a neighbouring rick or alters the compound's clearances.
    let seed=rng
    const dust=()=>((seed=seed*16807%2147483647)/2147483647)
    const near=x>25&&x<54&&y>5&&y<31
    const stemTints=[0xa77839,0xeac473,0xf8d990,0xd6a344,0xf0ca6a,0xbd914f,0xffe1a1]
    const phase=dust()*tau,knot=floor(dust()*n)
    // Project tangentially and radially from the true, uneven stack surface.
    function shift(p,side,out,down){
      const dx=p.x-x,dz=p.z+y,len=hypot(dx,dz)
      return new T.Vector3(p.x+(dx*out+dz*side)/len,p.y-down,p.z+(dz*out-dx*side)/len)
    }
    function fringe(p,reach,drop,drift,N){
      for(let j=0;j<N;j++){
        const bias=(dust()-.5)*.159,w=(.009+dust()*.024)*(j===0?1.7:1)
        const root=shift(p,bias,-.018,-.021-dust()*.087)
        const tail=shift(p,bias*1.75+drift+(dust()-.5)*.142,reach*(.55+.68*dust()),drop*(.51+.61*dust()))
        const col=stemTints[floor(dust()*stemTints.length)]
        const a=shift(root,w,0,0),b=shift(tail,w*.19,0,.006)
        if(j<2){
          const m=shift(root.clone().lerp(tail,.47),drift*.1,.055+dust()*.064,-.027)
          const q=shift(m,w*.87,.001,0)
          face(fine,root,a,q,m,col);face(fine,m,q,b,tail,col)
        }else face(fine,root,a,b,tail,col)
      }
    }
    function offset(a,rad,t){
      const x0=cos(a),y0=sin(a)
      // Some ricks are packed along a horizontal ridge. Leave a wider,
      // uneven crown on them instead of repeating a regular conical profile.
      const m=ridge?Math.pow(x0**4+y0**4,-.205):1
      return [x0*m*(rad+(ridge?.26*r*t*t*t:0))+lean*t*t,y0*m*rad*(ridge?.77:.947)]
    }
    let last
    for(let k=0;k<bands.length;k++){
      const [wide,t]=bands[k],curr=[]
      for(let i=0;i<n;i++){
        const a=tau*i/n,rad=r*shape[i]*wide*(1+.024*sin(5*a+k*1.4+phase)+.021*cos(7*a-k+.4))
        const [u,v]=offset(a,rad,t)
        const h=t+(k===5&&cover?-hem[i]:.022*sin(3*a+k*.44+phase)+.017*sin(a-k)+.012*sin(7*a+.45*k))
        const bottom=f.h(u,v)
        curr.push(f.pt(u,v,k===0?bottom-.12:z+H*h+(bottom-z)*max(0,1-t*2)))
      }
      if(last)for(let i=0;i<n;i++){
        const j=(i+1)%n,cloth=cover&&k>=6
        face(g,last[i],last[j],curr[j],curr[i],cloth?canvas:straw,cloth?4:3,
          tau*r/n,H*(t-bands[k-1][1]),tau*r*i/n,H*bands[k-1][1])
        if(k===2||k===5||k===7&&cover){
          const u=shift(curr[i],0,.014,0),v=shift(curr[j],0,.014,0)
          beam(fine,u,v,.014,k===2?0x79512d:0x885a2a)
          if(near)beam(fine,shift(u,0,0,.024),shift(v,0,0,.024),.008,0xbd8a41)
          if(i===(knot+k)%n){
            const q=shift(u,.018,.041,.016)
            beam(fine,shift(u,-.059,.012,-.056),q,.025,0x73502c)
            beam(fine,q,shift(u,-.038,.064,.124),.019,0x946129)
            beam(fine,q,shift(u,.094,.074,.257),.012,0x846139)
          }
        }
        if(k>=5&&cover&&i%3===0)beam(fine,last[i],curr[i],.013,0x82694b)
        if(k===3||k===5){
          // Frayed cut stems hanging out of the two compression seams.
          for(let l=0;l<2;l++){
            const reach=.067+random()*.126,drift=(random()-.5)*.36
            const drop=.115+random()*.341
            const start=curr[i].clone().lerp(curr[j],dust()*.46+l*.48)
            if(near||l===0||dust()<.24)fringe(start,reach,drop,drift,near?7:3)
          }
        }
        // Overhanging shoulder and unruly tufts at the foot, with stubble
        // breaking up the summit on uncovered stacks.
        if(!cloth&&(k===1||k===7||k===8||near&&k===6)){
          const p=curr[i].clone().lerp(curr[j],dust())
          if(k===8)fringe(p,.042+dust()*.116,-.041-dust()*.078,(dust()-.5)*.17,near?5:2)
          else if(near||dust()<.52)fringe(p,.104+dust()*.144,
            k===1?.12+dust()*.19:.142+dust()*.279,(dust()-.5)*.334,near?6:2)
        }
      }
      last=curr
    }
    const apex=f.pt(lean,0,z+H+.041)
    for(let j=0;j<n;j++)face(g,last[j],last[(j+1)%n],apex,apex,cover?canvas:straw)
    if(g===main){
      f.block(0,0,0,0,r*.988)
      anchors.push({x,y,r,crop:'wheat'})
    }
  }

  // A maize shock is made of separate, upright tied bundles. In a single
  // shock the cut ends spread around a pole. Opposed pairs lean together
  // along a ridge in the longer stacks. Use the same two batches as wheat.
  function maize(x,y,r,H,ridge=false,g=main,fine=trim){
    const close=g!==main&&x>25&&x<54&&y>5&&y<31
    let seed=1+Math.abs(Math.round(38773*x+20549*y))
    const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
    const pick=a=>a[floor(rnd()*a.length)]
    const f=frame(x,y,(close&&ridge?-.65:-.28)+(rnd()-.5)*.69),z=f.h(0,0)
    const stems=[0xa58048,0xc7ad76,0xc09b60,0x96764a,0xc6ae71,0x887443]
    const bracts=[0xb29756,0xe4c689,0xc6b27b,0xdac58b,0xb28b4d,0xbdaa76,0xcfb384]
    const core=[0x887043,0x927341,0xa98652,0x977d46,0x836736]
    const ropes=[0x583924,0x66432c,0x82623a]
    const knots=pick(ropes)
    // Dry leaf blades fold over the midrib and hang back along the stalk.
    function blade(batch,p,a,L,width,lift,curl,paint){
      const dx=cos(a),dy=sin(a)
      const point=(t,w,h)=>{
        const u=L*t,v=width*w
        return new T.Vector3(p.x+dx*u-dy*v,p.y+h*L,p.z-dy*u-dx*v)
      }
      let left=point(0,-.26,0),right=point(0,.26,0)
      for(const [u,v,h,w] of [[.29,.1,lift,.96],[.58,curl*.63,lift-.14,.76],
          [.69,curl,lift-.47,.44],[.64,curl*1.64,lift-.74,.028]]){
        const l=point(u,v-w,h+.044*w),q=point(u,v+w,h-.051*w)
        face(batch,left,right,q,l,paint)
        left=l;right=q
      }
    }
    function bunch(bx,by,tx,ty,R,height,orientation){
      const base=f.h(bx,by),tie=.51+rnd()*.109,bow=(rnd()-.5)*R*.4
      const dx=cos(orientation),dy=sin(orientation),cap=.76+rnd()*.091
      const colors=[pick(core),pick(stems),pick(bracts)]
      function row(t,w,a){
        const u=bx+(tx-bx)*t/tie,v=by+(ty-by)*t/tie
        const curve=bow*sin(t*PI)
        const i=u+cos(a)*R*w-dy*curve,j=v+sin(a)*R*w+dx*curve
        return f.pt(i,j,base+t*height+(z-base)*t)
      }
      const foot=(a,w)=>f.pt(bx+cos(a)*R*w,by+sin(a)*R*w,
        f.h(bx+cos(a)*R*w,by+sin(a)*R*w)-.061)
      const count=close?12:8
      const ks=Array.from({length:count},()=>.79+.16*rnd())
      let prev
      // Tightly packed interior and two turns of hemp cord at the waist.
      const bands=[[0,1],[tie-.031,.581],[tie,.501],[tie+.021,.491],
        [tie+.083,.594],[cap,.508],[cap+.044,.14]]
      for(let i=0;i<bands.length;i++){
        const [t,w]=bands[i]
        const section=ks.map((d,j)=>{
          const a=tau*j/count,b=t+(i===5?.032*sin(2.31*j):0)
          return i===0?foot(a,d):row(b,w*d,a)
        })
        if(i)for(let j=0;j<count;j++){
          const k=(j+1)%count
          face(g,prev[j],prev[k],section[k],section[j],colors[i>5?2:0],9,
            2,height*(t-bands[i-1][0]),2*j,bands[i-1][0]*height)
        }
        prev=section
      }
      const crown=row(cap+.052,0,0)
      for(let j=0;j<count;j++)face(g,prev[j],prev[(j+1)%count],crown,crown,colors[0])
      const knotIndex=floor(rnd()*count)
      for(let j=0;j<count;j++){
        const a=tau*j/count,b=tau*(j+1)/count
        const chord=(t,s)=>row(tie+.012*sin(2*t)+s,.582,t)
        const p=chord(a,0),q=chord(b,0)
        beam(g,p,q,.017,knots)
        if(close)beam(fine,chord(a,.014),chord(b,.014),.009,0xb79153)
        if(j===knotIndex){
          const knot=row(tie,.655,a)
          beam(fine,p,knot,.029,0x55351d)
          beam(fine,knot,row(tie-.176,.88,a+.38),.009,0x80603b)
          beam(fine,knot,row(tie-.094,.79,a-.33),.012,0xa27e48)
        }
      }
      // Individual canes emerge from the core at different angles. Some
      // carry the empty husk below the tie and the dry tassel above it.
      const N=close?24:13
      for(let i=0;i<N;i++){
        const a=(i+.35*rnd())*tau/N,b=a+(rnd()-.5)*.61
        const outer=.884+.24*rnd(),top=.77+rnd()*.221
        const start=foot(a,outer)
        const waist=row(tie,.456+.065*rnd(),b)
        const tip=row(top,.52+.57*rnd(),b+.31*(rnd()-.5))
        const color=pick(stems),exposed=close?i%3===0:i%4===0
        const size=.012+.008*rnd()
        const ribbon=(batch,p,q,angle,r,s,c)=>{
          const point=(o,w)=>new T.Vector3(o.x-sin(angle)*w,o.y,o.z-cos(angle)*w)
          face(batch,point(p,-r),point(p,r),point(q,s),point(q,-s),c)
        }
        ribbon(fine,start,waist,a,size*1.12,size,color)
        ribbon(exposed?g:fine,waist,tip,b,size,size*.51,pick(bracts))
        if(exposed){
          ribbon(g,start,waist,a+1.3,size,size*.89,color)
          ribbon(g,waist,tip,b+1.3,size*.85,size*.32,pick(stems))
          // Segmented stalk with blades alternating at the nodes.
          for(const t of [.21,.49,.76]){
            const p=start.clone().lerp(waist,t),q=p.clone()
            q.y+=.024
            ribbon(fine,p,q,a,size*1.46,size*1.34,0x71502d)
            if(close){
              const shoot=q.clone().lerp(waist,.19)
              shoot.x+=cos(a)*.023;shoot.z-=sin(a)*.023
              ribbon(fine,q,shoot,a,size*1.44,.003,0xd2b77e)
              if(t===.49){
                const torn=q.clone().lerp(waist,.12)
                torn.x+=.086*cos(a);torn.z-=.086*sin(a)
                ribbon(fine,q,torn,a,.011,.026,0xbd9957)
                const tip=torn.clone()
                tip.x+=.104*cos(a);tip.z-=.104*sin(a);tip.y-=.15
                ribbon(fine,torn,tip,a,.026,.001,0xdec58e)
              }
            }
            if(t===.76||t<.3&&rnd()<.43)
              blade(fine,p,a+(rnd()-.5)*1.6,.21+.31*rnd(),.041,.1+.16*rnd(),rnd()*1.29-.64,pick(bracts))
          }
          const p=waist.clone().lerp(tip,.23+rnd()*.43)
          blade(g,p,b+.68*(rnd()-.5),.32+.33*rnd(),.042+.024*rnd(),.22+.24*rnd(),rnd()*1.8-.9,pick(bracts))
          if(rnd()<.52){
            const s=tip.clone(),u=.125+.135*rnd()
            s.y+=u;s.x+=.04*cos(a);s.z-=.04*sin(a)
            ribbon(fine,tip,s,a,.009,.001,0x957044)
            for(let j=0;j<4;j++){
              const theta=a+1.56*j
              const q=tip.clone()
              q.y+=u*(.49+.37*rnd());q.x+=.073*cos(theta);q.z-=.073*sin(theta)
              ribbon(fine,tip,q,theta,.008,.002,pick([0x85602d,0xac7237,0xb78c49]))
            }
          }
        }else if(rnd()<.67){
          const p=waist.clone().lerp(tip,.08+rnd()*.49)
          blade(fine,p,b,.19+.277*rnd(),.045,.129+.21*rnd(),rnd()*1.25-.61,pick(bracts))
        }
      }
    }
    if(ridge){
      for(const side of [-1,1])for(let j=-1;j<=1;j++){
        const u=(j*.512+.043*(rnd()-.5))*r,v=side*(.31+.083*rnd())*r
        bunch(u,v,u*.93,side*.152*r,r*(.28+.042*rnd()),H*(.863+.165*rnd()),side*PI*.5)
      }
    }else{
      const n=r>.99?5:4
      bunch(0,0,0,0,r*.323,H*1.056,0)
      for(let j=0;j<n;j++){
        const a=tau*(j+.094*rnd())/n,u=cos(a),v=sin(a)
        const w=r*(.525+.088*rnd())
        bunch(u*w,v*w,u*r*.235,v*r*.235,r*(.32+.05*rnd()),H*(.805+.21*rnd()),a)
      }
    }
    if(g===main){
      f.block(0,0,0,0,r*.988)
      anchors.push({x,y,r,crop:'maize'})
    }
  }
  // Retain the old clearances beside the stock gates. Groups of similar
  // fodder sit together for handling, leaving the centre lead-out open.
  for(const [x,y,r,h,form] of [
    [-14.93,-94.49,1.07,2.04,0],[-8.73,-94.42,1.28,2.86,2],[-4.9,-94.61,1.24,2.68,3],[-1.42,-94.49,1.21,2.65,1],
    [-14.31,-91.64,1.27,2.84,1],[-9,-91.50,1.26,2.45,2],[-5.29,-91.66,1.18,2.92,3],[-1.33,-91.69,1.27,1.94,0],
    [-14.65,-88.69,1.11,2.38,1],[-9.06,-88.5,1.25,2.59,0],[-5.29,-88.82,1.05,2.19,0],[-1.61,-88.65,1.28,2.96,2],
    [-14.51,-85.71,1.26,2.39,3],[-9.38,-85.57,1.02,2.27,1],[-5.27,-85.87,1.03,2.64,2],[-1.23,-85.81,1.27,2.41,3],
    [-15.12,-82.88,1.02,2.75,3],[-9.44,-82.69,1.17,2.06,0],[-5.32,-82.95,1.14,2.59,1],[-.96,-82.91,1.04,2.15,0],
    [-15.16,-79.86,1.09,2.11,0],[-9.05,-79.82,1.05,2.77,2],[-5.08,-80.05,1.04,2.33,2],[-1.16,-80.04,1.22,2.64,1]
  ]){
    if(form<2)stack(x,y,r,h,form===1)
    else maize(x,y,r,h,form===3)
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
  farmVisibility(T,solids,18)
  farmVisibility(T,hardware,18)
  const mangerHay=finish(cutFodder,'Chopped straw in double mangers',mat)
  const ration=finish(westHay,'West bunk hay',mat)
  const refill=finish(westWater,'West trough water',drinking.material)
  const cover=finish(film,'Winter shelter film',new T.MeshLambertMaterial({
    vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.36,depthWrite:false
  }))
  function tick(dt,elapsed,state={}){
    const {x=0,y=0,w={},snow=0,pond=0,mode='play',cal={}}=state
    const map=mode==='map',d=min(hypot(x-9,y+70),hypot(x+62,y-6))
    swing(dt)
    doors.visible=map?(state.range??0)<600:d<255
    doors.castShadow=!map&&d<72
    drinking.visible=doors.visible
    drinking.position.y=state.yardWater?.391:.118
    refill.visible=doors.visible
    // The neighbouring family tends its own hay bunk and float valve.
    // Refilling the player's roadside trough never changes these supplies.
    const hour=state.hour??8
    daylight.value=clamp((hour-5.9)/1.6)*clamp((19.9-hour)/1.6)
    refill.position.y=.406+.023*cos(hour*1.7)
    ration.visible=doors.visible&&(hour>=7.25&&hour<10.2||hour>=11.8&&hour<14.1||hour>=17.33&&hour<20.3)
    root.visible=map||d<2340
    if(!root.visible)return
    hardware.visible=map?(state.range??0)<340:d<(state.tier>=2?44:state.tier?83:142)
    mangerHay.visible=hardware.visible
    mangerHay.position.y=state.yardFed?.139:0
    solids.castShadow=!map&&d<103
    hardware.castShadow=!map&&d<55
    const white=max(Math.sqrt(max(0,snow)/50),w.type==='大雪'?.74:w.type==='小雪'?.31:0)
    const rain=/雨|雷|冰雹/.test(w.type||'')?max(.36,Math.sqrt(max(0,w.mm||0)/24)):0
    weather.value.set(clamp(white),clamp(max(rain,pond/135)),w.type==='霜冻'?.48:w.frost?.18:0,state.yardFed?1:.083)
    const term=cal.term??state.term??5
    cover.visible=(term>=18||term<2||cal.season==='冬'||white>.17)&&hardware.visible
  }
  tick(0,0)
  return {tick,free,gates,fodder:{anchors,add:stack,maize,fibres}}
}
