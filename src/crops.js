// Field appearance for the GLB exported by work/v3/crops.py.
// Each plant stays rooted in its original raised ridge. No new render passes
// or animation loop; all deformation is cached between changes to the field.
function createCrops(THREE,world,bench={y:0,z:0}){
  const clamp=x=>Math.max(0,Math.min(x,1))
  function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
  function hash(x,z){const u=Math.sin(x*27.73+z*89.59)*43758.5453;return u-Math.floor(u)}
  const plot=()=>({parts:[],roots:[],soil:null,marks:null,progress:-1,age:-1,water:-1,loss:-1})
  const corn=plot(),potato=plot(),slots=Object.create(null)
  world.traverse(o=>{
    if(!o.isMesh)return
    const n=o.name.replace(/[·._\s]+/g,' ').trim()
    if(/^(Maize (stalks|leaves|golden ears|tassels)|PotatoLeaves|Harvest[012]|LoessPotato|LoessMaize|FurrowEdges)$/.test(n))slots[n]=o
  })
  // Keep growth, harvest and germination in the source plot's local frame.
  // In particular the three dug potato specimens have their own origins.
  for(const o of Object.values(slots)){o.position.y+=bench.z;o.position.z-=bench.y}
  function soil(field,o){
    const c=o?.geometry.attributes.color
    if(c)field.soil={p:o.geometry.attributes.position,c,base:c.array.slice()}
  }
  soil(corn,slots.LoessMaize);soil(potato,slots.LoessPotato)
  function piece(field,o,kind){
    if(!o)return null
    const geo=o.geometry,p=geo.attributes.position,c=geo.attributes.color
    const part={o,geo,p,c,pos:p.array.slice(),col:c?.array.slice(),kind,groups:[],active:false}
    p.setUsage(THREE.DynamicDrawUsage)
    if(c)c.setUsage(THREE.DynamicDrawUsage)
    field.parts.push(part)
    return part
  }
  function root(field,x,y,z){
    const r={x,y,z,id:hash(x,z),d:hash(z+21,x),lean:hash(x+3,z)*.66+.25}
    field.roots.push(r);return r
  }
  function group(part,r,start,count,anchor=-1,level=-1){
    const p=part.pos,j=anchor*3
    part.groups.push({r,start,end:Math.min(part.p.count,start+count),
      ax:anchor<0?r.x:p[j],ay:anchor<0?r.y:p[j+1],az:anchor<0?r.z:p[j+2],level})
  }
  // In the source each maize stalk is five rings of seven vertices. The
  // adjoining leaves and tassels follow the same per-plant order.
  const stalk=piece(corn,slots['Maize stalks'],'stalk')
  const blades=piece(corn,slots['Maize leaves'],'blade')
  const silk=piece(corn,slots['Maize tassels'],'silk')
  const ears=piece(corn,slots['Maize golden ears'],'ear')
  if(stalk){
    for(let i=0;i+35<=stalk.p.count;i+=35){
      let x=0,z=0
      for(let k=i;k<i+7;k++){x+=stalk.pos[3*k];z+=stalk.pos[3*k+2]}
      const n=corn.roots.length,r=root(corn,x/7,.045,z/7)
      group(stalk,r,i,35)
      if(blades)for(let k=0;k<8;k++){
        const j=n*176+k*22
        group(blades,r,j,22,j,k)
      }
      if(silk)group(silk,r,n*72,72,n*72)
    }
    // Taller plants can have two ears, so use the nearest stalk by position.
    if(ears)for(let i=0;i<ears.p.count;i+=332){
      let nearest,dist=Infinity
      for(const r of corn.roots){
        const q=(r.x-ears.pos[3*i])**2+(r.z-ears.pos[3*i+2])**2
        if(q<dist){dist=q;nearest=r}
      }
      if(nearest)group(ears,nearest,i,332,i)
    }
  }
  const leaves=piece(potato,slots.PotatoLeaves,'vine')
  if(leaves){
    const idx=leaves.geo.index?.array
    // Original batches interleave 430-vertex bushes and short wild grasses.
    for(let i=0,j=0;i<leaves.p.count;){
      // Grass fans sometimes also start with two consecutive indices, but
      // never start with the bush's first edge (i, i + 1).
      const grass=idx&&(idx[j]!==i||idx[j+1]!==i+1)
      const n=grass?54:430
      const r=root(potato,leaves.pos[i*3],.072,leaves.pos[i*3+2])
      r.grass=!!grass
      group(leaves,r,i,n)
      i+=n;j+=grass?54:1110
    }
  }
  for(let i=0;i<3;i++){
    const a=piece(potato,slots['Harvest'+i],'harvest')
    if(!a)continue
    // A dug sample comprises two full bushes, eight tubers, and loose clods.
    // Only draw the vine prefix before the harvest window.
    for(let k=0;k<2;k++){
      const start=k*430,r=root(potato,a.pos[3*start],k?.062:.081,a.pos[3*start+2])
      r.id=hash(r.x+a.o.position.x,r.z+a.o.position.z)
      r.local=true
      r.origin=a.o.position
      group(a,r,start,430)
    }
  }
  // Subtle dark seed pockets with a small top ridge distinguish a sown row
  // from bare ground even while the seedlings are still below the surface.
  const fieldMat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.94})
  function mesh(name,points,hues,indices){
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
    geo.setAttribute('color',new THREE.Float32BufferAttribute(hues,3))
    geo.setIndex(indices);geo.computeVertexNormals()
    const o=new THREE.Mesh(geo,fieldMat)
    o.name=name;o.position.set(0,bench.z,-bench.y);o.receiveShadow=true;o.visible=false;world.add(o)
    return o
  }
  function sowMarks(field){
    if(!field.soil)return
    const pts=[],cols=[],idx=[],p=field.soil.p.array
    const rings=[new THREE.Color(0x6b442b),new THREE.Color(0x845337),new THREE.Color(0xa26b42)]
    for(const r of field.roots){
      if(r.local||r.grass)continue
      let near=Infinity,top=0
      for(let i=0;i<p.length;i+=3){
        const d=(p[i]-r.x)**2+(p[i+2]-r.z)**2
        if(d<near){near=d;top=p[i+1]}
      }
      r.top=top
      const start=pts.length/3,s=(field===corn?.095:.122)*(1+.24*r.id)
      r.seedStart=start
      for(let ring=0;ring<3;ring++)for(let j=0;j<8;j++){
        const a=j*Math.PI/4+r.id*.23
        const size=s*[1,.66,.15][ring]*(.89+.2*hash(r.x+j,r.z))
        pts.push(r.x+Math.cos(a)*size,top+[-.034,.018,.030][ring]+.009*hash(j,r.d),r.z+Math.sin(a)*size*1.22)
        const c=rings[ring],v=.80+.34*hash(r.d,j)
        cols.push(c.r*v,c.g*v,c.b*v)
        if(ring){
          const l=start+(ring-1)*8+j,m=start+(ring-1)*8+(j+1)%8
          idx.push(l,l+8,m,m,l+8,m+8)
        }
      }
      for(let j=1;j<7;j++)idx.push(start+16,start+17+j,start+16+j)
    }
    if(pts.length)field.marks=mesh(field===corn?'SownCorn':'SownPotato',pts,cols,idx)
  }
  sowMarks(potato);sowMarks(corn)
  // Bud clusters are attached to actual terminal leaves. Each cluster is
  // recalculated only on a growth or stress change, never in the render loop.
  const blooms=[],flowerPos=[],flowerCol=[],flowerIndex=[]
  if(leaves)for(const g of leaves.groups){
    if(g.r.grass||g.r.id<.24)continue
    let tip=g.start
    for(let i=g.start+1;i<g.end;i++)if(leaves.pos[3*i+1]>leaves.pos[3*tip+1])tip=i
    for(let j=0;j<3;j++){
      const n=flowerPos.length/3,a=g.r.id*9+j*2.39
      const x=Math.sin(a)*.028,z=Math.cos(a)*.028
      const color=g.r.d<.38?[.63,.47,.80]:[.86,.82,.78]
      flowerPos.push(x,.017,z);flowerCol.push(.89,.50,.044)
      for(let k=0;k<10;k++){
        const b=a+k*Math.PI/5,s=k%2?.015:.028
        flowerPos.push(x+s*Math.cos(b),.021+.008*Math.sin(b),z+s*Math.sin(b))
        flowerCol.push(...color);flowerIndex.push(n,n+1+(k+1)%10,n+1+k)
      }
      blooms.push({n,tip,g})
    }
  }
  const flowers=blooms.length?mesh('PotatoBloom',flowerPos,flowerCol,flowerIndex):null
  if(flowers)flowers.frustumCulled=false
  // Recover the home furrows from the imported plants themselves. The gap
  // through the maize, the sparse ends and the three dug samples are not a
  // rectangular grid. Keep the original plants in their Blender positions.
  const homeNodes=[],masks=[]
  function harvestBeds(field,crop){
    const maize=field===corn
    const columns=[]
    for(const r of field.roots.filter(r=>!r.local).sort((a,b)=>a.x-b.x)){
      let col=columns[columns.length-1]
      if(!col||r.x-col.first>.38){
        col={first:r.x,x:0,roots:[]}
        columns.push(col)
      }
      col.roots.push(r)
      col.x+=(r.x-col.x)/col.roots.length
    }
    if(!columns.length)return
    for(const r of field.roots)if(r.local){
      const x=r.origin.x
      const col=columns.reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b)
      col.roots.push(r)
    }
    for(const [i,col] of columns.entries()){
      const segments=new Map(),row=(maize?'hc':'hp')+i.toString(36)
      for(const r of col.roots){
        if(r.grass)continue
        const x=r.local?r.origin.x:r.x,y=r.local?-r.origin.z:bench.y-r.z
        const j=clamp((y-bench.y+(maize?12.8:12.88))/(maize?5.22:5.72))
        const segment=Math.min(3,Math.floor(j*4))
        if(!segments.has(segment))segments.set(segment,[])
        segments.get(segment).push({r,x,y})
      }
      for(const [j,list] of [...segments].sort(([a],[b])=>a-b)){
        const x=list.reduce((sum,p)=>sum+p.x,0)/list.length
        const y=list.reduce((sum,p)=>sum+p.y,0)/list.length
        const node={id:row+'.'+j,row,parcel:maize?-1:-2,crop,source:'home',x,y,u:0,v:1}
        const mask={node,hidden:false,runs:[]}
        for(const {r} of list)r.mask=mask
        homeNodes.push(node);masks.push(mask)
      }
    }
    // Keep immutable index runs, including the ears and tassels that use
    // separate buffers. No vertex animation or day change can regrow a
    // harvested segment. Replanting restores these exact triangles.
    function bind(o,groups,whole=false){
      const geo=o?.geometry,index=geo?.index
      if(!index||!groups.length)return
      const owners=new Array(geo.attributes.position.count)
      if(whole)owners.fill(groups[0].r.mask)
      else for(const {r,start,end} of groups)owners.fill(r.mask,start,end)
      const a=index.array
      index.setUsage(THREE.DynamicDrawUsage)
      for(let start=0,end;start<a.length;start=end){
        const mask=owners[a[start]]
        end=start+3
        while(end<a.length&&owners[a[end]]===mask)end+=3
        if(mask)mask.runs.push({geo,start,end,source:a.slice(start,end)})
      }
    }
    for(const part of field.parts)bind(part.o,part.groups,part.kind==='harvest')
    bind(field.marks,field.roots.filter(r=>r.seedStart!==undefined).map(r=>({r,start:r.seedStart,end:r.seedStart+24})))
    if(!maize)bind(flowers,blooms.map(({g,n})=>({r:g.r,start:n,end:n+11})))
  }
  harvestBeds(corn,'corn');harvestBeds(potato,'potato')
  function setHomePicked(ids){
    const normals=new Set()
    for(const mask of masks){
      const hide=ids.has(mask.node.id)
      if(hide===mask.hidden)continue
      mask.hidden=hide
      for(const {geo,start,end,source} of mask.runs){
        const index=geo.index
        if(hide)index.array.fill(0,start,end)
        else{index.array.set(source,start);normals.add(geo)}
        index.needsUpdate=true
      }
    }
    for(const geo of normals)geo.computeVertexNormals()
  }
  bench.harvest={nodes:homeNodes,apply:setHomePicked}
  function wetSoil(s,water,sown){
    if(!s)return
    const a=s.c.array,b=s.base
    const k=sown?.99-.28*smooth(33,97,water)+.11*(1-smooth(3,23,water)):1
    for(let i=0;i<a.length;i++)a[i]=b[i]*k
    s.c.needsUpdate=true
  }
  function growth(plot,f,day,hidden){
    const isCorn=plot===corn,exists=!!f
    const progress=exists?Math.round(clamp(f.progress||0)*250)/250:-1
    const water=exists?Math.round(f.water??50):-1
    const loss=exists?Math.round(clamp(f.loss||0)*200)/200:-1
    const age=exists?Math.min(4,Math.max(0,day-(f.day??day))):-1
    const changed=plot.progress!==progress||plot.water!==water||plot.loss!==loss||plot.age!==age
    if(changed){
      if(plot.water!==water||plot.age!==age)wetSoil(plot.soil,water+(4-age)*2,exists)
      plot.age=age;plot.progress=progress;plot.water=water;plot.loss=loss
      const first=isCorn?.053:.076
      const emerged=exists&&progress>=first
      if(plot.marks)plot.marks.visible=exists&&progress<first+.117
      const drought=1-smooth(4,31,water)
      const flood=smooth(86,100,water)
      const stress=Math.max(drought,.68*flood)
      const development=smooth(first,isCorn?.68:.53,progress)
      const yellow=smooth(isCorn?.698:.686,.996,progress)
      for(const r of plot.roots){
        const bad=clamp((loss-r.id)*3.9+.38)*.82+.17*Math.max(loss,0)
        const growth=clamp(development*(1.11-.19*r.d))
        const basal=first+.033*r.d
        r.scale=(.067+.933*growth)*(.02+.98*smooth(basal-.019,basal+.035,progress))
        r.dry=clamp(yellow*.91+stress*.44+bad*.67)
        r.blown=bad
        r.size=(.138+.862*Math.sqrt(growth))*(1-.46*bad-.13*stress)
        r.height=r.scale*(1-(isCorn?.21:.41)*stress-.71*bad)*(isCorn?1:1-.26*yellow)
        r.bend=r.lean*(bad*.85+.08*stress)*r.scale
        r.ground=(r.top??r.y)+.001
      }
      for(const a of plot.parts){
        const ear=a.kind==='ear',silk=a.kind==='silk',blade=a.kind==='blade',dug=a.kind==='harvest'
        a.active=emerged&&(!ear||progress>.586&&loss<1)&&(!silk||progress>.485&&loss<1)
        if(!a.active)continue
        if(dug){
          const n=progress<.934||loss>=1?0:Math.max(1,Math.round(8*(1-.83*loss)*(.28+.72*smooth(.934,.997,progress))))
          a.geo.setDrawRange(0,n===8?Infinity:2220+657*n)
        }
        const p=a.p.array,c=a.c?.array,orig=a.pos,tint=a.col
        for(const g of a.groups){
          const {r,ax,ay,az}=g
          const size=ear?smooth(.581,.836,progress):silk?smooth(.478,.602,progress):
            blade?smooth(first-.022+g.level*.032,first+.064+g.level*.037,progress):1
          // Wider mature leaf sprays close each row without duplicating the
          // harvestable ears, growing the tubers or changing the root masks.
          const spread=blade?1+.16*development:a.kind==='vine'&&!r.grass?1+.21*development:1
          const sx=r.size*(r.grass?.7:spread),sy=r.height
          const dz=r.ground*(1-r.scale)+r.y*r.scale
          const ripen=ear?smooth(.746,.967,progress):silk?smooth(.54,.72,progress):0
          const dry=clamp(r.dry+(blade?(.49-g.level/7)*.33:0))
          const droop=(blade?.36:.105)*(.86*r.blown+.51*stress+.31*yellow)
          const faded=.89-.3*r.blown-.06*stress
          for(let i=g.start;i<g.end;i++){
            const k=i*3
            const x=(orig[k]-ax)*size+ax-r.x
            const y=(orig[k+1]-ay)*size+ay-r.y
            const z=(orig[k+2]-az)*size+az-r.z
            const tip=(blade?Math.abs(orig[k]-ax)+Math.abs(orig[k+2]-az):Math.abs(x)+Math.abs(z))
            p[k]=r.x+x*sx+y*r.bend
            p[k+1]=Math.max(.009,dz+y*sy-droop*tip*size*r.scale)
            p[k+2]=r.z+z*sx-y*r.bend*.27
            if(!c)continue
            const j=i*a.c.itemSize
            const bright=.32*tint[j]+.62*tint[j+1]+.06*tint[j+2]
            const tone=(.026+bright)*faded
            const green=clamp(.88-.42*dry-.38*r.blown)
            const red=.45+dry*1.23+.19*(1-development)
            const gold=1.2-dry*.31
            const keep=(1-green)*.56+.035
            const m=ear||silk?ripen:keep
            c[j]=tone*red*(1-m)+tint[j]*m
            c[j+1]=tone*gold*(1-m)+tint[j+1]*m*(1-.24*dry)
            c[j+2]=tone*(.148+dry*.166)*(1-m)+tint[j+2]*m
          }
        }
        a.p.needsUpdate=true
        if(a.c)a.c.needsUpdate=true
        a.geo.computeVertexNormals()
        a.geo.computeBoundingSphere()
      }
      if(!isCorn&&flowers){
        const scale=smooth(.292,.43,progress)*(1-smooth(.53,.675,progress))*(1-stress*.53)
        flowers.visible=scale>.035&&loss<.86
        if(flowers.visible){
          const attr=flowers.geometry.attributes.position,xyz=attr.array
          for(const {n,tip,g} of blooms){
            const weight=scale*(1-g.r.blown)
            for(let i=3*n;i<3*(n+11);i++)xyz[i]=leaves.p.array[3*tip+i%3]+weight*flowerPos[i]
          }
          attr.needsUpdate=true
          flowers.geometry.computeVertexNormals()
        }
      }
    }
    for(const a of plot.parts)a.o.visible=a.active&&!hidden
  }
  return function showFields(fields,day,obscureCorn=false,picked){
    if(picked)setHomePicked(picked)
    growth(potato,fields?.potato,day,false)
    growth(corn,fields?.corn,day,obscureCorn)
  }
}

// The spring crop calendar starts at the first solar term, not New Year's Day.
// A specimen plot can be viewed at a different time without changing inventory.
function meadowCropStage(crop,cal={}){
  const rows={
    wheat:['小麦',3.1,3.76,7.62,9.62,10.7,12.16,
      ['麦芽沿着浅沟出土。','麦苗分蘖，细长的叶片逐渐封行。','麦秆拔节，穗子从叶鞘里抽出来。','小麦灌浆，麦芒慢慢转黄。','麦穗金黄下垂，晴天适合开镰。','留下短麦茬，麦秸可晾晒捆扎。']],
    corn:['玉米',4.86,5.65,9.8,12.26,14.96,16.57,
      ['覆膜保墒，幼芽破土。','叶片沿两侧展开，节间迅速伸长。','顶端散粉，穗上抽出玉米须。','苞叶裹着果穗，籽粒灌浆。','苞叶变黄，玉米粒饱满，适合掰穗。','玉米秆已收走，田里留着粗秆茬。']],
    potato:['马铃薯',4.82,5.74,8.74,10.97,14.02,15.89,
      ['种薯发芽，嫩苗顶开垄土。','枝叶向两边铺开，注意培土护根。','白紫色花朵盛开，垄下开始结薯。','花谢后块茎膨大，仍要保持适宜墒情。','地上茎叶枯黄，翻开垄土就能挖薯。','块茎已经起出，田里只剩枯叶和土垄。']],
    buckwheat:['荞麦',6.93,7.58,9.45,12.04,13.83,15.58,
      ['两片子叶撑开，嫩茎透红。','心形叶片舒展，细红茎向上分枝。','白里透粉的小花在枝端成簇开放。','下层开始结出棱角分明的褐色籽粒。','大半籽粒转褐，适合趁早收割。','荞麦已割下，坡地上留着短红茬。']]
  }
  const row=rows[crop]
  if(!row)return null
  const [label,sow,sprout,flower,fill,ripe,cut,notes]=row
  const t=cal.cropPhase==='sow'?sow+.03:cal.cropPhase==='harvest'?cut+.25:
    (cal.term??5)+(cal.offset||0)/(cal.length||15)
  const index=t<sow?0:t<sprout?1:t<sprout+.95?2:t<flower?3:t<fill?4:t<ripe?5:t<cut?6:7
  const stage=['待播','已播种','出苗',crop==='potato'?'发棵':crop==='buckwheat'?'分枝':'拔节',
    crop==='wheat'?'抽穗':crop==='corn'?'抽雄吐丝':'开花',
    crop==='potato'?'块茎膨大':crop==='buckwheat'?'结籽':'灌浆','成熟','收后留茬'][index]
  const tip=index===0?'还没到播种时节，先整地保墒。':index===1?'种子已入土，静待幼苗出土。':notes[index-2]
  const progress=Math.max(0,Math.min(1,(t-sow)/(ripe-sow)))
  return {crop,label,stage,tip,harvest:index===6,progress,index,t,sow,sprout,flower,fill,ripe,cut}
}


// All roots of one species share two indexed meshes. Re-colour and re-size
// just these prototypes as a crop grows. The draw range selects flowers or
// seed heads, and after harvest it selects the stubble alone.
function villagePlant(T,kind,breeze){
  const wheat=kind==='wheat',corn=kind==='corn',tuber=kind==='potato',buck=kind==='buckwheat'
  const {sin,cos,PI,max,min}=Math,tau=PI*2,clamp=v=>min(1,max(0,v))
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  mat.onBeforeCompile=s=>{
    s.uniforms.plantWind=breeze
    s.vertexShader='uniform vec2 plantWind;\n'+s.vertexShader.replace('#include <begin_vertex>',[
      '#include <begin_vertex>',
      '#ifdef USE_INSTANCING',
      'vec2 bed=instanceMatrix[3].xz;',
      'float gust=dot(bed,vec2(.41,.85))+plantWind.x*1.84;',
      'float ripple=dot(bed+position.xz,vec2(1.83,1.35))-plantWind.x*3.75;',
      'float flex=max(0.,position.y);',
      'float local=fract(sin(dot(bed,vec2(27.15,4.93)))*37157.53)-.5;',
      'transformed.xz+=flex*local*vec2(.121,.086);',
      'transformed.y+=local*min(flex,.65)*(.095*position.x+.186*position.z);',
      'vec2 drift=flex*sqrt(flex)*plantWind.y*vec2(.018+.021*sin(gust)+.009*sin(ripple),.011*cos(gust*.81)+.005*cos(ripple));',
      'transformed.xz+=vec2(dot(drift,instanceMatrix[0].xz),dot(drift,instanceMatrix[2].xz));',
      '#endif'
    ].join('\n'))
  }
  mat.customProgramCacheKey=()=>'stalk-sway-v2'
  const variants=[]
  function build(fine){
    const p=[],tone=[],weight=[],idx=[]
    let seed=73153
    const rand=()=>((seed=seed*16807%2147483647)/2147483647)
    const stem=0,leaf=1,pale=2,ear=3,husk=4,bud=5,seedcoat=6
    function v(x,y,z,c,k=1){
      tone.push(c);weight.push(k);p.push(x,y,z)
      return tone.length-1
    }
    function rod(x,y,z,X,Y,Z,r,c,k=1,s=1){
      // Crossed planes keep thin culms visible from the end of a row.
      const q=v(x-r,y,z,c,k*.64)
      v(x+r,y,z,c,k*.86);v(X+r*s,Y,Z,c,k*1.07);v(X-r*s,Y,Z,c,k)
      idx.push(q,q+1,q+2,q,q+2,q+3)
      if(!fine)return
      v(x,y,z-r,c,k*.59);v(x,y,z+r,c,k*.85);v(X,Y,Z+r*s,c,k);v(X,Y,Z-r*s,c,k*.94)
      idx.push(q+4,q+5,q+6,q+4,q+6,q+7)
    }
    // Elliptic section with two pointed ends for husks, kernels and buds.
    function grain(x,y,z,dx,h,dz,w,c,n=4,k=1){
      const q=v(x,y,z,c,.6*k)
      v(x+dx,y+h,z+dz,c,1.25*k)
      for(let i=0;i<n;i++){
        const a=tau*i/n,r=q+2+i,j=q+2+(i+1)%n
        v(x+dx*.48+cos(a)*w,y+h*.48,z+dz*.48+sin(a)*w,c,k*(.99+.14*sin(a)))
        idx.push(q,r,j,q+1,j,r)
      }
    }
    function blade(x,y,z,a,L,H,dip,w,c,k=1,n=3){
      const u=cos(a),b=sin(a)
      let q
      for(let i=0;i<=n;i++){
        const t=i/n,s=w*(.31+.69*sin(t*PI))*(i===n?.08:1)
        const d=L*t,r=y+t*H-dip*t*t,l=k*(.59+.68*t)
        const curl=.48*sin(t*4.29+a*2.33)
        const j=v(x+d*u-s*b,r-s*(.22+curl),z+d*b+s*u,c,l*.85)
        v(x+d*u+s*b,r+s*(.43+curl),z+d*b-s*u,c,l*1.08)
        if(fine&&corn&&L>.3){
          // Creased, tapering leaves catch light along the central vein.
          v(x+d*u,r+s*.32,z+d*b,c,l*1.29)
          if(i)idx.push(q,j,q+2,q+2,j,j+2,q+2,j+2,q+1,q+1,j+2,j+1)
        }else if(i)idx.push(q,j,q+1,q+1,j,j+1)
        q=j
      }
    }
    function broad(x,y,z,a,L,w,c,k){
      const u=cos(a),b=sin(a),h=L*(rand()*.35-.25)
      const tip=v(x+L*u,y+h,z+L*b,c,1.16*k)
      v(x,y,z,c,.81*k)
      v(x+L*.44*u,y+h*.39+w*.39,z+L*.44*b,c,1.07*k)
      for(const sign of [-1,1]){
        const i=v(x+u*L*(buck?-.14:.22)-sign*b*w*.69,y+w*.13,z+b*L*(buck?-.14:.22)+sign*u*w*.69,c,.86*k)
        v(x+u*L*(buck?.28:.64)-sign*b*w,y+h*.42-w*.14,z+b*L*(buck?.28:.64)+sign*u*w,c,.93*k)
        idx.push(tip+1,i,tip+2,i,i+1,tip+2,i+1,tip,tip+2)
      }
    }
    const heads=[],kernels=[]
    if(wheat){
      for(let i=0;i<(fine?8:5);i++){
        const x=(rand()-.5)*.39,z=(i+.4)/(fine?8:5)*.83-.415
        const h=.66+rand()*.29,a=rand()*tau,k=.87+rand()*.25
        const X=x+.075*cos(a),Z=z+.109*sin(a)
        rod(x,-.046,z,X,h,Z,fine?.0067:.013,stem,k)
        if(fine){
          blade(x,.14,z,a,.29,.57,.29,.028,leaf,k)
          blade(X,h*.57,Z,a+3.18,.26,.51,.32,.026,pale,k)
        }else blade(x,.08,z,a,.29,.83,.29,.073,leaf,k,2)
        // A shorter lateral tiller bears its own ear. A folded blade silhouette
        // survives the change to the mid-distance mesh.
        const off=i%2?1:-1,xx=x+.102*off,zz=z+.059*cos(i)
        const H=h*(.87+.09*sin(7.6*i)),U=xx+.051*sin(a),W=zz-.089*cos(a)
        if(fine){
          rod(xx,-.028,zz,U,H,W,.006,leaf,k*.84)
          blade(xx,.073,zz,a+1.02,.254,.75,.285,.031,pale,k,2)
          heads.push(()=>grain(U,H,W,-.038,.164,.023,.024,husk,3,k*.91))
        }else{
          rod(xx,-.028,zz,U,H,W,.027,leaf,k*.84,.47)
          heads.push(()=>rod(U,H,W,U-.038,H+.164,W+.023,.034,husk,k,.6))
        }
        heads.push(()=>{
          if(!fine){grain(X,h,Z,.048,.18,0,.037,ear,3,k);return}
          for(let j=0;j<6;j++){
            const t=a+2.49*j,u=cos(t),b=sin(t),y=h+j*.023
            const x0=X+.005*j,z0=Z-.002*j
            grain(x0,y,z0,.024*u+.008,.059,.024*b,.0175,j%2?ear:husk,3,k)
            if(j>1){
              const q=v(x0+.017*u,y+.028,z0+.017*b,ear,.8)
              v(x0+.017*u+.005,y+.028,z0+.017*b,husk);v(x0+.06*u+.046,y+.132,z0+.06*b,husk,1.3)
              idx.push(q,q+1,q+2)
            }
          }
        })
      }
    }
    if(corn){
      rod(0,-.06,0,0,1.93,0,.034,stem,1,.39)
      for(let i=0;i<(fine?11:7);i++){
        const t=i/(fine?11:7),a=PI*.52+PI*i+.68*(rand()-.5)
        blade(0,.19+1.5*t,0,a,.74-.37*t,.96-.16*t,1.18-.63*t,.075-.024*t,i%3?leaf:pale,.75+t*.38,fine?7:3)
      }
      heads.push(()=>{
        rod(0,1.84,0,0,2.25,0,.007,bud,1,.2)
        for(let i=0;i<(fine?12:4);i++){
          const a=2.4*i,l=.16-i*.007
          rod(0,1.94+i*.012,0,cos(a)*l,2.12+.17*rand(),sin(a)*l,.0075,bud,1,.11)
        }
        for(let sign of (fine?[1,-1]:[1])){
          const y=1.01+.095*sign
          rod(0,y-.085,0,.093*sign,y+.16,.04,.038,husk)
          grain(.035*sign,y,0,.143*sign,.43,.044,.079,husk,fine?7:3)
          if(!fine)continue
          kernels.push(()=>grain(.07*sign,y+.059,.015,.11*sign,.364,.023,.064,ear,8))
          for(let j=0;j<5;j++){
            const a=j*tau/5
            blade(.049*sign,y,0,a,.12,.54,.29,.045,pale,1,4)
            blade(.17*sign,y+.39,.041,a,.058,.169,.184,.009,bud,1,3)
          }
          kernels.push(()=>{for(let j=0;j<8;j++)for(let i=0;i<4;i++){
            const a=i*.78-1.17
            grain((.121+.0126*j+.052*cos(a))*sign,y+.166+j*.026,.019+.056*sin(a),.006*sign,.031,0,.016,ear,4,.91+.15*rand())
          }})
        }
      })
    }
    if(tuber||buck){
      for(let i=0;i<(fine?5:3);i++){
        const a=i*2.39+.38,u=cos(a),b=sin(a)
        const x=u*.19,z=b*.32,h=(buck?.78:.46)+rand()*.16
        const X=x*(buck?.75:.34),Z=z*(buck?.66:.31)
        rod(X,-.03,Z,x,h,z,buck?.009:.013,stem,1,.57)
        for(let j=0;j<(fine?5:3);j++){
          const t=(j+1)/(fine?6:4),lx=X+(x-X)*t,ly=h*t,lz=Z+(z-Z)*t
          const rad=a+2.59*j,k=.56+.53*t,c=(j+i)%4?leaf:pale
          if(!fine){blade(lx,ly,lz,rad,.298,.18,.14,.155,c,k,2);continue}
          if(buck)broad(lx,ly,lz,rad,.189,.089,c,k)
          else{
            const dx=.139*cos(rad),dz=.139*sin(rad)
            rod(lx,ly,lz,lx+dx,ly+.059,lz+dz,.006,stem)
            broad(lx+dx,ly+.059,lz+dz,rad,.154,.062,c,k)
            for(const sign of [-1,1])broad(lx+.49*dx,ly+.039,lz+.49*dz,rad+sign*1.19,.109,.052,c,k*.95)
          }
        }
        heads.push(()=>{
          if(!fine){grain(x,h-.043,z,.025,.082,0,.044,ear,3);return}
          for(let j=0;j<(buck?10:3);j++){
            const a=j*2.4+1,r=buck?.026+j*.005:.048,dx=r*cos(a),dz=r*sin(a)
            const y=h+.038*(rand()-.4)+(buck?.078-j*.01:0)
            rod(x,h-.087,z,x+dx,y,z+dz,.003,stem)
            if(buck){
              grain(x+dx,y-.017,z+dz,.01,.048,.007,.023,j%4?ear:bud,3)
              continue
            }
            const q=v(x+dx,y,z+dz,bud)
            for(let t=0;t<10;t++){
              const w=a+tau*t/10,s=t%2?.022:.048
              v(x+dx+cos(w)*s,y+.012+s*sin(w)*.51,z+dz+sin(w)*s,ear,t%2?.84:1.25)
              idx.push(q,q+1+t,q+1+(t+1)%10)
            }
            grain(x+dx,y,z+dz,0,.031,-.009,.013,bud,4)
          }
        })
      }
    }
    const bare=idx.length
    for(const gen of heads)gen()
    const crown=idx.length
    for(const gen of kernels)gen()
    if(tuber)for(let i=0;i<3;i++)grain(.093*i-.14,0,.18*cos(4*i),.037,.177,0,.078,seedcoat,6)
    const filled=idx.length
    for(let i=0;i<(corn?1:wheat?7:4);i++){
      const x=(rand()-.5)*.31,z=(rand()-.5)*.71
      if(!tuber)rod(x,-.028,z,x+.029,(corn?.227:.097)*(.72+.58*rand()),z,corn?.029:.008,stem)
      blade(x,.047,z,i*2.1,.249,.066,.101,corn?.056:.024,husk,1,2)
    }
    const cut=idx.length
    grain(-.196,-.048,0,.395,.161,0,.143,seedcoat,5)
    const g=new T.BufferGeometry()
    g.setIndex(idx)
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(p.length),3))
    g.computeVertexNormals()
    variants.push((stage,palette,h,w)=>{
      const s=stage.index,pos=g.attributes.position,col=g.attributes.color
      for(let j=0;j<tone.length;j++){
        const c=palette[tone[j]],k=weight[j]
        col.setXYZ(j,c.r*k,c.g*k,c.b*k)
        pos.setXYZ(j,w*p[3*j],h*p[3*j+1],w*p[3*j+2])
      }
      pos.needsUpdate=col.needsUpdate=true
      if(s===7)g.setDrawRange(filled,cut-filled)
      else if(s===1)g.setDrawRange(cut,idx.length-cut)
      else if(s<4||tuber&&s>4)g.setDrawRange(0,bare)
      else g.setDrawRange(0,corn&&stage.t>stage.fill+.9?filled:crown)
      if(tuber&&s>=5&&s<7){
        // Replace the wilted flower triangles with exposed tubers on the ridge.
        g.index.array.set(idx.slice(crown,filled),bare);g.index.needsUpdate=true
        g.setDrawRange(0,bare+filled-crown)
      }else if(tuber&&s===4){
        g.index.array.set(idx.slice(bare,crown),bare);g.index.needsUpdate=true
      }
    })
    return g
  }
  const obj={material:mat,close:build(true),medium:build(false),canopy:new T.Color(),season}
  function season(stage,wet,ice,dry){
    const {t,index:s,sprout,flower,fill,ripe}=stage
    const growth=clamp((t-sprout)/(flower-sprout)),age=clamp((t-fill)/(ripe-fill))
    const height=s===7||s===1?1:(.145+.855*Math.pow(growth,.8))*(tuber?1-.48*age:1)
    const green=wheat?[0x82934a,0x71923b,0xa7b94d,0xc7c465,0x98aa4c,0xb7ba59]:
      corn?[0x698438,0x497729,0x80a03c,0xf4b42f,0x8a9a42,0xd8b567]:
      tuber?[0x49742f,0x376a27,0x578b38,0xf1dfff,0x8a994c,0xffb824]:
      [0xb65643,0x4c802f,0x7ba44b,0xfff6ed,0xa0553e,0xf19799]
    const ripeColors=wheat?[0xb9894a,0xbb934d,0xd7b872,0xedcc81,0xd0a963,0xd4b469]:
      corn?[0xb29a60,0x91853d,0xd5ba70,0xfdb62c,0xd3b369,0x844125]:
      tuber?[0x88703c,0x908239,0xb1a44c,0xbc9961,0x94844d,0xcea252]:
      [0x993733,0x827337,0xa59540,0x704337,0xb86238,0xb45e45]
    const frost=new T.Color(0xe1e9e6),dust=new T.Color(0xae8747)
    const palette=green.map((c,i)=>new T.Color(c).lerp(new T.Color(ripeColors[i]),s===7?1:age))
    palette.push(new T.Color(s===1?0x876041:0xd09955))
    for(const c of palette)c.lerp(dust,dry*.24).multiplyScalar(1-wet*.26).lerp(frost,ice*.58)
    obj.active=s>0
    obj.height=s===1?.088:s===7?(corn?.18:.091):height*(corn?1.81:wheat?.88:buck?.8:.51)
    obj.canopy.copy(palette[s===1?6:s===7?0:1])
    if(s>=4&&s<=6)obj.canopy.lerp(palette[3],wheat?.54:corn?.04:buck?.36:s===4?.064:0)
    for(const change of variants)change(stage,palette,height,s<4?.43+growth*.57:1)
  }
  return obj
}

