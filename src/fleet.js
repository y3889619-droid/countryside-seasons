// Local +Z points forward. Cross sections and trim are authored in metres.
// Batch the panels by finish. A wheel has its own pivot; the tyres on each
// axle share the same buffers, including the shoulder tread and wheel bolts.
function createFleet(T,scene,car,surface,onSelect,lamps){
  const {PI,sin,cos,abs,max,min,hypot,sqrt}=Math, V=T.Vector3, sides=[-1,1];
  const mix=(a,b,t)=>a+(b-a)*t,clamp=t=>max(0,min(1,t));
  const original=car.children.slice(), models=[
    {id:'raptor',label:'福特 F-150 Raptor',x:3.85,y:-10.12,yaw:0,half:2.93,w:1.08,ax:1.85,track:.94,r:.455},
    {id:'m4',label:'宝马 M4',x:7.17,y:-9.76,yaw:-.038,half:2.4,w:.945,ax:1.43,track:.815,r:.346},
    {id:'escalade',label:'凯雷德 Escalade',x:10.56,y:-9.93,yaw:-.083,half:2.69,w:1.035,ax:1.54,track:.88,r:.397},
    {id:'trike',label:'农用三轮车',x:-6.12,y:-1.49,yaw:52*PI/180,half:1.55,w:.73,ax:.9915,track:.523,r:.31}
  ];
  let active,damage={},sacks=0;
  const day={value:1},haze={value:scene.fog?.color||new T.Color(0xdce3f1)};
  // A compact panorama in linear RGB for clear coat, machined aluminium and
  // tinted glass. Only the horizon varies with the village lighting. One
  // textured lookup per fragment avoids six extra scene renders on phones.
  const pixelsWide=512,pixelsHigh=128,environment=new Uint8Array(pixelsWide*pixelsHigh*4)
  for(let i=0;i<pixelsWide;i++){
    const a=(i+.5)*2*PI/pixelsWide
    const ridge=.135+.074*cos(6*a)+.041*sin(13*a)+.02*cos(24*a)
    const grove=.083+.22*max(0,cos(a*12+.16))**6+.073*sin(37*a)+.021*sin(98*a)
    const terrace=.064+.032*sin(23*a)
    for(let j=0;j<pixelsHigh;j++){
      const h=(j+.5)/pixelsHigh*2-1
      const fleck=sin(32*a+7*h)*.062+cos(65*a+h*16)*.063
      const cloud=.5+.25*sin(4*a-h*21)+.19*sin(a*9+h*17)+fleck
      let r,g,b,sky=0
      if(h>max(ridge,grove)){
        sky=.46+.52*(1-h)
        const t=clamp(h*1.33),cotton=clamp((cloud-.53)*3)*.37
        r=mix(.92,.135,t)+cotton;g=mix(.962,.349,t)+cotton;b=mix(.982,.694,t)+cotton
      }else if(h>grove){
        const f=.87+.11*sin(36*a)+.095*sin(h*517)
        r=.216*f;g=.236*f;b=.238*f
      }else if(h>-.061&&cos(3*a+.5)>.19&&h<terrace){
        // Rows of shaded doors and sunlit walls below the tree line.
        const f=h>terrace-.027?.12:sin(a*97)>.45&&h<terrace-.035?.041:.46
        r=f*1.04;g=f*.87;b=f*.76
      }else if(h>-.09){
        const f=.68+.22*sin(81*a+72*h)+fleck
        r=.052*f;g=.086*f;b=.049*f
      }else{
        const light=clamp(-1.62*h-.114)*(.64+.18*cos(14*a+12*h))
        r=.038+.294*light;g=.036+.237*light;b=.034+.183*light
      }
      const k=4*(j*pixelsWide+i)
      environment[k]=255*clamp(r);environment[k+1]=255*clamp(g);environment[k+2]=255*clamp(b);environment[k+3]=255*sky
    }
  }
  const reflected=new T.DataTexture(environment,pixelsWide,pixelsHigh,T.RGBAFormat)
  reflected.wrapS=T.RepeatWrapping;reflected.generateMipmaps=true
  reflected.minFilter=T.LinearMipmapLinearFilter;reflected.magFilter=T.LinearFilter;reflected.needsUpdate=true
  function finish(roughness,metalness,coat=0,opacity=1){
    const mat=new T.MeshStandardMaterial({roughness,metalness,vertexColors:true,side:T.DoubleSide,
      transparent:opacity<1,depthWrite:opacity===1,opacity});
    if(coat){
      mat.customProgramCacheKey=()=> 'valley-coat-v3';
      mat.onBeforeCompile=s=>{
        Object.assign(s.uniforms,{carDay:day,carHaze:haze,carCoat:{value:coat},carScene:{value:reflected}});
        s.fragmentShader='uniform float carDay,carCoat; uniform vec3 carHaze;uniform sampler2D carScene;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 carV=normalize(vViewPosition);
          vec3 carR=inverseTransformDirection(reflect(-carV,normal),viewMatrix);
          // Soften reflections on the broad upward-facing lacquer. At the
          // grazing angle through a windscreen, the old unfiltered lookup was
          // almost a second mirror. Prefilter with existing mip levels.
          float bonnet=(1.-smoothstep(.11,.18,carCoat))*smoothstep(.62,.90,abs(inverseTransformDirection(normal,viewMatrix).y));
          vec4 carEnv=texture2D(carScene,vec2(.5+.15915494*atan(carR.z,carR.x),.5+.5*carR.y),.52+bonnet*4.18);
          vec3 carView=mix(carEnv.rgb,carEnv.rgb*carHaze,.34*carEnv.a);
          float carF=pow(1.-clamp(dot(carV,normal),0.,1.),4.);
          outgoingLight+=carView*carDay*(carCoat+.28*carF)*(1.-.81*bonnet);
          #include <opaque_fragment>`);
      };
    }
    return mat;
  }
  const paint=finish(.256,.36,.084),metal=finish(.197,.75,.393),matte=finish(.62,.042),glass=finish(.128,.36,.194,.815);
  const black=0x080a0c,trim=0x202328,alloy=0xd4d9df,grey=0x55595f,smoke=0x0b1119;

  const compact=typeof navigator!=='undefined'&&(navigator.maxTouchPoints>0||navigator.hardwareConcurrency<=4)
  const cube=new T.BoxGeometry(1,1,1),ell=new T.SphereGeometry(1,compact?8:12,compact?5:8);
  const rod=new T.CylinderGeometry(1,1,1,compact?5:7),disc=new T.CylinderGeometry(1,1,1,compact?21:36);
  const yAxis=new V(0,1,0),q=new T.Quaternion(),v=new V(),c=new T.Color();
  // The sun's shadow atlas fades at dusk. Keep the soft occlusion under the
  // chassis and each contact patch in a single tiny, shared mask.
  const pixels=new Uint8Array(64*128*4)
  for(let j=0;j<128;j++)for(let i=0;i<64;i++){
    const x=abs(i-31.5)/31.5,y=abs(j-63.5)/63.5;
    const body=clamp((.962-x)*2.99)*clamp((.994-y)*4.72);
    const tyre=clamp(1-hypot((x-.576)*4,(y-.485)*7));
    pixels.set([255,255,255,Math.round(136*body+105*tyre)],4*(64*j+i))
  }
  const mask=new T.DataTexture(pixels,64,128,T.RGBAFormat)
  mask.magFilter=mask.minFilter=T.LinearFilter;mask.needsUpdate=true
  const shade=new T.MeshBasicMaterial({color:0x201511,transparent:true,map:mask,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
  const falloff=new Uint8Array(64*64*4)
  for(let i=0;i<4096;i++){
    const d=hypot((i%64-31.5)/32,(Math.floor(i/64)-31.5)/32)
    falloff.set([255,255,255,255*max(0,1-d)**3.4],i*4)
  }
  const glow=new T.DataTexture(falloff,64,64,T.RGBAFormat)
  glow.magFilter=T.LinearFilter;glow.needsUpdate=true
  function builder(parent){
    const batches=new Map();
    function add(mat,col){
      c.setHex(col);
      if(!batches.has(mat))batches.set(mat,{p:[],n:[],rgb:[],idx:[]});
      return batches.get(mat);
    }
    function shape(mat,col,g,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
      const b=add(mat,col),base=b.p.length/3;
      if(rx?.isQuaternion)q.copy(rx);else q.setFromEuler(new T.Euler(rx,ry,rz));
      const {position,normal}=g.attributes;
      for(let i=0;i<position.count;i++){
        v.fromBufferAttribute(position,i);v.set(v.x*w,v.y*h,v.z*d).applyQuaternion(q);
        b.p.push(v.x+x,v.y+y,v.z+z);b.rgb.push(c.r,c.g,c.b);
        v.fromBufferAttribute(normal,i);v.set(v.x/w,v.y/h,v.z/d).normalize().applyQuaternion(q);
        b.n.push(v.x,v.y,v.z);
      }
      for(let i=0;i<(g.index?.count??position.count);i++)b.idx.push(base+(g.index?g.index.array[i]:i));
    }
    function strip(mat,col,rows){
      const g=new T.BufferGeometry(),idx=[],w=rows[0].length;
      for(let i=1;i<rows.length;i++)for(let j=1;j<w;j++){
        const a=i*w+j;idx.push(a-w-1,a-1,a,a-w-1,a,a-w);
      }
      g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3));g.setIndex(idx);g.computeVertexNormals();
      shape(mat,col,g,0,0,0);g.dispose();
    }
    function line(mat,col,r,pts){
      for(let i=1;i<pts.length;i++){
        const a=new V(...pts[i-1]),d=new V(...pts[i]).sub(a),p=a.clone().addScaledVector(d,.5);
        if(d.length()<1e-6) continue;
        const len=d.length();shape(mat,col,rod,p.x,p.y,p.z,r,len,r,q.setFromUnitVectors(yAxis,d.normalize()));
      }
    }
    function done(){
      for(const [mat,b] of batches){
        const g=new T.BufferGeometry();
        for(const [k,vals] of [['position',b.p],['normal',b.n],['color',b.rgb]])g.setAttribute(k,new T.Float32BufferAttribute(vals,3));
        g.setIndex(b.idx);g.computeBoundingSphere();
        const m=new T.Mesh(g,mat);m.castShadow=mat===matte||mat===paint;m.receiveShadow=true;
        parent.add(m);
      }
    }
    return {strip,line,shape,box:(m,c,...a)=>shape(m,c,cube,...a),ball:(m,c,...a)=>shape(m,c,ell,...a),done};
  }
  function wheel(m){
    const unit=new T.Group(),{box,shape,strip,done}=builder(unit),r=m.r,w=m.w-m.track;
    const off=m.id==='raptor',sport=m.id==='m4',rim=r*(off?.558:sport?.768:.727);
    const cyl=(x,r,l,col,mat=matte)=>shape(mat,col,disc,x,0,0,r,l,r,0,0,PI/2);
    const lathe=(pts,col,mat)=>{
      const g=new T.LatheGeometry(pts.map(([x,y])=>new T.Vector2(y,x)),compact?26:44);
      shape(mat,col,g,0,0,0,1,1,1,0,0,-PI/2);g.dispose();
    };
    // Rounded shoulders and raised two-step bead. Tread blocks are confined
    // to the off-road tyre; the coupe uses circumferential water channels.
    const path=[[-w,rim],[-w*1.045,.887*r],[-w*.903,.953*r],[-w*.735,.992*r]]
    if(!off)for(const u of compact?[-.33,.33]:[-.55,-.17,.17,.55])path.push([w*(u-.033),r],[w*u,r-.011],[w*(u+.033),r])
    lathe([...path,[w*.735,.992*r],[w*.9,.955*r],[w*1.023,.916*r],[w*1.085,.841*r],[w*1.067,.784*r],[w*1.015,rim]],0x18191c,matte)
    for(const radius of compact?[rim+.019]:[rim+.019,r*.894]){
      const x=radius===r*.894?w*1.055:w*1.056;
      lathe([[x,radius-.004],[x+.006,radius],[x,radius+.004]],0x242529,matte)
    }
    lathe([[w*.91,rim],[w*1.058,rim*1.031],[w*1.067,rim*.956],[w*.36,rim*.926]],off?0x383c44:grey,off?paint:metal);
    cyl(0,rim*.973,w*1.02,black)
    cyl(.535*w,rim*.785,.014,0x606064,matte);cyl(.621*w,rim*.46,.011,0x333639,matte);
    box(matte,sport?0xb83c25:off?0x633124:0x3f4149,w*.719,0,.61*rim,.027,.163,.069);
    const spoke=(t,dr,dw,x,offset)=>[w*x,dr*rim*cos(t+offset)-dw*sin(t+offset),dr*rim*sin(t+offset)+dw*cos(t+offset)]
    const n=off?6:sport?5:10;
    for(let i=0;i<n;i++){
      const a=2*PI*i/n;
      for(const s of sides){
        const rows=[[.16,.016,.831,0],[.43,off?.024:.014,.975,.055],[.83,off?.022:.011,1.062,off?.197:sport?.21:.093],[.968,off?.021:.009,.986,off?.218:sport?.241:.107]]
        strip(off||sport?paint:metal,off?0x45484d:sport?0x3c4148:0xc9ccd2,rows.map(([d,h,x,o])=>[
          spoke(a,d,-h,x-.21,o*s),spoke(a,d,-h,x,o*s),spoke(a,d,-h*.64,x+.061,o*s),
          spoke(a,d,h*.66,x+.061,o*s),spoke(a,d,h,x,o*s),spoke(a,d,h,x-.21,o*s)
        ]))
        if(sport||off)strip(metal,0x878d92,rows.slice(1).map(([d,h,x,o])=>[spoke(a,d,-h*.5,x+.065,o*s),spoke(a,d,-h*.113,x+.065,o*s)]))
      }
    }
    cyl(.822*w,rim*.297,w*.205,trim);cyl(.964*w,.036,.023,sport?0x1e6394:off?black:grey,metal);
    for(let i=0;i<(sport?5:6);i++){
      const a=2*PI*i/(sport?5:6);
      shape(matte,0x95989d,rod,w*.964,.187*rim*cos(a),.187*rim*sin(a),.008,.011,.008,0,0,PI/2)
    }
    if(off)for(let i=0;i<42;i++){
      for(const s of sides){
        const a=(i+.25*s)*PI/21;
        box(matte,0x252528,s*w*.64,r*.969*cos(a),r*.969*sin(a),w*.87,.036,.047,a,s*.255)
        if(!compact&&i%2===0)box(matte,0x222326,s*w*.931,r*.91*cos(a),r*.91*sin(a),.035,.034,.038,a)
      }
      if(i%2===0)shape(matte,0xabafb5,rod,w*1.081,.989*rim*cos(i*PI/21),.989*rim*sin(i*PI/21),.006,.009,.006,0,0,PI/2)
    }
    done();return unit;
  }
  function build(m){
    const group=m.group=new T.Group();group.name=m.label;
    const lamp=(hex)=>new T.MeshStandardMaterial({color:hex,vertexColors:true,emissive:hex,emissiveIntensity:0,roughness:.22,side:T.DoubleSide});
    const white=m.head=lamp(0xe9f6ff),red=m.tail=lamp(0xff170c),reverse=m.reverse=lamp(0xfff1db);
    const {box,ball,strip,line,shape,done}=builder(group),{half:L,w:W,ax:A,r:R}=m;
    const f=m.id==='raptor',b=m.id==='m4',e=m.id==='escalade';
    const signal=m.signal=f?lamp(0xff6d09):white
    const tone=f?0x13171c:b?0x08795e:0x090a0d;
    const sill=f?.419:b?.155:.304,belt=f?1.373:b?.956:1.274,top=f?1.983:b?1.376:1.907;
    const Z=L-.105,seat=f?.705:b?.171:.575;
    m.glows=sides.map(side=>{
      const beam=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xcdeaff,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
      beam.position.set(side*(b?.578:.837),b?.673:f?1.036:1.14,Z+.194)
      beam.scale.setScalar(f?1.43:b?1.01:1.26)
      beam.visible=false;group.add(beam);return beam
    })
    const shadow=m.shadow=new T.Mesh(new T.PlaneGeometry(W*3.18,L*2.48),shade);
    shadow.rotation.x=-PI/2;shadow.position.y=.042;group.add(shadow);
    // Measured in half-widths at the belt. The double curvature carries the
    // shoulder highlight through the door skins and around the wheel arches.
    const profile=f?
      [[-Z,.925,1.363],[-Z+.054,.972,1.382],[-Z+.21,.998,1.392],[-1.8,1.011,1.392],[-1.2,.998,1.392],[-1.11,.985,belt],[.12,.981,belt],[.88,.985,belt],[1.33,1.008,1.401],[1.9,1.03,1.421],[2.28,1.018,1.397],[2.616,.996,1.376],[2.76,.969,1.345],[Z,.93,1.312]]:
      b?[[-Z,.784,1.02],[-2.242,.857,1.021],[-2.08,.927,1.036],[-1.66,.962,1.052],[-1.28,.959,1.019],[-.98,.926,.982],[-.61,.903,.963],[.24,.902,.941],[.78,.919,.932],[1.12,.931,.922],[1.46,.95,.902],[1.72,.948,.879],[1.913,.929,.844],[2.097,.887,.809],[2.183,.843,.786],[Z,.694,.742]]:
        [[-Z,.951,1.289],[-Z+.066,.989,1.295],[-2.35,1.012,1.292],[-1.53,1.017,1.29],[-.82,1,belt],[-.24,.998,belt],[.53,1.003,belt],[1.14,1.014,1.294],[1.74,1.026,1.279],[2.198,1.017,1.264],[2.42,.991,1.25],[Z-.047,.968,1.241],[Z,.922,1.216]];
    function value(z,col){
      let i=1;while(i<profile.length-1&&z>profile[i][0])i++;
      const a=profile[i-1],c=profile[i];return mix(a[col],c[col],clamp((z-a[0])/(c[0]-a[0])));
    }
    const width=z=>value(z,1),height=z=>value(z,2),arc=R+(f?.076:b?.034:.052);
    const wheelbase=wheel(m);m.wheels=[];
    const zs=profile.map(p=>p[0]);
    for(const end of sides){
      for(let j=0;j<=24;j++)zs.push(end*A+arc*cos(j*PI/24));
      zs.push(end*A-arc-.015,end*A+arc+.015);
      for(const s of sides){
        const pivot=new T.Group();pivot.position.set(s*m.track,R,end*A);
        const hub=wheelbase.clone();hub.rotation.y=s<0?PI:0;pivot.add(hub);group.add(pivot);
        m.wheels.push(pivot);
      }
    }
    zs.sort((a,b)=>a-b);
    const archY=z=>{const x=abs(abs(z)-A);return x>arc?sill:R+sqrt(max(0,arc*arc-x*x))};
    box(matte,black,0,sill+.17,0,1.45,.34,L*1.94);
    for(const s of sides){
      strip(paint,tone,zs.map(z=>{
        const w=s*width(z),h=height(z),y=archY(z)
        const section=[[.947,y],[.975,y+.044],[.983,mix(y,h,.16)],[.978,mix(y,h,.219)],
          [.973,mix(y,h,.324)],[.986,mix(y,h,.488)],[.999,mix(y,h,.716)],
          [1,h-.151],[.996,h-.127],[1,h-.094],[1.004,h-.069],[.999,h-.046],[.98,h-.014],[.942,h+.009]]
        // Avoid reversed shoulders above the wheel wells on the low M4.
        return section.map(([x,Y],i)=>[w*x,i<7?min(Y,mix(y,h-.156,i/7)):max(Y,mix(y,h,i/14)),z])
      }))
      const breakZ=zs.filter(z=>z>-(b?1.61:e?2.25:1.041)&&z<(b?1.741:1.171))
      line(paint,tone,.0069,breakZ.map(z=>[s*(width(z)+.005),height(z)-.088,z]))
      if(e)line(metal,0x989ba3,.009,breakZ.map(z=>[s*width(z)*.972,height(z)-.02,z]))
      for(const a of [-A,A]){
        const row=[];
        for(let i=0;i<=28;i++){
          const t=i/28*PI,z=a+arc*cos(t),y=R+arc*sin(t);
          const loop=(d,x)=>[s*x,y+sin(t)*d,z+cos(t)*d]
          row.push([loop(0,.718),loop(0,W+.025),loop(.013,W+.034),loop(f?.062:.028,W+.026),loop(f?.087:.045,W+.016),loop(f?.114:.054,width(z)-.012)])
        }
        strip(f?matte:paint,f?0x292b2c:tone,row);
        const liner=row.map(item=>[item[0],[s*.712,R,a]])
        strip(matte,0x0c0c0e,liner)
        if(f)for(let i=0;i<6;i++){
          const t=(.083+.167*i)*PI
          ball(matte,0x3b3b3e,s*(W+.031),R+(arc+.048)*sin(t),a+(arc+.048)*cos(t),.004,.009,.009)
        }
      }
      const step=A-arc;
      box(matte,trim,s*(W-.092),sill-.018,0,.19,.075,step*2);
      box(e?metal:matte,e?alloy:grey,s*(W+.004),sill-.008,0,.021,.024,step*1.98);
      box(e?metal:matte,e?alloy:trim,s*(width(0)-.012),sill+.054,0,.017,.041,step*1.96);
      const vent=A-arc-.16;
      if(!e){
        const ventZ=vent-.069,h=belt-.239
        strip(matte,black,[-1,-.72,.77,1].map(k=>[
          [s*(width(ventZ+.165*k)+.006),h+.073-.012*k,ventZ+.165*k],
          [s*(width(ventZ+.165*k)+.006),h-.069+.021*k,ventZ+.165*k]
        ]))
        for(let j=0;j<4;j++)line(paint,grey,.006,[[s*(width(ventZ-.122)+.018),h-.045+.027*j,ventZ-.129],[s*(width(ventZ+.125)+.018),h-.04+.025*j,ventZ+.132]])
        if(f)for(let j=0;j<13;j++)box(matte,0x373a41,s*1.075,sill+.002,-step+.096+j*(step-.096)/6,.098,.009,.018)
      }
      if(f||e)ball(matte,0xe68521,s*(width(Z-.18)+.001),height(Z-.18)-.161,Z-.18,.011,.022,.086)
      for(const end of sides){
        const k=Z-A-arc
        strip(b?paint:matte,b?tone:0x101316,[0,.076,.38,.68,.86,1].map(t=>{
          const z=end*(Z-k*t),x=s*width(z)
          return [[x*.821,sill-.049,z],[x*.962,sill-.036,z],[x*.989,sill+.002,z],[x*.961,sill+.071,z]]
        }))
      }
    }
    const back=f?-1.073:b?-1.97:-Z+.01,front=f?1.228:b?.976:1.218;
    const roofBack=f?-.987:b?-.891:-2.37,roofFront=f?.631:b?.178:.565;
    const proxy=m.proxy=new T.Group()
    const outside=builder(proxy)
    proxy.name='Cabin shell';group.add(proxy)
    m.cab={front,back,belt,top,seat,roofFront,roofBack}
    for(const side of sides){
      const edge=side<0?back:front;
      if(f&&side<0)continue;
      strip(paint,tone,[...zs.filter(z=>(z-edge)*side>0),edge].sort((a,b)=>a-b).map(z=>{
        const w=width(z),h=height(z);
        const edge=clamp((side*z-.98)/1.33)
        return [-.953,-.908,-.861,-.774,-.632,-.57,-.445,0,.445,.57,.632,.774,.861,.908,.953].map(k=>{
          const a=abs(k)
          const ridge=a>.93?.005:a>.89?.022:a>.83?.033:a>.68?.037:a>.621?.056:a>.53?.042:a>.39?.051:.061
          return [k*w,h+ridge*(1-.27*edge),z]
        });
      }));
    }
    // Continuous windscreen and quarter glass, crown and A/B/C pillars.
    const cab=(t,s)=>[mix(width(mix(back,front,t))*.919,e?.816:b?.733:.792,s)+.025*sin(s*PI),
      mix(belt,top-.04,s)+sin(t*PI)*.013*s,mix(mix(back,front,t),mix(roofBack,roofFront,t),s)];
    for(const end of [0,1]){
      const rows=[0,.27,.48,.71,1].map(k=>{
        const [w,h,z]=cab(end,k);
        return [-1,-.94,-.76,-.49,-.21,0,.21,.49,.76,.94,1].map(t=>[w*t,h+(1-t*t)*.031,z+(end?1:-1)*(.076*(1-t*t)+.019*sin(k*PI))]);
      });strip(glass,smoke,rows);
      line(matte,black,.021,rows[0]);line(matte,black,.021,rows[4]);
    }
    const roofEdge=e?.823:b?.752:.812;
    strip(paint,b?0x181b21:tone,[roofBack-.093,roofBack-.053,roofBack,roofBack*.63,0,roofFront,roofFront+.053,roofFront+.09].map(z=>{
      const end=z<roofBack?roofBack-z:max(0,z-roofFront)
      const h=top-.041*clamp((abs(z)-.115)/(abs(z<0?roofBack:roofFront)))
      return [-1,-.982,-.949,-.893,-.63,0,.63,.893,.949,.982,1].map(t=>[
        t*roofEdge,h+.058*(1-t*t)-.012*abs(t)**12-.061*(end/.094)**2,z])
    }));
    box(matte,black,0,top-.022,(roofBack+roofFront)/2,roofEdge*1.895,.042,roofFront-roofBack)
    outside.box(matte,black,0,top-.136,roofFront-.064,.23,.078,.044)
    outside.line(matte,black,.014,[[0,top-.025,roofFront-.088],[0,top-.136,roofFront-.065]])
    outside.box(matte,black,0,belt-.118,(front+back)*.5,1.765,.21,front-back);
    outside.box(matte,trim,0,belt-.037,front-.184,1.54,.113,.392);
    for(const s of sides){
      const P=(t,k,off=0)=>{let [x,y,z]=cab(t,k);return [s*(x+off),y,z]};
      const cuts=b?[0,.361,1]:f?[0,.472,1]:[0,.299,.626,1];
      strip(glass,smoke,[0,.28,.63,1].map(k=>cuts.map(t=>P(t,k))));
      for(const t of cuts){
        const pillar=t===0||t===1,rad=t===0?(b?.109:e?.085:.062):pillar?.052:.047;
        strip(pillar?paint:matte,pillar?tone:black,[0,.22,.56,.86,1].map(h=>{
          const [x,y,z]=P(t,h)
          return [[x-s*.053,y,z-rad],[x,y,z-rad],[x+s*.016,y,z-rad*.74],[x+s*.019,y,z+rad*.71],[x,y,z+rad],[x-s*.047,y,z+rad]]
        }))
        if(t===1)line(matte,black,.014,[P(t,0,.01),P(t,.27,.015),P(t,.73,.014),P(t,1,.013)])
      }
      line(e?metal:matte,e?alloy:black,e?.019:.013,cuts.map(t=>P(t,0,.014)))
      line(e?metal:matte,e?alloy:trim,.011,cuts.map(t=>P(t,1,.008)))
      if(e)line(metal,alloy,.022,[[s*.694,top-.021,-2.28],[s*.702,top+.046,-2.066],[s*.71,top+.063,-1.141],[s*.713,top+.059,.218],[s*.713,top+.015,.42]])
      if(e||b)strip(glass,smoke,[[[s*.91,belt,front-.047],[s*.841,belt+.134,front-.13]],[[s*.907,belt,front-.32],[s*.857,belt+.132,front-.274]]])
      for(const t of cuts.slice(e||b?1:0)){
        const z=P(t,0)[2]-(b?.022:.075),w=width(z);
        line(matte,black,.006,[[s*w*.967,belt,z],[s*w,belt-.08,z],[s*w*.999,belt-.18,z],[s*w*.985,max(archY(z),sill+.08),z]]);
        if(t<1){
          ball(matte,black,s*width(z+.167),belt-.137,z+.167,.026,.047,.113)
          line(e?metal:paint,e?alloy:tone,.016,[[s*(width(z+.066)+.001),belt-.139,z+.066],[s*(width(z+.087)+.032),belt-.131,z+.087],[s*(width(z+.248)+.031),belt-.131,z+.248],[s*(width(z+.27)+.001),belt-.136,z+.27]])
        }
      }
      const mz=front-(b?.324:.18);
      line(paint,black,.031,[[s*.838,belt+.076,mz+.055],[s*.967,belt+.055,mz+.016],[s*1.078,belt+.103,mz]])
      const mirrorX=f?1.107:1.051
      ball(matte,black,s*mirrorX,belt+.138,mz,.148,.084,.098)
      ball(paint,b?0x141925:tone,s*mirrorX,belt+.159,mz+.012,.145,.071,.092)
      ball(matte,0x32383d,s*mirrorX,belt+.139,mz-.059,.123,.064,.022,0,.31*s)
      line(white,grey,.007,[[s*(mirrorX-.035),belt+.141,mz+.1],[s*(mirrorX+.085),belt+.141,mz+.086],[s*(mirrorX+.134),belt+.145,mz+.047]])
      for(const z of [seat-.468,seat-(b?1.141:1.315)]){
        const leather=e?0x44291e:0x18191c
        ball(matte,leather,s*.414,belt-.152,z,.234,.327,.112,-.144)
        for(const side of sides){
          ball(matte,leather,s*.414+side*.173,belt-.116,z+.042,.072,.276,.08,-.16)
          line(matte,e?0x88593b:0x545259,.004,[[s*.414+side*.15,belt-.3,z+.132],[s*.414+side*.148,belt+.075,z+.093]])
          box(metal,grey,s*.414+side*.066,belt+.146,z-.059,.014,.118,.013)
        }
        const neck=belt+(b&&z<-.74?.081:.188)
        strip(matte,leather,[-1,-.93,-.81,.774,.927,1].map(j=>{
          const d=.068-.031*abs(j)**6
          return [[s*.414+.131*j,neck-.081,z-.082],[s*.414+.131*j,neck-.063,z-.05+d],[s*.414+.131*j,neck+.046,z-.054+d],[s*.414+.131*j,neck+.081,z-.051+d*.64],[s*.414+.131*j,neck+.096,z-.059],[s*.414+.131*j,neck+.069,z-.064-d],[s*.414+.131*j,neck-.072,z-.074-d],[s*.414+.131*j,neck-.081,z-.082]]
        }))
      }
      const x=s*.412;
      line(matte,black,.009,[[x+.191,belt+.064,front+.081],[x+.096,belt+.072,front+.102],[x-.263,belt+.072,front+.088]]);
    }
    const rim=new T.TorusGeometry(.168,.017,6,23);
    outside.shape(matte,black,rim,.429,belt-.025,seat+.11,1,1,1,.32);rim.dispose();
    outside.ball(matte,black,.429,belt-.025,seat+.114,.077,.064,.041)
    for(const s of sides)outside.line(matte,grey,.014,[[.429,belt-.025,seat+.11],[.429+.158*s,belt-.025,seat+.111]])
    outside.box(matte,0x10181e,-.018,belt+.006,seat+.122,.342,.147,.043,-.18);outside.done()
    // A contoured projecting lip, with wrapped return faces into the wheel-arch guards.
    function bumper(end,mat,color,level,depth,extra){
      const span=b?.916:e?.986:1.05
      const sections=[-1,-.978,-.935,-.821,-.711,-.649,-.532,-.394,0,.394,.532,.649,.711,.821,.935,.978,1]
      strip(mat,color,sections.map(k=>{
        const a=abs(k),edge=clamp((a-.74)*3.86),h=level+edge*.047+(e?.019:.011)*a*a
        const z=end*(Z+extra-.074*a*a-.282*edge**2)
        return [[k*span*.963,h-depth*.53,z-end*.1],[k*span*.988,h-depth*.49,z-end*.025],[k*span,h-depth*.37,z],[k*span,h+depth*.243,z],[k*span*.996,h+depth*.453,z-end*.018],[k*span*.977,h+depth*.48,z-end*.153]]
      }))
    }
    // Inset lamp and reflector elements are rounded rectangles with a moulded bevel.
    function capsule(mat,col,x,y,z,w,h,d,r,rot=0){
      const ca=cos(rot),sa=sin(rot),loop=[]
      const n=compact?2:4
      for(let i=0;i<=4;i++)for(let j=0;j<=(i===4?0:n);j++){
        const a=(i+j/n)*PI/2,dx=cos(a),dy=sin(a)
        const X=(i%4===0||i%4===3?1:-1)*(w/2-r),Y=(i%4<2?1:-1)*(h/2-r)
        const P=(u,v,z1)=>[x+u*ca+z1*sa,y+v,z-u*sa+z1*ca]
        loop.push([P(X+r*dx,Y+r*dy,-d),P(X+r*dx,Y+r*dy,-d*.21),P(X+r*.83*dx,Y+r*.83*dy,-d*.03),P(0,0,0)])
      }
      strip(mat,col,loop)
    }
    // Recessed cowl seam, wipers and body lines share the existing finishes.
    line(matte,black,.009,Array.from({length:15},(_,j)=>{const t=j/7-1;return [.832*t,belt+.038*(1-t*t),front+.087*(1-t*t)]}))
    for(const s of sides){
      const arm=[[s*.071,belt+.06,front+.047],[s*.385,belt+.068,front+.029],[s*.683,belt+.043,front+.012]]
      line(matte,black,.009,arm)
      line(paint,0x31343b,.0038,arm.map(([x,y,z])=>[x,y+.007,z-.005]))
      const edge=Z-(b?.255:.178),span=b?.605:f?.696:.674
      const points=[]
      for(let i=0;i<=10;i++){
        const t=i/10,z=front+.08+(edge-front-.08)*t
        points.push([s*span*(1-.14*t),height(z)+.055-.016*clamp((z-.98)/1.33),z])
      }
      line(matte,0x0c1016,.005,points)
      capsule(red,0x9e2414,s*(b?.768:.807),sill+.082,-Z-.117,b?.144:.171,.023,.013,.01,PI-s*.085)
      for(let i=0;i<2;i++){
        const x=s*(.282+i*.456),z=-Z-.119
        capsule(matte,0x4b4f56,x,sill+.083,z,.026,.026,.01,.012,PI)
        capsule(matte,black,x,sill+.083,z-.003,.019,.019,.009,.008,PI)
      }
    }
    // End caps, bumpers and licence recesses.
    for(const s of sides){
      const z=s*Z,h=height(z),w=width(z);
      strip(paint,tone,[-1,-.9,-.692,0,.692,.9,1].map(k=>{
        const u=1-k*k;
        return [[k*w*.975,sill,z],[k*w,sill+.087,z+s*u*.042],[k*w,h-.043,z+s*u*.046],[k*w*.925,h+.037*u,z]];
      }));
      if(s>0||b)strip(paint,tone,[-1,-.91,-.64,-.57,0,.57,.64,.91,1].map(k=>[
        [k*w*.927,h+.034*(1-k*k),z+s*.001],
        [k*w*.927,h+(abs(k)>.97?0:abs(k)>.88?.021:abs(k)>.603?.05:abs(k)>.5?.037:.048),z]
      ]));
      bumper(s,b?paint:matte,b?tone:0x1c2025,sill+.056,b?.131:e?.184:.196,.113)
      bumper(s,matte,0x101214,sill-.024,.076,.106)
      if(e)bumper(s,metal,grey,sill-.006,.019,.124);
      if(s===-1||!b){
        const y=s===1?sill+.096:b?.672:e?.684:.582;
        capsule(matte,black,0,y,z+s*.13,.454,.145,.039,.017,s===1?0:PI)
        capsule(matte,0x282d33,0,y,z+s*.134,.413,.114,.009,.014,s===1?0:PI)
        // Fictional trim code, no real registration number or geographic prefix.
        const code=b?'M4':e?'V8':'F150',font={
          M:'101111111101101',V:'101101101101010',F:'111100110100100',
          0:'111101101101111',1:'010110010010111',4:'101101111001001',5:'111100111001111',8:'111101111101111'
        }
        for(let i=0;i<code.length;i++)for(let j=0;j<15;j++)if(font[code[i]][j]==='1'){
          const x=s*((i-code.length*.5+.5)*.062+(j%3-1)*.013),Y=y+.013*(2-Math.floor(j/3))
          strip(matte,0xdce2e4,[[[x-.006,Y-.006,z+s*.138],[x+.006,Y-.006,z+s*.138]],[[x-.006,Y+.006,z+s*.138],[x+.006,Y+.006,z+s*.138]]])
        }
      }
    }
    if(f){
      // Raised bonnet shoulders, scalloped heat extractor and inset lip.
      for(const s of sides){
        strip(paint,0x1f252a,[1.477,1.554,1.897,2.113,2.262,2.307].map((z,i)=>{
          const h=height(z)+.053
          return [[s*.367,h,z],[s*.419,h+.023,z],[s*.438,h+.046-Math.abs(i-2.5)*.007,z],[s*.5,h+.001,z]]
        }))
        const z1=-2.566
        capsule(matte,0x343b41,s*.903,1.071,-Z-.094,.11,.343,.055,.027,PI)
        for(let i=0;i<3;i++)line(red,0xf16b52,.012,[[s*.863,.935+.113*i,-Z-.105],[s*.932,.961+.113*i,-Z-.106]])
        for(let i=0;i<4;i++)line(matte,0x32353a,.011,[[s*(.986+.001*i),.9,-1.42-i*.106],[s*1.019,1.249,z1+.869-i*.106]])
        strip(paint,0x3b4048,[-1.131,-1.366,-1.578,-1.862,-2.089,-2.28,-2.491,-2.695].map((z,i)=>{
          const x=width(z),lo=Math.max(archY(z)+.093,1.024)
          return [[s*(x+.004),1.181+.052*sin(i),z],[s*(x+.006),Math.max(lo,1.154+.048*sin(i)),z]]
        }))
        if(s===1)for(const y of [.819,1.09,1.345]){
          line(matte,0x141619,.007,[[-.73,y,-Z-.078],[.73,y,-Z-.078]])
        }
      }
      // Usable open bed, textured ribs, front bulkhead, tailgate and tie rails.
      box(matte,trim,0,.941,-1.966,1.87,.11,1.711);
      box(matte,black,0,1.04,-1.094,1.84,.711,.069);
      box(matte,trim,0,1.141,-2.776,1.83,.483,.087);
      for(let j=-8;j<=8;j++)box(matte,0x383c44,j*.103,1.006,-1.95,.055,.018,1.666);
      for(const s of sides){
        box(matte,trim,s*.894,1.188,-1.932,.119,.407,1.694);
        box(matte,black,s*.928,1.397,-1.951,.143,.046,1.761);
        box(matte,trim,s*.789,1.082,-1.86,.214,.2,.924);
        const headZ=Z+.133
        capsule(matte,black,s*.829,1.042,headZ-.042,.313,.522,.192,.057,s*.22)
        capsule(paint,0x192129,s*.823,1.041,headZ-.023,.288,.475,.042,.044,s*.22)
        for(const u of sides){
          const y=1.046+u*.107
          capsule(metal,grey,s*.821,y,headZ-.017,.224,.159,.022,.035,s*.207)
          capsule(paint,black,s*.821,y,headZ-.008,.204,.138,.012,.029,s*.207)
          ball(metal,0x4e5661,s*.805,y,headZ-.011,.072,.059,.039)
          const beamOutline=Array.from({length:15},(_,i)=>{
            const t=i*PI/7
            return [s*(.806+.061*cos(t)),y+.043*sin(t),headZ+.021]
          })
          line(metal,0x9ea5b1,.0046,beamOutline)
          line(white,0xf3faff,.0046,beamOutline.slice(1,7))
          ball(white,0xccedff,s*.807,y+.009,headZ+.019,.041,.026,.013)
          for(let j=0;j<3;j++)box(white,0x98b4c8,s*(.868+j*.013),y,headZ-.013,.005,.069,.008)
        }
        const border=[[.69,1.275],[.893,1.275],[.94,1.261],[.957,1.226],[.957,.864],[.946,.831],[.918,.816],[.691,.816]]
        line(signal,0xff9815,.017,border.map(([x,y])=>[s*x,y,headZ+.025-.184*(x-.69)]))
        line(signal,0xffc052,.007,border.map(([x,y])=>[s*x,y+.004,headZ+.038-.184*(x-.69)]))
        line(matte,grey,.007,[[s*.693,1.045,headZ+.044],[s*.928,1.045,headZ-.017]])
        strip(paint,tone,[.693,.894,.964,1.017].map(x=>[[s*x,1.311,Z+.097-.471*max(0,x-.886)],[s*x,1.314,Z-.109],[s*x,1.278,Z-.182]]))
        box(matte,black,s*.894,1.086,-Z-.029,.191,.465,.1);
        line(red,0xffb8aa,.03,[[s*.819,1.295,-Z-.09],[s*.959,1.295,-Z-.09],[s*.959,.872,-Z-.09],[s*.821,.872,-Z-.09]]);
        box(reverse,alloy,s*.871,1.053,-Z-.085,.082,.069,.015);
        capsule(matte,black,s*.797,.61,Z+.108,.388,.148,.096,.044,s*.204)
        for(let j=0;j<3;j++){
          const x=.684+j*.091
          ball(metal,0x748295,s*x,.609,Z+.115-.19*(x-.79),.036,.037,.021)
          ball(white,0x8eacc5,s*x,.609,Z+.135-.19*(x-.79),.024,.019,.008)
        }
      }
      capsule(paint,0x17191e,0,1.027,Z+.082,1.446,.592,.095,.079)
      capsule(matte,0x08090a,0,1.032,Z+.105,1.374,.545,.043,.048)
      capsule(matte,black,0,.683,Z+.108,1.203,.124,.128,.034)
      for(let j=0;j<4;j++)box(matte,0x26272a,0,.646+j*.024,Z+.117,1.157,.01,.025)
      for(const s of sides){
        line(paint,0x7d2b1a,.019,[[s*.402,.533,Z+.12],[s*.412,.579,Z+.149],[s*.487,.579,Z+.149],[s*.492,.535,Z+.12]])
      }
      strip(metal,0x777b7e,[-1,-.944,-.721,0,.721,.944,1].map(t=>[
        [.632*t,.423,Z+.099],[.575*t,.369,Z+.14],[.459*t,.284,Z+.055],[.429*t,.27,Z-.06]
      ]))
      for(let i=-4;i<=4;i++)box(matte,0x19191e,i*.083,.357,Z+.13,.057,.033,.009,.5)
      capsule(paint,0x1d2127,0,1.022,-Z-.056,1.517,.493,.076,.072,PI)
      capsule(matte,black,0,1.304,-Z-.095,.29,.075,.058,.028,PI)
      // A moulded honeycomb skin. Only a single strip per cell is baked into
      // the grille batch; no separate nodes or tube meshes for individual bars.
      for(let i=-10;i<=10;i++)for(let j=-4;j<=4;j++){
        const x=i*.061+(j%2?.03:0),y=1.021+j*.0514
        if(abs(x)>.635||abs(y-1.035)>.242)continue
        if(abs(x)<.568&&abs(y-1.028)<.068)continue
        strip(matte,0x32353a,Array.from({length:7},(_,k)=>{
          const a=k*PI/3+PI*.5
          return [[x+.0349*cos(a),y+.0349*sin(a),Z+.114],[x+.026*cos(a),y+.026*sin(a),Z+.12]]
        }))
      }
      for(let i=-1;i<=1;i++)capsule(signal,0xff9215,i*.196,1.296,Z+.128,.077,.025,.025,.012)
      for(const end of sides){
        const paths=[[[0,0],[0,1],[1,1]],[[0,.5],[.72,.5]],[[1.2,.17],[1.2,.83],[1.37,1],[2.02,1],[2.19,.83],[2.19,.17],[2.02,0],[1.37,0],[1.2,.17]],[[2.48,0],[2.48,1],[3.21,1],[3.44,.75],[3.44,.52],[3.21,.38],[2.48,.38]],[[3.07,.38],[3.47,0]],[[3.74,0],[3.74,1],[4.41,1],[4.71,.74],[4.71,.26],[4.41,0],[3.74,0]]];
        for(const p of paths){
          const depth=end*(Z+(end>0?.156:.087))
          const outline=p.map(([x,y])=>[end*(x-2.355)*.238,.914+y*.206])
          const stroke=outline.map(([x,y],i)=>{
            const [a,b]=outline[max(0,i-1)],[c,d]=outline[min(i+1,outline.length-1)]
            const h=hypot(c-a,d-b),dx=(d-b)/h,dy=(a-c)/h
            const pt=(r,k)=>[x+dx*r,y+dy*r,depth+k*end]
            return [pt(-.035,-.043),pt(-.034,-.008),pt(-.026,0),pt(.026,0),pt(.034,-.008),pt(.035,-.043)]
          })
          strip(paint,end>0?0x60646b:0x58595f,stroke)
        }
      }
      strip(paint,0x19191d,[1.496,1.528,1.682,2.143,2.271,2.292].map(z=>[-1,-.913,-.775,.0,.775,.913,1].map(k=>[
        k*.419,1.444+.056*(1-abs(k)**3)*clamp((2.304-z)*10)*clamp((z-1.48)*18),z
      ])))
      for(let i=-4;i<5;i++)box(matte,0x313439,0,1.502,1.871+.053*i,.517,.014,.018)
      capsule(red,0xff734c,0,1.934,-1.053,.374,.039,.041,.016,PI)
      for(const s of sides){
        line(metal,grey,.012,[[s*.773,1.386,-2.681],[s*.773,1.332,-2.681],[s*.773,1.332,-2.607],[s*.773,1.386,-2.607]])
        for(const k of [-1,1])shape(k>0?matte:metal,k>0?black:grey,disc,s*.728,.344,-Z-.071-.011*k,.071-.008*k,.127,.071-.008*k,PI/2)
      }
    }
    if(b){
      // Low splitter, mirrors, swept hood lines and coupe deck spoiler.
      strip(matte,0x1c2026,[-1,-.98,-.86,-.68,-.543,-.387,0,.387,.543,.68,.86,.98,1].map(k=>{
        const z=Z+.154-.395*Math.pow(abs(k),8)
        return [[k*.942,.179,z-.24],[k*.936,.176,z],[k*.937,.137,z-.011],[k*.933,.131,z-.247]]
      }))
      for(const s of sides){
        strip(paint,0x126f58,[1.095,1.235,1.444,1.716,1.952,2.136,2.258].map(z=>{
          const h=height(z),x=.473-(z-1.1)*.17
          return [[s*(x-.04),h+.05,z],[s*(x+.012),h+.073,z],[s*(x+.084),h+.049,z]]
        }))
        line(paint,black,.013,[[s*.93,belt+.189,.451],[s*1.06,belt+.245,.624],[s*1.115,belt+.193,.654]])
        for(let i=0;i<4;i++){
          const z=-Z-.087
          line(red,0xe94932,.006,[[s*(.379+i*.077),.972,z],[s*(.451+i*.077),.927,z-.009],[s*(.565+i*.062),.886,z-.009]])
        }
        for(let i=0;i<4;i++)box(matte,black,s*(.103+i*.091),.202,-Z-.074,.018,.144,.274,.25)
        line(matte,0x13151b,.023,[[s*.881,.166,-1.103],[s*.962,.155,-.781],[s*.981,.152,.874],[s*.961,.183,1.01]])
      }
      // Twin deep-set kidneys and two light guides per headlight.
      for(const s of sides){
        const perim=[[.039,.26],[.058,.682],[.093,.731],[.297,.723],[.384,.669],[.412,.326],[.36,.237],[.1,.217],[.039,.26]];
        const outline=perim.map(([x,y])=>[x*s,y,Z+.115]);
        strip(matte,black,outline.map(([x,y,z])=>[[x,y,z],[s*.204,.466,Z+.081]]));
        line(metal,grey,.01,outline.map(([x,y,z])=>[x,y,z+.026]))
        strip(paint,0x111316,outline.map(([x,y,z])=>[[x,y,z+.024],[x*.961,y*.962+.019,z+.009],[x*.94,y*.948+.024,z-.039]]))
        for(let i=0;i<8;i++)box(matte,0x2b3033,s*.22,.285+i*.054,Z+.108,.298,.019,.016)
        const mouth=[[.441,.277],[.461,.452],[.589,.51],[.804,.482],[.861,.347],[.834,.235],[.51,.238],[.441,.277]]
        strip(matte,black,mouth.map(([x,y])=>[[s*x,y,Z+.117-.23*(x-.46)],[s*.583,.303,Z+.064]]))
        for(let i=0;i<4;i++)box(matte,0x292d33,s*.656,.283+.056*i,Z+.083,.334,.018,.035,0,s*.239)
        strip(paint,tone,[[.405,.524,.099],[.544,.542,.092],[.781,.604,.038],[.863,.684,-.046],[.906,.701,-.191]].map(([x,y,z])=>[
          [s*x,y,Z+z],[s*x,y-.037,Z+z+.023],[s*x,y-.058,Z+z-.042],[s*x,y-.091,Z+z-.098]]))
        const face=[[s*.404,.681,Z+.088],[s*.567,.706,Z+.076],[s*.798,.752,Z+.029],[s*.87,.782,Z-.112]]
        strip(paint,black,face.map(([x,y,z])=>[[x,y,z],[x,y-.139,z+.019],[x,y-.149,z-.033]]))
        line(white,grey,.009,face)
        for(let j=0;j<2;j++){
          const x=.427+j*.161,z=Z+.121-.026*j,y=.595+j*.034
          line(white,0xe5f9ff,.011,[[s*(x+.037),y+.081,z+.013],[s*(x+.025),y+.026,z+.013],[s*(x+.047),y-.008,z+.013],[s*(x+.082),y-.012,z+.008]])
          line(white,0xc6dcf9,.008,[[s*(x+.13),y+.075,z+.009],[s*(x+.112),y+.005,z+.01],[s*(x+.086),y-.012,z+.006]])
          ball(metal,grey,s*(x+.071),y+.049,z-.009,.047,.036,.016)
          ball(white,0xc8e2ff,s*(x+.071),y+.049,z+.006,.021,.017,.012)
        }
        for(let j=0;j<3;j++)box(matte,[0x419be5,0x2f3862,0xb5241d][j],s*(.121+j*.019),.563,Z+.124,.014,.068,.009,0,0,-.26)
        box(matte,black,s*.574,.878,-Z-.018,.535,.129,.071);
        line(red,0xff9c99,.023,[[s*.314,.912,-Z-.069],[s*.794,.914,-Z-.063],[s*.818,.84,-Z-.053],[s*.567,.84,-Z-.069]]);
        box(reverse,alloy,s*.416,.838,-Z-.073,.146,.017,.016);
        for(const x of [.504,.62])for(let j=0;j<2;j++)shape(j?matte:metal,j?black:alloy,disc,x*s,.225,-Z-.076-j*.018,.057-j*.012,.11,.057-j*.012,PI/2);
      }
      strip(paint,0x111418,[-1,-.96,-.81,-.31,0,.31,.81,.96,1].map(t=>[[.795*t,1.031,-Z+.083],[.796*t,1.076-.035*t*t,-Z-.036],[.781*t,1.053-.033*t*t,-Z-.048]]))
      for(const z of [Z-.055,-Z-.077]){
        const y=z>0?.806:.927,a=z>0?.313:1.571
        shape(metal,alloy,disc,0,y,z,.045,.009,.045,a)
        shape(matte,black,disc,0,y+.003,z+(z>0?.003:-.005),.04,.009,.04,a)
        for(let i=0;i<4;i++){
          const theta=PI*i*.5,r=.029
          const U=t=>[r*cos(t),y+.011*cos(a)-r*sin(t)*sin(a),z+.011*sin(a)*(z>0?1:-1)+r*sin(t)*cos(a)]
          strip(matte,i%2?0xe9edf4:0x2a83bc,Array.from({length:7},(_,k)=>[[0,y+.011*cos(a),z+.011*sin(a)*(z>0?1:-1)],U(theta+k*PI/12)]))
        }
      }
    }
    if(e){
      // Cascading grille border and illuminated crest. The fine line follows the
      // full contour instead of relying on a transparent texture.
      for(const s of sides){
        line(white,0xf1faff,.009,[[s*.011,1.22,Z+.154],[s*.684,1.22,Z+.129],[s*.762,1.169,Z+.124],[s*.762,1.04,Z+.124],[s*.708,.722,Z+.13],[s*.627,.658,Z+.132],[s*.465,.592,Z+.139],[s*.027,.502,Z+.149]])
        line(white,0xfffcf3,.0055,[[s*.004,.831,Z+.176],[s*.104,.894,Z+.176],[s*.124,.994,Z+.176],[s*.004,.994,Z+.176]])

        line(metal,0xaeb9c6,.009,[[s*.992,.436,1.202],[s*.999,.448,.34],[s*1.012,.462,-1.112],[s*.996,.476,-1.297]])
        line(metal,0x8d969d,.012,[[s*.796,1.897,.297],[s*.794,1.91,-.625],[s*.813,1.893,-2.281]])
      }
      // Shield-shaped surround, floating satin blades and a recessed matrix.
      const p=[[-.698,1.191],[.698,1.191],[.742,1.157],[.739,1.04],[.682,.747],[.634,.687],[.473,.618],[.061,.536],[0,.524],[-.061,.536],[-.473,.618],[-.634,.687],[-.682,.747],[-.739,1.04],[-.742,1.157],[-.698,1.191]]
      strip(matte,black,p.map(([x,y])=>[[x,y,Z+.082],[0,.89,Z+.079]]))
      strip(metal,alloy,p.map(([x,y])=>{
        const z=Z+.135-.063*x*x
        return [[x*1.029,y*1.057-.049,z-.049],[x*1.017,y*1.041-.036,z-.006],[x,y,z],[x*.973,y*.952+.042,z-.006],[x*.953,y*.934+.057,z-.024]]
      }))
      for(let i=0;i<12;i++){
        const y=.594+i*.0505,w=i===0?.196:i===1?.412:i===2?.543:.628+min(i-3,7)*.009
        strip(metal,i%2?0xa7acb1:0x80858a,[-1,-.94,-.72,-.31,0,.31,.72,.94,1].map(t=>{
          const x=w*t,z=Z+.118-.052*x*x,h=y+.018*t*t
          return [[x,h-.008,z-.012],[x,h-.002,z],[x,h+.007,z-.002],[x,h+.009,z-.018]]
        }))
        for(let k=-7;k<=7;k++)if(abs(k*.089)<w-.029){
          const x=k*.089
          box(matte,0x2d3034,x,y+.021,Z+.109-.053*x*x,.022,.021,.011)
        }
      }
      for(const end of sides){
        const shield=[[-.117,.069],[.117,.069],[.094,-.024],[0,-.081],[-.094,-.024],[-.117,.069]]
        strip(matte,black,shield.map(([x,y])=>[[x,.917+y,end*(Z+.142)],[0,.91,end*(Z+.149)]]))
        line(metal,alloy,.006,shield.map(([x,y])=>[x,.917+y,end*(Z+.16)]))
        for(let j=0;j<4;j++)for(let k=0;k<4;k++){
          const x=(j-1.5)*.049,y=.96-k*.025
          if(k===3&&abs(x)>.061)continue
          box(matte,[0xecba37,0xb22623,0x40577c,0x090d0e,0xded7c3][(j*2+k*3)%5],x*(1-k*.077),y,end*(Z+.154),.041-.002*k,.02,.006)
        }
      }
      for(const s of sides){
        const a=s*.256
        capsule(paint,0x111419,s*.85,.842,Z+.058,.219,.698,.173,.052,a)
        capsule(metal,grey,s*.849,1.12,Z+.081,.228,.109,.022,.025,a)
        capsule(matte,black,s*.848,1.123,Z+.084,.218,.094,.015,.024,a)
        for(let k=0;k<4;k++){
          const x=s*(.775+k*.043),z=Z+.119-k*.012
          capsule(metal,0x9eb8c5,x,1.134,z-.011,.036,.059,.015,.007,a)
          capsule(white,0xdbeaff,x,1.134,z,.025,.042,.012,.006,a)
        }
        line(white,0xffffff,.005,[[s*.772,1.186,Z+.127],[s*.936,1.186,Z+.084],[s*.976,1.149,Z+.058],[s*.976,.73,Z+.061]])
        for(let j=0;j<5;j++)line(matte,0x16191e,.005,[[s*.799,.665+.076*j,Z+.102],[s*.895,.665+.076*j,Z+.069]])
        line(white,0xd7ecff,.017,[[s*.736,1.183,Z+.123],[s*.914,1.183,Z+.08],[s*.946,1.178,Z+.072],[s*.954,1.144,Z+.067],[s*.935,.611,Z+.069],[s*.919,.489,Z+.072],[s*.9,.463,Z+.077]])
        for(let j=0;j<6;j++){
          const y=.628+.076*j,x=.862+.005*j
          capsule(metal,0x525967,s*x,y,Z+.082,.097,.056,.022,.011,a)
          capsule(paint,0x101721,s*x,y,Z+.089,.079,.047,.01,.008,a)
          ball(white,0x9cafc4,s*x,y+.004,Z+.096,.029,.015,.01)
        }
        capsule(paint,0x14161b,s*.939,1.192,-Z-.039,.122,1.223,.078,.05,PI)
        line(red,0xff836f,.019,[[s*.92,1.798,-Z-.067],[s*.925,1.297,-Z-.069],[s*.93,.72,-Z-.073],[s*.914,.677,-Z-.073],[s*.829,.67,-Z-.074]])
        line(red,0xff453a,.009,[[s*.964,1.764,-Z-.051],[s*.965,.758,-Z-.054],[s*.946,.697,-Z-.059]])
        for(let j=0;j<8;j++)line(red,0xff6253,.005,[[s*.891,.722+j*.041,-Z-.072],[s*.953,.738+j*.041,-Z-.071]])
        capsule(reverse,alloy,s*.812,.641,-Z-.077,.118,.028,.021,.012,PI)
        capsule(metal,alloy,s*.731,.323,-Z-.129,.257,.093,.05,.032,PI)
        capsule(matte,black,s*.731,.323,-Z-.136,.21,.058,.016,.021,PI)
        capsule(matte,black,s*.411,.447,Z+.105,.609,.102,.096,.026)
        for(let j=0;j<3;j++)box(matte,0x393c40,s*.421,.419+j*.025,Z+.112,.539,.009,.011)
      }
      box(metal,alloy,0,1.241,-Z-.087,1.721,.04,.074);
      box(matte,trim,0,1.891,-Z-.016,1.63,.058,.281);
      box(red,alloy,0,1.888,-Z-.158,.51,.025,.016);
    }
    done();m.windows=group.children.find(n=>n.material===glass)
  }
  for(const m of models.slice(0,3))build(m);
  // One spot beam shared between vehicles, with paired daytime lamps in the mesh.
  const beam=new T.SpotLight(0xddebff,0,39,.47,.62,1.31);
  car.add(beam,beam.target);beam.target.position.set(0,-.63,16);
  const bags=new T.Group();car.add(bags);
  const pkg=new T.Group(),B=builder(pkg);
  const sack=new T.LatheGeometry([[0,.0],[.176,.016],[.217,.115],[.198,.38],[.139,.477],[.044,.52],[.072,.579],[0,.57]].map(p=>new T.Vector2(...p)),13);
  B.shape(matte,0xc8a97a,sack,0,0,0);sack.dispose();
  for(const h of [.156,.191,.527])B.shape(matte,0x7d452e,disc,0,h,0,h>.5?.054:.218,.019,h>.5?.054:.218);
  B.done();
  const parcels=new T.InstancedMesh(pkg.children[0].geometry,matte,12);parcels.castShadow=true;bags.add(parcels);
  function load(n){
    sacks=max(0,Math.floor(Number(n)||0));car.userData.cropLoad=sacks;
    const id=active.id,f=id==='raptor',t=id==='trike',b=id==='m4';
    const other=car.getObjectByName('Trike_Load');
    if(other)other.visible=(f||t)&&!sacks&&other.children.some(o=>o.count>0);
    bags.visible=!!sacks;
    if(!sacks)return;
    const count=parcels.count=min(sacks,t?6:b?2:f?12:4);
    const matrix=new T.Matrix4();
    for(let i=0;i<count;i++){
      const j=i%6,h=f?1.016:t?.744:b?.571:.71,third=f?floorCol(i):0;
      const x=f?((j%3)-1)*.44:((i%2)-.5)*.46;
      const z=f?-2.404+Math.floor(j/3)*.51+third:t?-1.207+Math.floor(i/2)*.442:b?-1.742:-2.189+Math.floor(i/2)*.46;
      matrix.makeRotationZ(.064*sin(i*3.4+.7));matrix.setPosition(x,h+(f&&i>=6?.526:0),z);
      parcels.setMatrixAt(i,matrix);
    }
    function floorCol(i){return i>=6?.053:0}
    parcels.instanceMatrix.needsUpdate=true;parcels.computeBoundingSphere();
  }
  function seat(obj,m,x,y,yaw){
    const fx=sin(yaw),fy=-cos(yaw),sample=(a,b)=>surface(x+a*fx-b*fy,y+a*fy+b*fx);
    const a=m.ax,w=m.track,fl=sample(a,-w),fr=sample(a,w),rl=sample(-a,-w),rr=sample(-a,w);
    const grade=(fl+fr-rl-rr)/(4*a),roll=(fr+rr-fl-rl)/(4*w);
    obj.position.set(x,(fl+fr+rl+rr)*.25+.008+m.r*(hypot(1,grade,roll)-1),-y);
    obj.rotation.set(-Math.atan(grade),yaw,Math.atan(roll/hypot(1,grade)),'YXZ');
    m.shadow.visible=true;
  }
  function wheels(spin,turn){
    for(const w of active.wheels||[])w.rotation.set(spin/active.r,w.position.z>0?turn*2:0,0,'YXZ');
  }
  function select(id){
    const m=models.find(v=>v.id===id);if(!m)return false;
    active=m;car.userData.vehicle=id;
    for(const node of original)node.visible=id==='trike';
    for(const o of models)if(o.group){
      if(o===m){car.add(o.group);o.group.position.set(0,0,0);o.group.rotation.set(0,0,0)}
      else{scene.add(o.group);seat(o.group,o,o.x,o.y,o.yaw)}
      for(const p of o.wheels)p.rotation.y=0;
    }
    const old=car.getObjectByName('Trike_Load');
    if(old)old.position.set(0,id==='raptor'?.274:0,id==='raptor'?-1:0);
    beam.position.set(0,id==='m4'?.633:1,m.half+.084);
    load(sacks);onSelect(m);return true;
  }
  // A dent is derived from the pristine body each time. Repairs restore every vertex,
  // including the lamp clusters and grille, without gradually distorting a saved car.
  function panelDamage(m,damage){
    if((m.wear||0)===damage)return
    m.wear=damage
    const force=Math.sqrt(damage*.01)
    for(const mesh of m.group.children){
      if(!mesh.isMesh||mesh.material===shade)continue
      const geo=mesh.geometry,p=geo.attributes.position,tint=geo.attributes.color
      if(!tint)continue
      const orig=mesh.userData.rest??={p:p.array.slice(),rgb:tint.array.slice()}
      for(let i=0;i<p.count;i++){
        const x=orig.p[3*i],y=orig.p[3*i+1],z=orig.p[3*i+2]
        const edge=clamp((z-m.half+.785)*1.46),side=clamp((abs(x)-m.w+.22)*6.2)
        const c=force*edge*edge*(.48+.37*x+.14*cos(11*x+4*y))
        const buckle=side*force*max(0,1-abs(z*.92))*max(0,1-abs(y-.755)*3.2)
        p.setXYZ(i,x-.116*Math.sign(x)*buckle,y+c*(.075*sin(14*x)-.083),z-.34*c)
        const smudge=1-.46*buckle-.38*c
        for(let a=0;a<3;a++)tint.array[3*i+a]=orig.rgb[3*i+a]*smudge
      }
      p.needsUpdate=true;tint.needsUpdate=true
    }
  }
  function tick(dt,time,g){
    damage=g.damage||(g.damage={});
    const {riding,braking,reversing}=lamps();
    const hour=g.time??12,light=clamp((6.9-hour)*.97)+clamp((hour-17.7)*.97);
    day.value=1-.915*light;beam.intensity=riding&&active.group?light*116:0;
    for(const m of models)if(m.group){
      panelDamage(m,damage[m.id]||0);
      const run=m===active&&riding;
      m.head.emissiveIntensity=run?.69+light*1.94:.058;
      if(m.id==='raptor')m.signal.emissiveIntensity=run?.57+light: .093
      for(const beam of m.glows){
        beam.visible=run&&light>.08
        beam.material.opacity=.56*light
      }
      m.tail.emissiveIntensity=run?(braking?1.92:.235+.52*light):.067;
      m.reverse.emissiveIntensity=run&&reversing?1.67:0;
    }
  }
  function blocked(x,y,r=0,skip=false){
    for(const m of models){
      if((m===active&&skip)||(m!==active&&!m.group))continue;
      const dx=x-(m===active?car.position.x:m.x),dy=y-(m===active?-car.position.z:m.y);
      if(abs(dx)+abs(dy)>5+2*r)continue;
      const yaw=m===active?car.rotation.y:m.yaw;
      if(abs(dx*cos(yaw)+dy*sin(yaw))<m.w+r&&abs(dx*sin(yaw)-dy*cos(yaw))<m.half+r)return true;
    }
    return false;
  }
  function nearest(x,y,r=3.6){
    let best=null;
    for(const m of models){
      if(!m.group&&m!==active)continue;
      const d=hypot(x-(m===active?car.position.x:m.x),y-(m===active?-car.position.z:m.y));
      if(d<=r){best=m;r=d}
    }
    return best;
  }
  for(const g of [cube,ell,disc,rod])g.dispose();
  return {builder,get id(){return active.id},get current(){return active},get damage(){return damage[active.id]||0},
    hurt(n){damage[active.id]=min(100,(damage[active.id]||0)+n)},models,select,wheels,seat,tick,blocked,nearest,load};
}

