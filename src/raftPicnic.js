  // The cup, pitcher and hands all use the same moving deck coordinates.
  function raftPicnic({T,group,boat,mat,rod,oval,obj,box,vec}){
    const jug=group(boat),cup=group(boat),celadon=mat(0xe1e2ba,.05,.28),blue=mat(0x25515a),seal=mat(0x9a3921)
    const amber=mat(0xf5c475,.04,.16),up=new vec(0,1,0),lip=new vec(),spout=new vec(),delta=new vec()
    const vessel=(p,m,h,a,b,H)=>rod(p,m,a,[0,h,0],[0,h+H,0],b)
    vessel(jug,blue,0,.054,.064,.02)
    oval(jug,celadon,0,.099,0,.093,.098,.092)
    vessel(jug,celadon,.151,.074,.034,.057)
    vessel(jug,blue,.205,.035,.03,.045)
    oval(jug,celadon,0,.253,0,.042,.011,.042)
    oval(jug,blue,0,.268,0,.013,.015,.013)
    rod(jug,celadon,.035,[-.056,.104,0],[-.119,.174,0],.017)
    rod(jug,celadon,.017,[-.119,.174,0],[-.151,.209,0],.021)
    const handle=obj(jug,new T.TorusGeometry(.062,.012,7,22),blue,.099,.119,0);handle.scale.x=.84
    for(const s of [-1,1]){
      box(jug,seal,0,.104,s*.091,.066,.066,.005).rotation.z=.785
      for(const y of [.09,.105,.12])box(jug,celadon,0,y,s*.095,.032,.004,.003)
    }
    vessel(cup,blue,0,.03,.03,.01)
    vessel(cup,celadon,.01,.033,.054,.068)
    vessel(cup,blue,.078,.055,.055,.004)
    const wine=vessel(cup,amber,.08,.05,.05,.003)
    const pour=rod(boat,amber,.005,[0,0,0],[0,1,0])
    const head=root.getObjectByName('Head'),armData=['L','R'].map((s,i)=>{
      const a=root.getObjectByName('UpperArm_'+s),e=root.getObjectByName('Forearm_'+s),p=root.getObjectByName('Hand_'+s)
      return {a,e,p,side:i?-1:1,len:e.position.length(),fore:p.position.length()}
    })
    const inv=new T.Quaternion(),q=new T.Quaternion(),d=new vec(),pole=new vec(),target=new vec(),fore=new vec(),h=new vec(),axis=new vec(),palm=new vec(0,-1,0)
    const chest=root.getObjectByName('Chest')
    const S=T.MathUtils.smoothstep
    function reach({a,e,p,side,len,fore:L},place,amount){
      if(!amount)return
      // Aim the centre of the palm at the handle, accounting for wrist length.
      place.getWorldPosition(target)
      const dir=h.set(-side*.54,-.22,.79).normalize().applyQuaternion(root.quaternion)
      target.addScaledVector(dir,-.079)
      a.parent.worldToLocal(target).sub(a.position)
      const dist=T.MathUtils.clamp(target.length(),.07,len+L-.0001)
      const along=(len*len+dist*dist-L*L)/(2*dist)
      d.copy(target).normalize()
      pole.set(.44*side,-1,-.42);pole.addScaledVector(d,-pole.dot(d)).setLength(Math.sqrt(Math.max(.000001,len*len-along*along))).addScaledVector(d,along)
      a.quaternion.slerp(q.setFromUnitVectors(axis.copy(e.position).normalize(),target.copy(pole).normalize()),amount)
      fore.copy(d).multiplyScalar(dist).sub(pole).applyQuaternion(inv.copy(q).invert()).normalize()
      e.quaternion.slerp(q.setFromUnitVectors(axis.copy(p.position).normalize(),fore),amount)
      dir.applyQuaternion(e.getWorldQuaternion(inv).invert())
      p.quaternion.slerp(q.setFromUnitVectors(palm,dir.normalize()),amount)
    }
    const holdJug=group(jug),holdCup=group(cup)
    holdJug.position.set(.15,.123,0);holdCup.position.set(-.044,.034,.017)
    function sceneAt(t){
      const stage=t%17.4
      const curve=(a,b,c,d)=>S(stage,a,b)-S(stage,c,d)
      const grip=curve(.21,1,3.66,4.18),pick=curve(1,1.78,2.93,3.66),tilt=curve(1.49,2.17,2.65,3.11)
      const toast=curve(4.58,5.35,10.16,10.93),raise=curve(5.35,6.46,9.06,10.16)
      const sip=curve(6.85,7.77,8.21,8.89)
      jug.rotation.z=1.21*tilt
      jug.position.set(.03+.074*pick,.755+.125*pick+.112*tilt,.906+.016*pick)
      cup.position.set(-.146-.026*raise,.756+.35*raise,.922+.205*raise)
      if(sip){
        boat.worldToLocal(head.localToWorld(lip.set(0,.077,.139)))
        lip.z-=.044;lip.y-=.038
        cup.position.lerp(lip,sip)
      }
      cup.rotation.x=.64*sip
      pour.visible=tilt>.79
      if(pour.visible){
        spout.set(-.151,.209,0).applyQuaternion(jug.quaternion).add(jug.position)
        delta.copy(cup.position);delta.y+=.08
        pour.position.lerpVectors(spout,delta,.5);delta.sub(spout)
        pour.scale.y=delta.length();pour.quaternion.setFromUnitVectors(up,delta.normalize())
      }
      wine.visible=stage>2.11&&stage<8.12
      if(grip||toast){
        chest.rotation.x+=.36*(1-pick)*grip+.32*toast*(1-raise)-.08*sip
        head.rotation.x+=.19*grip-.32*sip
        reach(armData[1],holdJug,grip)
        reach(armData[0],holdCup,toast)
      }
    }
    return sceneAt
  }
