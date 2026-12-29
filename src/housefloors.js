// Baked once per room. Use metres for the joint spacing and a private random
// stream so the order in which the rooms are opened never changes the finish.
function paintHomeFloor(ctx,w,h,key,worldW,worldH){
  const g=ctx,main=key==='main',kitchen=key==='kitchen',cement=key==='tools'
  const brick=key==='guest'||key==='grain',boards=key==='study'||key==='suite'
  const px=w/(worldW||(main?9.73:5.36)),py=h/(worldH||(main?5.85:4.04))
  let seed=8143
  for(const letter of key)seed=(seed*31+letter.charCodeAt(0))%2147483647
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  const rgb=(base,d)=>'rgb('+base.map(v=>Math.round(v+d)).join(',')+')'
  function rect(color,x,y,a,b){
    g.fillStyle=color;g.fillRect(x,y,a,b)
  }
  function cloud(x,y,a,b,color){
    g.save();g.translate(x,y);g.scale(a,b)
    const t=g.createRadialGradient(0,0,0,0,0,1)
    t.addColorStop(0,color);t.addColorStop(1,'transparent')
    rect(t,-1,-1,2,2);g.restore()
  }
  // Broken mineral traces, with a feathered halo around the fine line.
  function vein(x,y,dx,dy,length,crack){
    g.beginPath();g.moveTo(x,y)
    let bend=0
    for(let i=0;i<length;i++){
      bend=bend*.68+(rnd()-.5)*.88
      x+=dx-dy*bend;y+=dy+dx*bend
      g.lineTo(x,y)
    }
    g.lineWidth=crack?3:5;g.strokeStyle='rgba(114,92,68,.045)';g.stroke()
    g.lineWidth=crack?1.15:.75
    g.strokeStyle=crack?'rgba(51,40,29,.28)':'rgba(116,96,70,.13)';g.stroke()
  }
  function grain(a,b){
    const kx=a*(.18+.64*rnd()),ky=b*(.27+.46*rnd()),knot=rnd()<.35
    const phase=6*rnd(),drift=3*rnd()-1.5
    for(let i=0;i<b*1.15;i++){
      const v=rnd()*b,x0=rnd()*a*.84-a*.22,end=x0+a*(.2+rnd()*.85)
      const offset=v-ky,push=knot?Math.tanh(offset*.6)*Math.exp(-offset*offset/36)*3.6:0
      g.beginPath()
      for(let x=x0;x<end;x+=5){
        const d=x-kx
        g.lineTo(x,v+drift*x/a+1.25*Math.sin(phase+v*.21+x*.036)+push*Math.exp(-d*d/340)+rnd()*.48)
      }
      g.lineWidth=.34+rnd()*1.1
      g.strokeStyle=i%3?'rgba(71,33,13,.104)':'rgba(255,230,183,.17)';g.stroke()
    }
    if(knot)for(let i=1;i<=3;i++){
      g.beginPath();g.ellipse(kx,ky,3.9*i,1.18*i,.035,0,Math.PI*2)
      g.fillStyle='rgba(72,35,14,.15)';g.fill()
    }
  }
  g.save()
  const tones={
    main:[230,224,211],parlor:[166,177,178],kitchen:[227,220,199],
    study:[192,148,99],suite:[149,103,72],guest:[123,132,135],grain:[101,100,92]
  }
  if(cement){
    rect('#a49e92',0,0,w,h)
    for(let i=0;i<240;i++){
      const r=8+rnd()*76
      cloud(rnd()*w,rnd()*h,r,r*(.46+rnd()*.67),i%3?'rgba(65,55,40,.085)':'rgba(255,252,228,.15)')
    }
    for(let i=0;i<46;i++){
      g.beginPath();g.arc(rnd()*w,rnd()*h,22+rnd()*68,rnd()*4,4+rnd()*2)
      g.strokeStyle='rgba(236,231,211,.105)';g.lineWidth=.45+rnd()*1.8;g.stroke()
    }
    vein(w*.73,h,-3,-4,36,true);vein(0,h*.33,4,2,28,true)
  }else{
    const [metres,depth]=brick?[.345,.17]:boards?[1.33,key==='study'?.18:.136]:
      kitchen?[.33,.33]:main?[.8,.8]:[.53,.53]
    const a=metres*px,b=depth*py,gap=brick?1.85:boards?1.05:1.45
    const mortar=brick?'#545650':boards?'#68472f':main?'#aba699':'#828986'
    rect(mortar,0,0,w,h)
    const rows=Math.ceil(h/b),cols=Math.ceil(w/a)
    for(let j=0;j<rows;j++){
      const y=(h-rows*b)/2+j*b
      const shift=brick?(j%2)*.5:boards?(j*.37+rnd()*.085)%1:0
      for(let i=0;i<=cols;i++){
        const x=(w-cols*a)/2+(i-shift)*a
        if(x>=w||x+a<=0)continue
        const base=kitchen&&(i+j)%2?[170,195,182]:tones[key]||tones.main
        const tint=(rnd()-.5)*(brick?26:boards?23:main?7:13)
        g.save();g.translate(x+gap*.5,y+gap*.5)
        const u=a-gap,v=b-gap
        const glaze=g.createLinearGradient(0,0,u*.47,v)
        glaze.addColorStop(0,rgb(base,tint+5))
        glaze.addColorStop(.49,rgb(base,tint))
        glaze.addColorStop(1,rgb(base,tint-4))
        rect(glaze,0,0,u,v)
        rect('rgba(255,250,233,.31)',0,0,u,.95)
        rect('rgba(255,250,233,.18)',0,0,.9,v)
        rect('rgba(46,33,21,.14)',0,v-.92,u,.92)
        rect('rgba(46,33,21,.09)',u-.84,0,.84,v)
        if(brick){
          for(let k=0;k<4;k++)cloud(u*(.14+rnd()*.72),v*(.17+rnd()*.66),5+rnd()*12,3+rnd()*6,
            k%2?'rgba(247,234,199,.14)':'rgba(36,37,37,.17)')
          for(let k=0;k<5;k++)rect('rgba(60,53,44,.3)',rnd()*u,k%2?0:v-1.6,1+3*rnd(),.5+1.3*rnd())
        }else if(boards||main){
          g.beginPath();g.rect(0,0,u,v);g.clip()
          if(boards)grain(u,v)
          else{
            cloud(rnd()*u,rnd()*v,u*.7,v*.42,'rgba(255,255,250,.29)')
            if(rnd()<.72){
              const m=rnd()*v,dy=rnd()*6-3
              vein(-3,m,4,dy,34,false)
              if(rnd()<.47)vein(-3,m+4,4,dy+.34,18,false)
            }
          }
        }
        g.restore()
      }
    }
    if(main){
      // An inset pair of narrow stone strips with a warm brass-coloured fillet.
      for(const [inset,width,color] of [[.226,.051,'#615448'],[.226,.036,'#465b51'],[.266,.009,'#ad9163'],[.294,.013,'#756151']]){
        const x=inset*px,y=inset*py
        g.lineWidth=width*px;g.strokeStyle=color;g.strokeRect(x,y,w-2*x,h-2*y)
      }
    }
  }
  const rough=brick||cement
  for(let pass=0;pass<2;pass++){
    g.fillStyle=pass?(rough?'rgba(255,244,214,.16)':'rgba(255,251,235,.12)'):
      (rough?'rgba(42,31,23,.18)':'rgba(77,54,30,.08)')
    for(let i=0;i<w*h/(rough?49:171);i++){
      const r=.44+rnd()*(rough?1.95:1.02)
      g.fillRect(rnd()*w,rnd()*h,boards?r*5:r,r*.76)
    }
  }
  if(rough)cloud(w*.5,h*.86,w*.21,h*.79,'rgba(242,221,186,.13)')
  for(const [x,y,dx,dy] of [[0,0,px*.25,0],[w,0,-px*.25,0],[0,0,0,py*.25],[0,h,0,-py*.25]]){
    const shade=g.createLinearGradient(x,y,x+dx,y+dy)
    shade.addColorStop(0,'rgba(40,26,14,.48)')
    shade.addColorStop(.33,'rgba(49,34,21,.16)')
    shade.addColorStop(1,'rgba(49,34,21,0)')
    rect(shade,0,0,w,h)
  }
  g.restore()
}
