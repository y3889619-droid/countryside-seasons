// The porcelain and food use the room's batched geometry, in metres.
function tableSupper({box,oval,disc,rod,ring},x,y,z){
  const {sin,cos,PI}=Math, china=0xfbf3df, cobalt=0x315b83
  const chilli=0xdb3c19, onion=0x78a435, garlic=0xffe5a8
  let seed=731
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const hot=[]
  function plate(dx,dy,r,sauce,trim=cobalt){
    const a=x+dx,b=y+dy
    disc(a,b,z+.006,r*.61,.012,0xd3d5ca)
    oval(a,b,z+.020,r,r,.016,china)
    ring(a,b,z+.026,r*.95,trim)
    ring(a,b,z+.031,r*.90,china)
    disc(a,b,z+.035,r*.81,.006,sauce)
    hot.push([a,b,z+.112])
    return [a,b,z+.038]
  }
  function bowl(dx,dy,r,fill){
    const a=x+dx,b=y+dy
    disc(a,b,z+r*.07,r*.48,r*.14,cobalt)
    oval(a,b,z+r*.51,r*.90,r*.90,r*.45,china)
    ring(a,b,z+r*.49,r*.87,cobalt)
    disc(a,b,z+r*.715,r*.944,r*.28,china)
    ring(a,b,z+r*.858,r*.94,cobalt)
    disc(a,b,z+r*.865,r*.86,r*.034,fill)
    return [a,b,z+r*.88]
  }
  // Steamed dumplings with a curved, hand-pinched seam.
  {
    const [a,b,h]=plate(-.378,.097,.16,0xf3e6c9)
    for(let i=0;i<11;i++){
      const t=i<8?i*PI/4:(i-8)*PI*2/3,r=i<8?.095:.034
      const u=a+r*cos(t),v=b+r*sin(t),w=h+(i<8?.016:.024)
      const d=t+1.57+rand()*.35-.18
      oval(u,v,w,.036,.023,.021,0xffe3af,d)
      for(let j=-2;j<=2;j++){
        const l=.014*j,k=.003*j*j-.005
        oval(u+l*cos(d)-k*sin(d),v+l*sin(d)+k*cos(d),w+.018-j*j*.003,
          .011,.006,.010,j%2?0xffefcc:0xf4d499,d+j*.35,-.3*j)
      }
    }
  }
  // Red-braised pork belly, potatoes and fresh pepper.
  {
    const [a,b,h]=plate(-.026,.001,.173,0x873714,0x833d2a)
    oval(a,b,h+.013,.117,.115,.024,0xa84813)
    for(let i=0;i<20;i++){
      const t=i*2.4,r=.112*Math.sqrt(i/20),d=t+rand()
      const u=a+r*cos(t),v=b+r*sin(t),w=h+.054-r*.29
      if(i%3===1) oval(u,v,w,.029,.022,.024,0xe9a736,t,.38)
      else{
        box(u,v,w,.043,.038,.034,i%2?0x91300d:0xb74c1f,d)
        box(u,v,w+.011,.044,.039,.009,0xe19859,d)
        box(u,v,w+.019,.044,.039,.008,0x81260e,d)
      }
    }
    for(let i=0;i<17;i++){
      const d=i*2.4,r=.106*rand()
      box(a+r*cos(d),b+r*sin(d),h+.079-r*.29,.027,.009,.006,
        [onion,chilli,0xe4d384,0x427535][i%4],d+.8,-.22,.19)
    }
  }
  // Fan the pale stems of the greens towards the centre.
  {
    const [a,b,h]=plate(.331,.099,.157,0x98a041)
    for(let i=0;i<14;i++){
      const t=i*PI/7,d=cos(t),e=sin(t),w=h+.014+.007*(i%2)
      oval(a+.054*d,b+.054*e,w,.053,.014,.013,0xc7dc68,t,.05)
      oval(a+.096*d,b+.096*e,w+.010,.037,.022,.016,i%2?0x42832c:0x226634,t,.22)
      oval(a+.089*d,b+.089*e,w+.022,.032,.004,.004,0x8db945,t,.16)
    }
    for(let i=0;i<7;i++){
      const t=i*2.4,r=i*.006
      oval(a+r*cos(t),b+r*sin(t),h+.035,.018,.015,.014,0x7d4926,t)
      oval(a+r*cos(t)+.002,b+r*sin(t),h+.048,.009,.003,.002,garlic,t)
    }
  }
  // A whole fish with two tail lobes, scored skin and ginger shreds.
  {
    const [a,b,h]=plate(-.300,-.213,.14,0xaa5023)
    for(const k of [-1,1]){
      oval(a-.098,b+k*.013,h+.011,.032,.012,.007,0x805336,k*.52)
      oval(a+.018,b+k*.036,h+.016,.032,.014,.006,0xa97842,k*.4)
    }
    oval(a,b,h+.021,.102,.043,.031,0xbb8d55)
    oval(a+.079,b,h+.022,.034,.034,.029,0x8a6e4e)
    disc(a+.086,b-.012,h+.049,.009,.005,china)
    disc(a+.086,b-.012,h+.052,.005,.004,0x271c16)
    for(let i=-2;i<=2;i++)
      oval(a+i*.023,b,h+.050-.001*i*i,.004,.029,.004,0x754329,-.44)
    for(let i=0;i<18;i++)
      box(a+.113*rand()-.062,b+.04*rand()-.02,h+.054+.003*rand(),
        .041,.004,.004,[onion,garlic,chilli][i%3],rand()*1.7-.55)
  }
  {
    const [a,b,h]=plate(.264,-.210,.138,0xd56a24)
    for(let i=0;i<24;i++){
      const t=i*2.4,r=.095*Math.sqrt(i/24)
      const u=a+r*cos(t),v=b+r*sin(t),w=h+.038-.23*r
      if(i%2){
        oval(u,v,w,.032,.018,.019,0xed3c1b,t,.27)
        oval(u,v,w+.013,.023,.012,.007,0xff8050,t,.27)
      }else oval(u,v,w,.035,.024,.022,i%4?0xffcf39:0xffe375,t,.25)
    }
  }
  {
    const [a,b,h]=bowl(.013,.284,.106,0xd7b66c)
    hot.push([a,b,h+.018])
    for(let i=0;i<23;i++){
      const t=i*2.4,r=.073*Math.sqrt(i/23)
      box(a+r*cos(t),b+r*sin(t),h,.02,.015,.009,
        [china,0x38432a,china,onion][i%4],t,.22,.15)
    }
  }
  for(const side of [-1,1]){
    const [a,b,h]=bowl(.651*side,-.019,.081,0xfff3df)
    oval(a,b,h,.071,.071,.033,china)
    for(let i=0;i<19;i++){
      const t=i*2.4,r=.063*Math.sqrt(i/19)
      oval(a+r*cos(t),b+r*sin(t),h+.032*Math.sqrt(1-(r/.071)**2),
        .007,.004,.004,i%3?0xfffdf0:0xe7d4ae,t)
    }
    const row=y+.143*side
    for(const k of [-1,1]){
      const v=row+k*.008
      rod([x+.489*side,v,z+.005],[x+.706*side,v,z+.005],.0045,0x68361a)
      rod([x+.706*side,v,z+.005],[x+.752*side,v,z+.005],.005,0x982f1c)
      rod([x+.709*side,v,z+.005],[x+.715*side,v,z+.005],.0055,0xe9b45a)
    }
    const [u,v,w]=bowl(.632*side,.269,.067,0x552016)
    for(let i=0;i<10;i++){
      const t=i*2.4,r=.045*rand()
      oval(u+r*cos(t),v+r*sin(t),w+.002,.007,.004,.003,
        [chilli,garlic,onion][i%3],t)
    }
    const [p,q,s]=bowl(.566*side,-.267,.083,0xc49a50)
    for(let i=0;i<13;i++){
      const t=i*2.4,r=.049*Math.sqrt(i/13)
      box(p+r*cos(t),q+r*sin(t),s+.014-r*.19,.035,.015,.015,
        (side<0?[0xaac851,0x54812a,0x77a43a]:[0xf6dcac,0xf88828,0xffebbb])[i%3],t,.38,.29)
    }
  }
  return hot
}
