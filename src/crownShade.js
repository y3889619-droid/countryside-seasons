// The detailed dynamic shadow map follows the player. Beyond it, project
// the orchard's own crown positions onto a small, ground-space opacity map.
// Update for a felled tree or a visible shift in the sun, never every frame.
function makeCrownShade(T){
  const n=768,k=n/624,mid=n*.5-.5,raw=new Uint8Array(n*n)
  const tex=new T.DataTexture(raw,n,n,T.RedFormat)
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  const trees=[]
  let x0=99,z0=99
  function scatter(grove){
    grove.gatherable(0,0,300,p=>{
      if(!p.herb&&p.h>.72)trees.push(p)
    })
  }
  function redraw(sun,sites){
    const ax=sun.x/Math.max(.23,sun.y),az=sun.z/Math.max(.23,sun.y)
    let changed=Math.abs(x0-ax)+Math.abs(z0-az)>.046
    for(const t of trees){
      const removed=!!sites?.[t.id]?.cut
      if(t.shadeCut!==removed){t.shadeCut=removed;changed=true}
    }
    if(!changed)return
    x0=ax;z0=az
    raw.fill(0)
    for(const t of trees){
      if(t.shadeCut)continue
      const h=t.h*k,width=Math.max(.94,h*(t.kind===4?.185:t.kind===6?.432:t.fruit?.438:.39))
      for(let j=0;j<4;j++){
        const phase=t.x*.57+t.y*.32+j*2.4,level=.43+j*.125
        const u=mid+t.x*k-ax*h*level+width*.23*Math.sin(phase)
        const v=mid-t.y*k-az*h*level+width*.23*Math.cos(phase)
        const r=width*(.81+.117*Math.sin(phase*2.7))+.55
        for(let b=Math.max(0,Math.ceil(v-r));b<=Math.min(n-1,v+r);b++){
          for(let a=Math.max(0,Math.ceil(u-r));a<=Math.min(n-1,u+r);a++){
            const fall=1.-((a-u)**2+(b-v)**2)/(r*r)
            if(fall<=0.)continue
            const at=b*n+a
            raw[at]=Math.min(254,raw[at]+141*fall*(1.8-.93*fall))
          }
        }
      }
    }
    tex.needsUpdate=true
  }
  return {map:{value:tex},redraw,scatter}
}
