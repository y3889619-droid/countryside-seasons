// CC0 material samples from Poly Haven. The game holds one mipmapped array
// for all six materials, sampled in metres with no external requests.
async function loadSurfaceArray(T){
  const buf=atob('@@SURFACES@@')
  const u=new Uint8Array(buf.length)
  for(let i=0;i<u.length;i++)u[i]=buf.charCodeAt(i)
  const data=await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  if(data.byteLength!==640*640*6*4)throw new Error('Surface array has the wrong dimensions')
  const tex=new T.DataArrayTexture(new Uint8Array(data),640,640,6)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.anisotropy=2
  return tex
}
// Each map stores tangent-space normal xy, relative albedo including local
// occlusion, and roughness (grass stores leaf chroma instead). Fade the last 18m at the edge of the study area.
const nearbySurfaces=`
  float areaWeight=1.-smoothstep(282.,300.,length(xz));
  float surfaceFade=(1.-smoothstep(mix(52.,13.,xjEconomy),mix(116.,26.,xjEconomy),xjRange))*areaWeight;
  if(areaWeight>.001&&(xjPaved||xjLand||xjKind==0.)){
    if(xjLand&&xjEconomy<.5){
      vec4 terrace=texture(xjScans,vec3(xz*.037,3.));
      vec4 fieldNoise=texture(xjScans,vec3(mat2(.797,-.604,.604,.797)*xz*.0173,3.));
      float pattern=(terrace.b-.5)*1.21+(fieldNoise.b-.5)*.83;
      float broadGain=clamp(.98+pattern,.63,1.37);
      pigment*=mix(1.,broadGain,areaWeight*(1.-smoothstep(248.,462.,xjRange)));
    }
    if(surfaceFade>.002){
      if(xjPaved||xjLand){
        float clay=xjPaved?smoothstep(.059,.145,pigment.r-pigment.b):1.;
        float scuff=0.; float aged=0.;
        #ifdef LANE_SECTION
          float side=abs(vSection.y),edge=vSection.z-side;
          float shoulder=texture(xjScans,vec3(xz*.651,0.)).b-.5;
          float breakup=texture(xjEarth,vec2(.063,.31)*xz.yx+vSection.xy*vec2(.077,.318)).g-.5;
          float loose=1.-smoothstep(-.065,.115,edge+.23*(grain-.5)+.56*shoulder+.39*breakup);
          clay=vSection.w>.5?loose:1.;
          float tire=abs(side-min(.78,vSection.z*.54)+.06*sin(.57*vSection.x));
          float rib=1.-smoothstep(.014,.031,abs(fract(vSection.x*5.47+abs(tire)*3.05)-.5));
          scuff=(1.-smoothstep(.065,.179,tire))*smoothstep(.9,1.35,vSection.z)*(.27+.73*grain);
          if(vSection.w<.5){
            float tread=(1.-smoothstep(.023,.08,xjPixel))*scuff;
            pigment*=1.-tread*(.087+.22*rib+.15*water);
          }else{
            // Shallow wheel polish and soil creep from the low shoulder.
            float flank=(1.-smoothstep(.08,.69,edge+.35*breakup+.38*shoulder));
            pigment*=1.-(.07+.18*smoothstep(.16,.68,grain))*scuff-.12*flank;
            if(vSection.w<1.5){
              float run=vSection.x;
              float seed=floor(run/3.78);
              float slabID=xjHash(vec2(seed,1.02));
              // Short branching shrinkage cracks. Fade the line below a pixel.
              float lateral=vSection.y*sign(slabID-.5);
              float phase=fract(run/3.78)*3.78-1.-1.4*slabID;
              float crack=phase+.33*lateral+.087*sin(lateral*3.7+seed)+.034*sin(lateral*13.83)+breakup*.103+.032*shoulder;
              float lip=abs(crack)-.006;
              float fork=abs(crack+.63*(lateral-.69)+.023*sin(lateral*21.4))-.003;
              float line=min(lip,mix(1.,fork,smoothstep(.68,.72,lateral)));
              aged=(1.-smoothstep(-.003,.006+min(.04,xjPixel),line))*smoothstep(.84,.93,slabID)*
                    smoothstep(.04,.93,lateral)*(1.-smoothstep(.016,.055,xjPixel));
              float lime=.036*(1.-smoothstep(.0,.08,abs(crack)))*smoothstep(.89,.99,slabID);
              pigment*=1.-aged*.68+lime;
              pigment*=vec3(1.,.997,.986)-vec3(.108,.16,.24)*flank*(.8+breakup);
            }
            pigment=mix(pigment,vec3(.266,.195,.121),loose*.81);
            float grit=(1.-smoothstep(.02,.34,edge))*(.016+.22*grain);
            pigment*=vec3(1.,1.-.33*grit,1.-grit);
          }
        #endif
        vec4 scan;
        vec4 stains=xjEconomy>.5?vec4(.5):texture(xjScans,vec3(mat2(.91,.41,-.41,.91)*xz*.122,4.));
        if(xjPaved){
          vec4 slab=texture(xjScans,vec3(xz*.343,2.));
          #ifdef LANE_SECTION
            // Orient the broom finish across the pour. Joint dirt oxidises unevenly.
            vec4 brush=texture(xjScans,vec3(vSection.xy*vec2(.72,.44),2.));
            slab=mix(slab,brush,.63);
          #endif
          vec4 soil=texture(xjScans,vec3(xz*.327,0.));
          scan=mix(slab,soil,clay);
          float contrast=clamp(1.+(scan.b-.5)*mix(2.25,2.45,clay)+(stains.b-.5)*1.24,.28,1.68);
          pigment*=mix(1.,contrast,surfaceFade);
        }else{
          vec4 gravel=texture(xjScans,vec3(xz*.303,0.));
          vec4 weeds=texture(xjScans,vec3(mat2(.826,.564,-.564,.826)*xz*.363,1.));
          vec4 clods=xjEconomy>.5?gravel:texture(xjScans,vec3(xz*.543,5.));
          float mosaic=texture2D(xjEarth,xz*.0689).g-.5;
          float blade=weeds.a-.49;
          float grassiness=.386+2.2*(pigment.g-pigment.r*.78)+.55*(grain-.5)+.63*(stains.b-.5)+1.07*mosaic;
          float backland=smoothstep(2.8,12.,max(abs(xz.x)-8.,abs(xz.y)-3.));
          // Foot traffic connects the worn garden track across its irregular ends.
          float track=1.-smoothstep(.15,.92,max(abs(xz.x),abs(xz.y-24.)-5.)+.47*mosaic);
          float coverMask=backland*(1.-track)*smoothstep(.118,.515,grassiness+.28*blade);
          float pasture=coverMask*(.51+.47*clamp(xjSeason.x+xjSeason.y,0.,1.));
          vec4 loam=mix(gravel,clods,smoothstep(.21,.65,grain+.82*mosaic));
          scan=mix(loam,weeds,pasture);
          scan.a=mix(loam.a,.91,pasture);
          // Preserve each scanned blade's colour separately from its luminance.
          float leaf=smoothstep(-.31,.23,blade);
          vec3 matHue=mix(vec3(1.03,.84,.46),vec3(.47,.87,.23),leaf);
          matHue=mix(matHue,vec3(1.14,.87,.58),.76*xjSeason.z+.91*xjSeason.w);
          vec3 rawSoil=mix(vec3(1.19,.84,.527),vec3(1.09,.82,.55),.7*grain);
          float lum=dot(pigment,vec3(.29,.6,.11));
          vec3 palette=mix(rawSoil,matHue,pasture);
          pigment=mix(pigment,lum*palette,((xjLand&&xjKind!=6.)?.77:.32)*surfaceFade);
          pigment=mix(pigment,vec3(.272,.192,.123),track*.78*surfaceFade);
          float localLight=clamp(.97+mix(2.56,2.06,pasture)*(scan.b-.5)+.68*(stains.b-.5)+.16*mosaic,.13,1.99);
          pigment*=mix(1.,localLight,surfaceFade);
        }
        float strength=surfaceFade*(1.-.93*xjWet.x)*(1.-.82*puddle);
        scanNormal.xz=(scan.xy-vec2(.502))*strength*(xjPaved?mix(1.71,1.4,clay):1.52);
        scanRough=scan.a;scanWeight=strength;
      }else{
        // The walls already have the original masonry courses and white tiles.
        // Keep their mortar joints and add the small surface relief of the finish.
        vec3 wallNormal=normalize(cross(dFdx(xjPt.xyz),dFdy(xjPt.xyz))+vec3(.0000001));
        vec3 na=abs(wallNormal);
        vec3 axis=na.y>.74?vec3(1.,0.,0.):normalize(vec3(.0001+na.z,0.,na.x));
        vec2 uv=vec2(dot(axis,xjPt.xyz),na.y>.74?xz.y:-xjPt.y);
        vec4 fine=texture(xjScans,vec3(uv*.675,2.));
        vec4 coarse=texture(xjScans,vec3(uv*.401,4.));
        vec4 stone=xjEconomy>.5?vec4(.5):texture(xjScans,vec3(uv*vec2(.395,.134),0.));
        float red=smoothstep(.036,.183,pigment.r-pigment.g);
        float gloss=smoothstep(.25,.61,min(min(pigment.r,pigment.g),pigment.b));
        float mottle=.69*(fine.b-.5)+.58*(coarse.b-.5)+.36*(stone.b-.5);
        float roof=step(.53,na.y);
        float fineWear=clamp(1.+mottle*(1.-.41*gloss+.33*red),.65,1.38);
        pigment*=mix(1.,fineWear,surfaceFade);
        // Polished ceramic is cooler and smoother than rough loess render.
        if(xz.y>-11.7&&xz.y<1.95&&xz.x> -7.59&&xz.x<10.2&&na.y<.21){
          float enamel=smoothstep(.59,.88,min(pigment.r,pigment.g))*(1.-smoothstep(.092,.19,pigment.r-pigment.b));
          pigment*=mix(vec3(1.),vec3(1.13,1.15,1.19),enamel);
          float quilt=step(xz.y,-7.4)*step(-7.9,xz.y)*step(xjPt.y,2.46)*step(.35,xjPt.y)*
             (1.-smoothstep(.51,.545,min(min(abs(xz.x+3.65),abs(xz.x-.388)),min(abs(xz.x-6.044),abs(xz.x-7.24)))));
          pigment*=1.+quilt*(.086*(1.-smoothstep(.002,.007,xjPixel))*sin(uv.x*890.)*sin(uv.y*952.)-.12*(1.-smoothstep(.43,.68,xjPt.y)));
        }
        scanNormal=(axis*(fine.x-.502)+(roof>.5?vec3(0.,0.,1.):vec3(0.,-1.,0.))*(fine.y-.502))*.82*surfaceFade;
        scanRough=mix(.86,.44,gloss)+.11*(coarse.b-.5);
        scanWeight=surfaceFade;
      }
    }
  }
`

