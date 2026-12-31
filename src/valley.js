// Willowbank. East/north coordinates in metres, Y-up in Three.
// Freeze-up and thaw follow the solar terms. One cold night can ice the
// margins but does not seal up a deep pool in summer.
function basinIce(term,weather={},snow=0){
  const clamp=n=>Math.min(1,Math.max(0,n))
  const ramp=x=>{const u=clamp(x);return u*u*(3-2*u)}
  const cover=term>=12?ramp((term-17.7)/3.22):1-ramp((term-.18)/3.03)
  const mean=.62*(weather.low??-2)+.38*(weather.high??7)
  const frost=clamp((.5-mean)/12+.16*clamp(snow/42))
  return clamp(cover*(.89-.32*clamp(mean/15))+.13*frost)
}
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
  // Grade the long through roads on the same mesh used for drawing and tyre contact.
  // Leave the yards, banks and driveways intact. Blend the shoulders into the slopes.
  const cutFill=new Map()
  for(const r of roads){
    const p=r.points
    let len=0
    for(let i=1;i<p.length;i++)len+=hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])
    if(len<172||r.excludeHomes||roads.indexOf(r)===0||roads.indexOf(r)===3)continue
    const ridge=r.surface==='earth'&&len>290
    r.width=max(r.width,ridge?4.95:r.surface==='earth'?3.72:r.surface==='asphalt'?7.6:5.34)
    if(ridge)r.surface='concrete'
    if(len<240)continue
    const spline=new T.CatmullRomCurve3(p.map(([x,y])=>V(x,y,0)),false,'centripetal')
    const center=spline.getSpacedPoints(Math.ceil(len/2.65))
    const sample=center.map(v=>ground(v.x,-v.z))
    for(let k=0;k<5;k++)for(let t=1,old=sample.slice();t<sample.length-1;t++)sample[t]=(old[t-1]+old[t]*2+old[t+1])/4
    center.forEach(({x,z},t)=>{
      const y=-z,R=r.width*.5+6
      if(hypot(x,y)<110||abs(x)>1450||abs(y)>1450||sample[t]<level-base+2.2)return
      for(let j=locate(y-R);j<n&&axis[j]<=y+R;j++)
        for(let i=locate(x-R);i<n&&axis[i]<=x+R;i++){
          const d=hypot(axis[i]-x,axis[j]-y),key=i+j*n
          if(d>R||d>=(cutFill.get(key)?.d??1e3))continue
          const m=h[key]*.01
          if(m>level-base+1.4)cutFill.set(key,{d,h:m+clamp(sample[t]-m,-1.42,1.42)*(.84-.84*smooth(r.width*.46,R,d))})
        }
    })
  }
  for(const [k,v] of cutFill)h[k]=round(100*v.h)
  cutFill.clear()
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
  // A shared atlas keeps the contour banks visible even on a simplified
  // triangle. The relief modifies only light and soil colour. Never displace
  // the road surface, reservoir edge, foot contact, or the terrain itself.
  function bankAtlas(){
    const grain=new Float32Array(n*n),data=new Uint8ClampedArray(n*n*4)
    function sample(i,j){
      let k=Math.imul(i,26711791)^Math.imul(j,158211773)
      k=Math.imul(k^(k>>>15),1801430531)
      return (k^(k>>>13))/2147483648
    }
    function field(x,y){
      const i=floor(x),j=floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j)
      return mix(mix(sample(i,j),sample(i+1,j),u),mix(sample(i,j+1),sample(i+1,j+1),u),v)
    }
    // Break the flanks into small wind-cut lips and wandering washes. The
    // highest-frequency component remains larger than several survey cells.
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=axis[i],y=axis[j],k=i+j*n
      if(abs(x)>2560||abs(y)>2560)continue
      const warp=field(x*.013,y*.013),a=x+warp*22,b=y-12*warp
      const cut=abs(field(.017*a+.006*b,.009*b-.004*a))
      const arm=abs(field(.025*b-.016*a,.011*b+.023*a))
      const grit=field(.054*a,.046*b)
      grain[k]=1.92*smooth(0,.43,cut)+.81*smooth(0,.52,arm)+.32*grit-1.8
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=i+j*n,x=axis[i],y=axis[j]
      const l=max(i-1,0),r=min(n-1,i+1),b=max(0,j-1),t=min(n-1,j+1)
      const u=j*n+l,v=j*n+r,s=i+n*b,q=i+n*t
      const dx=1/(axis[r]-axis[l]),dy=1/(axis[t]-axis[b])
      let a=(z(v)-z(u))*dx,c=(z(q)-z(s))*dy
      const grade=sqrt(a*a+c*c),amount=smooth(102,265,max(abs(x),abs(y)))
      const strength=smooth(.035,.30,grade)*amount*(1-smooth(1390,2090,max(abs(x),abs(y))))
      // Project erosion across the fall line, so dark runnels tend downhill
      // instead of cutting the stepped fields with another set of stripes.
      const rx=(grain[v]-grain[u])*dx,ry=(grain[q]-grain[s])*dy
      const downhill=(rx*a+ry*c)/(.012+grade*grade)
      const age=grain[k]
      const ledge=1+strength*(.26+.22*age)
      a=a*ledge+(rx-.80*a*downhill)*strength*2.45
      c=c*ledge+(ry-.80*c*downhill)*strength*2.45
      const normal=1/sqrt(1+a*a+c*c)
      // Broad concavities gather shade, while exposed rims stay pale. Use
      // unequal sampling intervals at the transitions of the measured grid.
      let hollow=0
      if(i>5&&j>5&&i<n-6&&j<n-6&&amount>0){
        hollow=(z(k-5)-z(k))/(x-axis[i-5])+(z(k+5)-z(k))/(axis[i+5]-x)
              +(z(k-5*n)-z(k))/(y-axis[j-5])+(z(k+5*n)-z(k))/(axis[j+5]-y)
      }
      data[k*4]=127.5-127.5*a*normal;data[k*4+1]=127.5+127.5*c*normal
      data[k*4+2]=128+122*clamp(strength*(.52*age-.12)-amount*clamp(.63*hollow,-.19,.46),-.75,.45)
      data[k*4+3]=128+125*sample(i,j)
    }
    const texture=new T.DataTexture(new Uint8Array(data.buffer),n,n,T.RGBAFormat)
    texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
    texture.generateMipmaps=true;texture.needsUpdate=true
    return texture
  }
  if(map){
    const strata=bankAtlas()
    for(const mat of [material,bluff]){
      mat.customProgramCacheKey=()=>'banks-v20'
      mat.onBeforeCompile=s=>{
        s.uniforms.bankRelief={value:strata}
        s.fragmentShader='uniform sampler2D bankRelief;\n'+s.fragmentShader
          .replace('#include <color_fragment>',`
            #include <color_fragment>
            vec4 bankSample=texture2D(bankRelief,(vMapUv*${(n-1).toFixed(1)}+.5)/${n.toFixed(1)});
            vec2 bankSlope=bankSample.rg*2.-1.;
            vec2 bankUV=abs(vMapUv-.5);
            float bankZone=smoothstep(.055,.12,max(bankUV.x,bankUV.y));
            float bankLight=(bankSample.b-.502)*2.22;
            float bankCut=smoothstep(.056,.52,dot(bankSlope,bankSlope));
            float bankGrain=bankSample.a-.5;
            diffuseColor.rgb*=mix(vec3(1.),vec3(max(.26,1.+bankLight+bankGrain*(.18+.39*bankCut)))*
              mix(vec3(1.),vec3(1.13,.96,.84),bankCut),bankZone);
          `)
          .replace('#include <normal_fragment_begin>',`
            #include <normal_fragment_begin>
            vec3 bankN=vec3(bankSlope.x,sqrt(max(.001,1.-dot(bankSlope,bankSlope))),bankSlope.y);
            normal=normalize(mix(normal,mat3(viewMatrix)*bankN,bankZone));
          `)
      }
    }
  }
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
  // Reserve the surveyed triangles under overlays before reducing the remote
  // mesh. Grid edges, roads, shores, house pads and field beds stay registered.
  function keepSurvey(){
    const mask=new Uint8Array(n*n)
    function box(x,y,u,v){
      const a=locate(x),b=locate(u)+1,end=locate(v)
      for(let j=locate(y);j<=end;j++)mask.fill(1,j*n+a,j*n+b)
    }
    function line(p,r){
      for(let i=1;i<p.length;i++){
        const [a,b]=p[i-1],[x,y]=p[i],k=max(1,Math.ceil(hypot(x-a,y-b)/6))
        for(let j=0;j<=k;j++){
          const u=mix(a,x,j/k),v=mix(b,y,j/k)
          box(u-r,v-r,u+r,v+r)
        }
      }
    }
    for(const r of roads)line(r.points,r.width*.5+3.5)
    line([...river,river[0]],9)
    for(const {x,y,w,d} of region.yardAnchors){
      const r=hypot(w,d)*.5+14
      box(x-r,y-r,x+r,y+r)
    }
    for(const [,,p] of region.parcels){
      const x=p.map(q=>q[0]),y=p.map(q=>q[1])
      box(min(...x)-1,min(...y)-1,max(...x)+1,max(...y)+1)
    }
    return mask
  }
  let reserved=keepSurvey()
  // Coarser interiors retain every sample next to a full-detail cell. The
  // protected cells are determined once, never rebuilt in a moving camera.
  const mobile=typeof navigator!=='undefined'&&(navigator.maxTouchPoints>0||/Android|iPhone|iPad/i.test(navigator.userAgent))
  const trike=mobile?world.getObjectByName('Trike'):null,lodCache=new Map(),fineCache=new Map()
  let focusX=0,focusY=0,lodTier=0
  function tileLevels(w,h,full,x0,y0){
    const key=w*100+h
    let protectedTile=false
    for(let j=0;j<h-1&&!protectedTile;j++){
      const offset=x0+(y0+j)*n
      protectedTile=reserved.subarray(offset,offset+w-1).includes(1)
    }
    if(!protectedTile&&lodCache.has(key))return lodCache.get(key)
    if(!fineCache.has(key))fineCache.set(key,new T.BufferAttribute(full,1))
    const data=[],ranges=[[0,full.length]]
    const cuts=(length,stride)=>{
      const steps=max(1,round(length/stride))
      return Array.from({length:steps+1},(_,k)=>round(k*length/steps))
    }
    for(const stride of [2,4,8]){
      const start=data.length,X=cuts(w-1,stride),Y=cuts(h-1,stride)
      const lock=new Uint8Array(X.length*Y.length)
      if(protectedTile)for(let j=1;j<Y.length;j++)for(let i=1;i<X.length;i++){
        for(let y=Y[j-1];y<Y[j];y++){
          const offset=x0+(y0+y)*n
          for(let x=X[i-1];x<X[i];x++)if(reserved[offset+x])lock[i+j*X.length]=1
        }
      }
      for(let j=1;j<Y.length;j++)for(let i=1;i<X.length;i++){
        const x=X[i-1],y=Y[j-1],u=X[i],v=Y[j]
        const A=y*w+x,B=y*w+u,C=v*w+u,D=v*w+x
        const k=i+j*X.length
        if(lock[k]){
          for(let b=y;b<v;b++)for(let a=x;a<u;a++){
            const q=a+b*w
            data.push(q,q+1,q+w+1,q,q+w+1,q+w)
          }
          continue
        }
        const top=y===0||lock[k-X.length],bottom=v===h-1||lock[k+X.length]
        const left=x===0||lock[k-1],right=u===w-1||lock[k+1]
        if(!left&&!top&&!right&&!bottom)data.push(A,B,C,A,C,D)
        else {
          const middle=floor((x+u)/2)+floor((y+v)/2)*w
          const edge=(a,b,d)=>{for(let k=a;k!==b;k+=d)data.push(middle,k,k+d)}
          edge(A,B,top?1:B-A);edge(B,C,right?w:C-B)
          edge(C,D,bottom?-1:D-C);edge(D,A,left?-w:A-D)
        }
      }
      if(data.length-start>=ranges[ranges.length-1][1]){
        data.length=start;ranges.push(ranges[ranges.length-1])
      }else ranges.push([start,data.length-start])
    }
    const levels={fine:fineCache.get(key),index:new T.BufferAttribute(new Uint16Array(data),1),ranges}
    if(!protectedTile)lodCache.set(key,levels)
    return levels
  }
  function surveyTile(tile,x0,y0,x1,y1,w,h,full,i,j){
    const {index,fine,ranges}=tileLevels(w,h,full,i,j)
    const spacing=max((x1-x0)/(w-1),(y1-y0)/(h-1))
    const dist=(x,y)=>max(0,x0-x,x-x1,y0-y,y-y1)
    const g=tile.geometry
    g.setIndex(fine);g.setDrawRange(0,full.length)
    let last=0
    tile.onBeforeRender=(renderer,scene,camera)=>{
      const p=camera.position
      const range=max(dist(p.x,-p.z),p.y-330)
      const nearby=dist(focusX,focusY)<78||(trike&&dist(trike.position.x,-trike.position.z)<36)
      const radius=lodTier===2?.475:lodTier===1?.79:mobile?1:1.54
      const level=nearby?0:range>(890+59*spacing)*radius?3:range>(310+29*spacing)*radius?2:range>(118+13*spacing)*radius?1:0
      if(level!==last){
        const draw=ranges[level]
        g.setIndex(draw===ranges[0]?fine:index);g.setDrawRange(draw[0],draw[1]);last=level
      }
    }
  }
  for(let y0=0;y0<n-1;y0+=82)for(let x0=0;x0<n-1;x0+=82){
    const a=min(n-1,x0+82),b=min(n-1,y0+82),w=a-x0+1,count=w*(b-y0+1)
    const p=new Float32Array(count*3),u=new Uint16Array(count*2),j0=new Int16Array(count*3)
    const idx=new Uint16Array((a-x0)*(b-y0)*6)
    for(let j=y0,t=0,l=0;j<=b;j++)for(let i=x0;i<=a;i++,t++){
      const k=i+j*n,ix=max(0,i-1),ax=min(n-1,i+1),iy=max(0,j-1),ay=min(n-1,j+1)
      const xx=(z(ax+j*n)-z(ix+j*n))/(axis[ax]-axis[ix]),yy=(z(i+ay*n)-z(i+iy*n))/(axis[ay]-axis[iy]),norm=1/sqrt(1+xx*xx+yy*yy)
      p[3*t]=axis[i];p[3*t+1]=z(k);p[3*t+2]=-axis[j]
      // Keep positions lossless. Half-size UVs deviate by <.01 atlas cell.
      u[2*t]=round(65535*i/(n-1));u[2*t+1]=round(65535*j/(n-1))
      j0[3*t]=round(-32767*xx*norm);j0[3*t+1]=round(32767*norm);j0[3*t+2]=round(32767*yy*norm)
      if(i<a&&j<b){idx[l++]=t;idx[l++]=t+1;idx[l++]=t+w+1;idx[l++]=t;idx[l++]=t+w+1;idx[l++]=t+w}
    }
    const g=new T.BufferGeometry()
    for(const [key,value,size] of [['position',p,3],['uv',u,2],['normal',j0,3]])g.setAttribute(key,new T.BufferAttribute(value,size,key!=='position'))
    g.computeBoundingSphere()
    // Bare loess darkens below a cut bank, the cut face is warmer than the tilled bench.
    // Use the graded normals shared with the collision surface, including across tile seams.
    const localBench=axis[x0]<370&&axis[a]>-345&&axis[y0]<435&&axis[b]>-310
    if(localBench){
      const tint=new Uint8Array(count*3)
      for(let i=0;i<count;i++){
        const k=3*i,x=p[k],y=-p[k+2],slope=1-j0[k+1]/32767
        const strength=smooth(.017,.204,slope)*smooth(340,212,hypot(x-15,y-31))
        const light=clamp(.62+(-.52*j0[k]+.41*j0[k+2])/32767,.1,1.07)
        const shade=.83*light+.15+.035*sin(.7*x+1.17*y)
        const churn=smooth(-91,-89,x)*smooth(-48,-50,x)*smooth(-6,-4,y)*smooth(17,15,y)
        const contact=255*apronShade(x,y)*(1-.15*churn)
        tint[k]=contact*clamp(mix(1,shade*.99,strength))
        tint[k+1]=contact*clamp(mix(1-.18*churn,shade*.84,strength))
        tint[k+2]=contact*clamp(mix(1-.25*churn,shade*.67,strength))
      }
      g.setAttribute('color',new T.BufferAttribute(tint,3,true))
    }
    const tile=new T.Mesh(g,localBench?bluff:material);tile.name='LoessTile_'+x0+'_'+y0;tile.receiveShadow=true;world.add(tile)
    surveyTile(tile,axis[x0],axis[y0],axis[a],axis[b],w,b-y0+1,idx,x0,y0)
  }
  reserved=null
  // Outside the measured landscape, an unplayable backdrop follows the exact
  // perimeter samples. Each successive ring uses fewer vertices per metre.
  // It is independent of the survey, collisions, drainage and travel bounds.
  if(map){
    const edge=axis[n-1],p=[],indices=[]
    function ridge(a,b){
      const x=floor(a),y=floor(b),s=smooth(0,1,a-x),t=smooth(0,1,b-y)
      const hash=(u,v)=>{const h=sin(73.19*u+81.31*v)*39141.63;return h-floor(h)}
      return 1-abs(2*mix(mix(hash(x,y),hash(x+1,y),s),mix(hash(x,y+1),hash(x+1,y+1),s),t)-1)
    }
    for(let side=0;side<4;side++){
      let prev=null
      for(let d=0;d<58000;d=d===0?95:d*1.093+94){
        const radius=edge+d,N=d===0?n-1:max(68,round(2*radius/(142+d*.042))),row=[]
        for(let i=0;i<=N;i++){
          const coord=d===0?axis[i]:radius*(2*i/N-1)
          const x=[coord,radius,-coord,-radius][side],y=[-radius,coord,radius,-coord][side]
          const u=x*.00035,v=y*.00035,bend=sin(2.3*v+.83*u)*.47
          const broad=ridge(u+bend,v+.34*sin(u*3)),fine=ridge(3.42*u-1.58*v,1.71*u+3.06*v)
          const fold=.59*broad+.32*fine+.09*ridge(9.4*u,8.8*v)
          const start=ground(x,y),rise=smooth(0,1100,d),hills=-38+(425+min(1750,.086*d))*fold
          const h=mix(start,hills,rise)+smooth(0,620,d)*(fine-.5)*114
          row.push(p.length/3);p.push(x,h,-y)
        }
        if(prev){
          // Stitch irregular survey edges to the first coarser ribbon.
          let a=0,b=0
          while(a<prev.length-1||b<N){
            const end=prev.length-1
            const next=end===n-1?(axis[a+1]/edge+1)*.5:(a+1)/end
            if(b<N&&(a===end||(b+1)/N<=next)){
              indices.push(prev[a],row[b],row[b+1]);b++
            }else{indices.push(prev[a],row[b],prev[a+1]);a++}
          }
        }
        prev=row
      }
    }
    const geometry=new T.BufferGeometry()
    attr(geometry,'position',p,3)
    geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere()
    const hills=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0x989060,roughness:.97}))
    hills.name='LoessTile_Horizon';world.add(hills)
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
    const line=c.getSpacedPoints(max(4,Math.ceil(c.getLength()/(r.width>3?2.65:2.4)))).map(v=>[v.x,-v.z])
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
          if(gap>40||gap<.04)continue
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
            if(!settlements.free(xx,yy,Math.min(.91,p.apron==="open"?.65:p.apron==="gap"?.8:p.fwidth*.67))||water(xx,yy)!=null||abs(h-z)>.48||abs(xx)<16.1&&abs(yy)<13.8)continue candidate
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
  liquid.customProgramCacheKey=()=> 'meadow_Gully_Water_8';
  liquid.onBeforeCompile=s=>{
    Object.assign(s.uniforms,values);
    s.vertexShader='varying vec4 vFlow; attribute float basinDepth,openLead;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vFlow=vec4(uv,basinDepth,openLead);`);
    s.fragmentShader=uniforms+'varying vec4 vFlow;\n'+noise+s.fragmentShader.replace(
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
      // Shallow coves retain a shelf of ice as the darker channel opens.
      // Cracks are stationary in world space, independent of wave speed.
      float ice=0.;
      if(farmWeather.w>.005){
        float margin=1.-smoothstep(.14,2.96,vFlow.z+.125*streamFX.y);
        float cell=fieldNoise(p*.32);
        float fleck=fieldNoise(p*3.71);
        float shelf=.21+.87*farmWeather.w+.24*margin+.32*(cell-.5)+.088*(fleck-.5);
        // A rough stationary lip between the moving current and the ice.
        float lead=vFlow.w+3.4*(cell-.5)+1.14*(fleck-.5);
        shelf=min(shelf,.798-.082*lead);
        ice=smoothstep(.77,.824,shelf);
        float line=abs(.49-fieldNoise(p*1.83+.6*cell));
        float crack=(1.-smoothstep(.008,.029,line))*(1.-farMix);
        vec3 glaze=mix(vec3(.207,.361,.415),vec3(.697,.792,.779),
          clamp(.46*cell+.27*fleck+.46*farmWeather.y+.17*margin+.16*crack,0.,1.));
        glaze*=1.-.41*crack;
        riverbed=mix(riverbed,glaze,ice);
        riverbed+=vec3(.139,.202,.195)*(1.-smoothstep(.007,.051,abs(shelf-.798)));
      }
      diffuseColor.rgb=riverbed;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.53+.25*farmWeather.y,ice);
    `).replace('#include <opaque_fragment>',`
      float fres=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.4);
      vec3 skyColor=vec3(.34,.49,.59)*streamFX.w*(.69+.28*swirl+.16*chop);
      outgoingLight=mix(outgoingLight,skyColor,(.092+.59*fres)*(1.-.82*ice));
      #include <opaque_fragment>`);
  };

  // The mesh occupies the measured basin. The terrain itself cuts the irregular water edge.
  const wPos=[],wUv=[],wIdx=[],wDepth=[],flows=[],poolVertices=new Map()
  function waterVertex(i,j){
    const k=i+j*n,existing=poolVertices.get(k)
    if(existing!==undefined)return existing
    const index=wDepth.length
    poolVertices.set(k,index)
    wPos.push(axis[i],high,-axis[j]);wUv.push(axis[i]*.63,axis[j]*.164)
    wDepth.push(high-z(k))
    return index
  }
  for(let j=locate(-530);j<locate(195);j++)for(let i=locate(-600);i<locate(402);i++){
    const x=axis[i],y=axis[j],k=i+j*n
    if(min(z(k),z(k+n),z(k+1),z(k+n+1))>high+.46)continue
    if(!nearPool((x+axis[i+1])/2,(y+axis[j+1])/2))continue
    poolCells.add(k)
    const a=waterVertex(i,j),b=waterVertex(i+1,j),c=waterVertex(i+1,j+1),d=waterVertex(i,j+1)
    wIdx.push(a,b,c,a,c,d)
  }
  const sheet=new T.BufferGeometry();attr(sheet,'position',wPos,3);attr(sheet,'uv',wUv,2);sheet.setIndex(wIdx);
  attr(sheet,'basinDepth',wDepth,1)
  // Shared nodes keep both banks of each lead continuous. Precompute the
  // current once, including the exact pools used by the swimming flocks.
  const lead=new T.BufferAttribute(new Float32Array(wDepth.length).fill(-6),1)
  sheet.setAttribute('openLead',lead)
  function openPool(x,y,r){
    const right=locate(x+r+6),top=locate(y+r+6),left=locate(x-r-6)
    let changed=false
    for(let j=locate(y-r-6);j<=top;j++)for(let i=left;i<=right;i++){
      const index=poolVertices.get(i+n*j)
      if(index===undefined)continue
      const depth=r-sqrt((axis[i]-x)**2+(axis[j]-y)**2)
      if(depth>lead.array[index]+.001){lead.array[index]=depth;changed=true}
    }
    return changed
  }
  function channel(path){
    for(let j=1;j<path.length;j++){
      const [x,y]=path[j-1],[u,v]=path[j],steps=Math.ceil(hypot(u-x,v-y)/3.5)
      for(let i=0;i<steps;i++)openPool(mix(x,u,i/steps),mix(y,v,i/steps),7.7+1.65*sin(j*3+i*.34))
    }
  }
  channel([[-554,-85],[-478,-97],[-415,-142],[-367,-153],[-302,-137],[-254,-177],[-212,-209],[-160,-240],[-101,-233],[-49,-263],[12,-310],[104,-357],[186,-399],[278,-471],[373,-498]])
  channel([[-415,-142],[-414,-81],[-388,-25],[-351,9],[-307,73],[-302,115],[-285,155]])
  for(const pool of region.schools||[])openPool(pool.x,pool.y,pool.r+3.75)
  const winterLead=lead.array.slice()
  let wakeX=Infinity,wakeY=Infinity,broken=false
  function raftLead(mode,x,y){
    // Disturbed water remains open behind the raft, even after docking.
    // Reuse the same vertex buffer and clear the trail at spring thaw.
    if(weather.value.w<.15){
      if(broken){lead.array.set(winterLead);lead.needsUpdate=true;broken=false}
      wakeX=wakeY=Infinity
    }else if(mode==='raft'&&(x-wakeX)**2+(y-wakeY)**2>1){
      wakeX=x;wakeY=y
      if(openPool(x,y,9.2)){lead.needsUpdate=true;broken=true}
    }
  }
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
      const p=x+r*sin(a),q=y+r*cos(a),w=(reed?.019:.032)*h;
      const i=vert(p-w*cos(a),q+w*sin(a),z-.038,hue,.39,1);
      vert(p+w*cos(a),q-w*sin(a),z-.038,hue,.56,1);
      const tip=d*(reed?1.12:1.52),kink=sin(x*25.2+18.6*y+a*7.24)
      if(x*x+y*y<300*300&&(j%3!==1||reed)){
        const bend=tip*(.24+.144*kink),u=p+bend*sin(a),v=q+bend*cos(a)
        vert(u-w*.65*cos(a),v+w*.65*sin(a),z+.72*hh,hue,.79,1,.37)
        vert(u+w*.62*cos(a),v-w*.62*sin(a),z+.70*hh,hue,.95,1,.41)
        vert(p+tip*sin(a),q+tip*cos(a),z+hh*(.88+.16*kink),hue,1.51,1,1)
        indices.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4)
      }else{
        vert(p+tip*sin(a),q+tip*cos(a),z+hh,hue,1.41,1,1);
        indices.push(i,i+1,i+2);
      }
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
  // Only submit grass around the moving camera. Immutable chunks share the
  // original vertex buffers and are copied into one draw when crossing a cell.
  const roadsideGrass=finish('HillsideGrass')
  const updateRoadside=(()=>{
    if(!roadsideGrass)return ()=>{}
    const g=roadsideGrass.geometry,ix=g.index,p=g.attributes.position,parts=new Map()
    for(let i=0;i<ix.count;i+=3){
      const j=ix.array[i],a=floor(p.getX(j)/28),b=floor(-p.getZ(j)/28),id=65536*a+b
      let chunk=parts.get(id)
      if(!chunk)parts.set(id,chunk={x:a*28+14,y:b*28+14,list:[]})
      chunk.list.push(ix.array[i],ix.array[i+1],ix.array[i+2])
    }
    for(const part of parts.values())part.list=new ix.array.constructor(part.list)
    ix.setUsage(T.DynamicDrawUsage)
    let lastX=-1e8,lastY=-1e8,lastRadius=-1
    return state=>{
      const r=state.mode==='map'?0:[155,99,61][lodTier]
      if(lastRadius===r&&hypot(focusX-lastX,focusY-lastY)<14)return
      lastRadius=r;lastX=focusX;lastY=focusY
      let count=0
      if(r)for(const part of parts.values()){
        if((part.x-focusX)**2+(part.y-focusY)**2>(r+24)**2)continue
        ix.array.set(part.list,count);count+=part.list.length
      }
      g.setDrawRange(0,count);roadsideGrass.visible=count>0
      if(count){ix.clearUpdateRanges?.();ix.addUpdateRange?.(0,count);ix.needsUpdate=true}
    }
  })()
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
    focusX=state.x||0;focusY=state.y||0;lodTier=state.tier||0;updateRoadside(state)
    const {w={},cal={},pond=0,snow=0,hour=12}=state;
    const rain=/雪/.test(w.type||'')?0:clamp(sqrt((w.mm||0)/20));
    const k=cal.term??({春:0,夏:6,秋:12,冬:18}[cal.season]||0);
    const t=(k%6+(cal.offset||0)/(cal.length||15))/6;
    weather.value.set(rain,clamp(sqrt(snow/55)),w.frost?1:0,basinIce(k-k%6+t*6,w,snow));
    raftLead(state.mode,focusX,focusY)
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
  return {region,gatePaths,ground,walkable,drivable,water,paths,spots,tick,river:[...river,river[0]],lane,lakeside,iceCover:()=>weather.value.w}
}
