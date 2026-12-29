function makeLounge(T,contents,{canvas,box,oval,rod,flush,panel}){
  // Three cushions over a lacquered timber base with corded piping.
  const x=2.768,y=-2.385
  const ochre=0xb67c50,dark=0x744136
  for(const a of [-.78,.78])for(const b of [-.273,.273])box(x+a,y+b,.082,.091,.103,.164,dark)
  box(x,y,.216,1.89,.824,.264,0x643f32)
  box(x,y,.292,1.91,.831,.18,0x87533c)
  for(let j=-1;j<2;j++){
    const k=x+j*.534
    box(k,y+.08,.385,.519,.663,.141,ochre)
    oval(k,y+.08,.445,.26,.327,.047,0xc48e5c)
    box(k,y-.299,.746,.521,.187,.785,ochre,0,-.14)
    oval(k,y-.239,.735,.26,.118,.406,0xac7049)
    rod([k-.25,y+.405,.392],[k+.25,y+.405,.392],.011,0xe7b977)
    for(const s of [-1,1]){
      oval(k+s*.101,y-.112,.768,.015,.014,.015,dark)
      box(k+s*.264,y-.205,.747,.014,.018,.74,0xd19863,0,-.14)
    }
  }
  for(const s of [-1,1]){
    const a=x+s*.879
    box(a,y,.46,.168,.841,.432,dark)
    oval(a,y,.66,.098,.422,.085,ochre)
    rod([a,y-.368,.677],[a,y+.38,.677],.011,0xdaa667)
  }
  box(x+.492,-2.353,.719,.399,.144,.401,0x536759,.21,-.22,.19)
  for(let k=0;k<7;k++)box(x+.48,-2.263,.57+k*.045,.368,.009,.015,k%2?0xdbad70:0xaecdab,.21,-.22,.19)
  box(x+.218,-2.15,.519,.057,.197,.028,0x302c28,-.25)
  for(let i=0;i<6;i++)box(x+.203+.007*i,-2.08-.024*i,.534,.035,.011,.004,i===0?0xc15641:0x978e83,-.25)
  flush('实木扶手沙发 · 织花靠枕')
  // A miniature moving landscape, drawn locally on the screen.
  const {ctx:c,map}=canvas(480,270)
  panel(contents,2.413,2.498,1.157,1.24,.689,new T.MeshBasicMaterial({map,toneMapped:false}))
  let frame=-1
  return (t,on,watch)=>{
    const q=on?Math.floor(t*(watch?7:1)):-2
    if(frame===q)return
    frame=q
    if(!on){
      const glass=c.createLinearGradient(0,0,160,270)
      glass.addColorStop(0,'#222a2d');glass.addColorStop(1,'#0e1214')
      c.fillStyle=glass;c.fillRect(0,0,480,270)
      map.needsUpdate=true
      return
    }
    const grad=c.createLinearGradient(0,0,0,270)
    grad.addColorStop(0,'#4999bb');grad.addColorStop(.51,'#fce2a6');grad.addColorStop(.65,'#d89158');grad.addColorStop(1,'#346a7d')
    c.fillStyle=grad;c.fillRect(0,0,480,270)
    c.fillStyle='#fcf1bf';c.beginPath();c.arc(305,108,37,0,7);c.fill()
    for(let i=0;i<3;i++){
      c.fillStyle=['#92788d','#436e78','#254955'][i];c.beginPath();c.moveTo(0,168)
      for(let k=0;k<=480;k+=4)c.lineTo(k,96+i*25+15*Math.sin(k/48+i)+10*Math.sin(k/22-i)+3*Math.cos(k+i))
      c.lineTo(480,169);c.fill()
    }
    for(let i=0;i<26;i++){
      c.fillStyle='rgba(255,219,134,.52)';c.fillRect(302+14*Math.sin(i*27+t)-i*.8,169+i*4,7+i*1.76,2)
    }
    c.fillStyle='#1e3542'
    const bx=410-(t*7)%355
    c.beginPath();c.moveTo(bx,209);c.lineTo(bx+42,209);c.lineTo(bx+36,215);c.lineTo(bx+4,215);c.fill()
    c.fillStyle='#fff3ca';c.beginPath();c.moveTo(bx+4,206);c.lineTo(bx+23,171);c.lineTo(bx+23,206);c.fill()
    c.fillStyle='#fff';c.font='bold 15px sans-serif';c.fillText('山 河  ·  纪 实',18,26)
    for(let i=0;i<270;i+=3){c.fillStyle='rgba(9,21,26,.09)';c.fillRect(0,i,480,1)}
    map.needsUpdate=true
  }
}
