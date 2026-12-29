// Willowbank production yard. Coordinates are east/north in metres. All
// decoration is generated once, then batched by visibility and weather.
function createThreshing(THREE,scene,ground,valley,settlements,byres,blossoms){
  const T=THREE,{min,max,abs,sqrt,hypot,sin,cos,floor,PI}=Math,tau=PI*2
  const V=(x,y,z)=>new T.Vector3(x,z,-y)
  const clamp=t=>min(1,max(0,t))
  let seed=34766
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const pick=arr=>arr[floor(rand()*arr.length)]
  const root=new T.Group()
  root.name='Threshing yard';root.userData.settlement=true;scene.add(root)
  const weather={value:new T.Vector4()},climate={value:new T.Vector3()}
  const batch=()=>({p:[],normals:[],attr:[],rgb:[],index:[]})
  const floorPatch=batch(),body=batch(),detail=batch(),dry=batch(),covered=batch()
  const colors=new Map(),a0=new T.Vector3(),b0=new T.Vector3()
  function tint(c){
    if(!colors.has(c))colors.set(c,new T.Color(c))
    return colors.get(c)
  }
  function vertex(g,p,n,c,k,u,v){
    g.p.push(p.x,p.y,p.z);g.normals.push(n.x,n.y,n.z)
    g.rgb.push(c.r,c.g,c.b);g.attr.push(u,v,k)
  }
  function quad(g,a,b,c,d,hex,kind=0,w=1,h=1,u=0,v=0){
    const index=g.p.length/3,t=tint(hex),n=a0.subVectors(b,a).cross(b0.subVectors(d,a)).normalize()
    vertex(g,a,n,t,kind,u,v);vertex(g,b,n,t,kind,u+w,v)
    vertex(g,c,n,t,kind,u+w,v+h)
    g.index.push(index,index+1,index+2)
    if(c!==d){vertex(g,d,n,t,kind,u,v+h);g.index.push(index,index+2,index+3)}
  }
  function stem(g,a,b,r,R,col,end=null,n=5){
    const axis=b.clone().sub(a).normalize()
    const u=(abs(axis.y)>.963?V(1,0,0):V(0,0,1)).cross(axis).normalize()
    const v=axis.clone().cross(u)
    const corner=(p,s,i)=>p.clone().addScaledVector(u,s*cos(tau*i/n)).addScaledVector(v,s*sin(tau*i/n))
    let c=corner(a,r,0),d=corner(b,R,0)
    for(let j=1;j<=n;j++){
      const next=corner(a,r,j),last=corner(b,R,j)
      quad(g,c,next,last,d,col)
      if(end){
        const cut=(vtx,p,q,k,dir)=>{
          const normal=axis.clone().multiplyScalar(dir)
          const off=g.p.length/3,paint=tint(end)
          const a=tau*k/n,b=tau*(k+1)/n
          vertex(g,vtx,normal,paint,11,0,0)
          vertex(g,p,normal,paint,11,cos(a),sin(a))
          vertex(g,q,normal,paint,11,cos(b),sin(b))
          g.index.push(off,off+(dir<0?2:1),off+(dir<0?1:2))
        }
        cut(a,c,next,j,-1);cut(b,d,last,j,1)
      }
      c=next;d=last
    }
  }
  function site(x,y,angle){
    const u=cos(angle),v=sin(angle)
    const xy=(i,j)=>[x+u*i-v*j,y+v*i+u*j]
    const pt=(i,j,z)=>V(x+u*i-v*j,y+v*i+u*j,z)
    const h=(i,j)=>ground(x+u*i-v*j,y+v*i+u*j)
    const foot=(i,j,r=0)=>pt(i,j,h(i,j)+r)
    return {x,y,pt,h,xy,foot}
  }
  const blocked=new Map()
  function reserve(x,y,w,d,angle=0){
    const c=cos(angle),s=sin(angle),o={x,y,c,s,w,d}
    const r=hypot(w,d)+2
    for(let j=floor((y-r)/9);j<=floor((y+r)/9);j++)for(let i=floor((x-r)/9);i<=floor((x+r)/9);i++){
      const k=i+j*65536
      if(!blocked.has(k))blocked.set(k,[])
      blocked.get(k).push(o)
    }
  }
  function free(x,y,r=.22){
    const list=blocked.get(floor(x/9)+floor(y/9)*65536)
    if(list)for(const q of list){
      const dx=x-q.x,dy=y-q.y
      if(q.d===0){
        if(dx*dx+dy*dy<=(q.w+r)**2)return false
      }else{
        const a=max(0,abs(dx*q.c+dy*q.s)-q.w),b=max(0,abs(dy*q.c-dx*q.s)-q.d)
        if(a*a+b*b<=r*r)return false
      }
    }
    return true
  }
  const roadGap=(x,y)=>valley.lane(x,y,true)?.edge??999
  function clear(x,y,r,center=false){
    if(hypot(x-40,y-18)<(center?5.2:15.4)+r||!free(x,y,r+.19))return false
    if(roadGap(x,y)<r+.31||!byres.free(x,y,r+.1)||!settlements.free(x,y,r+.25))return false
    if(blossoms?.free(x,y,r+.45)===false)return false
    if(center)return true
    if(!valley.region.clear(x,y,r+.24))return false
    for(const p of settlements.yards){
      const dx=x-p.x,dy=y-p.y
      if(abs(dx)+abs(dy)>p.w+p.d+9)continue
      const a=dx*p.u+dy*p.v,b=dy*p.u-dx*p.v
      if(abs(a)<p.hw+r+.4&&abs(b)<p.hd+r+.4)return false
      if(abs(a-(p.gateX||0))<r+2.3&&b<0&&b> -p.hd-4.8)return false
    }
    const z=ground(x,y)
    return max(abs(ground(x+r,y)-z),abs(ground(x-r,y)-z),
      abs(ground(x,y+r)-z),abs(ground(x,y-r)-z))<r*.216
  }
  // Contact shadows survive the small moving directional shadow frustum.
  // Each soft skirt samples the local relief, including under the south stacks.
  const sp=[],sc=[],si=[]
  function shade(x,y,a,b=a,angle=0,opacity=.58){
    const f=site(x,y,angle),n=14,k=sp.length/3
    for(const [ring,t] of [[0,1],[.58,.93],[.91,.65],[1.14,.28],[1.46,0]]){
      for(let i=0;i<n;i++){
        const p=f.foot(cos(i*tau/n)*a*ring,sin(i*tau/n)*b*ring,.022)
        const j=sp.length/3,e=i===n-1?j-n+1:j+1
        sp.push(p.x,p.y,p.z);sc.push(.013,.006,.002,t*opacity)
        if(j>=k+n)si.push(j-n,j,e,j-n,e,e-n)
      }
    }
  }
  for(const p of byres.fodder.anchors)shade(p.x,p.y,p.r)
  // Reuse the surveyed mesh's triangle diagonal and normals. No independent
  // heightfield or floating horizontal disc above the tilted ground.
  const materialColor=tint(0xd8b783)
  scene.traverse(o=>{
    if(!o.isMesh||!o.name.startsWith('LoessTile_'))return
    const {position:p,normal:n}=o.geometry.attributes,idx=o.geometry.index
    if(!p||!idx||p.getX(0)>56||p.getX(p.count-1)<24||-p.getZ(0)>33||-p.getZ(p.count-1)<3)return
    const ids=new Map()
    function append(j){
      if(!ids.has(j)){
        const x=p.getX(j),y=-p.getZ(j)
        ids.set(j,floorPatch.p.length/3)
        vertex(floorPatch,V(x,y,p.getY(j)+.008),a0.fromBufferAttribute(n,j),materialColor,1,min(6,roadGap(x,y)),0)
      }
      floorPatch.index.push(ids.get(j))
    }
    for(let i=0;i<idx.count;i+=3){
      const a=idx.getX(i)
      if(abs(p.getX(a)-40)>22||abs(p.getZ(a)+18)>18)continue
      append(a);append(idx.getX(i+1));append(idx.getX(i+2))
    }
  })
  const field=site(40,18,-.18)
  // Broken low earth lips on the outer slopes. Open on the road side.
  for(const [lo,hi,H] of [[-.68,.42,.35],[.59,.91,.17],[2.28,2.69,.14],[3.88,4.79,.22],[4.88,5.41,.18]]){
    const n=Math.ceil(31*(hi-lo))
    let prev=null
    for(let i=0;i<=n;i++){
      const t=i/n,a=lo+(hi-lo)*t,r=.964+.013*cos(a*12)+.01*sin(a*23)
      const x=14*r*cos(a),y=12*r*sin(a),[u,v]=field.xy(x,y)
      if(roadGap(u,v)<.97){prev=null;continue}
      const h=H*min(1,sin(t*PI)*3)*(.64+rand()*.49)
      const row=[[-.68,-.073],[-.29,h*.41],[.06,h*.59],[.61,-.09]].map(([k,z])=>field.foot(x+k*cos(a),y+k*sin(a),z))
      if(prev)for(let j=0;j<3;j++)quad(body,prev[j],prev[j+1],row[j+1],row[j],[0xa38461,0xb59770,0xa68760][j],2)
      prev=row
    }
  }
  // Short chaff and scattered kernels, concentrated on the edge of the floor.
  for(let i=0;i<910;i++){
    const a=tau*rand(),r=i<230?sqrt(rand())*.77:.64+.34*rand()
    const u=13.86*cos(a)*r,v=11.97*sin(a)*r
    if(roadGap(...field.xy(u,v))<.31)continue
    const t=a+1.57+(rand()-.5)*(i%3?1.35:5.8),l=rand()*.158+.052,w=.008+.016*rand()
    const p=field.foot(u,v,.023)
    quad(detail,p,field.foot(u+l*cos(t),v+l*sin(t),.024),
      field.foot(u+l*cos(t)-w*sin(t),v+l*sin(t)+w*cos(t),.023),
      field.foot(u-w*sin(t),v+w*cos(t),.023),pick([0xd8b366,0xe4c98a,0xb1894f,0x96713b]),3)
  }
  function grainStack(x,y,r,h,wrap,center=false,crop='wheat'){
    if(!clear(x,y,r*1.09,center))return false
    if(crop==='wheat')byres.fodder.add(x,y,r,h,wrap,body,detail)
    else byres.fodder.maize(x,y,r,h,crop==='row',body,detail)
    shade(x,y,r*1.04);reserve(x,y,r,0)
    return true
  }
  // Split firewood in alternating courses. Unequal lengths, exposed end
  // grain and two forked stakes keep these distinct from rectilinear bales.
  function wood(x,y,a,length,center=false){
    const depth=.74+.26*rand(),r=hypot(length,depth)*.5+.1
    if(!clear(x,y,r,center))return false
    const {foot,pt,h}=site(x,y,a)
    const count=max(6,floor(length/.176)),step=length/count
    const layers=3+floor(rand()*3)
    const base=max(h(-length*.48,0),h(length*.48,0),h(0,0))
    for(let j=0;j<layers;j++)for(let i=0;i<count-(j&1);i++){
      if(j===layers-1&&rand()<.32)continue
      const u=step*(i+.5+(j&1)*.5)-length*.5
      const z=base+.071+step*.81*j+.01*sin(u*5+j),end=depth*(.42+rand()*.12)
      const color=pick([0x583a2b,0x825533,0x644536,0x735039,0x92704e])
      const cut=pick([0xb48c64,0xc49767,0xd7af79,0xb5895a])
      const rad=step*(.387+rand()*.111)
      const A=pt(u,-end,z),B=pt(u+.024*rand(),depth*(.4+.13*rand()),z+.023*rand())
      stem(body,A,B,rad,rad*.91,color,cut)
      if(i%3===j%3){
        const v=-end-.002
        quad(detail,pt(u-rad*.63,v,z-rad*.69),pt(u-rad*.45,v,z-rad*.77),
             pt(u,v,z+.011),pt(u,v,z+.011),0x835631)
      }
    }
    // Two low log sleepers meet the sloping soil.
    for(const j of [-.25,.25]){
      const v=j*depth
      for(let i=0;i<5;i++){
        const u=length*(i/5-.5),k=u+length*.2
        quad(body,foot(u,v,-.047),foot(k,v,-.047),pt(k,v,base+.047),pt(u,v,base+.047),0x573b26)
      }
    }
    for(const s of [-1,1]){
      const u=(length*.5+.016)*s
      const top=base+layers*step*.83+.09+rand()*.13
      stem(body,foot(u,-.13,-.154),pt(u+s*.061,-.092,top),.056,.042,0x75513a,0xc19e63)
      stem(detail,pt(u+s*.051,-.107,top-.21),pt(u+s*.105,-.28,top-.065),.029,.022,0x72503c,0xc19e63)
    }
    reserve(x,y,length*.5+.07,depth*.55,a)
    shade(x,y,length*.53,depth*.69,a)
    return true
  }
  function sheaves(x,y,a,scale){
    const radius=scale*.866
    if(!clear(x,y,radius,true))return
    reserve(x,y,radius*.87,0)
    shade(x,y,radius)
    const pad=site(x,y,a)
    for(let j=0;j<5;j++){
      const theta=tau*j/5,dx=cos(theta),dy=sin(theta)
      const base=pad.xy(dx*.46*scale,dy*.46*scale)
      const f=site(...base,theta+a),h=f.h(0,0),H=scale*(1.06+.24*rand())
      const center=z=>-(.322+.059*sin(j+1.67*a))*scale*z
      const row=(wide,z,t)=>f.pt(center(z)+wide*scale*cos(t),wide*scale*sin(t),h+H*z)
      let prev=null
      for(const [w,z] of [[.265,-.048],[.23,.21],[.127,.594],[.126,.65],[.214,.904],[.116,1]]){
        const ring=[]
        for(let k=0;k<9;k++){
          const sway=sin(31.7*k+j*12.45+z*3.15)
          ring.push(row(w*(1+.076*sway),z+(.59<z&&z<.66?.013:.026)*sway,tau*k/9))
        }
        if(prev)for(let k=0;k<9;k++){
          const l=(k+1)%9
          quad(body,prev[k],prev[l],ring[l],ring[k],z===.65?0x946831:z>.65?0xe4b45c:0xe2bf72,z===.65?0:6)
          if(z===.65){
            for(const s of [.2,.73]){
              const p=prev[k].clone().lerp(ring[k],s),q=prev[l].clone().lerp(ring[l],s)
              stem(detail,p,q,.008,.008,s<.3?0x634128:0xc09054,null,3)
            }
          }
        }
        prev=ring
      }
      const knot=row(.137,.63,0)
      stem(detail,knot,row(.194,.574,-.26),.028,.016,0x745125,null,4)
      stem(detail,knot,row(.241,.446,.38),.014,.008,0x93612d,null,4)
      stem(detail,knot,row(.257,.403,-.47),.011,.009,0x7a4c25,null,4)
      for(let i=0;i<29;i++){
        const t=tau*i/29+.038*sin(i*31),b=t+.095*sin(i*13.2+j)
        const z=.019+.102*(.5+.5*sin(i*5.71))
        const tail=row(.284+.038*cos(i*3.08),z,b)
        quad(detail,row(.131,.584,t),row(.135,.584,t+.118),tail,tail,
          [0xb68948,0xf1d68d,0xd5a551,0xf9da80][i%4])
      }
      for(let k=0;k<17;k++){
        const t=tau*k/17,z=1+rand()*.161
        const c=pick([0xddb44e,0xeeca73,0xc18a3a,0xdba348])
        quad(detail,row(.162,.77,t),row(.164,.77,t+.12),row(.255,z-.085,t+.04),row(.222,z-.064,t),c)
        const top=row(.267,z,t)
        quad(detail,row(.245,z-.11,t-.06),row(.254,z-.082,t+.093),top,top,c)
      }
    }
  }
  // Corners in the local reference. Keep the western entry and a ten-metre
  // working circle clear for people, tools and the threshing animation.
  for(const [x,y,r,h,kind,tarp=false] of [
    [46.68,24.91,1.95,3.56,'wheat'],[50.04,22.09,1.61,2.92,'row'],
    [43.12,26.19,1.25,3.11,'shock'],[31.22,24.04,1.21,2.04,'wheat',true],
    [49.86,12.57,1.48,2.54,'wheat']
  ])grainStack(x,y,r,h,tarp,true,kind)
  wood(31.13,13.21,.67,2.87,true)
  wood(34.31,11.91,.32,1.82,true)
  for(const p of [[32.93,23.05,.33,.78],[34.26,24.38,.92,1.02],
                  [35.68,25.36,.08,.82],[47.61,12.82,.21,.89],
                  [46.17,11.74,-.27,.78],[49.73,16.04,.07,1.1]])sheaves(...p)
  // Individual supply piles at selected outer walls, not across doorways
  // or access lanes. More storage on the open side below the east slope.
  for(const p of settlements.yards){
    if(p.id!=='ham0')continue
    const east=p.x>54&&p.y<57
    if(!east&&rand()<.47)continue
    const side=rand()>.5?1:-1
    const places=[
      [side*(p.hw+1.82),-p.hd*.41,side*PI*.5],
      [-side*(p.hw+1.9),p.hd*.14,-side*PI*.5],
      [p.hw*.52*side,p.hd+2.02,PI],
      [p.hw*.53*(p.gateX>0?-1:1),-p.hd-2.83,0]
    ]
    let remaining=east&&rand()<.56?2:1
    for(const [u,v,rot] of places){
      const x=p.x+u*p.u-v*p.v,y=p.y+u*p.v+v*p.u
      const r=.73+rand()*.48
      const ok=rand()<(east?.52:.26)?grainStack(x,y,r,r*(1.74+rand()*.51),rand()<.22,
        false,cos(x*10+y)<-.39?'shock':'wheat'):
        wood(x,y,p.a+rot,1.31+.93*rand())
      if(ok&&!--remaining)break
    }
  }
  // Grain drying cloth and a small wooden rake. In wet weather the sacks
  // are heaped at one end under a weighted, striped tarpaulin.
  const {foot}=site(40.06,11.04,-.19)
  function spread(g,n,m,draw,c,k){
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      const x=i/n,y=j/m,u=x+1/n,v=y+1/m
      quad(g,draw(x,y),draw(u,y),draw(u,v),draw(x,v),c,k,1/n,1/m,x,y)
    }
  }
  spread(dry,21,12,(u,v)=>foot((u-.5)*5.21+.044*sin(v*19),(v-.5)*2.78+.038*sin(u*12),
    .04+.013*cos(u*16+v*21)),0xaaa994,7)
  spread(dry,26,24,(u,v)=>{
    const mound=sin(u*PI)*sin(v*PI)
    return foot((u-.5)*4.85+.088*cos(8*v+u),(v-.5)*2.49+.094*sin(u*10),
      .084+.109*mound+.034*cos(44*v+.45*sin(6*u))*min(1,mound*6))
  },0xe3b755,8)
  for(const sign of [-1,1])for(const k of [-1,1]){
    const x=sign*2.48,y=k*1.23
    stem(dry,foot(x-.11,y,.103),foot(x+.101,y+.043,.104),.061,.057,0x85685b,0x97694c)
  }
  // Vary the grain colour and head size at the screen-visible edge.
  for(let i=0;i<150;i++){
    const u=rand()*4.86-2.43,v=-1.26+.094*sin((u/4.85+.5)*10)-rand()*.074
    const p=foot(u,v,.083)
    quad(dry,p,foot(u+.021,v,.076),foot(u+.024,v+.023,.077),foot(u,v+.02,.084),0xc69a47)
  }
  stem(dry,foot(-2.84,-.59,.084),foot(-3.13,1.07,.14),.026,.032,0x825331,0xc39665)
  stem(dry,foot(-3.29,-.679,.085),foot(-2.41,-.532,.085),.046,.046,0x80513a,0xbb905a)
  for(let j=0;j<9;j++){
    const x=-3.23+j*.096,y=-.675+j*.018
    stem(dry,foot(x,y,.078),foot(x+.027,y-.113,.052),.014,.012,0x7c5534)
  }
  // The cover slopes nearly to the soil with small rope creases at the ends.
  function tarp(u,v){
    const x=(u-.5)*3.52,y=(v-.5)*1.77
    const b=sin(u*PI)*sin(v*PI)
    return foot(x,y,.03+.41*sqrt(max(0,b))+.041*sin(x*6+v)*b+.018*sin(v*34+u*27))
  }
  spread(covered,22,11,tarp,0x889a98,7)
  for(const u of [.182,.82]){
    for(let i=0;i<11;i++){
      const p=tarp(u,i/11),q=tarp(u,(i+1)/11)
      p.y+=.009;q.y+=.009
      stem(covered,p,q,.013,.013,0x896036,null,4)
    }
    const x=(u-.5)*3.52
    for(const y of [-.878,.878])stem(covered,foot(x-.135,y,.111),foot(x+.136,y,.109),
      .093,.097,0x916148,0xa5674a,5)
  }
  // Woven winnowing baskets on the south-east fringe. Coiled rims, radial
  // splints and a shovel laid between them remain out when the grain is gone.
  function basket(x,y,r){
    const f=site(x,y,rand()*tau),N=16
    const z=ground(x,y)
    const point=(i,w,h)=>f.pt(cos(i*tau/N)*w*r,sin(i*tau/N)*w*r,z+h)
    const base=f.pt(0,0,z+.012)
    for(let i=0;i<N;i++){
      const a=point(i,.73,.012),b=point(i+1,.73,.012),c=point(i+1,1,r*.47),d=point(i,1,r*.47)
      quad(body,base,a,b,b,0x916135)
      quad(body,b,a,d,c,i%2?0xa87e43:0xbf945a)
      stem(detail,d,c,.018,.018,0x81552d,null,4)
      stem(detail,a,d,.009,.01,0x80512a,null,3)
    }
    shade(x,y,r*.88)
  }
  basket(43.49,11.07,.41);basket(44.1,10.38,.32)
  // Spilled husks and snapped stalks settle mostly around the bases.
  // Use a separate seed so the plot layout and the interaction map never move.
  {
    let n=271828
    const roll=()=>((n=n*16807%2147483647)/2147483647)
    for(const [x,y,r,k] of [[46.68,24.91,1.95,0],[50.04,22.09,1.61,1],[43.12,26.19,1.25,1],
                            [31.22,24.04,1.21,0],[49.86,12.57,1.48,0],[34.26,24.38,.70,0],[47.61,12.82,.66,0]]){
      const f=site(x,y,0)
      for(let i=0;i<145;i++){
        const th=roll()*tau,d=r*(.72+.64*roll())+roll()**4
        const u=cos(th)*d,v=sin(th)*d,a=th+roll()*2.67
        const l=(k?.27:.125)*(.19+.84*roll()),w=k?.012:.007
        const ends=(e,y,z)=>f.foot(u+l*e*cos(a)+y*w*sin(a),v+l*e*sin(a)-y*w*cos(a),z+.043)
        const tint=k?[0xa17b4c,0x906d48,0xc29f64]:[0xba954e,0xd1b672,0x907448]
        quad(detail,ends(-1,-1,0),ends(-1,1,.003),ends(1,.41,.01),ends(1,-.65,.006),tint[i%3])
      }
    }
    // Each local wicker basket gets a weave course and a coiled foot.
    for(const [x,y,r] of [[43.49,11.07,.41],[44.1,10.38,.32]]){
      const f=site(x,y,0),z=ground(x,y)
      for(let j=1;j<6;j++)for(let i=0;i<24;i++){
        const pt=a=>{
          const radius=(.741+.258*j/6+.012*((j+a)%2))*r
          return f.pt(radius*cos(tau*a/24),radius*sin(tau*a/24),z+.011+r*.44*j/6)
        }
        stem(detail,pt(i),pt(i+1),.005,.005,j%2?0x7a4d2c:0xb8874a,null,3)
      }
    }
  }
  // An inexpensive tiled grain field. The same channels break up straw,
  // sackcloth and snow; mip levels stop the fine flecks sparkling in motion.
  const n=256,pixels=new Uint8Array(n*n*4)
  for(let i=0;i<pixels.length;i+=4){
    pixels[i]=rand()*255;pixels[i+1]=rand()*255
    pixels[i+2]=rand()*255;pixels[i+3]=255
  }
  const grain=new T.DataTexture(pixels,n,n,T.RGBAFormat)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter
  grain.generateMipmaps=true;grain.needsUpdate=true
  const matter=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  matter.customProgramCacheKey=()=>'yard-fodder-4'
  matter.onBeforeCompile=s=>{
    s.uniforms.thWeather=weather;s.uniforms.thClimate=climate
    s.uniforms.thTexture={value:grain}
    s.uniforms.thStraw={value:byres.fodder.fibres}
    const vars='varying vec3 thWorld,thCoord; varying float thUp;\n'
    s.vertexShader=vars+'attribute vec3 thProfile;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      thWorld=position;thCoord=thProfile;thUp=objectNormal.y;
    `)
    s.fragmentShader=vars+'uniform vec4 thWeather;uniform vec3 thClimate;uniform sampler2D thTexture,thStraw;\n'+
      s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      {
        float tag=thCoord.z,up=smoothstep(.09,.89,thUp);
        vec2 uv=thCoord.xy,xy=vec2(thWorld.x,-thWorld.z);
        vec2 texPoint=xy+vec2(.31,1.17)*thWorld.y;
        vec3 grit=texture2D(thTexture,texPoint*.1667).rgb-.5;
        vec3 lump=texture2D(thTexture,texPoint*.0119).rgb-.5;
        vec3 tone=diffuseColor.rgb;
        float dx=length(fwidth(xy)),nearby=1.-smoothstep(.11,.38,dx);
        float wet=thWeather.y;
        float skyFall=thWeather.x;
        if(tag>.5&&tag<1.5){
          vec2 q=mat2(.98384,.17903,-.17903,.98384)*(xy-vec2(40.,18.));
          float radial=length(q*vec2(.857143,1.));
          float warp=.32*cos(.41*q.x+.19*q.y)+.21*sin(.57*q.y-.22*q.x);
          float outline=radial+warp+.145*lump.x+.043*grit.r;
          if(outline>11.94||uv.x<.21)discard;
          // Parallel tyre tracks enter from the western ramp, then curve
          // towards the straw stacks. Shallow concentric passes scuff the clay.
          float trace=q.y-.013*q.x*q.x-.22*q.x-.54;
          float wheel=abs(abs(trace)-.59);
          float tracks=(1.-smoothstep(.083,.175,wheel))*(1.-smoothstep(1.7,9.2,q.x));
          float rib=cos(q.x*42.+.7*sin(q.y*41.));
          float ring=radial+.061*sin(q.x+q.y*.23)+.036*lump.z;
          float runs=smoothstep(1.1,4.5,radial)*(1.-smoothstep(6.4,9.,radial));
          float drag=.5+.5*sin(16.6*ring);
          float scuffs=drag*drag*runs*(.64+.52*lump.y+.18*sin(.8*q.x-.24*q.y));
          float worn=texture2D(thTexture,xy*.0016).r-.5;
          float straw=texture2D(thStraw,xy*.68).r-.5;
          tone*=.935+.31*grit.r+.185*grit.g+.225*lump.r+.157*lump.g+.264*worn+.133*nearby*straw;
          tone*=1.-.085*smoothstep(.43,.59,grit.g+.5*lump.r);
          tone*=1.-.142*smoothstep(10.,11.94,outline)-tracks*(.15+.053*nearby*rib+.07*wet)-.14*nearby*scuffs;
          tone*=mix(vec3(1.),vec3(.87,.78,.66),thClimate.y);
          float slick=smoothstep(.27,.44,lump.x+.23*lump.z+tracks*.14);
          wet=clamp(wet+slick*thWeather.w*.53,0.,1.);
          tone=mix(tone,vec3(.22,.22,.187),.52*thWeather.w*slick);
        }else if(tag>1.5&&tag<2.5){
          tone*=.92+.29*grit.g+.18*lump.b;
        }else if(tag>2.5&&tag<3.5){
          vec2 fibre=texture2D(thStraw,uv*vec2(.821,.778)+.05*lump.gb).rg-.5;
          float tuft=texture2D(thStraw,uv*vec2(.256,.181)+.22).r-.5;
          tone*=1.13+1.07*fibre.r+.161*fibre.g+.66*tuft+.174*grit.r+.24*lump.g;
          tone=mix(tone,tone*vec3(1.074,1.052,.85),thClimate.x*.79);
          tone*=1.-thClimate.z*.024;
        }else if(tag>3.5&&tag<4.5){
          tone*=.97+.092*sin(uv.x*16.+1.75*uv.y)+.11*grit.r;
        }else if(tag>5.5&&tag<6.5){
          float stem=texture2D(thStraw,uv*vec2(.17,.183)).r-.5;
          tone*=1.04+.082*sin(30.*uv.x+1.88*uv.y)*nearby+.27*grit.z+.32*stem;
        }else if(tag>6.5&&tag<7.5){
          float selvage=1.-smoothstep(.008,.016,abs(abs(uv.y-.5)-.458));
          tone*=1.+.105*sin(103.*uv.x+3.57*sin(4.*uv.y))*nearby-.46*selvage+.25*grit.b;
        }else if(tag>10.5){
          float y=length(uv*vec2(1.,1.12)+.047*lump.rb);
          float ring=.5+.5*cos(45.*y+.93*sin(9.*y)+grit.r);
          float bark=smoothstep(.72,.84,y-.031*grit.r);
          tone*=vec3(1.,.91,.88)*(.88+.182*ring+.17*grit.g-.54*bark);
        }else if(tag>8.5){
          float rib=sin(uv.x*6.283+.19*sin(uv.y*3.1));
          tone*=1.+nearby*(.205*rib+.17*(texture2D(thStraw,uv*vec2(.074,.31)).r-.5));
        }else if(tag>7.5){
          tone*=vec3(1.,.97,.83)*(1.+.43*grit.r+.14*lump.g);
        }
        if(tag<.5)tone*=.98+.16*grit.r+.22*lump.r;
        tone*=1.-wet*(.156+.245*up);
        float frost=thWeather.z*(.61+.35*lump.y);
        float snow=clamp(skyFall*(1.39+.73*lump.y+.32*grit.x),0.,1.);
        vec3 ice=vec3(.76,.82,.875)*(.946+.06*lump.y+.11*grit.z);
        diffuseColor.rgb=mix(tone,ice,up*max(snow,frost));
      }
      `)
  }
  function finish(g,name){
    const geometry=new T.BufferGeometry()
    for(const [key,floats] of [['position',g.p],['normal',g.normals],['color',g.rgb],['thProfile',g.attr]])
      geometry.setAttribute(key,new T.Float32BufferAttribute(floats,3))
    geometry.setIndex(g.index);geometry.computeBoundingSphere()
    const o=new T.Mesh(geometry,matter)
    o.name=name;o.receiveShadow=true;o.userData.settlement=true
    root.add(o);return o
  }
  const floorMesh=finish(floorPatch,'Compacted loess and wheel marks')
  const straw=finish(body,'Sheaves, maize shocks, hayricks and firewood')
  const fine=finish(detail,'Straw ends and willow splints')
  const grainMat=finish(dry,'Raked wheat and drying cloth')
  const rainMat=finish(covered,'Weighted rain cover')
  const sg=new T.BufferGeometry()
  sg.setAttribute('position',new T.Float32BufferAttribute(sp,3))
  sg.setAttribute('color',new T.Float32BufferAttribute(sc,4));sg.setIndex(si)
  const contact=new T.Mesh(sg,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,fog:false
  }))
  contact.name='Pile contact shadows';contact.userData.weather=false
  root.add(contact)
  function tick(dt,time,state={}){
    const {x=0,y=0,w={},cal={},mode='play',range=0,snow=0,pond=0,moisture=40}=state
    const d=hypot(x-40,y-18),map=mode==='map',zoom=map?range:0
    root.visible=map?d<zoom*1.68+420:d<1370
    if(!root.visible)return
    const term=cal.term??state.term??5
    const raining=/雨|雷|冰雹/.test(w.type||'')
    const white=clamp(max(sqrt(max(0,snow)/50),w.type==='大雪'?.74:w.type==='小雪'?.31:0))
    const rain=raining?max(.36,sqrt(max(0,w.mm||0)/24)):0
    const wet=clamp(max(rain,pond/132,(moisture-38)/82))
    weather.value.set(white,wet,w.type==='霜冻'?.51:w.frost?.19:0,clamp(max(pond/95,rain*.68)))
    climate.value.set(term>=10&&term<17?1:0,term>=18||term<2?1:0,term<9?1:0)
    straw.castShadow=!map&&d<205
    fine.visible=d<248&&zoom<286
    fine.castShadow=!map&&d<123
    const fog=/雾/.test(w.type||'')?40:/大雨|暴|大雪/.test(w.type||'')?135:392
    contact.visible=map?zoom<475:d<fog
    floorMesh.visible=d<479&&zoom<526
    const present=state.drying??(term>=10&&term<18)
    const out=present&&d<223&&zoom<245
    grainMat.visible=out&&!raining&&white<.08&&pond<38
    rainMat.visible=out&&!grainMat.visible
    rainMat.castShadow=grainMat.castShadow=!map&&d<43
  }
  tick(0,0)
  return {tick,free}
}
