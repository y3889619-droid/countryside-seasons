// East, up, south. Solar noon is near 13:00 in the simulation.
function meadowSunDirection(hour,term){
  const rad=Math.PI/180,lat=36*rad
  const dec=21.8*rad*Math.cos((term-9)*Math.PI/12),angle=(hour-13)*15*rad
  const east=-Math.cos(dec)*Math.sin(angle),mid=Math.cos(dec)*Math.cos(angle)
  return [east,Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*mid,
    Math.sin(lat)*mid-Math.cos(lat)*Math.sin(dec)]
}
// The landscape is Y-up in glTF. Its ground is (Blender x, -Blender y).
// No texture requests, extra shadow passes, or per-frame traversal of the farm.
function createAtmosphere(THREE,scene,world,camera,renderer,sun,sky,back,fill,dome,haze,groundHeight,scannedSurface){
  const clamp=x=>Math.min(1,Math.max(0,x))
  const C=x=>new THREE.Color(x), U=value=>({value}), V=THREE.Vector3
  // Single source for shelter of both falling particles and ground accumulation.
  // East-west edges, south-north edges, then clear height under the eaves.
  const shelterRoofs=[
    [-3.69,9.89,-.965,3.035,3.25], [9.35,14.13,-1.66,9.08,3.12],
    [-9.64,-4.11,-4.31,1.10,2.54], [-10.36,-7.74,1.05,6.68,3.02],
    [-7.51,4.11,7.05,11.75,3.52], [3.98,9.28,7.95,11.63,3.14]
  ]
  const underRoof=(x,y,z)=>x<14.14&&x>-10.37&&y> -4.32&&y<11.76&&
    shelterRoofs.some(([a,b,c,d,h])=>x>a&&x<b&&y>c&&y<d&&z<h)
  const roofTest=shelterRoofs.map(([a,b,c,d,h])=>[
    'xz.x>'+a.toFixed(3),'xz.x<'+b.toFixed(3),'xz.y>'+(-d).toFixed(3),
    'xz.y<'+(-c).toFixed(3),'xjPt.y<'+h.toFixed(3)
  ].join('&&')).join(')||(')
  const oldDome=dome.material, oldFog=scene.fog, oldHaze=haze.clone()
  const lights=[sun,sky,back,fill].map(o=>[o,o.color.clone(),o.intensity]), ground=sky.groundColor.clone()
  const fog=new THREE.FogExp2(haze,.0018)
  scene.fog=fog
  const season=U(new THREE.Vector4()), wet=U(new THREE.Vector4()), wind=U(new THREE.Vector4())
  const squallInfo=U(new THREE.Vector2())
  const waterFX=U(new THREE.Vector4()),strike=U(new V()),skyTone=U(haze)
  const swaps=[],plants=[],clones=new Map(),program='meadow-valley-weather-v7'
  const airFX=U(new THREE.Vector4()), flowFX=U(new THREE.Vector4())
  // In the distant merged groves, vertex Y is an elevation, not tree height.
  // Normalize against the exported ground grid once so trunks stay anchored.
  const meshDEM=world.getObjectByName('Loess')?.geometry,baseMesh=meshDEM?.attributes.position
  const width=baseMesh?Math.sqrt(baseMesh.count):0
  const axis=Number.isInteger(width)&&width>1?Array.from({length:width},(_,i)=>baseMesh.getX(i)):null
  function terrain(x,z){
    if(groundHeight){
      const b=meshDEM?.boundingBox
      if(b){x=Math.max(b.min.x,Math.min(b.max.x,x));z=Math.max(b.min.z,Math.min(b.max.z,z))}
      return groundHeight(x,-z)
    }
    if(!axis)return 0
    x=Math.max(axis[0],Math.min(axis[width-1],x));z=Math.max(-axis[width-1],Math.min(-axis[0],z))
    function index(t){let i=0,j=width-1;while(i+1<j){const k=(i+j)>>1;if(axis[k]>t)j=k;else i=k}return i}
    const i=index(x),j=index(-z),u=clamp((x-axis[i])/(axis[i+1]-axis[i])),v=clamp((-z-axis[j])/(axis[j+1]-axis[j]))
    const k=i+j*width
    return baseMesh.getY(k)*(1-Math.max(u,v))+baseMesh.getY(k+width+1)*Math.min(u,v)+
      (u>v?baseMesh.getY(k+1)*(u-v):baseMesh.getY(k+width)*(v-u))
  }
  // An analysis grid in real metres. Surface flow and cold air pool in
  // gullies. Relief, snow and moisture must not follow the player's position.
  function drainage(){
    if(meshDEM&&!meshDEM.boundingBox)meshDEM.computeBoundingBox()
    const bounds=meshDEM?.boundingBox,n=256,m=n*n,edge=n-1
    const x0=bounds?.min.x??-3000,z0=bounds?.min.z??-3000
    const spanX=(bounds?.max.x??3000)-x0,spanZ=(bounds?.max.z??3000)-z0
    const dx=spanX/edge,dz=spanZ/edge,cell=Math.sqrt(dx*dz)
    const y=new Float32Array(m),runoff=new Float32Array(m).fill(1)
    const rgba=new Uint8Array(m*4)
    let low=Infinity,high=-Infinity
    for(let b=0,i=0;b<n;b++)for(let a=0;a<n;a++,i++){
      y[i]=terrain(x0+a*dx,z0+b*dz)||0
      low=Math.min(low,y[i]);high=Math.max(high,y[i])
    }
    const order=Uint32Array.from({length:m},(_,i)=>i).sort((a,b)=>y[b]-y[a])
    // D8 downhill routing at DEM scale, no artificial tributaries or water
    // geometry. Preserve endorheic pockets as places that may hold water.
    const offsets=[-1,1,-n,n,n-1,n+1,-n-1,-n+1]
    for(const i of order){
      const a=i%n
      if(!a||a===edge||i<n||i>=m-n)continue
      let out=i,best=0
      for(let k=0;k<8;k++){
        const j=i+offsets[k],g=(y[i]-y[j])*(k>3?.7071:1)
        if(g>best){best=g;out=j}
      }
      if(i!==out)runoff[out]+=runoff[i]
    }
    const radius=Math.min(19,Math.max(4,Math.round(260/cell)))
    for(let b=0,i=0;b<n;b++)for(let a=0;a<n;a++,i++){
      let bowl=0,shade=0
      for(const r of [2,radius]){
        const l=i-Math.min(r,a),h=i+Math.min(r,edge-a)
        const t=-n*Math.min(b,r),f=n*Math.min(edge-b,r)
        const rim=(y[l]+y[h]+y[i+t]+y[i+f]+y[l+t]+y[l+f]+y[h+t]+y[h+f])*.125
        bowl+=(rim-y[i])/(cell*r)
        shade+=(y[h+f]-y[l+t])/(cell*r)
      }
      rgba[4*i]=255*clamp(.5+1.59*bowl)
      rgba[4*i+1]=255*clamp(Math.log2(runoff[i])/8.2)
      rgba[4*i+2]=255*clamp((y[i]-low)/Math.max(1,high-low))
      rgba[4*i+3]=255*clamp(.5+.235*shade)
    }
    const map=new THREE.DataTexture(rgba,n,n,THREE.RGBAFormat)
    map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter
    map.generateMipmaps=true;map.needsUpdate=true
    return {map,uv:new THREE.Vector4(x0-dx*.5,z0-dz*.5,1/(dx*n),1/(dz*n)),x0,z0,dx,dz,y,n}
  }
  const atlas=drainage(), hydro=U(atlas.map), hydroUV=U(atlas.uv)
  // An 8 m seamless surface patch. R: sand, G: clods, B: lit pebbles,
  // A: short grass. Mipmaps average the centimetre-scale marks before
  // sampling, including at the grazing angles of the walking camera.
  function earthPatch(){
    const n=512,mask=n-1,data=new Uint8ClampedArray(n*n*4)
    let seed=710357
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const at=(x,y)=>4*((y&mask)*n+(x&mask))
    for(let i=0;i<data.length;i+=4){
      data[i]=255*rand();data[i+1]=128;data[i+2]=128
    }
    // Periodic value noise, with a different octave for each lump size.
    for(const [step,weight] of [[64,75],[21,79],[7,95],[3,75]]){
      const count=Math.round(n/step),v=Float32Array.from({length:count*count},()=>weight*(rand()-.5))
      for(let y=0;y<n;y++){
        const j=y*count/n,b=j|0,c=b*count,d=(b+1)%count*count,t=j-b
        for(let x=0;x<n;x++){
          const i=x*count/n,a=i|0,f=(a+1)%count,u=i-a
          data[at(x,y)+1]+=(1-t)*((1-u)*v[c+a]+u*v[c+f])+t*((1-u)*v[d+a]+u*v[d+f])
        }
      }
    }
    for(let i=0;i<2700;i++){
      const x=rand()*n|0,y=rand()*n|0,r=1.1+2.9*rand()**3,k=.9+rand()*.7,shade=61*rand()-32
      for(let v=-4;v<=4;v++)for(let u=-4;u<=4;u++){
        const q=(u*u+k*v*v)/(r*r)
        if(q<1)data[at(x+u,y+v)+2]=128+shade+(u-v)*93/r-41*q
        else if(q<1.8&&v>u)data[at(x+u,y+v)+2]=64
      }
    }
    for(let i=0;i<570;i++){
      const x=rand()*n,y=rand()*n
      for(let b=0;b<5;b++){
        const a=rand()*6.283,dx=Math.cos(a),dy=Math.sin(a),h=3+rand()*7
        for(let j=0;j<h;j++){
          const k=at(x+dx*j+n,y+dy*j+n)
          data[k+3]=150+105*j/h
          if(j<h*.64)data[at(x+dx*j+n+1,y+dy*j+n)+3]=152
        }
      }
    }
    const tex=new THREE.DataTexture(new Uint8Array(data.buffer),n,n,THREE.RGBAFormat)
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping
    tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter
    tex.generateMipmaps=true;tex.anisotropy=2;tex.needsUpdate=true
    return tex
  }
  const crowns=makeCrownShade(THREE)
  const earth=U(earthPatch()),economy=U(0),blockMap=U(null),blockCenter=U(new THREE.Vector2())
  // Stable buckets allow gradual leaf fall without discarding fragments or
  // casting a leafy shadow through winter. Preserve the original shared data.
  function leafIndex(o,name){
    const src=o.geometry,c=src.attributes.color,p=src.attributes.position
    if(!c||!p)return
    const geo=new THREE.BufferGeometry(), idx=src.index?.array, buckets=Array.from({length:18},()=>[])
    const apple=/苹果/.test(name), small=/花|草/.test(name)
    const greenApples=[[89,101,43],[109,127,51],[127,146,56],[158,167,68],[178,183,78],[194,194,104],[209,184,81]]
    for(let i=0,N=idx?idx.length:p.count;i<N;i+=3){
      const j=idx?idx[i]:i,r=c.getX(j),g=c.getY(j),b=c.getZ(j)
      let bucket=0
      const fruit=apple&&(r>g*3.4||greenApples.some(v=>Math.abs(255*Math.pow(r,1/2.2)-v[0])<1.2&&Math.abs(255*Math.pow(g,1/2.2)-v[1])<1.2&&Math.abs(255*Math.pow(b,1/2.2)-v[2])<1.2))
      if(fruit)bucket=17
      else if(small||g>r*.65&&b<g*.68){
        const a=Math.floor(p.getX(j)*2.6),d=Math.floor(p.getZ(j)*2.6),h=Math.floor(p.getY(j)*2.6)
        bucket=1+((a*1973^d*3299^h*5279)&15)
      }
      buckets[bucket].push(j,idx?idx[i+1]:i+1,idx?idx[i+2]:i+2)
    }
    const arr=new (p.count>65535?Uint32Array:Uint16Array)(idx?idx.length:p.count), counts=[]
    let k=0
    for(const list of buckets){arr.set(list,k);k+=list.length;counts.push(k)}
    geo.setIndex(new THREE.BufferAttribute(arr,1))
    for(const key in src.attributes)geo.setAttribute(key,src.attributes[key])
    const flex=new Uint8Array(p.count*2),merged=/疏林|公路两旁|碎草/.test(name)
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i)
      const h=Math.max(0,p.getY(i)-(merged?terrain(x,z):0))
      const level=clamp(h/(small?.55:apple?4.4:7.4))
      const radius=merged?.73:clamp(Math.hypot(x,z)/(apple?1.67:.92))
      // Twigs near the tips bend more than the thick central trunk.
      flex[i*2]=Math.round(255*level)
      flex[i*2+1]=Math.round(255*clamp(level*(.09+.67*radius*radius)+.27*level**3))
    }
    geo.setAttribute('xjFlex',new THREE.BufferAttribute(flex,2,true))
    geo.boundingBox=src.boundingBox;geo.boundingSphere=src.boundingSphere
    o.geometry=geo;plants.push({o,src,geo,counts,merged})
  }
  function weathered(src,kind){
    if(!src?.isMeshStandardMaterial&&!src?.isMeshLambertMaterial&&!src?.isMeshPhongMaterial)return src
    const key=src.uuid+'-'+kind
    if(clones.has(key))return clones.get(key)
    const mat=src.clone()
    if(src.defines?.LANE_SECTION)mat.defines={...mat.defines,LANE_SECTION:1}
    const tree=kind===2||kind===3
    mat.customProgramCacheKey=()=>program+'-surface-'+kind+'-'+src.customProgramCacheKey()
    mat.onBeforeCompile=(s,r)=>{
      src.onBeforeCompile(s,r)
      Object.assign(s.uniforms,{xjSeason:season,xjWet:wet,xjWind:wind,xjSquall:squallInfo,xjFX:waterFX,xjTone:skyTone,xjAir:airFX,xjFlow:flowFX,xjHydro:hydro,xjHydroUV:hydroUV})
      const vars='const float xjKind='+kind+'.0;uniform vec2 xjSquall; uniform vec4 xjSeason, xjWet, xjWind, xjFX; uniform vec3 xjTone; uniform vec4 xjAir,xjFlow,xjHydroUV;uniform sampler2D xjHydro; varying vec4 xjPt;\n'
      const section=src.defines?.LANE_SECTION
      s.vertexShader=(section?'attribute vec4 section; varying vec4 vSection;\n':'')+(tree?'attribute vec2 xjFlex;\n':'')+vars+s.vertexShader.replace('#include <project_vertex>',[
        '{',
        'vec3 site=(modelMatrix*vec4(transformed,1.)).xyz;',
        ...(tree?[
          'float sway=.63*sin(dot(site.xz,vec2(.53,.32))+xjWind.x)+.27*sin(2.41*xjWind.x+site.y*1.77+site.x*1.09);',
          'float snowLoad=xjFX.w*xjFlex.y;',
          'float stiffness=(xjKind==3.?.26:1.);',
          'transformed.xz+=xjWind.yz*(sway+.18)*xjFlex.x*xjFlex.x*stiffness*(.255-.108*xjFX.w);',
          'transformed.xz+=vec2(.53,.18)*snowLoad*stiffness;',
          'transformed.y-=snowLoad*(xjKind==3.?.18:.74);',
          'site=(modelMatrix*vec4(transformed,1.)).xyz;'
        ]:[]),
        '#ifdef USE_INSTANCING',
        'site=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;',
        '#endif',
        ...(section?['vSection=section;']:[]),
        'xjPt=vec4(site,inverseTransformDirection(transformedNormal,viewMatrix).y);',
        '}',
        '#include <project_vertex>'
      ].join('\n'))
      s.uniforms.xjEconomy=economy;s.uniforms.xjBlock=blockMap;s.uniforms.crownShade=crowns.map;s.uniforms.xjTarget=blockCenter;s.uniforms.xjBeam=U(beam);s.uniforms.xjEarth=earth; s.uniforms.xjScans=U(scannedSurface)
      const surfaceFX=[
        'uniform sampler2D xjEarth,xjBlock,crownShade;uniform float xjEconomy;uniform vec2 xjTarget;uniform vec3 xjBeam;uniform highp sampler2DArray xjScans;',
        'float xjHash(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.143,.113,.103));a+=dot(a,a.yzx+31.41);return fract((a.x+a.z)*a.y);}',
        'float xjNoise(vec2 p){vec2 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);',
        'return mix(mix(xjHash(i),xjHash(i+vec2(1,0)),t.x),mix(xjHash(i+vec2(0,1)),xjHash(i+1.),t.x),t.y);}',
        'float xjRing(vec2 p,float time){',
        'vec2 grid=floor(p),c=.24+.52*vec2(xjHash(grid),xjHash(grid+3.51));',
        'float t=fract(time+xjHash(grid+.71)),r=length(fract(p)-c);',
        'float band=r-.225*t-.014;',
        'return (1.-smoothstep(.004,.021,abs(band))+.41*(1.-smoothstep(.003,.015,abs(band+.049))))*(1.-t);}'
      ].join('\n')+'\n'
      s.fragmentShader=(section?'varying vec4 vSection;\n':'')+vars+surfaceFX+s.fragmentShader.replace('#include <alphamap_fragment>',`
        #include <alphamap_fragment>
        // The same hydrologic footprint is evaluated in walking, vehicle,
        // bird's-eye and itinerary cameras, at any zoom. Fine rings fade
        // with pixel size; slopes and drainage remain visible from afar.
        vec3 scanNormal=vec3(0.); float scanRough=1.,scanWeight=0.;
        float xjSurfaceWater=0.,xjSurfacePools=0.,xjSurfaceWave=0.;
        {
        vec3 pigment=diffuseColor.rgb;
        vec2 xz=xjPt.xz;
        bool xjLand=xjKind==1.||xjKind==6.;
        bool xjTree=xjKind==2.||xjKind==3.;
        bool xjPaved=xjKind==5.;
        bool xjFlat=xjLand||xjKind==4.||xjPaved;
        float xjRange=length(cameraPosition-xjPt.xyz);
        float xjPixel=length(fwidth(xz));
        float xjFine=1.-smoothstep(.082,1.6,xjPixel);
        vec4 relief=texture2D(xjHydro,(xz-xjHydroUV.xy)*xjHydroUV.zw);
        float gully=smoothstep(.44,.86,relief.r);
        float flow=smoothstep(.19,.92,relief.g);
        float catchment=clamp(gully*.45+flow*.67,0.,1.);
        // Frozen atlas texels at a clamped UV must never stretch into sky-
        // length stripes. Beyond the water survey use unbounded world noise.
        float outer=smoothstep(2640.,7170.,length(xz)+min(810.,xjPt.y*2.));
        if(xjLand&&outer>.001){
          float crag=xjNoise(xz*.00071+3.71);
          float tract=xjNoise(xz*.00272+crag*1.7);
          float sod=xjNoise(xz*.0073+tract*.52);
          float wave=.47*crag+.29*tract+.14*sod+.1*smoothstep(-85.,348.,xjPt.y);
          float band=.5+.5*sin(xjPt.y*.26+3.5*tract+1.86*sod);
          vec3 foothill=mix(vec3(.154,.143,.079),vec3(.461,.362,.203),smoothstep(.19,.87,wave));
          float shoulder=smoothstep(.91,.99,xjPt.w);
          foothill*=(.84+.109*band+.19*sod)*(.93+.08*shoulder);
          pigment=mix(pigment,foothill,outer);
          relief=mix(relief,vec4(wave,tract,.52,.55),outer);
          catchment=mix(catchment,.74*wave,outer);
        }
        float upness=smoothstep(.32,.93,xjPt.w);
        float bright=dot(pigment,vec3(.27,.63,.1));
        if(xjTree){
          if(pigment.g>.64*pigment.r && pigment.b<.69*pigment.g){
            vec3 leaf=xjSeason.x*vec3(.69,1.29,.23)+xjSeason.y*vec3(.39,1.13,.235)+xjSeason.z*vec3(2.63,1.20,.134)+xjSeason.w*vec3(1.21,.83,.48);
            pigment=mix(pigment,leaf*(.009+bright),.78);
          }
        } else if(xjKind==1.){
          float d=smoothstep(18.,36.,length(xz));
          float plants=smoothstep(-.029,.032,pigment.g-.8*pigment.r);
          vec3 tints=xjSeason.x*vec3(.95,1.035,.895)+xjSeason.y*vec3(.64,1.085,.67)+xjSeason.z*vec3(1.28,.91,.68)+xjSeason.w*vec3(1.06,.83,.78);
          plants=max(plants,xjSeason.y*smoothstep(-.15,.025,pigment.g-.73*pigment.r)*upness*.83);
          pigment*=mix(vec3(1.),tints,d*(.24+.76*plants));
          pigment=mix(pigment,vec3(.134,.105,.074)*(.46+2.*bright),.59*d*xjSeason.w);
        }
        float openAir=1.;
        if((${roofTest}))openAir=0.;
        float landing=openAir*upness;
        float cloudBand=.5+.31*sin(xjSquall.x+.012*xz.x+.0068*xz.y-xjSquall.y*.16)
          +.19*cos(xjSquall.x*4.8+xjSquall.y*.27+xz.y*.019);
        float rainCell=mix(1.,.43+.96*cloudBand,smoothstep(.0,.43,xjAir.z));
        float water=min(1.,xjWet.y*rainCell)*openAir*(.24+.76*upness);
        if(xjLand)water*=.65+.55*catchment;
        float puddle=0.,wave=0.;
        float grain=xjNoise(xz*.035+3.26);
        float broad=xjNoise(.0048*xz);
        if(xjLand||xjPaved){
          // World coordinates keep the ground fixed across tile and road seams.
          vec4 earth=texture2D(xjEarth,xz*.125);
          vec4 patchSoil=texture2D(xjEarth,mat2(.8,.6,-.6,.8)*xz*.0311);
          float dust=patchSoil.g-.5;
          float fineEarth=.42*(earth.r-.5)+.63*(earth.g-.5)+.33*(patchSoil.r-.5);
          float gravel=earth.b-.5;
          float exposed=1.-smoothstep(.12,.83,xjWet.x);
          float motif=clamp(fineEarth+.76*dust,-.55,.55);
          if(xjPaved){
            // The two grey paved grades take less dust than the earth tracks.
            float dirt=smoothstep(.055,.30,pigment.r-pigment.b);
            pigment*=max(.26,1.+exposed*((.42+.49*dirt)*motif+(.58+.49*dirt)*gravel));
            #ifdef LANE_SECTION
            float run=vSection.x,side=vSection.y,halfway=vSection.z;
            float edge=halfway-abs(side),blurWidth=clamp(xjPixel*.8,.006,.165);
            float clearLine=1.-smoothstep(.055,.29,xjPixel);
            vec3 verge=vec3(.362,.283,.18)*(.94+.67*motif+.47*gravel);
            if(vSection.w>.5){
              if(vSection.w<1.5){
                // Poured slabs, narrow expansion cuts, dusty edges and scattered chips.
                float slab=(run+.008*side+.01*motif)/3.78;
                float joint=abs(fract(slab+.5)-.5)*3.78;
                float gap=1.-smoothstep(.012,.021+blurWidth,joint);
                float seam=1.-smoothstep(.011,.025+blurWidth,abs(side));
                pigment*=.982+.082*(xjHash(vec2(floor(slab),step(0.,side)))-.5)+.074*dust;
                pigment*=1.-(.62*gap+.14*seam*step(2.,halfway))*clearLine;
                pigment*=1.-.1*(1.-smoothstep(.0,.27,edge))+.14*(earth.r-.5);
              }
              pigment=mix(verge,pigment,smoothstep(-.018-blurWidth,.013+blurWidth,edge+.039*motif));
            }else{
              float turn=.056*sin(.33*run)+.034*sin(run*1.156)+.05*dust;
              float width=min(.705,halfway*.53);
              float crossDist=abs(abs(side+turn)-width);
              float tracks=(1.-smoothstep(.088,.25+blurWidth,crossDist+.11*motif))*smoothstep(.56,1.,halfway);
              float margin=smoothstep(.41,.84,abs(side)/halfway+.21*dust);
              float tufts=clamp((.49+earth.a+motif)*(1.-tracks)*(margin+.56),.0,1.);
              pigment*=1.05-.265*tracks-.085*margin-.09*tufts-.28*water*tracks;
              pigment=mix(pigment,vec3(.198,.202,.093),tufts*.57*(xjSeason.y+.63*xjSeason.x));
              pigment=mix(verge,pigment,smoothstep(-.132,.235,edge+motif*.38));
            }
            #endif
          }else{
            float growth=smoothstep(-.078,.064,pigment.g-.73*pigment.r);
            float turf=smoothstep(.37,.72,.38*grain+.36*patchSoil.g+.26*earth.g+.19*growth);
            float cover=upness*turf*smoothstep(12.,28.,length(xz));
            float sprouts=cover*(.15+1.1*earth.a)*exposed;
            vec3 grass=xjSeason.x*vec3(.84,.91,.54)+xjSeason.y*vec3(.42,.87,.27)+xjSeason.z*vec3(1.31,.93,.43)+xjSeason.w*vec3(.96,.79,.51);
            pigment=mix(pigment,grass*bright,min(.64,sprouts));
            // Broad arable strips run along the same axis as the land atlas.
            float field=smoothstep(.12,.63,growth)*smoothstep(.91,.99,xjPt.w)*smoothstep(36.,80.,length(xz));
            // Distant cultivation follows the compiled contour banks. At shoe level only,
            // vary the fine soil ridges with the local patch instead of striping the slopes.
            field*=1.-smoothstep(13.,49.,xjRange);
            float row=.61*xz.x+.74*xz.y+.39*sin(.19*xz.y+.15*xz.x)+.31*grain;
            float ridges=sin(9.34*row+.23*patchSoil.g)*(1.-smoothstep(.12,.48,xjPixel));
            pigment*=1.+exposed*(.90*motif+.49*gravel+.135*field*ridges);
          }
        }
        if(xjFX.x>.001 && xjFlat && landing>.1){
          float level=.192+.44*xjFX.x*rainCell+.11*catchment;
          float levelGround=smoothstep(.971,.9994,xjPt.w)*openAir;
          float basin=.46*grain+.19*broad+.35*(1.-catchment);
          float film=smoothstep(basin-.085,basin+.14,level*.93)*levelGround;
          float pools=film;
          if(xjFine>.002){
            float local=.59*xjNoise(xz*vec2(.49,.81))+.29*xjNoise(1.82*xz+2.37)+.12*xjNoise(5.53*xz);
            pools=mix(film,levelGround*(1.-smoothstep(level-.037,level+.036,local)),xjFine);
          }
          float area=xjPaved?.79:xjKind==4.?.64:mix(.11,.47,catchment);
          puddle=pools*smoothstep(.0,.21,xjFX.x)*area*(1.-xjWet.x);
          if(puddle>.01&&xjFX.y>.01&&xjRange<33.){
            wave=xjRing(xz*1.72,xjFX.z*1.24)+.85*xjRing(xz*2.37+3.7,xjFX.z*1.66);
            wave*=xjFX.y*(1.-smoothstep(16.,33.,xjRange));
          }
          water=max(water,puddle);
        }
        ${tree?"":nearbySurfaces}
        float stain=xjKind==6.?.13:xjPaved?.42:xjLand?.34:.25;
        pigment*=1.-min(.67,water*stain);
        if(xjLand){
          // Broad bands of dry clay, new grass and darker drainage hollows.
          // Use world-space normals for the exposure of each hillside.
          float wildArea=smoothstep(48.,146.,length(xz))*(1.-outer*.84);
          if(wildArea>.005){
            vec3 n=normalize(cross(dFdx(xjPt.xyz),dFdy(xjPt.xyz)));
            n*=sign(n.y);
            float north=clamp(.53-.83*n.z-.27*n.x,.0,1.);
            float face=smoothstep(.014,.26,1.-n.y);
            float strata=xjNoise(.0128*xz+vec2(broad,grain)*.56);
            float coarse=.42*broad+.34*strata+.24*grain;
            float dapple=xjNoise(.185*xz+vec2(4.13*strata,xjPt.y*.076));
            float rough=.66*coarse+.24*dapple+.10*grain;
            float soilWet=clamp(.24*catchment+.32*north+.77*rough+.11*water-.16*face,.0,1.);
            vec3 meadow=xjSeason.x*vec3(.79,.94,.48)+xjSeason.y*vec3(.43,.79,.29)+xjSeason.z*vec3(1.45,.86,.38)+xjSeason.w*vec3(.88,.76,.65);
            vec3 clay=mix(vec3(1.22,.92,.66),vec3(1.36,1.01,.74),strata);
            float herb=smoothstep(.46,.85,soilWet);
            float blotch=clamp(.09+.27*face+.20*abs(strata-.49)+.24*herb,.0,.73);
            vec3 slopeTint=mix(clay,meadow,herb);
            pigment=mix(pigment,bright*slopeTint,wildArea*blotch);
            float soilEdge=smoothstep(.08,.21,1.-n.y)*(1.-smoothstep(.42,.73,1.-n.y));
            float cleft=1.-.19*soilEdge*(.9+.35*grain);
            pigment*=mix(1.,(.79+.34*rough+.08*grain+.16*(dapple-.5))*cleft,wildArea);
          }
          // Wet channels darken before the ridge tops; dry slopes retain
          // the baked soil texture. Only rock and soil receive this tint.
          pigment*=mix(vec3(1.),vec3(.59,.71,.76),catchment*xjFX.x);
        }
        if(xjWet.x>0. || xjWet.z>0.){
          float crust=xjFine>.002?.5+.21*sin(dot(xz,vec2(1.35,2.03))+.92*sin(xz.y*2.66))+.12*sin(xz.x*5.9-xz.y*4.77)+.085*sin(xz.y*14.3+xz.x*12.2):.5;
          float mask=mix(.35+.20*grain+.15*broad,crust,xjFine*.72);
          float drift=.23*(relief.b-.45)+.14*(.5-relief.a)+.18*(upness-.88);
          float depth=xjWet.x+drift-.115*float(xjPaved);
          float cover=smoothstep(mask-.26,mask+.17,depth)*smoothstep(.0,.075,xjWet.x);
          float frost=xjWet.z*(.21+.21*grain+.22*gully+.09*flow);
          if(xjWet.z>.1&&xjRange<26.)frost+=.22*xjHash(floor(xz*111.));
          if(xjTree){landing=max(landing,smoothstep(-.25,.83,xjPt.w));cover=max(cover,xjFX.w*.9);}
          if(xjPt.y<.44&&abs(xz.x)<11.&&xz.y> -7.8&&xz.y<15.6&&(xjPaved||xjLand)){
            float edge=.105*sin(3.9*xz.y+.83*xz.x)+.04*sin(xz.x*18.+xz.y*13.1);
            float yard=max(abs(xz.x+2.28)-5.34,abs(xz.y-.62)-3.16)+edge;
            yard=min(yard,max(abs(xz.x-4.24)-1.61,abs(xz.y-2.18)-.87)+edge);
            yard=min(yard,max(abs(xz.x-.67)-7.85,abs(xz.y+5.24)-2.02)+edge);
            yard=min(yard,max(abs(xz.x-6.9)-.87,abs(xz.y+1.6)-2.1)+edge);
            float track=max(abs(xz.x+6.1*(1.-smoothstep(1.12,5.86,xz.y)))-1.53,.38-xz.y)+edge;
            float gap=min(xjWet.w>.5?track:99.,xjWind.w>.5?yard:99.);
            float bank=1.-smoothstep(.02,.32,abs(gap-.14));
            float broom=.07+.055*sin(38.*xz.x+1.7*sin(5.*xz.y));
            cover=max(cover,bank*xjWet.x)*mix(broom,1.,smoothstep(-.18,.07,gap));
            frost*=mix(.26,1.,smoothstep(-.18,.14,gap));
          }
          float retention=xjPaved?.86:xjKind==6.?.19:xjLand?.87:.93;
          float value=clamp(.69+.53*bright+.13*grain,.61,1.);
          vec3 snowCol=vec3(.76,.82,.875)*value;
          pigment=mix(pigment,snowCol,landing*max(frost,cover*retention));
        }
        if(xjLand){
          float exposure=.998+.41*(relief.a-.5)+.30*(.5-relief.r);
          pigment*=mix(1.,exposure,smoothstep(12.,69.,length(xz)));
        }
        // Contact shade in the inner courts. Sample in metres so it stays fixed on the walls.
        if(abs(xz.x)<18.2 && xz.y> -11.72 && xz.y<6.1){
          vec2 xy=vec2(xz.x,-xz.y);
          if(xjKind==0.){
            vec2 wallUV=vec2(xy.x+xy.y,xjPt.y);
            float fleck=xjNoise(wallUV*19.)*.36+xjNoise(wallUV*5.3)*.39+xjNoise(wallUV*1.8)*.25;
            float foundation=.24+.31*smoothstep(1.,8.,xy.y);
            float low=1.-smoothstep(foundation,foundation+.74,xjPt.y);
            float recess=smoothstep(2.71,3.08,xy.y)*(1.-smoothstep(3.19,3.76,xjPt.y));
            float under=min(smoothstep(5.94,6.19,xy.x),1.-smoothstep(7.68,7.97,xy.x))*
              smoothstep(-.23,.46,xy.y)*(1.-smoothstep(2.29,2.84,xy.y))*(1.-smoothstep(2.58,2.77,xjPt.y));
            float fascia=smoothstep(2.35,2.99,xjPt.y)*(1.-smoothstep(2.98,3.18,xjPt.y));
            float streak=xjNoise(vec2(wallUV.x*28.,wallUV.y*2.));
            float stain=(1.-smoothstep(.39,.87+.38*streak,xjPt.y))*(.8+.3*streak);
            pigment*=1.-xjFine*(.32*fascia+.073*stain);
            if(xjPt.y>2.86&&pigment.r>pigment.g*1.35){
              vec2 tile=floor(vec2(xy.x*6.92,xjPt.y*8.48));
              float baked=xjNoise(tile*2.123)-.5;
              pigment*=1.+xjFine*vec3(.38,.29,.22)*baked;
            }
            pigment*=mix(1.,.84+.33*fleck,xjFine)*(1.-.23*low-.17*recess-.27*under);
          }
          if(xjPaved){
            float a=length(max(abs(xy-vec2(1.27,1.26))-vec2(4.73,1.48),0.));
            float b=length(max(abs(xy-vec2(8.83,1.26))-vec2(.89,1.48),0.));
            float c=length(max(abs(xy-vec2(-9.36,3.75))-vec2(.92,2.34),0.));
            float d=length(max(abs(xy-vec2(11.74,3.73))-vec2(2.06,5.06),0.));
            float e=length(max(abs(xy-vec2(.93,9.73))-vec2(8.29,1.81),0.));
            float corner=min(min(a,b),min(c,min(d,e)));
            float shade=1.-smoothstep(.0,.87,corner);
            float shelter=1.-smoothstep(0.,1.05,length(max(abs(xy-vec2(-6.88,-1.6))-vec2(2.13,2.01),0.)));
            float gate=smoothstep(5.95,6.46,xy.x)*(1.-smoothstep(7.38,8.,xy.x))*smoothstep(-.7,.41,xy.y)*(1.-smoothstep(2.34,3.18,xy.y));
            pigment*=1.-.33*shade-.21*shelter-.39*gate;
          }
        }
        // Project storm cloud shadows in metres along the regional wind.
        if(xjAir.x>.15||xjLand){
          vec2 windUV=xz-xjFlow.xy;
          float ceiling=.65*xjNoise(windUV*.00186)+.35*xjNoise(windUV*.00735+grain*.08);
          float strength=max(xjAir.x,.62*smoothstep(86.,420.,xjRange)*(1.-xjAir.y));
          pigment*=1.-strength*(.012+.36*smoothstep(.33,.81,ceiling));
        }
        ${tree?"":localShadowGLSL}
        diffuseColor.rgb=pigment;
        xjSurfaceWater=water;xjSurfacePools=puddle;xjSurfaceWave=wave;
        }
      `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,scanRough,.86*scanWeight);roughnessFactor=mix(roughnessFactor,.28,.61*xjSurfaceWater);roughnessFactor=mix(roughnessFactor,.15,xjSurfacePools);')
        .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+mat3(viewMatrix)*scanNormal);')
        .replace('#include <opaque_fragment>',`
          if(xjSurfacePools>.001){
            vec2 xz=xjPt.xz;
            vec3 sight=normalize(cameraPosition-xjPt.xyz);
            float fres=pow(1.-clamp(sight.y,0.,1.),2.3);
            float ripple=.026*sin(21.*xz.y+3.81*xjFX.z+6.*xz.x)*xjFX.y;
            vec3 reflection=xjTone*(.27+.41*fres+ripple)+vec3(.29,.35,.39)*xjSurfaceWave;
            outgoingLight=mix(outgoingLight,reflection,xjSurfacePools*.84);
          }
          #include <opaque_fragment>
        `)
      // Optical depth grows along the line of sight. A cool fill in the
      // intervening hollows separates overlapping ridges without whitening
      // their silhouettes. Keep the stock exponential curve in rain and fog.
      if(kind===1||kind===6)s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
        #ifdef USE_FOG
          vec3 eye=xjPt.xyz-cameraPosition;
          float metres=length(eye);
          vec3 ray=eye/max(.1,metres);
          float sunny=(1.-xjAir.x)*(1.-xjAir.y);
          float glare=max(0.,dot(ray,xjBeam));
          glare=glare*glare;glare=glare*glare;
          float farFade=smoothstep(180.,1940.,metres);
          float optical=fogDensity*mix(vFogDepth,metres,.56);
          float hazy=1.-exp(-optical*(optical+.59*sunny));
          vec3 air=fogColor*mix(vec3(.66,.81,.965),vec3(.78,.88,.981),farFade);
          air*=mix(vec3(1.),vec3(1.22,1.1,1.),glare);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,air,sunny),hazy);
        #endif
      `)
    }
    clones.set(key,mat);return mat
  }
  const installed=new WeakSet()
  const surfaceKind={road:5,building:0,ground:1,crop:4}
  function bind(o){
    if(!o.isMesh||!o.material||installed.has(o))return
    const parent=o.parent,flag=o.userData.weather??parent?.userData?.weather
    const name=(o.name+' '+(parent?.name||'')).replaceAll('_',' ')
    if(flag===false||o.userData.settlement||parent?.userData?.settlement||/Settlement/.test(name))return
    let kind=surfaceKind[flag]
    if(kind===undefined){
      if(o.name==='Loess'||/^LoessTile/.test(name))kind=1
      else if(/SlopeFields|RiverPlain/.test(name))kind=6
      else if(/野花|碎草|田边灌木/.test(name))kind=3
      else if(/Grove|疏林|公路两旁/.test(name))kind=2
      else if(/LoessPotato|LoessMaize|FurrowEdges|PotatoLeaves|^Maize |^Harvest/.test(name))kind=4
      else if(/晒场|村道|公路|道路|路面|乡道|步道|Driveway|Road|Lane|^Place | Place /.test(name))kind=5
      else if(/FrontWall|SideWall|WestFamily|HouseBrick|HouseCarport|HouseKitchen|HouseStores|HouseGrainRack|村宅|蔬菜棚|乡间新居|^Store |^Hay /.test(name)&&!/玻璃|保温管/.test(name))kind=0
      else return
    }
    if(kind===2||kind===3){leafIndex(o,name);if(!o.geometry.attributes.xjFlex)return}
    // Finish opaque foreground objects before running the heavier ground shaders.
    if(o.renderOrder===0&&kind===1)o.renderOrder=/Horizon/.test(name)?24:20
    else if(o.renderOrder===0&&kind===5)o.renderOrder=10
    const m=o.material;swaps.push([o,m])
    o.material=Array.isArray(m)?m.map(a=>weathered(a,kind)):weathered(m,kind)
    installed.add(o)
  }
  world.traverse(bind)
  // The original projection discards camera translation, so the sky and the
  // celestial discs remain at infinity even during a cross-valley drive.
  const cloud=U(new THREE.Vector4()),sunDir=U(new V()),zenith=U(C(0x78abd5))
  const rainbow=U(new THREE.Vector4())
  const moonDir=U(new V()),moonInfo=U(new THREE.Vector4())
  const solar=U(new THREE.Vector4()),beam=new V()
  const decks=U(new THREE.Vector4()),advection=U(new THREE.Vector2()),fronts=U(new THREE.Vector4())
  const vault=new THREE.ShaderMaterial({
    uniforms:{cloud,rainbow,sunDir,moonDir,moonInfo,zenith,horizon:skyTone,strike,solar,skyNoise:earth,decks,advection,fronts},side:THREE.BackSide,depthWrite:false,fog:false,
    vertexShader:oldDome.vertexShader,
    fragmentShader:`
      uniform vec4 cloud,solar,decks,fronts;
      uniform vec2 advection;
      uniform vec3 sunDir,moonDir,zenith,horizon,strike;
      uniform vec4 moonInfo,rainbow;
      uniform sampler2D skyNoise;
      varying vec3 dir;
      // The red channel is a seeded uniform random field with mip filtering.
      float gust(vec2 p){
        vec2 t=fract(p);
        return texture2D(skyNoise,(floor(p)+t*t*(3.-2.*t)+.5)/512.).r;
      }
      float loft(vec2 p){
        mat2 turn=mat2(1.76,1.17,-1.17,1.76);
        float n=.48*gust(p);p=turn*p+33.7;
        n+=.255*gust(p);p=turn*p+127.1;
        n+=.145*gust(p);p=turn*p+9.33;
        return n+.08*gust(p)+.04*gust(turn*p);
      }
      float starsAt(vec2 p,float threshold){
        vec2 k=floor(p);
        vec3 a=fract(vec3(k.xyx)*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        vec3 r=fract((a.xxy+a.yzz)*a.zyx);
        vec2 off=fract(p)-.14-.72*r.xy;
        float power=smoothstep(threshold,1.,r.z);
        return power*exp(-dot(off,off)*mix(370.,238.,power))*(.38+.62*power);
      }
      void main(){
        vec3 v=normalize(dir);
        float h=max(v.y,0.),sunDot=dot(v,sunDir);
        float dusk=solar.x,night=solar.y,openSky=solar.z;
        float reach=exp(-2.8*max(0.,1.-sunDot));
        float arc=smoothstep(.0,.14,h);
        vec3 col=mix(horizon,zenith,1.-exp(-3.63*h));
        col+=vec3(.148,.124,.107)*reach*openSky*(1.-night)*(1.-dusk);
        // Afterglow changes colour and thickness toward the solar azimuth.
        vec3 band=mix(horizon,vec3(1.,.245,.075),smoothstep(0.,.152,h));
        band=mix(band,vec3(.67,.155,.24),smoothstep(.125,.32,h));
        band=mix(band,vec3(.202,.109,.275),smoothstep(.255,.48,h));
        band=mix(band,zenith,smoothstep(.38,.79,h));
        col=mix(col,band,dusk*(.23+.77*openSky)*(.21+.79*reach));
        float dr=length(v-sunDir),mr=length(v-moonDir);
        float disk=.018+.011*dusk;
        float blaze=openSky*smoothstep(-.036,.01,sunDir.y);
        vec3 corona=mix(vec3(1.,.87,.62),vec3(1.,.41,.076),dusk);
        col+=corona*blaze*(.35+.65*dusk)*(.56*exp(-5.1*dr)+.76*exp(-26.*dr));
        if(night>.001){
          vec2 sphere=v.xz/(1.+h);
          float galaxy=dot(v,normalize(vec3(.75,.62,-.28)));
          float mist=loft(sphere*19.+2.7);
          float core=galaxy+.14*(mist-.5);
          float lane=exp(-30.*core*core)*smoothstep(.21,.79,mist);
          float rift=1.-.77*exp(-470.*core*core)*gust(71.*sphere);
          vec3 nebula=mix(vec3(.024,.044,.108),vec3(.161,.110,.123),mist)*lane*rift;
          float stars=.8*starsAt(63.*sphere,.82)+.42*starsAt(118.*sphere+10.,.84-.37*lane);
          col+=night*openSky*arc*(1.-.44*moonInfo.z)*(nebula+stars*mix(vec3(.66,.79,1.),vec3(1.,.88,.72),mist));
        }
        // Orthographic lunar disk. The terminator is the dot product of
        // the surface normal and the sun, in a local east/up/toward-eye frame.
        if(moonDir.y>-.047&&moonInfo.z>.002){
          float radius=.029+.007*(1.-smoothstep(.04,.4,moonDir.y));
          float clearMoon=(1.-smoothstep(.42,.95,cloud.y))*smoothstep(-.02,.046,moonDir.y);
          float halo=(.35*exp(-8.*mr)+.72*exp(-45.*mr))*moonInfo.z;
          col+=vec3(.2,.26,.49)*night*clearMoon*halo;
          if(mr<radius+.003){
            vec3 side=normalize(cross(moonDir,vec3(0.,1.,0.)));
            vec2 st=vec2(dot(v,side),dot(v,cross(side,moonDir)))/radius;
            float z=sqrt(max(0.,1.-dot(st,st)));
            float daySide=dot(vec3(st,z),vec3(moonInfo.x,0.,moonInfo.y));
            float shine=smoothstep(-.034,.036,daySide);
            float crater=.55*loft(2.4*st+62.)+.45*loft(8.4*st+139.);
            vec3 rock=mix(vec3(1.,.68,.36),vec3(.91,.93,1.),smoothstep(.025,.31,moonDir.y));
            vec3 moonSurface=mix(vec3(.012,.024,.049),rock*(.62+.6*crater)*(.86+.14*z),shine);
            float diskAlpha=1.-smoothstep(radius-.0014,radius+.0014,mr);
            col=mix(col,moonSurface,clearMoon*diskAlpha*mix(.22*shine,1.,night));
          }
        }
        col=mix(col,mix(vec3(1.),vec3(1.,.943,.68),dusk),blaze*(1.-smoothstep(disk-.0015,disk+.0015,dr)));
        // High ice filaments, a broad low ceiling and sunlight on bubbling
        // cloud tops travel at different speeds. All use the existing noise tile.
        if(h>.004){
          float sheet=decks.x,ice=decks.y,storm=cloud.w;
          float disc=1.-smoothstep(.028,.33,min(dr,mr));
          vec2 plane=v.xz/(.096+sqrt(h*h+.045));
          mat2 slant=mat2(fronts.x,fronts.y,-fronts.y,fronts.x);
          vec2 shear=vec2(cloud.x,-.53*cloud.x);
          if(ice>.012){
            vec2 q=slant*(v.xz/(h+.32)-advection*.165);
            float bend=gust(q*1.08+shear*.12);
            q.y+=.34*bend+.05*sin(q.x*4.2+2.4*bend);
            q.x+=.44*gust(2.87*q+18.);
            vec2 ribbon=q*vec2(3.36,10.6);
            float threads=.46*gust(ribbon)+.31*gust(ribbon*2.3-shear)+.23*gust(ribbon*5.6+shear);
            float veil=smoothstep(.32,.82,threads)*smoothstep(.26,.79,bend+.1);
            vec3 wisps=mix(vec3(.95,.97,1.),vec3(1.,.48,.29)+.28*reach,dusk);
            float breaks=smoothstep(.18,.71,gust(q*vec2(2.5,1.9)+93.));
            col=mix(col,mix(wisps,vec3(.039,.053,.098),night),ice*veil*breaks*arc*(.45-.34*disc)*smoothstep(.052,.315,h));
          }
          if(sheet>.01){
            vec2 q=slant*(plane*vec2(.82,1.36)-advection*.56);
            float bank=gust(q*.69+37.);
            float rolls=gust(q*vec2(1.1,3.73)+bank*1.7-shear*.43);
            float billow=.48*bank+.32*rolls+.2*gust(q*7.43+rolls*.74);
            vec3 overcast=mix(horizon*1.15,zenith*.48,smoothstep(.17,.86,billow));
            overcast*=1.-storm*.42;
            float layer=smoothstep(.045,.48,billow+.31*sheet-.19);
            col=mix(col,overcast,sheet*layer*smoothstep(.004,.117,h));
          }
          // Blend the broad base into smaller cells without sliding the
          // projection about the zenith as the forecast changes.
          vec2 p=slant*(plane*(1.18+.53*decks.z)-advection);
          float front=gust(p*.49+shear*.41+48.2);
          p+=vec2(.46*front,.33*gust(p*.7+shear*.64));
          float body=loft(p);
          float fine=gust(p*26.+shear*2.);
          float opacity=mix(front,body,clamp(.72+.64*(decks.z-1.),.42,.98))
            +.042*(fine-.5)+.51*cloud.y-.16*ice-.16*sheet-.12*storm;
          opacity-=disc*openSky*(.08+.28*(1.-smoothstep(.03,.27,cloud.y)));
          float mass=smoothstep(.546,.687,opacity);
          float thickness=smoothstep(.552,.826,opacity);
          vec2 probe=p+(.2+.09*thickness)*(slant*(sunDir.xz-v.xz*sunDir.y/(h+.26)));
          float side=.65*gust(probe)+.35*gust(mat2(1.76,1.17,-1.17,1.76)*probe+33.7);
          float lit=clamp(.49+1.56*(body-side)-.60*thickness+.12*(fine-.5)+.1*reach,0.,1.);
          float edge=(1.-thickness)*reach;
          vec3 base=mix(vec3(.325,.415,.55),vec3(.31,.144,.235),dusk);
          vec3 top=mix(vec3(.908,.929,.96),vec3(1.,.405,.129),dusk);
          vec3 vapor=mix(base,top,smoothstep(.03,.76,lit));
          // Silver lining at midday, a thin, hot rim and rose underside at dusk.
          float translucent=1.-smoothstep(.057,.154,abs(opacity-.64));
          float rim=translucent*(.15+.85*lit)*exp(-2.52*dr)*(1.-night);
          float gold=dusk*(1.-storm)*(.25+.75*reach);
          vec3 garnet=mix(vec3(.223,.117,.187),vec3(1.,.328,.079),smoothstep(.01,.9,lit));
          vapor=mix(vapor,garnet,gold*.81);
          vapor+=corona*(.14+.45*dusk)*edge+mix(vec3(1.,.95,.78),vec3(1.,.48,.063),dusk)*rim*(.85+1.83*dusk);
          col+=vec3(1.,.449,.087)*gold*rim*.28;
          vec3 lead=mix(horizon*.94,zenith*.29,smoothstep(.19,.78,body)*.78+.22*front);
          vapor=mix(vapor,lead*(1.-.22*storm),sheet);
          vapor=mix(vapor,vec3(.008,.014,.035)*(.59+lit)+vec3(.07,.085,.16)*exp(-4.*mr)*moonInfo.z,night);
          col=mix(col,vapor,mass*smoothstep(.013,.235,h)*mix(.977,.66,night));
          // View a distant arc of convection side-on. Sample the circular arc
          // in xz, without a seam at north. Upper turrets share the foot of
          // the same column, spreading into an anvil under the tropopause.
          float convective=smoothstep(.14,.7,storm);
          if(convective>.001){
            vec2 bearing=v.xz/max(.001,length(v.xz));
            vec2 line=slant*(bearing*4.1-advection*.45);
            float cell=.66*gust(line*1.4+8.6)+.34*gust(line*3.54+15.2);
            vec2 face=line*2.3+vec2(1.1,6.8)*h-shear*.33;
            float folds=loft(face+front*.43);
            float topH=.235+.51*cell+.21*(folds-.48)+.038*(fine-.5);
            float anvil=gust(line*.89+14.6)*smoothstep(.39,.57,h);
            topH+=.087*anvil;
            float foot=.162+.073*(gust(line*2.5+54.)-.5)+.085*(body-.5);
            float column=smoothstep(foot-.069,foot+.04,h)*(1.-smoothstep(topH-.058,topH+.022,h));
            column*=1.-smoothstep(.75,.87,h);
            float rise=smoothstep(foot,topH+.075,h);
            float silver=smoothstep(.28,.72,folds)*(.4+.6*reach);
            float depth=clamp(.27+.76*cell+.32*(body-.5),0.,1.);
            vec3 under=mix(vec3(.137,.176,.217),vec3(.024,.036,.065),depth);
            vec3 rolls=mix(under,vec3(.43,.5,.59),rise*(.31+silver));
            rolls+=vec3(.115,.124,.137)*smoothstep(topH-.096,topH,h)*(.35+silver);
            // Closer shelf cuts across the rising towers. Vertical wisps of
            // falling rain fade toward the ground below its ragged lower lip.
            float shelf=smoothstep(.29,.73,body+.29*cell-.16*rise)*smoothstep(foot-.024,foot+.12,h);
            vec3 floorTone=under*(.64+.71*front+.47*(folds-.5));
            rolls=mix(rolls,floorTone,shelf);
            float streaks=gust(33.*line+h*2.1);
            float virga=(1.-smoothstep(foot-.09,foot+.031,h))*smoothstep(.31,.74,cell+.11*streaks);
            vec3 downpour=mix(horizon*.63,under,.32+.37*streaks);
            float daylight=1.-.92*night;
            col=mix(col,downpour*daylight,virga*convective*arc*.69);
            col=mix(col,rolls*daylight,convective*max(column*.92,shelf*.76));
          }
        }
        // Beyond the last mesh, continuous angular noise closes the panorama.
        // The long-distance skyline stays put while nearer rain curtains drift.
        float angle=v.y+min(.6,max(0.,cameraPosition.y)/35000.);
        if(angle<.178){
          vec2 ray=v.xz/max(.001,length(v.xz));
          vec2 q=ray*8.+cameraPosition.xz*.00027;
          float spine=loft(q+34.);
          float ridge=.023+.096*spine+.012*gust(7.*q);
          float saddle=.013+.061*loft(q*1.32+7.1)+.008*gust(q*15.);
          float a=1.-smoothstep(ridge-.004,ridge+.005,angle);
          float b=1.-smoothstep(saddle-.002,saddle+.004,angle);
          float canyon=gust(q*11.+angle*vec2(48.,-15.));
          float shoulder=.5+dot(ray,sunDir.xz)*.5;
          vec3 cool=horizon*vec3(.41,.55,.701);
          vec3 stone=mix(cool,horizon*vec3(.83,.76,.69),shoulder*(.28+.66*canyon));
          float distanceFog=.33+.59*fronts.z;
          float blend=distanceFog*(1.-smoothstep(.55,.98,cloud.y)*.72);
          float veil=smoothstep(-.014,.054,angle);
          vec3 hills=mix(horizon,cool,.59*blend*veil);
          float horizonFade=smoothstep(-.04,.012,angle)*(1.-.66*smoothstep(.58,.96,cloud.y));
          col=mix(col,hills,a*horizonFade);
          col=mix(col,mix(horizon,stone,blend*veil),b*horizonFade);
          if(angle<-.01){
            vec2 plateau=v.xz*(42./(.28-v.y))+cameraPosition.xz*.001;
            float ridges=loft(plateau);
            vec3 upland=mix(cool,stone,ridges)*(.74+.48*ridges);
            col=mix(col,upland,.82*smoothstep(-.01,.32,-angle));
          }
        }
        if(fronts.w>.01&&v.y<.39){
          vec2 p=v.xz*3.7-advection*.29;
          float bank=.71*gust(p)+.29*gust(p*3.4+.22);
          float trail=gust(p*28.+vec2(3.5,-1.8)*v.y);
          float curtain=smoothstep(.34,.78,bank+.13*trail)*fronts.w;
          col=mix(col,horizon*(.52+.44*bank),curtain*(1.-smoothstep(.02,.39,v.y)));
        }
        // Scattered sunlight breaks through gaps in the cloud deck.
        if(dusk>.04&&night<.95&&h<.63&&cloud.y>.09&&cloud.y<.72){
          vec3 toward=normalize(sunDir);
          vec3 tangent=normalize(cross(toward,vec3(0.,1.,0.)));
          vec2 rays=vec2(dot(v,tangent),dot(v,cross(tangent,toward)))/max(dr,.02);
          float shaft=gust(10.1*rays+advection*.21)*.73+gust(28.3*rays+advection*.32)*.27;
          float lit=smoothstep(.34,.84,shaft)*(1.-smoothstep(.056,.99,dr));
          col+=corona*lit*arc*dusk*(1.-night)*.148;
        }
        if(solar.w>.01){
          vec2 p=v.xz*5.4+v.y*vec2(1.8,5.5)-advection*.93;
          float plume=.68*gust(p)+.22*gust(p*3.9)+.10*gust(p*11.);
          float height=.17+.49*plume;
          float bank=1.-smoothstep(.0,height,h);
          col=mix(col,horizon*(.8+.39*plume),solar.w*(.14+.83*bank));
        }
        if(rainbow.w>.002&&v.y>.01){
          // The primary arc is red on its outer side. The wider secondary
          // bow runs in reverse, with a dimmer band between the two.
          float theta=acos(clamp(dot(v,rainbow.xyz),-1.,1.));
          float t=(theta-.695)/.053;
          float second=(.934-theta)/.072;
          float u=clamp(max(t<1.5?t:-1.,second<1.5?second:-1.),0.,1.);
          vec3 tint=mix(vec3(.42,.16,.94),vec3(.09,.55,1.),smoothstep(.03,.31,u));
          tint=mix(tint,vec3(.12,.95,.37),smoothstep(.27,.52,u));
          tint=mix(tint,vec3(1.,.89,.12),smoothstep(.49,.73,u));
          tint=mix(tint,vec3(1.,.21,.075),smoothstep(.71,.95,u));
          float arc1=smoothstep(-.20,.22,t)*(1.-smoothstep(.81,1.12,t));
          float arc2=smoothstep(-.15,.29,second)*(1.-smoothstep(.75,1.15,second));
          float fade=smoothstep(.022,.127,h)*rainbow.w*(.81+.19*gust(v.xz*8.7));
          float gap=smoothstep(.735,.77,theta)*(1.-smoothstep(.835,.89,theta));
          col*=1.-.135*gap*fade;
          col+=vec3(.074,.082,.09)*(1.-smoothstep(.665,.73,theta))*fade;
          col=mix(col,tint+.47*col,fade*(.62*arc1+.156*arc2));
        }
        // Fade sky into the same air as distant geometry in fog and blizzards.
        float falloff=max(decks.w,solar.w*.69);
        if(falloff>.02)col=mix(col,horizon,falloff*(1.-smoothstep(.0,.425,h)));
        float flash=pow(max(0.,dot(v,strike)),18.);
        col+=cloud.z*vec3(.42,.51,.69)*(.26+flash*1.28)*arc;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }
    `
  })
  // Depth-tested at infinity. Shade only pixels still open to the sky.
  dome.renderOrder=9999;dome.material=vault
  // Low stratus is a translucent surface in the world, above the DEM.
  // Stream beds and sheltered depressions collect fog first. The sky dome
  // remains the cloud ceiling seen from underneath on foot.
  function stratus(){
    const {n,x0,z0,dx,dz,y}=atlas,pos=[],index=[]
    const k=Math.floor(n/2),step=(n-1)/(k-1)
    for(let j=0;j<k;j++)for(let i=0;i<k;i++){
      const a=Math.round(i*step),b=Math.round(j*step),u=i+j*k
      pos.push(x0+dx*a,y[b*n+a],z0+dz*b)
      if(i&&j)index.push(u-k-1,u-1,u,u-k-1,u,u-k)
    }
    const geom=new THREE.BufferGeometry()
    geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    geom.setIndex(index)
    const mat=new THREE.ShaderMaterial({
      uniforms:{hydro,hydroUV,flowFX,airFX,skyTone,cloud},
      transparent:true,depthWrite:false,side:THREE.FrontSide,
      vertexShader:`
        varying vec3 vPos;
        uniform vec4 airFX;
        void main(){
          vPos=position;
          // Field fog sits low; a distinct moving bank hangs over a storm.
          vPos.y+=mix(38.,12.,airFX.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(vPos,1.);
        }
      `,
      fragmentShader:`
        varying vec3 vPos;
        uniform sampler2D hydro;
        uniform vec4 hydroUV,flowFX,airFX,cloud;
        uniform vec3 skyTone;
        float hash2(vec2 p){
          vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);
          return fract((a.x+a.y)*a.z);
        }
        float noise2d(vec2 p){
          vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
          return mix(mix(hash2(a),hash2(a+vec2(1,0)),b.x),
            mix(hash2(a+vec2(0,1)),hash2(a+1.),b.x),b.y);
        }
        void main(){
          vec3 v=cameraPosition-vPos;
          vec2 hydroPoint=(vPos.xz-hydroUV.xy)*hydroUV.zw;
          vec3 t=texture2D(hydro,hydroPoint).rgb;
          float low=smoothstep(.36,.91,.68*t.r+.35*t.g+.19*(1.-t.b));
          float zoom=smoothstep(390.,2400.,length(v));
          vec2 p=(vPos.xz-flowFX.xy*mix(1.,.31,airFX.y));
          float coarse=noise2d(p*.00186),mid=noise2d(p*.00735+coarse*.16);
          float small=noise2d(p*.029+mid+flowFX.xy*.006);
          float vapor=.35*coarse+.39*mid+.26*small;
          float softness=.68*low+.32*mid;
          float bank=smoothstep(.41,.82,vapor+.12*low);
          float fog=airFX.y*(.15+.34*softness+.33*bank);
          float weather=mix(.14,.39,max(airFX.z,airFX.w))*airFX.x*bank;
          float visibility=smoothstep(2.,37.,v.y)*smoothstep(.033,.35,normalize(v).y);
          float alpha=visibility*min(.72,max(fog,weather))*(1.-.17*zoom);
          vec3 tint=mix(skyTone*.78,skyTone*1.11,.32*coarse+.68*small);
          gl_FragColor=vec4(tint+cloud.z*vec3(.39,.45,.57),alpha);
          #include <colorspace_fragment>
        }
      `
    })
    const o=new THREE.Mesh(geom,mat)
    o.name='地形雾和层云';o.visible=false;o.frustumCulled=false;o.renderOrder=3
    scene.add(o)
    return o
  }
  const banks=stratus()
  // Snowflakes and drops belong to the air around each camera. Distant
  // rainfall is represented by bands of cloud and wet ground, not sprites
  // attached to a flat screen.
  const effects=[]
  const spritePixels=new Uint8Array(32*32*4)
  for(let i=0;i<1024;i++){
    const r=Math.hypot((i%32-15.5)/16,(Math.floor(i/32)-15.5)/16)
    spritePixels.set([255,255,255,Math.round(255*clamp((1-r)*1.64))],i*4)
  }
  const flake=new THREE.DataTexture(spritePixels,32,32)
  flake.magFilter=THREE.LinearFilter;flake.minFilter=THREE.LinearFilter;flake.needsUpdate=true
  function layer(lines,count,color,opacity,size){
    const geom=new THREE.BufferGeometry()
    const attr=new THREE.BufferAttribute(new Float32Array(count*(lines?6:3)),3)
    attr.setUsage(THREE.DynamicDrawUsage);geom.setAttribute('position',attr)
    const opts={color,opacity,transparent:true,depthWrite:false,fog:true}
    const obj=lines?new THREE.LineSegments(geom,new THREE.LineBasicMaterial(opts)):
      new THREE.Points(geom,new THREE.PointsMaterial({...opts,size,map:flake,alphaTest:.014}))
    obj.visible=false;obj.frustumCulled=false;obj.renderOrder=6
    obj.name=['Rain','Snow','Hail','Dust'][effects.length]
    scene.add(obj)
    const seeds=Float32Array.from({length:count*4},()=>Math.random())
    effects.push({obj,geom,attr,seeds,count,lines})
  }
  layer(true,4650,0xcbdbef,.35,0)
  layer(false,5090,0xf7fbff,.94,.059)
  layer(false,560,0xe9f4ff,.91,.072)
  layer(false,440,0xc9a467,.5,.071)
  // A vertical forked stroke is anchored in world space for its whole decay.
  // Only two dynamic draws (white core and faint blue corona) during a strike.
  const bolts=[.084,.32].map((width,i)=>{
    const geom=new THREE.BufferGeometry(),attr=new THREE.BufferAttribute(new Float32Array(300*18),3)
    attr.setUsage(THREE.DynamicDrawUsage);geom.setAttribute('position',attr)
    const mat=new THREE.MeshBasicMaterial({color:i?0x97b9ff:0xf7faff,transparent:true,
      depthWrite:false,fog:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})
    const obj=new THREE.Mesh(geom,mat)
    obj.name=i?'LightningHalo':'LightningCore';obj.frustumCulled=false;obj.visible=false;obj.renderOrder=4+i
    scene.add(obj);return {geom,attr,mat,obj,width}
  })
  function lightning(){
    const look=camera.getWorldDirection(new V()),f=look.clone();f.y=0
    if(f.lengthSq()<.001)f.set(0,0,-1)
    f.normalize()
    const across=new V(-f.z,0,f.x),map=state.mode==='map'
    let radius=112+Math.random()*59,center
    if(map){
      // Intersect the view vector with the hillside being inspected,
      // rather than targeting the player's house from a panned map.
      let d=0
      for(let i=0;i<4;i++){
        center=camera.position.clone().addScaledVector(look,d)
        d=Math.max(24,(camera.position.y-terrain(center.x,center.z))/Math.max(.16,-look.y))
      }
      radius=Math.min(760,d*.62)
      center.addScaledVector(across,(Math.random()-.5)*d*Math.min(.55,camera.aspect*.47))
    }else{
      center=camera.position.clone().addScaledVector(f,radius)
        .addScaledVector(across,(Math.random()-.5)*radius*Math.min(.61,camera.aspect*.58))
    }
    const size=radius/142
    center.y=terrain(center.x,center.z)-1.5
    const top=center.clone().addScaledVector(across,(Math.random()-.5)*32*size)
    top.y=(map?center.y:Math.max(center.y,camera.position.y))+radius*.61
    strike.value.copy(top).lerp(center,.45).sub(camera.position).normalize()
    const segments=[]
    function fork(a,b,steps,scale,depth){
      let prev=a
      for(let i=1;i<=steps;i++){
        const t=i/steps,p=a.clone().lerp(b,t)
        if(i<steps){
          const bend=Math.sin(Math.PI*t)
          p.addScaledVector(across,(Math.random()-.5)*6.2*scale+.044*(b.y-a.y)*Math.sin(12*t+scale)*bend)
          p.y+=scale*(Math.random()-.5)*2.1
        }
        segments.push([prev,p,scale*(1-.27*t)])
        if(depth>0&&i%8===3&&t<.79){
          const end=p.clone().addScaledVector(across,(i%3?1:-1)*(11+Math.random()*15)*scale)
          end.y-=(10+Math.random()*23)*scale
          fork(p,end,depth===2?11:5,scale*.52,depth-1)
        }
        prev=p
      }
    }
    fork(top,center,45,Math.min(4.3,size),2)
    for(const {geom,attr,width} of bolts){
      let i=0
      const push=(p,r)=>attr.setXYZ(i++,p.x+across.x*r,p.y,p.z+across.z*r)
      for(const [a,b,w] of segments){
        const r=width*w*(map?3.8:1.)
        push(a,-r);push(a,r);push(b,r);push(a,-r);push(b,r);push(b,-r)
      }
      geom.setDrawRange(0,i);attr.needsUpdate=true
    }
    return clamp(center.distanceTo(camera.position)/1280)*3.55+.14
  }
  const strengths=[0,0,0,0],fallDistance=[0,0,0,0]
  let state=null,lastKey='',clock=0,windLevel=0,dir=0,light=1,thunder=false,burst=0,until=2.25,leafStep=-1
  let driftX=0,driftZ=0,veil=0,rumbleIn=0
  const clouds={晴:.032,多云:.39,阴:.76,小雨:.68,中雨:.81,大雨:.95,雷雨:1,雷暴:1,小雪:.73,大雪:.94,雨夹雪:.85,大风:.32,冰雹:.88,沙尘:.75,霜冻:.18,雾:.77,大雾:.86}
  function update(next){
    // Driveways, outlying buildings and the refined terrain are added later.
    if(!state){scene.traverse(bind);blockMap.value=localRoofAtlas(THREE,scene,groundHeight)}
    blockCenter.value.set(next.x||0,-(next.y||0))
    state=next
    const {w={},term=0,season:q='春',offset=0,length=15,hour=12,mode='play',snow=0,moisture=45,pond=0}=next
    const type=w.type||'晴'
    const stamp=[next.day,next.moonPhase,type,q,term,offset,length,next.high,Math.round(hour*600),mode,Math.round(snow),Math.round(moisture),Math.round(pond),w.wind,w.mm,w.frost,w.cover,w.cirrus,w.stratus,w.scale,w.skyPhase,w.bearing,w.shower,w.gust,w.tint,w.clarity,next.cleared,next.yardClear].join('/')
    if(stamp===lastKey)return
    lastKey=stamp
    const k=Math.max(0,['春','夏','秋','冬'].indexOf(q)),t=clamp(((term%6)+offset/Math.max(1,length))/6)
    const a=k===0?1-.55*t:0,b=k===1?1:k===0?.55*t:k===2?.77*(1-t):0,c=k===2?1-b:0
    season.value.set(a,b,c,1-a-b-c)
    const step=k===3?0:k===0?Math.round(3+13*clamp(t*1.3)):k===1?(t>.83?17:16):t<.55?17:Math.round(16*(1-clamp((t-.55)/.48)))
    if(step!==leafStep){
      for(const {geo,counts,merged} of plants)geo.setDrawRange(0,counts[merged?Math.max(4,step):step])
      leafStep=step
      renderer.shadowMap.needsUpdate=true
    }
    const cloudiness=w.cover??clouds[type]??.38,system=w.system||type
    const dust=w.dust??+(type==='沙尘'),snowing=/雪/.test(system)
    const shower=w.shower??1,mist=w.mist??+(/雾/.test(type)),rime=w.rime??+(type==='霜冻')
    const sheet=w.stratus??clamp((cloudiness-.39)*2.5)
    const scale=w.scale??1
    // Keep a stable scale while successive hourly forecasts change coverage.
    decks.value.set(sheet,w.cirrus??.33*(1-sheet),1+(scale-1)*(w.pinned?1:.21),Math.min(1,1.37*mist+(snowing?.52*shower:0)))
    sunDir.value.fromArray(meadowSunDirection(hour,term))
    const lunar=valleyLunar(next.day??0,hour,term,next.moonPhase)
    moonDir.value.fromArray(lunar.dir)
    moonInfo.value.set(Math.sin(2*Math.PI*lunar.p),-Math.cos(2*Math.PI*lunar.p),lunar.illum,0)
    const moonlight=lunar.illum*clamp(moonDir.value.y*3.1)
    const altitude=sunDir.value.y
    const ramp=(l,h,x)=>{const t=clamp((x-l)/(h-l));return t*t*(3-2*t)}
    // Natural sunshowers require low, unobscured sun. The selected
    // rainbow keeps its apex above the hills even at solar noon.
    const axis=sunDir.value,manualBow=w.bow
    const recent=w.mm>0||pond>3||type==='多云'&&moisture>66
    const sunlight=ramp(.018,.17,altitude)*(1-ramp(.35,.61,altitude))
    const bowIntensity=manualBow?(altitude<0?.58:1):recent&&!snowing&&!dust&&!mist?
      sunlight*(1-ramp(.37,.61,cloudiness))*ramp(.06,.23,cloudiness):0
    const elevation=manualBow?Math.min(.31,Math.max(.155,altitude)):altitude
    const lateral=Math.sqrt((1-elevation*elevation)/Math.max(.000001,axis.x*axis.x+axis.z*axis.z))
    rainbow.value.set(-axis.x*lateral,-elevation,-axis.z*lateral,bowIntensity)
    const dark=1-ramp(-.227,.016,altitude),clear=1-ramp(.10,.70,cloudiness)
    const warm=(1-ramp(.164,.436,altitude))*(1-dark)
    const glow=warm*clear
    solar.value.set(warm,dark,clear,dust)
    beam.copy(altitude<0?moonDir.value:sunDir.value)
    beam.y=Math.max(.036,beam.y);beam.normalize()
    const storm=/大雨|雷雨|雷暴|冰雹/.test(system)?shower:0,electric=/雷雨|雷暴|冰雹/.test(system)
    windLevel=Math.max(Number(w.wind)||0,6*dust,4*storm,.65)
    dir=w.bearing??.42+Math.sin(term*.63+offset*.14)*.86
    const clarity=w.clarity??.66,tint=w.tint??.48
    wind.value.y=Math.cos(dir)*windLevel*.21
    wind.value.z=Math.sin(dir)*windLevel*.21
    wind.value.w=+!!next.yardClear
    const ice=system==='冰雹',rain=/雨|雷暴/.test(system)||ice
    const cover=Math.max(clamp(Math.sqrt(Math.max(0,snow)/50)),shower*(system==='大雪'?.74:system==='小雪'?.31:0))
    wet.value.set(cover,clamp((moisture-36)/81+(rain?.58*shower:0)),Math.max(rime,w.frost?.34:0),+!!next.cleared)
    strengths[0]=rain?shower*(ice?.45:storm?1:system==='中雨'?.55:system==='雨夹雪'?.25:.19):0
    strengths[1]=snowing?(w.blizzard?1:shower)*(system==='大雪'?1:.24):0
    strengths[2]=ice?.66+.34*ramp(.42,.76,shower):0;strengths[3]=dust||(+!!(type==='大风')*.25)
    // Keep rotating clouds independent of wind changes, avoiding a spinning
    // sky when the breeze veers. The manual variants have distinct orientations.
    const slant=baseBearing(w)
    fronts.value.set(Math.cos(slant),Math.sin(slant),clarity*(1-mist)*(1-dust),rain?shower:0)
    const pools=clamp(Math.max(pond/100,(moisture-79)/34,storm*.59,strengths[0]*.55))
    waterFX.value.set(pools,strengths[0],clock,clamp(cover*cover*1.22))
    const map=mode==='map'
    airFX.value.set(cloudiness,mist,Math.max(strengths[0],strengths[2]),strengths[1])
    effects[0].obj.material.opacity=(.235+strengths[0]*.153)*(map?.86:1.)
    effects[1].obj.material.size=(.044+strengths[1]*.031)*(map?1.19:1.)
    effects[1].obj.material.opacity=map?.8:.94
    if(thunder&&map!==!!flowFX.value.w){burst=0;until=1.25}
    flowFX.value.w=+map
    thunder=electric&&(w.pinned||storm>.48)
    if(!thunder){burst=0;until=2.25;rumbleIn=0}
    cloud.value.y=cloudiness
    cloud.value.w=storm*(electric?1:.82)||strengths[0]*.26
    light=(1-(.86-.075*moonlight)*dark-.29*warm)*(1-.31*cloudiness)*(1-.17*storm)
    haze.set(0xb2cde1).lerp(C(0xd8c7af),tint*(1-.68*clarity)).lerp(C(hour<13?0xf5b981:0xffab75),glow).lerp(C(0x94a5b4),cloudiness)
    zenith.value.set(0x19568b).lerp(C(0x5792b9),.87-.75*clarity).lerp(C(0x36356f),glow).lerp(C(0x64778d),cloudiness*cloudiness)
    if(dust){haze.lerp(C(0xbf8853),dust);zenith.value.lerp(C(0x946c49),dust)}
    if(storm){haze.lerp(C(0x59677b),storm*(electric?.82:.53));zenith.value.lerp(C(electric?0x303d52:0x516178),storm)}
    if(mist){haze.lerp(C(0xc1cdd1),mist);zenith.value.lerp(C(0xbac6cb),mist)}
    if(rime){haze.lerp(C(0xc0d4e0),.66*rime);zenith.value.lerp(C(0x90afcf),.52*rime)}
    haze.lerp(C(0x293754),dark)
    zenith.value.lerp(C(0x040922),dark)
    fog.color.copy(haze)
    veil=(.00051+.00058*(1-clarity))*(next.high?.72:1)+.00039*cloudiness+.017*dust+mist*(next.high?.005:.019)
      +.00138*storm+.00064*(rain||snowing?shower:0)+(system==='大雪'?.004*shower:0)
    if(w.blizzard)veil*=1.42
    if(dust)veil+=.009*dust*(.76+.3*Math.sin(clock*.7))
    fog.density=veil
    sun.color.set(0xfffbf4).lerp(C(0xffdb9f),tint*.67).lerp(C(0xffab62),glow).lerp(C(0xe2edff),cloudiness*.84).lerp(C(0xb5ceff),dark)
    sun.intensity=((3.72+.57*warm-.38*cover)*ramp(-.009,.19,altitude)+.33*dark*moonlight)*(1-.93*cloudiness)
    sky.color.set(0xcee1ff).lerp(C(0xe2ecfc),cloudiness*.88).lerp(C(0xc7b6cd),glow*.52).lerp(C(0x9bb5e7),dark)
    if(dust)sky.color.lerp(C(0xfcd7aa),dust)
    sky.groundColor.set(0xb7997a).lerp(C(0xdfedf8),Math.max(wet.value.x,k===3?.55:0))
    sky.groundColor.lerp(C(0x969ec2),dark)
    back.intensity=.19*light;fill.intensity=.094*light
    back.color.set(0xe8f4ff);fill.color.copy(sun.color)
    sky.intensity=(1.06+.85*cloudiness+.5*dark)*light
  }
  const forward=new V()
  function baseBearing(w){
    return w.skyPhase===undefined?.45:w.skyPhase*.052
  }
  function tick(dt,time){
    if(!state)return
    const step=Math.max(0,Math.min(.28,dt||0))
    clock+=step;wind.value.x+=step*(1.45+windLevel*.47)
    const map=state.mode==='map'
    if(map){
      // Keep the map usable while preserving differences in visibility.
      // An orbit can be kilometres above a valley, e.g. overview zoom.
      const target=state.focus||state
      const h=terrain(target.x||0,-(target.y||0))
      const range=state.range||Math.max(80,(camera.position.y-h)/Math.max(.24,-camera.getWorldDirection(forward).y))
      fog.density=Math.min(veil,(.115+.53*Math.sqrt(veil/.052))/range)
      if(camera.far<58000){camera.far=58000;camera.updateProjectionMatrix()}
    }
    banks.visible=!!(map||state.high)&&airFX.value.x>.19
    waterFX.value.z=clock
    cloud.value.x+=step*(.0022+.00034*windLevel)
    sun.position.copy(sun.target.position).addScaledVector(beam,46)
    if(thunder){
      until-=step
      if(rumbleIn>0&&(rumbleIn-=step)<=0)state?.rumble?.()
      if(until<=0){rumbleIn=lightning();burst=.65+.35*cloud.value.w;until=6+Math.random()*7+9*(1.-cloud.value.w)}
      else burst*=Math.exp(-step*6.4)
    }
    for(const {obj,mat,width} of bolts){
      obj.visible=thunder&&burst>.041
      mat.opacity=burst*(width>.2?.29:1)
    }
    cloud.value.z=burst
    sky.intensity=(1.06+.85*cloud.value.y+.5*solar.value.y)*light+burst*.87
    back.intensity=.19*light+burst*1.44
    camera.getWorldDirection(forward)
    const phase=state.w?.skyPhase??0,gustiness=state.w?.gust??.45
    squallInfo.value.set(phase,clock)
    const squall=phase+.012*camera.position.x+.0068*camera.position.z-clock*.16
    const cell=.5+.31*Math.sin(squall)+.19*Math.cos(phase*4.8+clock*.27+camera.position.z*.019)
    const air=windLevel*(.85+gustiness*(.79*cell-.21+.18*Math.sin(clock*.79)))
    wind.value.y=Math.cos(dir)*air*.21
    wind.value.z=Math.sin(dir)*air*.21
    driftX+=Math.cos(dir)*air*step
    driftZ+=Math.sin(dir)*air*step
    // A high cloud bank crosses a much smaller angle than nearby rain.
    // Keep particle velocities intact and slow its ground shadow with it.
    advection.value.set(.00094*driftX+phase-camera.position.x*.00084,.00094*driftZ-.53*phase-camera.position.z*.00084)
    flowFX.value.x=driftX*.134+phase*139.
    flowFX.value.y=driftZ*.134-phase*76.
    const sweep=.47+.74*cell
    waterFX.value.y=clamp(strengths[0]*sweep)
    for(let k=0;k<effects.length;k++){
      const {obj,geom,attr,seeds,count,lines}=effects[k]
      obj.visible=strengths[k]>0
      if(!obj.visible)continue
      const N=Math.floor(count*clamp(strengths[k]*(k<3?sweep:1))),p=attr.array,span=map?47:k===1?23:29
      const lead=map?18:7,extent=map?30:17
      const cx=camera.position.x+forward.x*lead,cz=camera.position.z+forward.z*lead
      const floor=camera.position.y+(map?forward.y*lead-extent*.5:-11.5)
      const fall=[6.7+4.8*strengths[0],1.15,12.85,.18][k]
      fallDistance[k]+=fall*step
      const drag=[.64,.37,.38,1.52][k],gust=drag*air
      const dx=Math.cos(dir)*gust,dz=Math.sin(dir)*gust
      geom.setDrawRange(0,N*(lines?2:1))
      const wrap=x=>x-span*Math.floor(x/span+.5)
      for(let i=0,j=0;i<N;i++){
        const weight=.83+.39*seeds[4*i+3],t=clock*weight,dy=seeds[4*i+1]*extent-fallDistance[k]*weight
        let y=dy-extent*Math.floor((dy-floor)/extent)
        const x=cx+wrap(seeds[4*i]*span+driftX*drag*weight-cx+(k===1?.32*Math.sin(t*2+y):0))
        const z=cz+wrap(seeds[4*i+2]*span+driftZ*drag*weight-cz)
        if(k===2&&!map){
          const ground=terrain(x,z),gap=ground-y
          if(gap>0&&gap<3.8){
            const u=gap<2.36?gap/2.36:(gap-2.36)/1.44
            y=ground+.018+(gap<2.36?1.54:.54)*u*(1.-u)*weight
          }
        }
        if(y<3.52&&underRoof(x,-z,y))y=-10
        const near=map?6:1
        if(Math.abs(y-camera.position.y)<near&&Math.abs(x-camera.position.x)<near&&Math.abs(z-camera.position.z)<near)y=floor
        p[j++]=x;p[j++]=y;p[j++]=z
        if(lines){
          const exposure=(.012+.009*strengths[0])*(.77+seeds[i*4+3]*.46)*(map?1.36:1.)
          p[j++]=x-dx*exposure;p[j++]=y+fall*exposure;p[j++]=z-dz*exposure
        }
      }
      attr.needsUpdate=true
    }
  }
  function dispose(){
    for(const [o,m] of swaps)o.material=m
    for(const {o,src,geo} of plants){o.geometry=src;geo.attributes={};geo.dispose()}
    for(const m of clones.values())m.dispose()
    for(const {obj,geom} of effects){scene.remove(obj);obj.material.dispose();geom.dispose()}
    for(const {obj,mat,geom} of bolts){scene.remove(obj);mat.dispose();geom.dispose()}
    scene.remove(banks);banks.geometry.dispose();banks.material.dispose()
    flake.dispose();atlas.map.dispose();earth.value.dispose();crowns.map.value.dispose()
    for(const [o,col,power] of lights){o.color.copy(col);o.intensity=power}
    sky.groundColor.copy(ground)
    dome.renderOrder=-999;dome.material=oldDome;vault.dispose();scene.fog=oldFog;haze.copy(oldHaze)
    renderer.shadowMap.needsUpdate=true
  }
  return {crowns,beam,economy,season,wet,wind,update,tick,dispose,attach:object=>object.traverse(bind)}
}

