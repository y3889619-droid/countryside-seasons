// Willowbank. East/north coordinates in metres, Y-up in Three.
function createValley(THREE,scene,world){
  const T=THREE,{floor,round,abs,min,max,sqrt,hypot,PI,cos,sin}=Math;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x));
  const mix=(x,y,t)=>x+(y-x)*t;
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  let seed=317423;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const group=new T.Group();
  group.name='LoessValley';
  scene.add(group);
  const V=(x,y,z)=>new T.Vector3(x,z,-y),trunks=[];
  const attr=(g,name,a,n)=>g.setAttribute(name,new T.Float32BufferAttribute(a,n));
  function show(name,g,m,cast=false){
    g.computeVertexNormals();g.computeBoundingSphere();
    const o=new T.Mesh(g,m);o.name=name;o.castShadow=cast;o.receiveShadow=true;group.add(o);
    return o;
  }
  const weather={value:new T.Vector4(0,0,0,0)},season={value:new T.Vector4(.8,.2,0,0)};
  const streamFX={value:new T.Vector4(0,0,0,1)};
  const survey=meadowSurvey(),{axis,config:region}=survey,n=axis.length
  const raw=atob(survey.z),h=new Int32Array(raw.length/2)
  for(let i=0;i<h.length;i++)h[i]=(raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8))-survey.heightBias
  const z=i=>h[i]*.01
  const {waterline:river,roads,gorges,spots,base,level}=region,limit=region.limit
  function locate(x){
    let a=0,b=n-1
    while(a+1<b){const c=(a+b)>>1;if(axis[c]>x)b=c;else a=c}
    return a
  }
  function ground(x,y){
    const i=locate(x),j=locate(y),k=i+j*n
    const u=clamp((x-axis[i])/(axis[i+1]-axis[i])),v=clamp((y-axis[j])/(axis[j+1]-axis[j]))
    return (h[k]*(1-max(u,v))+h[k+n+1]*min(u,v)+(u>v?h[k+1]*(u-v):h[k+n]*(v-u)))*.01
  }
  // A long curved edge may contain many short chords. Fit the plot axis from
  // evenly spaced boundary samples, shared by the tilled rows and fruit trees.
  region.plotAxis=poly=>{
    let x=0,y=0,n=0,xy=0,uu=0,vv=0
    for(let i=0;i<poly.length;i++){
      const [a,b]=poly[i],[c,d]=poly[(i+1)%poly.length],m=Math.ceil(hypot(c-a,d-b)/2)
      for(let j=0;j<m;j++){
        const p=mix(a,c,(j+.5)/m),q=mix(b,d,(j+.5)/m)
        x+=p;y+=q;uu+=p*p;vv+=q*q;xy+=p*q;n++
      }
    }
    const angle=.5*Math.atan2(2*(xy-x*y/n),uu-vv+(y*y-x*x)/n)
    return [cos(angle),sin(angle)]
  }
  const removed=[]
  world.traverse(o=>{
    if(/^(沿沟村道|沟间疏林|田垄碎草|村宅|沟北|公路两旁)/.test(o.name))removed.push(o)
    else if(/^Grove/.test(o.name)&&hypot(o.position.x,o.position.z)>19)o.position.y=ground(o.position.x,-o.position.z)
  })
  for(const o of removed)o.removeFromParent()
  const model=world.getObjectByName('Loess')
  model.geometry.dispose();model.material.map?.dispose()
  const map=typeof document==='undefined'?null:new T.TextureLoader().load('data:image/jpeg;base64,'+survey.cover)
  if(map){map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4}
  const material=new T.MeshStandardMaterial({map,roughness:.97})
  // Each tile uses the same indexed diagonal and finite differences as the walking surface.
  const bluff=material.clone();bluff.vertexColors=true
  const footings=region.yardAnchors.filter(p=>p.main).map(p=>[p.x,p.y,p.w/2,p.d/2,cos(p.a),sin(p.a)])
  footings.push([0,1,13.9,5.7,1,0],[10,-58,30.4,4.9,cos(-.16),sin(-.16)],[-62,6,12.5,10.4,cos(-.085),sin(-.085)])
  function apronShade(x,y){
    if(abs(x)>170||abs(y)>190)return 1
    let dark=1
    for(const [a,b,w,d,u,v] of footings){
      const dx=x-a-1.02,dy=y-b+.76
      if(abs(dx)>w+d+6||abs(dy)>w+d+6)continue
      const edge=max(abs(u*dx+v*dy)-w,abs(u*dy-v*dx)-d)
      if(edge<5)dark=min(dark,.56+.44*smooth(-1.15,4.95,edge))
    }
    return dark
  }
  const tiles=[]
  for(let y0=0;y0<n-1;y0+=82)for(let x0=0;x0<n-1;x0+=82){
    const a=min(n-1,x0+82),b=min(n-1,y0+82),w=a-x0+1,count=w*(b-y0+1)
    const p=new Float32Array(count*3),u=new Float32Array(count*2),j0=new Float32Array(count*3)
    const idx=new Uint16Array((a-x0)*(b-y0)*6)
    for(let j=y0,t=0,l=0;j<=b;j++)for(let i=x0;i<=a;i++,t++){
      const k=i+j*n,ix=max(0,i-1),ax=min(n-1,i+1),iy=max(0,j-1),ay=min(n-1,j+1)
      const xx=(z(ax+j*n)-z(ix+j*n))/(axis[ax]-axis[ix]),yy=(z(i+ay*n)-z(i+iy*n))/(axis[ay]-axis[iy]),norm=1/sqrt(1+xx*xx+yy*yy)
      p[3*t]=axis[i];p[3*t+1]=z(k);p[3*t+2]=-axis[j]
      u[2*t]=i/(n-1);u[2*t+1]=j/(n-1)
      j0[3*t]=-xx*norm;j0[3*t+1]=norm;j0[3*t+2]=yy*norm
      if(i<a&&j<b){idx[l++]=t;idx[l++]=t+1;idx[l++]=t+w+1;idx[l++]=t;idx[l++]=t+w+1;idx[l++]=t+w}
    }
    const g=new T.BufferGeometry()
    for(const [key,value,size] of [['position',p,3],['uv',u,2],['normal',j0,3]])g.setAttribute(key,new T.BufferAttribute(value,size))
    g.setIndex(new T.BufferAttribute(idx,1));g.computeBoundingSphere()
    // Bare loess darkens below a cut bank, the cut face is warmer than the tilled bench.
    // Use the graded normals shared with the collision surface, including across tile seams.
    const localBench=axis[x0]<370&&axis[a]>-345&&axis[y0]<435&&axis[b]>-310
    if(localBench){
      const tint=new Uint8Array(count*3)
      for(let i=0;i<count;i++){
        const k=3*i,x=p[k],y=-p[k+2],slope=1-j0[k+1]
        const strength=smooth(.017,.204,slope)*smooth(340,212,hypot(x-15,y-31))
        const light=clamp(.62-.52*j0[k]+.41*j0[k+2],.1,1.07)
        const shade=.83*light+.15+.035*sin(.7*x+1.17*y)
        const churn=smooth(-91,-89,x)*smooth(-48,-50,x)*smooth(-6,-4,y)*smooth(17,15,y)
        const contact=255*apronShade(x,y)*(1-.15*churn)
        tint[k]=contact*clamp(mix(1,shade*.99,strength))
        tint[k+1]=contact*clamp(mix(1-.18*churn,shade*.84,strength))
        tint[k+2]=contact*clamp(mix(1-.25*churn,shade*.67,strength))
      }
      g.setAttribute('color',new T.BufferAttribute(tint,3,true))
    }
    const tile=new T.Mesh(g,localBench?bluff:material);tile.name='LoessTile_'+x0+'_'+y0;tile.receiveShadow=true;world.add(tile);tiles.push(tile)
  }
  // Retain an invisible bounding volume as a reference for map-wide drainage.
  model.geometry=new T.BoxGeometry(limit*2,470,limit*2);model.geometry.computeBoundingBox();model.visible=false
  model.material=material
  const high=level-base
  let rise=0
  // Gate both water queries and rendering on the same grid cells near the shoreline.
  // The dry tributary and low ground downstream can also lie below pool level.
  const poolCells=new Set()
  function nearPool(x,y){
    let inside=false
    for(let i=0;i<river.length;i++){
      const [a,b]=river[i],[u,v]=river[(i+1)%river.length]
      const dx=u-a,dy=v-b
      if((b>y)!==(v>y)&&x<a+dx*(y-b)/dy)inside=!inside
      const t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1))
      if((x-a-dx*t)**2+(y-b-dy*t)**2<144)return true
    }
    return inside
  }
  function water(x,y){
    if(x< -598||x>405||y< -525||y>194)return null
    const surface=high+rise
    if(!poolCells.has(locate(x)+locate(y)*n)||ground(x,y)>surface)return null
    return surface
  }
  region.axis=axis;region.water=water
  const walkable=(x,y)=>{const v=water(x,y);return v===null||v-ground(x,y)<.39}
  const drivable=(x,y)=>{const v=water(x,y);return v===null||v-ground(x,y)<.23}
  const lineIndex=new Map(),key=(x,y)=>floor(x/26)*2000+floor(y/26)
  function keep(p,q,width,road=true,surface=null){
    const a=p[0],b=p[1],dx=q[0]-a,dy=q[1]-b,l=dx*dx+dy*dy
    if(l<.001)return
    const entry={a,b,dx,dy,l,width,road,surface}
    for(let i=floor((min(a,q[0])-18)/26);i<=floor((max(a,q[0])+18)/26);i++)
    for(let j=floor((min(b,q[1])-18)/26);j<=floor((max(b,q[1])+18)/26);j++){
      const k=i*2000+j;if(!lineIndex.has(k))lineIndex.set(k,[])
      lineIndex.get(k).push(entry)
    }
  }
  // The short paved spur beside the western yard meets the through road downhill.
  roads.push({points:[[-14.26,-4.38],[-14.52,-6.51],[-14.65,-9.06],[-14.04,-11.7],[-13.2,-13.68],[-12,-15.18]],width:2.78,surface:'concrete',excludeHomes:true})
  const paths=[]
  for(const r of roads){
    const p=r.points.filter((a,i,l)=>!i||hypot(a[0]-l[i-1][0],a[1]-l[i-1][1])>.13)
    const c=new T.CatmullRomCurve3(p.map(([x,y])=>V(x,y,0)),false,'centripetal')
    const line=c.getSpacedPoints(max(4,Math.ceil(c.getLength()/(r.width>3?5:3)))).map(v=>[v.x,-v.z])
    r.points=line;paths.push(line)
    for(let i=1;i<line.length;i++)keep(line[i-1],line[i],r.width,true,r.surface)
  }
  for(const line of gorges)for(let i=1;i<line.length;i++)keep(line[i-1],line[i],10,false)
  function lane(x,y,all=false){
    let edge=1000,road=null
    for(const p of lineIndex.get(key(x,y))||[]){
      if(!all&&!p.road)continue
      const t=clamp(((x-p.a)*p.dx+(y-p.b)*p.dy)/p.l)
      const d=hypot(x-p.a-p.dx*t,y-p.b-p.dy*t)-p.width*.5
      if(d<edge){edge=d;road=p}
    }
    return road?{edge,road}:null
  }
  // The playable beds occupy their own bench beyond the vegetable garden.
  // All imported details, waterworks and action points share this offset.
  const beds=region.homeBeds={y:-24,z:-1.66}
  beds.contains=(x,y,r=0)=>x>=-12.65-r&&x<=14.75+r&&y>=beds.y-13.95-r&&y<=beds.y-6.30+r
  region.clear=(x,y,r=.2)=>abs(x)<limit-r&&abs(y)<limit-r&&!beds.contains(x,y,r)&&
   !(x> -24-r&&x<21+r&&y> -14-r&&y<13+r)&&
   !(x>-24-r&&x<42+r&&y>-96-r&&y< -43+r)&&!(x> -93-r&&x< -48+r&&y> -8-r&&y<19+r)&&
   ![[132,-65,9],[84,-15,10],[-119,5,9],[9,-65,13]].some(([a,b,c])=>hypot(x-a,y-b)<c+r)&&
   (lane(x,y,true)?.edge??999)>r&&water(x,y)==null
  region.anchorClear=(x,y,r)=>!(abs(x)<17+r&&abs(y)<12+r)
  // Clip the road ribbons against every surveyed triangle. No floating roads over gullies.
  function trim(poly,A,B,C){
    const out=[]
    if(!poly.length)return out
    let q=poly[poly.length-1],s=A*q[0]+B*q[1]+C
    for(const p of poly){
      const t=A*p[0]+B*p[1]+C
      if((s<0)!==(t<0)){const m=s/(s-t);out.push([mix(q[0],p[0],m),mix(q[1],p[1],m)])}
      if(t>=0)out.push(p)
      q=p;s=t
    }
    return out
  }
  const asphalt=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.88,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  asphalt.defines={LANE_SECTION:1}
  function surfaceRoads(lines){
  const roadGroups=new Map()
  for(const r of lines){
    const pts=r.points,kind=r.surface==='asphalt'?2:r.surface==='concrete'?1:0
    const shoulder=kind===1?.24:kind===2?.31:r.entry?.085:.16
    const tint=new T.Color(kind===2?0x777878:kind===1?0xb4b3aa:r.entry?0xb49a75:0xb39a79)
    let distance=0
    for(let i=0,prev=null;i<pts.length;i++){
      const [x,y]=pts[i],a=pts[max(0,i-1)],b=pts[min(i+1,pts.length-1)]
      const q=(r.width*.5+shoulder)/(hypot(b[0]-a[0],b[1]-a[1])||1),nx=(b[1]-a[1])*q,ny=(a[0]-b[0])*q
      const pair=[[x+nx,y+ny],[x-nx,y-ny]]
      if(!prev){prev=pair;continue}
      const len=hypot(x-a[0],y-a[1])||1,dx=(x-a[0])/len,dy=(y-a[1])/len
      distance+=len
      const strip=[...prev,pair[1],pair[0]];prev=pair
      const X=strip.map(p=>p[0]),Y=strip.map(p=>p[1])
      const id=floor(x/650)+30*floor(y/650)
      if(!roadGroups.has(id))roadGroups.set(id,{p:[],rgb:[],idx:[],section:[]})
      const bucket=roadGroups.get(id)
      for(let u=locate(min(...X));u<=locate(max(...X));u++)for(let v=locate(min(...Y));v<=locate(max(...Y));v++){
        const x0=axis[u],x1=axis[u+1],y0=axis[v],y1=axis[v+1]
        const rect=trim(trim(trim(trim(strip,1,0,-x0),-1,0,x1),0,1,-y0),0,-1,y1)
        if(rect.length<3)continue
        for(const d of [-1,1]){
          const f=d/(x1-x0),g=-d/(y1-y0)
          const ring=trim(rect,f,g,-x0*f-y0*g)
          if(ring.length<3)continue
          const j=bucket.p.length/3
          for(const [x,y] of ring){
            const u=x-a[0],v=y-a[1]
            bucket.p.push(x,ground(x,y)+(r.entry?.012:kind===2?.041:kind===1?.031:.021),-y)
            bucket.section.push(distance-len+dx*u+dy*v,dy*u-dx*v,r.width*.5,kind)
            bucket.rgb.push(tint.r,tint.g,tint.b)
          }
          for(let k=2;k<ring.length;k++){
            const [ax,ay]=ring[0],[bx,by]=ring[k-1],[cx,cy]=ring[k]
            const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
            if(Math.abs(area)<1e-10)continue
            if(area>0)bucket.idx.push(j,j+k-1,j+k)
            else bucket.idx.push(j,j+k,j+k-1)
          }
        }
      }
    }
  }
  for(const {p,rgb,idx,section} of roadGroups.values()){
    const geo=new T.BufferGeometry()
    attr(geo,'position',p,3);attr(geo,'color',rgb,3);attr(geo,'section',section,4);geo.setIndex(idx)
    const m=show('RoadThroughHamlets',geo,asphalt);m.userData.weather='road'
    // A continuous surface normal across clipped polygons avoids faceted bars on the pavement.
    const normals=geo.attributes.normal
    for(let k=0;k<normals.count;k++){
      const a=p[3*k],b=-p[3*k+2]
      if(abs(a)>390||abs(b)>390)continue
      const u=ground(a-.85,b)-ground(a+.85,b),v=ground(a,b+.85)-ground(a,b-.85)
      const f=1/hypot(u,v,1.7)
      normals.setXYZ(k,u*f,1.7*f,v*f)
    }
  }

  }
  surfaceRoads(roads)
  // Join gates to a lane over the same triangles as the foot and wheel contacts.
  // Narrow paths keep trees out, but do not become car navigation shortcuts.
  function gatePaths(settlements){
    const paths=[],pt=(p,u,v)=>[p.x+u*p.u-v*p.v,p.y+u*p.v+v*p.u]
    for(const p of settlements.yards){
      const start=pt(p,p.gateX||0,-p.hd+.04),front=pt(p,p.gateX||0,-p.hd-1.75)
      const candidates=[]
      for(const k of [0,-1,1]){
        const edge=k?pt(p,k*(p.hw+2),-p.hd-2.26):front
        for(const s of lineIndex.get(key(...edge))||[]){
          if(!s.road)continue
          const t=clamp(((edge[0]-s.a)*s.dx+(edge[1]-s.b)*s.dy)/s.l)
          const target=[s.a+t*s.dx,s.b+t*s.dy]
          const gap=hypot(target[0]-edge[0],target[1]-edge[1])
          if(gap>34||gap<.04)continue
          const direct=hypot(target[0]-start[0],target[1]-start[1])
          if(!k&&direct<s.width*.5+.48)continue
          const nodes=k?[start,front,edge,target]:direct<3?[start,target]:[start,front,target]
          candidates.push({nodes,score:gap+(k?p.hw+4:0)+(s.width<2?1.22:0)})
        }
      }
      candidates.sort((a,b)=>a.score-b.score)
      candidate:for(const {nodes} of candidates){
        for(let j=1;j<nodes.length;j++){
          const [x,y]=nodes[j-1],[a,b]=nodes[j]
          const len=hypot(a-x,b-y),count=Math.ceil(len/.82)
          if(len<.18)continue candidate
          let z=ground(x,y)
          for(let i=1;i<=count;i++){
            const xx=mix(x,a,i/count),yy=mix(y,b,i/count),h=ground(xx,yy)
            if(!settlements.free(xx,yy,.91)||water(xx,yy)!=null||abs(h-z)>.48||abs(xx)<16.1&&abs(yy)<13.8)continue candidate
            z=h
          }
        }
        paths.push({points:nodes,width:p.apron==='open'?1.3:p.apron==='gap'?1.6:Math.min(p.fwidth*1.34,2.23),entry:true})
        break
      }
    }
    for(const r of paths)for(let i=1;i<r.points.length;i++)keep(r.points[i-1],r.points[i],r.width,false)
    surfaceRoads(paths)
    return paths.length
  }

  const values={farmWeather:weather,farmSeason:season,streamFX};
  const uniforms='uniform vec4 farmWeather,farmSeason,streamFX;\n';
  const noise=`
    float fieldHash(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1073,.1136,.0967));
      a+=dot(a,a.yzx+33.21);
      return fract((a.x+a.y)*a.z);
    }
    float fieldNoise(vec2 p){
      vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
      return mix(mix(fieldHash(i),fieldHash(i+vec2(1.,0.)),u.x),
                 mix(fieldHash(i+vec2(0.,1.)),fieldHash(i+1.),u.x),u.y);
    }
    vec3 inSeason(vec3 spring,vec3 summer,vec3 fall,vec3 winter){
      return spring*farmSeason.x+summer*farmSeason.y+fall*farmSeason.z+winter*farmSeason.w;
    }
  `;

  const liquid=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.26});
  liquid.customProgramCacheKey=()=> 'meadow_Gully_Water_6';
  liquid.onBeforeCompile=s=>{
    Object.assign(s.uniforms,values);
    s.vertexShader='varying vec3 vFlow;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vFlow=vec3(uv,position.y);`);
    s.fragmentShader=uniforms+'varying vec3 vFlow;\n'+noise+s.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      float t=streamFX.x*(.79+.43*streamFX.y);
      vec2 p=vec2(vFlow.x,vFlow.y*3.61);
      float rim=min(.75,.12+.21*fieldNoise(p*.089));
      float rapid=smoothstep(1.,3.,abs(p.x-31.));
      float ripple=fieldNoise((p-vec2(t,.0))*vec2(3.13,5.88));
      float swirl=fieldNoise(p*vec2(.68,1.73)-vec2(.43*t,0.));
      float chop=fieldNoise(p*vec2(6.2,3.2)-vec2(t*2.9,-.51*t));
      float band=sin(p.y*17.+7.73*ripple+3.4*chop+7.91*swirl+sin(p.x*.99-t*1.44));
      float foam=(.74-.56*rapid+.81*smoothstep(.6,1.,rim))*
        smoothstep(.69,.95,ripple*.58+swirl*.29+.25*band);
      float reflection=smoothstep(.75,1.,band)*smoothstep(.53,.85,ripple*.52+chop*.48);
      vec3 riverbed=mix(vec3(.012,.131,.088),vec3(.052,.231,.157),
           clamp(.8*rim*rim+.34*swirl+.28*(1.-rapid),0.,1.));
      riverbed=mix(riverbed,vec3(.223,.159,.084),min(1.,streamFX.y*.34));
      riverbed*=.723+.42*swirl+.24*chop+.054*band;
      float farMix=smoothstep(42.,220.,length(vViewPosition));
      riverbed+=vec3(.29,.336,.354)*(reflection*.62+foam);
      riverbed=mix(riverbed,mix(vec3(.005,.083,.043),vec3(.083,.068,.032),min(1.,streamFX.y*.28))*
              (.75+.48*fieldNoise(p*.026)),farMix*.96);
      float ice=farmWeather.w*smoothstep(.21,.49,rim+.38*ripple);
      diffuseColor.rgb=mix(riverbed,vec3(.53,.634,.657),ice);
    `).replace('#include <opaque_fragment>',`
      float fres=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.4);
      vec3 skyColor=vec3(.34,.49,.59)*streamFX.w*(.69+.28*swirl+.16*chop);
      outgoingLight=mix(outgoingLight,skyColor,.092+.59*fres);
      #include <opaque_fragment>`);
  };

  // The mesh occupies the measured basin. The terrain itself cuts the irregular water edge.
  const wPos=[],wUv=[],wIdx=[],flows=[]
  for(let j=locate(-530);j<locate(195);j++)for(let i=locate(-600);i<locate(402);i++){
    const x=axis[i],y=axis[j],k=i+j*n
    if(min(z(k),z(k+n),z(k+1),z(k+n+1))>high+.46)continue
    if(!nearPool((x+axis[i+1])/2,(y+axis[j+1])/2))continue
    poolCells.add(k)
    const start=wPos.length/3
    for(const [u,v] of [[i,j],[i+1,j],[i+1,j+1],[i,j+1]]){
      wPos.push(axis[u],high,-axis[v]);wUv.push(axis[u]*.63,axis[v]*.164)
    }
    wIdx.push(start,start+1,start+2,start,start+2,start+3)
  }
  const sheet=new T.BufferGeometry();attr(sheet,'position',wPos,3);attr(sheet,'uv',wUv,2);sheet.setIndex(wIdx);
  flows.push(show('GullyWater',sheet,liquid));
  // Weather the bridge, pebbles, dead reeds and living banks independently
  // of the DEM. Vertex alpha is a botanical mask, not transparency.
  const solids=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,side:T.DoubleSide});
  solids.customProgramCacheKey=()=> 'meadow_Valley_Banks_6';
  solids.onBeforeCompile=s=>{
    Object.assign(s.uniforms,values);
    s.vertexShader=uniforms+'attribute vec2 growth;varying vec4 vBank;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      transformed.x+=growth.y*(.014+.034*farmWeather.x)*sin(position.x*1.4+position.z*.47+streamFX.x*2.21);
      vBank=vec4(growth.x,normal.y,position.x,position.z);`);
    s.fragmentShader=uniforms+'varying vec4 vBank;\n'+noise+s.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float snowMask=fieldNoise(vBank.zw*1.86);
      vec3 foliage=inSeason(vec3(.82,1.19,.77),vec3(.67,1.21,.71),vec3(1.65,1.17,.89),vec3(.99,.91,.94));
      diffuseColor.rgb*=mix(vec3(1.),foliage*(.69+.34*snowMask+.34*fieldNoise(vBank.zw*12.4)),vBank.x)*(1.-.26*farmWeather.x);
      float white=smoothstep(.04,.87,farmWeather.y+.27*(snowMask-.5));
      white=max(white,.16*farmWeather.z);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.805,.88),white*smoothstep(-.1,.97,vBank.y));`);
  };
  let points=[],colors=[],indices=[],grow=[];
  const cache=new Map();
  function vert(x,y,z,c,f=1,plant=0,tip=0){
    let rgb=cache.get(c);
    if(!rgb){rgb=new T.Color(c);cache.set(c,rgb);}
    const i=points.length/3;
    points.push(x,z,-y);colors.push(rgb.r*f,rgb.g*f,rgb.b*f);grow.push(plant,tip);return i;
  }
  function quad(i,j,k,l){indices.push(i,j,k,i,k,l);}
  function finish(name,shadows=false){
    if(!points.length)return;
    const mesh=new T.BufferGeometry();
    attr(mesh,'position',points,3);attr(mesh,'color',colors,3);attr(mesh,'growth',grow,2);
    mesh.setIndex(indices);const o=show(name,mesh,solids,shadows);
    points=[];colors=[];indices=[];grow=[];
    return o;
  }
  function box(x,y,z,w,d,h,c){
    const a=points.length/3;
    for(const s of [-1,1])for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      vert(x+w*u/2,y+d*v/2,z+s*h/2,c,s===1?1:.77);
    }
    quad(a+4,a+5,a+6,a+7);quad(a+3,a+2,a+1,a);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;quad(a+i,a+j,a+j+4,a+i+4);
    }
  }
  function rock(x,y,z,rx,ry,rz,col,plant=0){
    const n=6,a=rand()*PI;
    if(plant){
      // Unequal whorls and a broken silhouette on each spray of willow.
      const top=vert(x-.07*rx,y,z+rz,col,1.19,1,.94);
      const bottom=vert(x+.13*rx,y,z-rz,col,.43,1,.42);
      for(let j=0;j<3;j++){
        for(let k=0;k<n;k++){
          const t=a+(k+.39*j)*2*PI/n;
          const size=(j===1?1:.73)*(.86+.29*rand());
          const h=(j-1)*.61+(rand()-.5)*.34;
          const u=vert(x+rx*cos(t)*size,y+ry*sin(t)*size,z+rz*h,col,.50+.27*j+.24*rand(),1,.62+.14*j);
          if(j){
            const v=k===0?u+n-1:u-1;
            quad(v-n,u-n,u,v);
          }
        }
      }
      for(let j=0;j<n;j++){
        const i=bottom+1+j,k=bottom+1+(j+1)%n;
        indices.push(i+n*2,k+n*2,top,k,i,bottom);
      }
      return;
    }
    const bottom=vert(x,y,z-rz*.65,col,.42,plant);
    const top=vert(x+.11*rx,y-.13*ry,z+rz,col,1.22,plant,plant);
    for(let j=0;j<n;j++){
      const t=a+j*2*PI/n,s=.75+.37*rand();
      vert(x+cos(t)*rx*s,y+sin(t)*ry*s,z+rz*(rand()*.49-.12),col,.69+.26*rand(),plant,plant*.63);
    }
    for(let j=0;j<n;j++){
      const i=top+j+1,k=top+1+(j+1)%n;
      indices.push(i,k,top,k,i,bottom);
    }
  }
  function stick(a,b,r,end,c,n=5){
    const dir=b.clone().sub(a).normalize();
    const u=new T.Vector3(abs(dir.x)>.88?0:1,0,abs(dir.x)>.88?1:0).cross(dir).normalize();
    const v=dir.clone().cross(u);
    const start=points.length/3;
    for(const [p,radius] of [[a,r],[b,end]])for(let i=0;i<n;i++){
      const t=i*2*PI/n;
      const q=p.clone().addScaledVector(u,cos(t)*radius).addScaledVector(v,sin(t)*radius);
      vert(q.x,-q.z,q.y,c,p===a?.77:1);
    }
    for(let i=0;i<n;i++)quad(start+i,start+(i+1)%n,start+(i+1)%n+n,start+i+n);
  }

  const choose=a=>a[floor(rand()*a.length)]
  function grass(x,y,z,h,n,reed=false){
    const hue=choose(reed?[0x737b33,0x727136,0x93884e,0x847636]:[0x787643,0x777d35,0x8a833d,0x616933]);
    for(let j=0;j<n;j++){
      const a=j*2.44+rand(),r=.23*h*rand(),hh=h*(.45+.6*rand()),d=h*(.13+.25*rand());
      const p=x+r*sin(a),q=y+r*cos(a),w=(reed?.036:.073)*h;
      const i=vert(p-w*cos(a),q+w*sin(a),z-.038,hue,.54,1);
      vert(p+w*cos(a),q-w*sin(a),z-.038,hue,.65,1);
      vert(p+d*sin(a),q+d*cos(a),z+hh,hue,1.32,1,1);
      indices.push(i,i+1,i+2);
      if(reed&&j%7===1){
        const k=vert(p-.009,q,z-.025,0x947239,.76,1);
        vert(p+.009,q,z-.025,0xa59543,1,1);
        vert(p+d*.84*sin(a),q+d*.84*cos(a),z+h*1.19,0xe6c578,1,1,1);
        indices.push(k,k+1,k+2);
      }
    }
  }

  for(let i=0;i<river.length;i++){
    const [x,y]=river[i],b=river[(i+1)%river.length],len=hypot(b[0]-x,b[1]-y)
    for(let t=0;t<len;t+=.8+rand()*1.3){
      const u=mix(x,b[0],t/len)+rand()*6-3,v=mix(y,b[1],t/len)+rand()*6-3,w=ground(u,v)
      if(w-high>1.14||w-high<-.23||lane(u,v)?.edge<.6)continue
      if(rand()<.72)grass(u,v,w,.31+rand()*.64,8,true)
      else rock(u,v,w,.21,.16,.078,0x9e886a)
    }
  }
  finish('ReservoirEdge')
  for(const r of roads){
    if(r.width<2.7)continue
    const arr=r.points
    for(let i=1;i<arr.length;i++){
      const [x,y]=arr[i],[px,py]=arr[i-1],s=hypot(x-px,y-py)||1
      if(hypot(x,y)>1450)continue
      for(const side of [-1,1]){
        const f=side*(r.width*.5+.34+rand()*1.37)/s,u=x+f*(py-y),v=y+f*(x-px)
        if(!region.clear(u,v,.1))continue
        if(rand()<.73)grass(u,v,ground(u,v),.16+.33*rand(),6)
      }
    }
  }
  // Small, broken clumps at the toe and along the unimproved shoulders.
  const roadSeed=seed
  for(const r of roads){
    const arr=r.points,hard=r.surface!=='earth'
    for(let i=1;i<arr.length;i++){
      const [x,y]=arr[i],[a,b]=arr[i-1],len=hypot(x-a,y-b)
      if(hypot(x,y)>252||len<.22)continue
      for(const side of [-1,1]){
        if(rand()<.34)continue
        const mid=rand(),n=2+floor(rand()*7)
        for(let j=0;j<n;j++){
          const t=clamp(mid+(rand()-.5)*.61)
          const f=side*(r.width*.5+(hard?.32:.23)+.85*rand()**2)/len
          const u=mix(a,x,t)+f*(b-y),v=mix(b,y,t)+f*(x-a)
          if(!region.clear(u,v,.13)||hypot(u-40,v-18)<13)continue
          const z=ground(u,v)
          if(rand()<.85)grass(u,v,z,.09+.21*rand(),5+floor(rand()*8))
          else{
            const l=.028+.073*rand()
            rock(u,v,z-.01,l,l*(.5+.74*rand()),l*.61,choose([0x827664,0x937e65,0xa79682,0xa69673]))
          }
        }
      }
    }
  }
  seed=roadSeed
  finish('HillsideGrass')
  const stands=[];
  function planting(kind){
    const maize=kind==='corn',roots=[];
    const rows=maize?12:13,n=maize?10:13;
    function station(row,t){
      return maize ? [180.5+row*.932+.126*t,-224+6.94*t+.106*sin(row)]
        : [236.54+13.55*t,-0.1*row-30.2+row*.99+.273*sin(2.8*t+row*.14)];
    }
    for(let row=0;row<rows;row++){
      let prev=-1;
      for(let i=0;i<=n*3;i++){
        const [x,y]=station(row,i/(n*3));
        if((lane(x,y)?.edge??99)<.51){prev=-1;continue;}
        const a=points.length/3,z=ground(x,y);
        const next=i===n*3?null:station(row,(i+1)/(n*3));
        const end=prev<0||!next||(lane(...next)?.edge??99)<.51;
        const ht=(maize?.082:.132)*(.83+.17*rand())*(end?.06:1);
        for(let j=-3;j<=3;j++){
          const xx=x+(maize?j*.131:0),yy=y+(maize?0:j*.13);
          const q=1-(j/3)**2;
          const k=vert(xx,yy,ground(xx,yy)-.004+ht*q,maize?0x886846:0x916f50,.59+.48*q+.107*rand());
          if(j> -3&&prev>=0){
            const old=prev+j+3;
            if(maize)quad(old-1,old,k,k-1);else quad(old-1,k-1,k,old);
          }
        }
        prev=a;
        if(!end&&i%3===1&&rand()>.039)roots.push({x,y,z:z+ht-.014,id:rand(),h:rand()*.29+.82});
      }
    }
    finish('CultivationRows_'+kind);
    function leaf(x,y,z,a,len,w,h,droop,c){
      const u=cos(a),v=sin(a);
      let prev=-1;
      for(let i=0;i<5;i++){
        const t=i*.25,l=len*t,b=w*(.042+sin(PI*t)**.79);
        const xx=x+l*u,yy=y+l*v,zz=z+h*t-droop*t*t;
        const k=vert(xx-v*b,yy+u*b,zz,c,.78+.32*t,.55,t);
        vert(xx,yy,zz+b*.49,c,1.11+.18*t,.55,t);
        vert(xx+v*b,yy-u*b,zz,c,.86+.19*t,.55,t);
        if(prev>=0){quad(prev,prev+1,k+1,k);quad(prev+1,prev+2,k+2,k+1);}
        prev=k;
      }
    }
    for(const root of roots){
      const {x,y,z,h,id}=root;
      root.start=points.length/3;
      if(maize){
        const high=h*1.92;
        stick(V(x,y,z-.043),V(x+.057,y-.011,z+high),.03,.011,0x848744);
        for(let j=0;j<8;j++){
          const a=id*PI+j*2.93+rand()*.36,t=.11+.108*j;
          const len=(.45+.23*sin(j*.49))*h;
          leaf(x+.057*t,y-.011*t,z+t*high,a,len,.056+.018*rand(),.73*len,.77*len,choose([0x627930,0x7b9134,0x547125,0x6c872c]));
        }
        root.ear=points.length/3;
        rock(x+.082,y-.061,z+high*.605,.062,.066,.181,0xd6a63d);
        for(let j=0;j<5;j++){
          const a=PI*j*.4;
          stick(V(x+.055,y-.012,z+high-.091),V(x+.055+.123*cos(a),y+.12*sin(a),z+high+.073*rand()),.009,.003,0xc4a464,3);
        }
      }else{
        const color=choose([0x5b792b,0x527126,0x688338]);
        for(let j=0;j<5;j++){
          const a=id*PI*2+j*2.399,l=h*(.112+rand()*.137);
          const top=.299*h*(.79+.3*rand()),u=x+cos(a)*l,v=y+sin(a)*l;
          stick(V(x,y,z-.032),V(u,v,z+top),.009,.004,0x77833a,3);
          leaf(u,v,z+top,a,.157,.054,.093,.103,color);
          for(const side of [-1,1]){
            leaf(mix(x,u,.72),mix(y,v,.72),z+.72*top,a+side*1.03,.128,.042,.071,.092,color);
          }
        }
        root.ear=points.length/3;
        if(id>.37){
          for(let j=0;j<3;j++){
            const a=id*PI*2+j*2.1;
            rock(x+.079*cos(a),y+.08*sin(a),z+.289*h,.033,.034,.027,0xe6dbea);
          }
        }
      }
      root.end=points.length/3;
    }
    const plants=finish('FarmRows_'+kind,true);
    if(!plants)return;
    const pos=plants.geometry.attributes.position,col=plants.geometry.attributes.color;
    const basePos=pos.array.slice(),baseColor=col.array.slice();
    pos.setUsage(T.DynamicDrawUsage);col.setUsage(T.DynamicDrawUsage);
    let stamp='';
    stands.push((s,stage)=>{
      const field=s.fields?.[kind];
      const p=field?clamp(field.progress||0):clamp((stage-(maize?5.33:5.61))/(maize?10.24:9.73));
      const harvested=!field&&stage>(maize?16.71:15.84);
      const health=1-clamp((field?.loss||0)*.68);
      const size=harvested?0:smooth(.069,maize?.62:.44,p);
      const golden=smooth(maize?.68:.76,1,p);
      const bloom=maize?smooth(.53,.78,p):smooth(.30,.47,p)*(1-smooth(.51,.626,p));
      const next=[round(size*96),round(golden*64),round(bloom*32),round(health*32)].join('/');
      const visible=hypot((s.x||0)-(maize?186:243),(s.y||0)-(maize?-221:-25))<175;
      plants.visible=visible&&size>.0004;
      if(!plants.visible||next===stamp)return;
      stamp=next;
      for(const {x,y,z,id,start,ear,end} of roots){
        const factor=health*(.58+.42*smooth(.01,.33,size+id*.25));
        const sy=size*factor*(1-golden*(maize?.08:.38)),sx=sqrt(size)*factor;
        for(let i=start;i<end;i++){
          const k=i*3,head=i>=ear;
          const q=head?bloom:1;
          pos.array[k]=x+(basePos[k]-x)*sx*q;
          pos.array[k+1]=z+(basePos[k+1]-z)*sy*q;
          pos.array[k+2]=-y+(basePos[k+2]+y)*sx*q;
          col.array[k]=baseColor[k]*(head?1:1+golden*1.58);
          col.array[k+1]=baseColor[k+1]*(head?1:1-golden*.29);
          col.array[k+2]=baseColor[k+2]*(head?1:1-golden*.15);
        }
      }
      pos.needsUpdate=col.needsUpdate=true;
    });
  }
  planting('corn');planting('potato');

  function tick(dt,time,state={}){
    const {w={},cal={},pond=0,snow=0,hour=12}=state;
    const rain=/雪/.test(w.type||'')?0:clamp(sqrt((w.mm||0)/20));
    const chill=clamp((2-(w.high??15))/9);
    weather.value.set(rain,clamp(sqrt(snow/55)),w.frost?1:0,chill);
    const k=cal.term??({春:0,夏:6,秋:12,冬:18}[cal.season]||0);
    const t=(k%6+(cal.offset||0)/(cal.length||15))/6;
    for(const update of stands)update(state,k-k%6+t*6);
    if(k<6)season.value.set(1-t*.8,t*.8,0,0);
    else if(k<12)season.value.set(.15*(1-t),.85+.15*t,0,0);
    else if(k<18)season.value.set(0,.8*(1-t),.2+.8*t,0);
    else season.value.set(0,0,.11*(1-t),.89+.11*t);
    rise=clamp(pond/95+rain*.4)*.35;
    for(const o of flows)o.position.y=rise;
    streamFX.value.set(time||0,rise*8,rain,.22+.78*smooth(5,9,hour)*(1-smooth(16,20,hour)));
  }

  function lakeside(x,y){
    return x> -625&&x<437&&y> -560&&y<228&&river.some(([u,v])=>(x-u)**2+(y-v)**2<955)
  }
  return {region,gatePaths,ground,walkable,drivable,water,paths,spots,tick,river:[...river,river[0]],lane,lakeside}
}
