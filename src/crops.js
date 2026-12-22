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
      const grass=idx&&idx[j+1]!==idx[j]+1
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
          const sx=r.size*(r.grass?.7:1),sy=r.height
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
  return function showFields(fields,day,obscureCorn=false){
    growth(potato,fields?.potato,day,false)
    growth(corn,fields?.corn,day,obscureCorn)
  }
}

// A shared pair of meshes per crop. Change their size and pigments once per
// calendar change, leaving all the instance transforms anchored in the soil.
function villagePlant(T,kind){
  const {sin,cos,min,max,sqrt}=Math,wheat=kind==='wheat',corn=kind==='corn'
  const green=new T.Color(wheat?0x79a038:corn?0x5c922e:0x477c35)
  const ripe=new T.Color(wheat?0xd8ac4d:corn?0xb79441:0x997239)
  const head=new T.Color(wheat?0xf1ca71:corn?0xe4b859:0xf4e1ff)
  const frost=new T.Color(0xc5d4cc),tone=new T.Color()
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  function model(near){
    const p=[],light=[],idx=[]
    const tip=(x,y,z,k)=>{p.push(x,y,z);light.push(k);return light.length-1}
    const face=(...v)=>idx.push(...v)
    function leaf(x,y,z,a,r,w,lift,drop,k){
      const u=cos(a),v=sin(a),i=tip(x,y,z,k*.52)
      const b=x+.53*r*u,c=z+.53*r*v,h=y+lift
      tip(b-v*w,h,c+u*w,k*.92)
      tip(b,h+w*.54,c,k*1.26)
      tip(b+v*w,h,c-u*w,k*.84)
      tip(x+r*u,h-drop,z+r*v,k*1.15)
      face(i,i+1,i+2,i,i+2,i+3,i+1,i+4,i+2,i+2,i+4,i+3)
    }
    function stem(x,y,z,h,w,k){
      for(let j=0;j<3;j++){
        const a=j*2.094,b=(j+1)*2.094,i=tip(x+cos(a)*w,y,z+sin(a)*w,k*.47)
        tip(x+cos(b)*w,y,z+sin(b)*w,k*.54)
        tip(x+cos(a)*w*.58,y+h,z+sin(a)*w*.58,k*1.1)
        tip(x+cos(b)*w*.58,y+h,z+sin(b)*w*.58,k)
        face(i,i+1,i+2,i+1,i+3,i+2)
      }
    }
    const top=corn?1.79:wheat?.83:.43
    if(!near){
      // A ridged canopy with a dark foot. The long axis follows the furrow.
      const w=corn?.41:wheat?.36:.39
      tip(-1.17,-.1,0,.39);tip(1.17,-.1,0,.48)
      tip(-1.13,.86*top,-.01,1.15);tip(1.13,.95*top,.04,1.12)
      tip(-.13,.69*top,w,.77);tip(.11,.64*top,-w,.73)
      face(0,2,1,2,3,1,2,4,3,2,3,5)
    }else if(corn){
      stem(0,-.08,0,top+.08,.029,.97)
      for(let j=0;j<9;j++){
        const l=.41+.25*sin(j*.5)
        leaf(0,.18+j*.17,0,j*2.87,l,.067,l*.46,l*.39, .83+j*.04)
      }
    }else if(wheat){
      for(let i=0;i<4;i++){
        const x=(i%2-.5)*.178,z=(Math.floor(i/2)-.5)*.147,h=.74+.08*cos(i*4.21)
        stem(x,-.08,z,h+.08,.011,.92)
        for(let j=0;j<4;j++)leaf(x,.045+j*.137,z,i*2.37+j*2.94,.23-j*.021,.027,.24,.09,.87+.09*j)
      }
    }else{
      for(let j=0;j<6;j++){
        const a=2.4*j,h=.21+.049*sin(j*4)
        const x=.163*cos(a),z=.163*sin(a)
        leaf(0,-.05,0,a,.163,.052,h+.05,0,.83)
        for(let k=-1;k<=1;k++)leaf(x,h,z,a+k*1.22,k?.15:.19,.078,.091,.084,1+.16*cos(j*4+k))
      }
    }
    const prefix=idx.length,foliage=light.length
    if(near&&corn){
      stem(.045,.81,0,.29,.068,1.1)
      for(let i=0;i<4;i++)leaf(0,top-.09,0,1.57*i,.087,.012,.155,-.04,1)
    }else if(near&&wheat){
      for(let i=0;i<4;i++)stem((i%2-.5)*.178,.736+.08*cos(i*4.21),(Math.floor(i/2)-.5)*.147,.136,.028,1.35)
    }else if(near){
      for(let i=0;i<5;i++){
        const a=i*2.4
        for(let j=0;j<5;j++)leaf(.264*cos(a),.343+.049*sin(i*4),.264*sin(a),j*1.257,.038,.019,.012,-.002,1.2)
      }
    }
    const g=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(p,3),color=new T.Float32BufferAttribute(p,3)
    g.setAttribute('position',pos);g.setAttribute('color',color);g.setIndex(idx)
    g.computeBoundingSphere()
    function grow(height,width,bloom,ice){
      for(let i=0;i<light.length;i++){
        const k=light[i],c=i<foliage?tone:head
        pos.setXYZ(i,p[i*3]*width,p[i*3+1]<0?p[i*3+1]:p[i*3+1]*height,p[i*3+2]*width)
        const f=ice*max(0,k-.53)
        color.setXYZ(i,c.r*k*(1-f)+f*frost.r,c.g*k*(1-f)+f*frost.g,c.b*k*(1-f)+f*frost.b)
      }
      g.setDrawRange(0,bloom?idx.length:prefix)
      pos.needsUpdate=color.needsUpdate=true;g.computeVertexNormals()
    }
    return {g,grow}
  }
  const close=model(true),far=model(false)
  function season(t,wet,ice,dry){
    const start=wheat?3.22:corn?4.78:4.61,end=wheat?11.7:corn?16.5:15.7
    if(t<=start||t>=end)return false
    const maturity=min(1,(t-start)/(wheat?4.92:corn?6:4.14))
    const gold=max(0,min(1,(t-end+2.54)/2.1))
    const growth=(wheat?.125:corn?.104:.226)+(wheat?.875:corn?.896:.774)*maturity
    const bloom=wheat?t>8.4:corn?t>10.3:t>8.2&&t<10.5
    tone.copy(green).lerp(ripe,min(1,gold+dry*.19)).multiplyScalar(1.14-.25*wet)
    const h=growth*(1-.17*dry-(corn||wheat?.05:.31)*gold)
    close.grow(h,.52+.48*sqrt(growth),bloom,ice)
    far.grow(h,.78+.22*sqrt(growth),false,ice)
    return true
  }
  return {close:close.g,far:far.g,material,season}
}
