  // Local coordinates face +Z. Scale the cabin to the body shell, never to
  // the viewport. The dashboard is a mesh in the same scene as the road.
  const cockpit=(()=>{
    const T=THREE, {PI,sin,cos,abs,max,min,round}=Math, sides=[-1,1]
    const controls=$('#cabControls')||$('#overlay').appendChild(Object.assign(document.createElement('div'),{id:'cabControls'})),driverHead=root.getObjectByName('Head')
    controls.innerHTML='<button id="cabView" aria-label="驾驶视角 C" title="驾驶视角 C">车内</button><button id="cabMore" aria-expanded="false">座舱</button><div id="cabTray" hidden><div id="cabTitle"></div><div id="cabOptions"></div></div>'
    const tray=$('#cabTray'),view=$('#cabView'),more=$('#cabMore')
    const models=new Map(),names=['驾驶位','副驾驶','后排']
    const car=get('Trike')
    let cabin=null,seatIndex=0,cabinLight=false,windowOpen=false,sunshade=false,lastLabel='',moving=false
    let previousFov=59,previousNear=.056
    let roadTilt=0,roadGoal=0,roadAt=-1,viewAt=-1
    const temp=new T.Vector3(),forward=new T.Quaternion(),angles=new T.Euler()
    const black=0x111820, graphite=0x272b31, satin=0xbac2c7
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=200
    const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter
    const oled=new T.MeshBasicMaterial({map,toneMapped:false,fog:false})
    const plastic=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,side:T.DoubleSide,emissive:0x0a0b0f})
    const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.37,roughness:.29,side:T.DoubleSide,emissive:0x11141c})
    const stripe=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
    const win=new T.MeshBasicMaterial({color:0xa6ccdc,transparent:true,opacity:.17,depthWrite:false,side:T.DoubleSide})
    const dark=new T.MeshStandardMaterial({color:0x202229,roughness:.86,side:T.DoubleSide})
    const lampShade=new T.MeshBasicMaterial({color:0xb9aea1})
    const cabinRadius=.175
    function screen(parent,x,y,z,w,h,from,to,curve=0){
      const geom=new T.PlaneGeometry(w,h,16,1),p=geom.attributes.position,uv=geom.attributes.uv
      for(let i=0;i<p.count;i++){
        const k=p.getX(i)
        p.setZ(i,curve*(x-k-.42)**2)
        uv.setX(i,from+(to-from)*uv.getX(i))
      }
      const o=new T.Mesh(geom,oled)
      o.rotation.set(.095,PI,0,'YXZ')
      o.position.set(x,y,z);parent.add(o)
    }
    // One shallow, shared rear view feeds all three mirror surfaces. It has a
    // dedicated static proxy scene: no shadows, actor rigs or repeated sky pass.
    // A parked car keeps its most recent frame until the light or weather changes.
    let rear=null
    function rearOptics(){
      const mobile=matchMedia('(pointer:coarse)').matches
      const buffer=new T.WebGLRenderTarget(mobile?264:384,mobile?88:128,
        {minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:true})
      const silver=new T.MeshBasicMaterial({map:buffer.texture,side:T.DoubleSide,toneMapped:false,fog:false})
      const rearScene=new T.Scene(),eye=new T.PerspectiveCamera(42,3,.23,130)
      rearScene.background=new T.Color(0xaec7dd);rearScene.fog=new T.FogExp2(0x9cb6c4,.012)
      const staticShell=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
      const asphalt=new T.MeshBasicMaterial({color:0x87867f,side:T.DoubleSide})
      const rock=new T.MeshBasicMaterial({color:0x997959,side:T.DoubleSide})
      const water=new T.MeshBasicMaterial({color:0x427786,side:T.DoubleSide})
      const named=/^(HouseBrick|HouseKitchen|HouseCarport|HouseDriveway$|HouseStores|SideWall|FrontWall|WestFamily|Grove|Settlement ham|RoadThroughHamlets|GullyWater|LoessTile_)/
      const hot=new Map(),coarse=new Map()
      let land=null
      function meshForMirror(o){
        const src=o.geometry
        if(!o.name.startsWith('LoessTile_')||o.name==='LoessTile_Horizon')return src
        const uv=src.attributes.uv
        let w=1
        while(w<uv.count&&uv.getY(w)===uv.getY(0))w++
        const h=uv.count/w
        if(h%1||w<3||h<3)return src
        const g=new T.BufferGeometry()
        g.setAttribute('position',src.attributes.position);g.setAttribute('uv',uv)
        const key=w+'x'+h
        if(!coarse.has(key)){
          const idx=[]
          for(let y=0;y<h-1;y+=4)for(let x=0;x<w-1;x+=4){
            const a=w*y+x,b=w*y+min(w-1,x+4),z=w*min(y+4,h-1)
            idx.push(a,b,z+min(w-1,x+4),a,z+min(w-1,x+4),z+x)
          }
          coarse.set(key,new T.Uint16BufferAttribute(idx,1))
        }
        g.setIndex(coarse.get(key));g.boundingSphere=src.boundingSphere
        return g
      }
      scene.traverse(o=>{
        if(!o.isMesh||o.isInstancedMesh||!named.test(o.name)||!o.geometry.attributes.position)return
        let mat=staticShell
        if(o.name.startsWith('LoessTile_')){
          if(!o.material.map||!o.geometry.attributes.uv)return
          mat=land??=new T.MeshBasicMaterial({map:o.material.map,side:T.DoubleSide})
        }else if(o.name==='RoadThroughHamlets')mat=asphalt
        else if(o.name==='GullyWater')mat=water
        else if(!o.geometry.attributes.color)mat=rock
        const obj=new T.Mesh(meshForMirror(o),mat)
        obj.matrixAutoUpdate=false;obj.matrix.copy(o.matrixWorld)
        rearScene.add(obj)
        if(!o.name.startsWith('LoessTile_'))hot.set(obj,o)
      })
      const offset=new T.Vector3(),saved=new T.Color()
      let oldFrame=-999,old=-999,stamp='',prevX=Infinity,prevZ=Infinity,prevTurn=0
      function update(m,refresh=false){
        const tick=renderTier===2?.43:mobile||renderTier===1?.29:.19
        if(!refresh&&(elapsed-old<tick||frameNo-oldFrame<(renderTier===2?5:3)))return
        const p=car.position,a=car.rotation.y,t=[Math.floor(g.time*5),g.day,F.current().type].join('|')
        if(!refresh&&abs(p.x-prevX)+abs(p.z-prevZ)<.094&&abs(a-prevTurn)<.012&&stamp===t)return
        old=elapsed;oldFrame=frameNo;prevX=p.x;prevZ=p.z;prevTurn=a;stamp=t
        const day=clamp(min(g.time-5.7,19.4-g.time)*.76,0,1)
        const snow=clamp((g.snow||0)/16,0,1)
        rearScene.background.copy(scene.fog.color).lerp(saved.setHex(0x86afd2),.41).multiplyScalar(.073+.88*day)
        rearScene.fog.color.copy(rearScene.background)
        staticShell.color.setScalar((.085+.83*day)*(1-.27*snow))
        if(land)land.color.setScalar(.08+day*(.81+snow*.4))
        for(const [proxy,src] of hot){
          proxy.visible=src.visible
          proxy.matrix.copy(src.matrixWorld);proxy.matrixWorldNeedsUpdate=true
        }
        offset.set(0,m.cab.belt+.234,-m.half+.05).applyQuaternion(car.quaternion)
        eye.position.copy(car.position).add(offset)
        eye.rotation.set(-.095,0,0,'YXZ')
        eye.quaternion.premultiply(car.quaternion)
        const swap=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate
        try{
          renderer.shadowMap.needsUpdate=false
          renderer.setRenderTarget(buffer)
          renderer.render(rearScene,eye)
        }finally{
          renderer.setRenderTarget(swap)
          renderer.shadowMap.needsUpdate=shadow
        }
      }
      function lens(parent,x,y,z,w,h,side=0){
        // Car-local +X is the driver's left. The source camera looks rearward,
        // so U increases towards the viewer's left, just as on silvered glass.
        const data=[],uvs=[],idx=[]
        const center=.5+side*.311,span=side?.156:.232
        const emit=(a,b)=>{
          data.push(w*a,h*b,.0015*(a*a+b*b))
          uvs.push(center+span*a,.50+(side?.288:.211)*b)
        }
        emit(0,0)
        for(let i=0;i<32;i++){
          const t=i*PI/16,power=side?.75:.176
          const sign=k=>Math.sign(k)*Math.pow(abs(k),power)
          emit(sign(cos(t)),sign(sin(t)))
          idx.push(0,i+1,(i+1)%32+1)
        }
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(data,3))
        g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(idx)
        const o=new T.Mesh(g,silver)
        o.position.set(x,y,z);o.rotation.set(.049,side?.21*side:.126,0)
        if(side){
          const surround=new T.Mesh(g,dark)
          surround.position.copy(o.position);surround.position.z+=.0014
          surround.scale.set(1.13,1.18,1);surround.rotation.copy(o.rotation);parent.add(surround)
        }
        parent.add(o)
      }
      return {update,lens}
    }
    function build(m){
      const b=m.id==='m4',e=m.id==='escalade',f=m.id==='raptor'
      const frame=new T.Group()
      frame.name='Driving compartment'
      car.add(frame)
      const model={m,frame,b,e,f}
      if(!m.group)return model
      rear??=rearOptics()
      const {front,back,roofFront,roofBack,seat,belt:B,top:H}=m.cab
      const leather=e?0x824b2c:b?0x313339:0x2a3441,accent=e?0xe6c19a:b?0x58afff:0xf27838
      const wood=e?0x502919:0x1c2026
      const {strip,line,box,ball,shape,done}=fleet.builder(frame)
      const drum=new T.CylinderGeometry(1,1,1,18)
      const ring=new T.TorusGeometry(1,.095,9,50)
      const P=seat+.343
      const sweep=(t)=>P+.054-.082*t*t
      // Soft padded brow wrapping around the door pads, air-vent band,
      // stitched leather, footwell, centre tunnel and front seat cushions.
      const grid=[-1,-.971,-.89,-.8,-.69,-.5,-.38,-.233,-.13,0,.13,.233,.38,.5,.69,.8,.89,.971,1]
      strip(plastic,graphite,grid.map(t=>{
        const z=sweep(t),x=.896*t,h=B-.022-.04*t*t
        return [[x,B-.44,front+.012],[x,h,front+.112],[x,h+.057,front],[x,h+.07,z+.061],[x,h+.067,z-.03],[x,h+.05,z-.065],[x,h+.03,z-.073],[x,h-.02,z-.071],[x,h-.21,z-.015],[x,h-.389,z+.032]]
      }))
      for(const [h,d,col,mat] of [[.011,.011,satin,metal],[-.068,.07,leather,plastic],[-.085,.007,accent,stripe],[-.109,.042,wood,plastic],[-.14,.012,satin,metal]]){
        strip(mat,col,grid.map(t=>{
          const z=sweep(t)-.088-.017*t*t,y=B+h-.041*t*t
          return [[.897*t,y,z],[.897*t,y-d,z-.007],[.897*t,y-d-.002,z+.04]]
        }))
      }
      line(plastic,e?0xefd1bb:0x808a93,.0021,grid.map(t=>[.878*t,B+.049-.039*t*t,sweep(t)-.029]))
      
      box(plastic,black,0,B-.518,(back+front)*.5,1.75,.179,front-back)
      box(plastic,black,0,B-.304,(P+back+.51)*.5,.368,.213,P-back-.51)
      box(plastic,leather,0,B-.18,seat-.416,.334,.089,.412)
      box(metal,satin,0,B-.227,seat-.406,.326,.018,.407)
      for(const s of sides){
        const x=.422*s
        box(plastic,leather,x,B-.536,seat-.314,.418,.088,.477)
        for(let j=0;j<6;j++)box(plastic,black,x-.092+.0368*j,B-.491,seat-.311,.006,.005,.383)
        const side=b?.83:.88
        strip(plastic,leather,[back+.04,back+.16,(back+front)*.5,seat,front-.182,front].map(z=>[
          [s*(side+.046),B-.564,z],[s*(side-.009),B-.524,z],[s*(side-.018),B-.213,z],[s*(side-.042),B-.177,z],
          [s*(side-.041),B-.137,z],[s*(side-.013),B-.115,z],[s*(side-.005),B-.03,z],[s*(side+.011),B+.008,z],[s*(side+.086),B+.018,z]
        ]))
        box(plastic,wood,s*(side-.022),B-.062,seat-.25,.052,.066,.891)
        line(stripe,accent,.0038,[[s*(side-.049),B-.083,seat-.663],[s*(side-.049),B-.083,seat+.213]])
        line(metal,satin,.009,[[s*(side-.051),B-.048,seat-.26],[s*(side-.077),B-.06,seat-.227],[s*(side-.077),B-.06,seat-.126],[s*(side-.049),B-.044,seat-.101]])
        box(plastic,graphite,s*(side-.113),B-.199,seat-.277,.125,.043,.662)
        for(const k of [-1,1])box(plastic,black,s*(side-.112),B-.172,seat-.138+k*.042,.048,.014,.065)
        // Continuous inner A pillar with dark gasket.
        const A=[s*(b?.819:.879),B+.022,front-.024],C=[s*(b?.698:.753),H-.034,roofFront-.028]
        const post=(d,y,z)=>[A,C].map(([X,Y,Z])=>[X+s*d,Y+y,Z+z])
        line(plastic,graphite,.044,post(0,0,0));line(plastic,black,.009,post(-.04,0,.007))
        line(plastic,0x54545a,.0035,post(-.029,0,-.029))
        line(plastic,graphite,.027,[C,[s*.767,H-.057,roofBack]])
        const glass=new T.Mesh(new T.PlaneGeometry(1,1),win)
        glass.position.set(s*(side-.02),B+(H-B)*.475,seat-.284)
        glass.rotation.set(0,s*PI*.5,s*.179,'ZXY')
        glass.scale.set(f?.865:b?.839:1.042,H-B-.078,1)
        frame.add(glass);(model.panes??=[]).push(glass)
      }
      // Separate air registers, stereo controls, knurled gear and climate selectors.
      const vents=f?[-.73,-.232,.232,.734]:[-.732,-.133,.133,.74]
      const register=(x,y,z,w,h)=>{
        box(plastic,black,x,y,z,w,h,.032)
        for(const a of sides){
          box(metal,satin,x+w*a*.5,y,z-.018,.006,h,.013)
          box(metal,satin,x,y+h*a*.5,z-.018,w,.005,.013)
        }
        for(let i=-2;i<=2;i++)box(plastic,0x35393f,x,y+i*h*.172,z-.019,w-.005,.006,.021,.37)
        box(metal,satin,x,y,z-.032,.035,.01,.014)
      }
      for(const x of vents)register(x,B-(f?.059:.13),sweep(x/.89)-.107,f?.076:.168,f?.154:.078)
      box(plastic,black,0,B-.211,P-.075,.369,.171,.114,-.095)
      for(let i=0;i<8;i++){
        const x=.025*(i-3.5)
        box(plastic,graphite,x,B-.167,P-.147,.023,.02,.012)
        box(stripe,i===4?0xc1232a:0xd0d3cb,x,B-.166,P-.154,.009,.002,.003)
      }
      for(const s of sides){
        const x=s*.149
        shape(metal,satin,drum,x,B-.181,P-.147,.025,.021,.025,PI/2)
        shape(plastic,black,drum,x,B-.181,P-.155,.021,.022,.021,PI/2)
        box(stripe,accent,x,B-.164,P-.167,.002,.005,.003)
      }
      box(metal,satin,0,B-.213,seat-.031,.333,.016,.32)
      box(plastic,wood,0,B-.205,seat-.031,.323,.013,.31)
      ball(plastic,black,.056,B-.176,seat,.068,.054,.072)
      shape(metal,satin,drum,.058,B-.112,seat,.018,.081,.018,-.116)
      ball(plastic,graphite,.058,B-.079,seat-.014,.032,.035,.052)
      shape(metal,satin,drum,-.077,B-.188,seat-.024,.041,.028,.041)
      shape(plastic,black,drum,-.077,B-.171,seat-.024,.036,.013,.036)
      const depth=P-.112
      if(f){
        const z=P-.109
        box(plastic,black,.426,B-.004,z+.056,.382,.161,.108)
        box(plastic,graphite,.426,B+.087,z+.034,.387,.018,.052,.025)
        box(plastic,black,0,B-.033,z+.028,.328,.219,.053)
        screen(frame,.426,B-.004,z-.012,.34,.135,0,.383)
        screen(frame,0,B-.031,z-.023,.301,.173,.383,.76)
      }else{
        const start=e?-.799:-.219,end=.656
        strip(plastic,black,Array.from({length:25},(_,i)=>{
          const x=start+(end-start)*i/24,z=depth-.066*(x-.42)**2
          return [[x,B-.094,z+.049],[x,B+.103,z+.042],[x,B+.108,z+.003],[x,B-.082,z-.011],[x,B-.091,z+.002]]
        }))
        screen(frame,.423,B+.01,depth-.024,.426,.158,0,.383,.066)
        screen(frame,.001,B+.01,depth-.024,.401,.158,.383,.76,.066)
        if(e)screen(frame,-.491,B+.01,depth-.024,.558,.158,.76,1,.066)
      }
      // Wheel hub, two-tone paddle brackets, keycaps, lane marker and perforated rim.
      const spindle=new T.Group(),wheel=new T.Group()
      spindle.position.set(.423,B-.062,seat+.114);spindle.rotation.x=.29;spindle.add(wheel);frame.add(spindle)
      model.wheel=wheel
      const wheelBuilder=fleet.builder(wheel),wBox=wheelBuilder.box,wLine=wheelBuilder.line
      wheelBuilder.shape(plastic,0x191a1e,ring,0,0,0,cabinRadius,cabinRadius,cabinRadius)
      wheelBuilder.shape(metal,0x777f84,ring,0,0,0,.073,.06,.061)
      wheelBuilder.ball(plastic,black,0,.002,-.011,.081,.068,.039)
      for(const s of sides){
        const makeSpoke=(x,y,d,h)=>[[s*x,y-h,-d],[s*x,y-h,-.009],[s*x,y+h,-.009],[s*x,y+h,-d]]
        wheelBuilder.strip(plastic,graphite,[makeSpoke(.057,.001,.038,.038),makeSpoke(.081,.001,.034,.025),makeSpoke(.127,.012,.027,.02),makeSpoke(.167,.038,.014,.023)])
        wLine(metal,satin,.004,[[s*.058,-.042,-.026],[s*.106,-.023,-.026],[s*.135,-.014,-.022],[s*.167,.012,-.012]])
        wLine(metal,satin,.006,[[s*.04,-.033,-.019],[s*.028,-.132,-.01],[s*.049,-.17,0]])
        wLine(plastic,black,.013,[[s*.034,-.045,-.005],[s*.019,-.15,0],[s*.032,-.17,0]])
        wheelBuilder.ball(plastic,black,s*.162,.059,.003,.021,.04,.023)
        for(let j=0;j<3;j++){
          const x=s*(.081+.018*j)
          wBox(plastic,black,x,.003,-.037,.014,.024,.009)
          wBox(stripe,0xdedfd9,x,.005,-.042,.006,.002,.001)
        }
        if(b)wBox(stripe,0xde2928,s*.109,.036,-.014,.026,.015,.027)
        box(plastic,graphite,.423+s*.125,B-.04,seat+.201,.036,.14,.023,.29)
        line(plastic,black,.012,[[.423+s*.039,B-.07,seat+.234],[.423+s*.179,B-.045,seat+.168]])
      }
      if(f||b)wBox(stripe,f?0xee621a:0xc71128,0,.175,0,.014,.035,.034)
      if(f){
        wheelBuilder.ball(metal,satin,0,0,-.05,.042,.016,.005)
        wheelBuilder.ball(plastic,0x0d3e7e,0,0,-.052,.039,.013,.005)
        wLine(stripe,0xffffff,.0016,[[-.025,-.004,-.057],[-.009,.004,-.058],[-.004,-.005,-.058],[.014,.003,-.058],[.027,0,-.057]])
      }else if(b){
        wheelBuilder.shape(metal,satin,drum,0,0,-.052,.025,.006,.025,PI/2)
        for(let i=0;i<4;i++){
          wheelBuilder.strip(stripe,i%2?0xececed:0x1c76c2,Array.from({length:8},(_,j)=>[[.019*sin((i+j/7)*PI/2),.019*cos((i+j/7)*PI/2),-.057],[0,0,-.057]]))
        }
      }else{
        wLine(metal,satin,.0023,[[-.031,.016,-.054],[.031,.016,-.054],[.021,-.01,-.055],[0,-.02,-.056],[-.021,-.01,-.055],[-.031,.016,-.054]])
        for(let i=0;i<4;i++)wBox(stripe,[0xf4a648,0xb4292f,0x455e98,0xf4d6b2][i],.011*(i-1.5),.003,-.056,.01,.014,.001)
      }
      wheelBuilder.done()
      // Mirror housing, overhead console, retractable sun visor.
      // Mount the mirror against the header, outside the line of sight to
      // bends and junctions. Leave room for the radar on compact screens.
      const mz=front-(b?.647:e?.491:.356),my=H-(b?.047:.058)
      const mx=(navigator.maxTouchPoints>0||innerHeight<=520)?.174:.143
      box(plastic,black,mx,my,mz,.246,.086,.028,.038,.126)
      rear.lens(frame,mx,my,mz-.019,.112,.035)
      line(plastic,black,.009,[[mx,H-.018,roofFront+.023],[mx,H-.019,mz+.019],[mx,my+.036,mz+.008]])
      for(const s of sides)rear.lens(frame,s*(f?1.078:1.025),B+.146,front-(b?.324:.18)-.115,.096,.054,s)
      box(plastic,graphite,0,H-.051,roofFront-.185,.233,.046,.288)
      const dome=new T.Mesh(new T.BoxGeometry(.123,.006,.071),lampShade)
      dome.position.set(0,H-.076,roofFront-.132);frame.add(dome)
      const visor=model.visor=new T.Group()
      visor.position.set(.415,H-.052,roofFront-.039);frame.add(visor)
      const cloth=new T.Mesh(new T.BoxGeometry(.401,.147,.021),dark)
      cloth.position.y=-.073;visor.add(cloth)
      done()
      drum.dispose();ring.dispose()
      frame.traverse(o=>{o.castShadow=false;o.receiveShadow=false})
      return model
    }
    // A shared instrument atlas. Update only on a speed, time or switch
    // change. No render targets, cube cameras or network tiles are involved.
    function draw(){
      const {b,e,f}=cabin
      const speed=round(abs(trip.speed)*3.6),gear=speed===0?'P':trip.speed<0?'R':'D',time=hour()
      const label=speed+'|'+gear+time+windowOpen+seatIndex+cabinLight+'|'+(speed?Math.floor(elapsed*5):Math.floor(elapsed*.67))
      if(label===lastLabel)return
      lastLabel=label
      const hue=e?'#fac387':b?'#47cbff':'#ff8c36'
      const bg=ctx.createLinearGradient(0,0,0,200)
      bg.addColorStop(0,e?'#392a21':'#1c3650');bg.addColorStop(1,'#050a0f')
      const txt=(s,x,y,size,color='#f7f7fb')=>{
        ctx.font='bold '+size+'px Arial';ctx.fillStyle=color;ctx.textAlign='center';ctx.fillText(s,x,y)
      }
      const stroke=(pts,color,width=3)=>{
        ctx.beginPath()
        for(const [x,y] of pts)ctx.lineTo(x,y)
        ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
      }
      ctx.fillStyle=bg;ctx.fillRect(0,0,1024,200)
      for(const s of sides){
        const x=194+s*108
        for(let i=0;i<=30;i++){
          const angle=(i/30-.5)*PI*.88
          const line=d=>[x+s*cos(angle)*d,96+sin(angle)*d]
          stroke([line(i%5?66:55),line(72)],i<max(3,speed*.18)?hue:'#99adb6',i%5?2:5)
        }
        txt(s>0?'F':'H',x,45,20,hue);txt(s>0?'E':'C',x,162,20)
      }
      txt(gear,194,43,31,hue);txt(String(speed),194,122,87);txt('km/h',194,154,20)
      txt(f?'RAPTOR':b?'M 4':'ESCALADE',195,187,17,hue)
      ctx.save();ctx.beginPath();ctx.rect(399,5,370,188);ctx.clip()
      ctx.fillStyle='#132433';ctx.fillRect(398,4,372,193)
      ctx.drawImage(radar,0,53,340,234,399,26,266,178)
      ctx.fillStyle='#081421e8';ctx.fillRect(391,0,400,41);ctx.fillRect(662,38,113,157)
      txt(time,723,33,26,hue);txt('DRIVE',451,30,20)
      txt('HIGH',717,71,17);txt(Math.round(F.current().high??F.current().low??0)+'°',718,112,31);txt(windowOpen?'OPEN':'SHUT',718,147,16,hue)
      txt(cabinLight?'LAMP ON':'LAMP OFF',718,176,13)
      ctx.restore()
      txt(time,902,102,56,hue);txt('E S C A L A D E',903,147,21)
      map.needsUpdate=true
    }
    function button(action,title,active=false){
      return '<button data-car-act="'+action+'" aria-pressed="'+active+'">'+title+'</button>'
    }
    function options(){
      if(!cabin)return
      setText('#cabTitle',cabin.m.label+' · '+names[seatIndex])
      let s=button('center','回正视线')+button('rear','回头看')
      if(cabin.m.group){
        if(!moving){
          if(seatIndex!==0)s+=button('seat0','回驾驶位')
          if(seatIndex!==1&&!passenger)s+=button('seat1','坐副驾')
          if(seatIndex!==2)s+=button('seat2','坐后排')
        }
        s+=button('glass',windowOpen?'升车窗':'降车窗',windowOpen)+button('lamp',cabinLight?'关顶灯':'开顶灯',cabinLight)
        if(!seatIndex)s+=button('shade',sunshade?'收遮阳板':'遮阳板',sunshade)
      }
      $('#cabOptions').innerHTML=s
    }
    function fold(open=false){
      tray.hidden=!open
      more.setAttribute('aria-expanded',String(open))
      if(open)options()
    }
    function sitAt(index){
      if(!cabin||index&&(!trip.manual||abs(trip.speed)>.02||index===1&&passenger))return
      seatIndex=index
      roadTilt=roadGoal=0;roadAt=viewAt=-1
      root.visible=!index;driverHead.visible=false
      rideLook=0;ridePitch=index?.136:0
      fold(false);forceFrame=true
    }
    function leave(foot){
      if(!cabin)return
      const m=cabin.m
      if(m.group){m.windows.visible=m.proxy.visible=true}
      m.inCabin=false;cabin.frame.visible=false
      driverHead.visible=true;root.visible=true
      cabin=null;seatIndex=0;ridePitch=rideLook=0;lastLabel=''
      view.textContent='车内';fold();delete body.dataset.cabin
      if(!foot){
        camera.fov=previousFov;camera.near=previousNear;camera.updateProjectionMatrix()
        if(manualMode())transit.chase()
      }
      forceFrame=true
    }
    function toggle(){
      if(!trip||mode!=='ride'||paused||trip.exit)return
      if(cabin){leave(false);return}
      const m=fleet.current
      previousFov=camera.fov;previousNear=camera.near
      if(!models.has(m.id))models.set(m.id,build(m))
      cabin=models.get(m.id)
      cabin.frame.visible=true;m.inCabin=true
      if(m.group){m.windows.visible=m.proxy.visible=false}
      view.textContent='车外';body.dataset.cabin=m.id
      sunshade=cabinLight=windowOpen=false
      plastic.emissive.setHex(0x0a0b0f);lampShade.color.setHex(0xb9aea1)
      sitAt(0);tick()
    }
    view.onclick=toggle;more.onclick=()=>fold(tray.hidden)
    $('#cabOptions').onclick=ev=>{
      const a=ev.target.closest('button')?.dataset.carAct
      if(!a||!cabin)return
      if(a.startsWith('seat')){sitAt(+a.slice(-1));return}
      if(a==='center'){rideLook=ridePitch=0}
      if(a==='rear'){rideLook=3.14;ridePitch=.07}
      if(a==='glass'){windowOpen=!windowOpen;rideLook=seatIndex===1?-1.26:1.26;ridePitch=.011}
      if(a==='lamp'){
        cabinLight=!cabinLight
        plastic.emissive.setHex(cabinLight?0x64492c:0x0a0b0f);lampShade.color.setHex(cabinLight?0xffedbd:0xb9aea1)
      }
      if(a==='shade'){sunshade=!sunshade;rideLook=0;ridePitch=-.055}
      fold();forceFrame=true
    }
    // Pitch with the road ahead, keeping the seat fixed relative to the car.
    // Read both near and far road heights to ease over crests without jerking
    // the camera for each bump or swinging toward a hillside on a bend.
    function anticipate(){
      const dt=viewAt<0?0:clamp(elapsed-viewAt,0,.18)
      viewAt=elapsed
      if(elapsed>=roadAt){
        roadAt=elapsed+.089
        const yaw=car.rotation.y,d=10+min(18,abs(trip.speed)*.69)
        const x=car.position.x,y=-car.position.z,dx=sin(yaw),dy=-cos(yaw)
        const h=transit.surface(x,y)
        const close=transit.surface(x+dx*d*.45,y+dy*d*.45)
        const far=transit.surface(x+dx*d,y+dy*d)
        const slope=Math.atan2(.63*(close-h)/.45+.37*(far-h),d)
        roadGoal=clamp((slope+car.rotation.x)*.72,-.101,.098)
      }
      roadTilt+=(roadGoal-roadTilt)*(1-Math.exp(-6*dt))
      return roadTilt*max(0,cos(rideLook))**2
    }
    function tick(){
      if(!cabin)return
      const status=!trip.manual||trip.exit||abs(trip.speed)>.02
      if(status!==moving){moving=status;if(!tray.hidden)options()}
      if(moving&&seatIndex)sitAt(0)
      const {m,b,e}=cabin
      const spec=m.cab
      if(spec){
        rear.update(m,!lastLabel)
        cabin.visor.rotation.x=sunshade?.145:1.56
        for(const pane of cabin.panes)pane.visible=!windowOpen
        cabin.wheel.rotation.z=(m.steering||0)*3.5
        draw()
      }
      const driver=seatIndex===0
      const z=b?-.208:e?.213:.325
      if(!spec)temp.set(0,1.659,.473)
      else if(driver)temp.set(.423,spec.belt+(b?.291:e?.442:.437),z+.028)
      else temp.set(seatIndex===1?-.418:0,spec.belt+(b?.252:.314)-(seatIndex===2?.058:0),
        z-(seatIndex===2?(b?.643:.786):0))
      temp.applyQuaternion(car.quaternion).add(car.position)
      camera.position.copy(temp)
      const tilt=clamp(ridePitch,-.24,.5)*(spec?1.23:1)+(driver?
        (b?.154:spec?.195:.125)-anticipate():seatIndex===2?.128:b?.253:.312)
      angles.set(-tilt,PI+rideLook,0,'YXZ')
      forward.setFromEuler(angles);camera.quaternion.copy(car.quaternion).multiply(forward)
      const angle=camera.aspect<1?83:driver?(camera.aspect>1.96?65:69):camera.aspect>1.96?69:74
      if(camera.near!==.031||camera.fov!==angle){camera.fov=angle;camera.near=.031;camera.updateProjectionMatrix()}
      camera.updateMatrixWorld()
    }
    return {tick,leave,toggle,active:()=>!!cabin,sealed:()=>!!cabin&&!!cabin.m.group&&!windowOpen,passenger:()=>seatIndex!==0,driver:()=>sitAt(0)}
  })()
  function renderCabin(){cockpit.tick()}
  function cabinActive(){return cockpit.active()}
  function toggleCabin(){cockpit.toggle()}
  function leaveCabin(foot){cockpit.leave(foot)}
  function insidePassengerSeat(){return cockpit.passenger()}
  function returnToWheel(){cockpit.driver()}

