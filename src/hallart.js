function hangCountryArt(T,wall,canvas,panel,key){
  if(!['main','study','guest','suite'].includes(key))return
  let seed=8193
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const ink='#302e29', ivory='#efe2bf', tao='#a43522', tau=Math.PI*2
  const script='KaiTi, STKaiti, "Kaiti SC", "FangSong", "SimSun", serif'
  function hang(x,z,w,h,W,H,draw,cut=false){
    const {ctx:c,map}=canvas(W,H)
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
    function oval(x,y,a,b,color,t=0){
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,t,0,tau);c.fill()
    }
    function line(color,width,...p){
      c.beginPath();c.strokeStyle=color;c.lineWidth=width
      for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
      c.stroke()
    }
    function frame(d,t,col){
      c.lineWidth=t;c.strokeStyle=col;c.strokeRect(d,d,W-2*d,H-2*d)
    }
    function seal(x,y){
      rect(x,y,24,26,tao)
      line(ivory,2,x+5,y+21,x+5,y+5,x+18,y+5,x+18,y+11,x+10,y+11,x+10,y+21,x+18,y+21,x+18,y+16)
    }
    c.clearRect(0,0,W,H);c.lineCap=c.lineJoin='round'
    draw({c,W,H,rect,oval,line,frame,seal})
    for(let i=0;i<W*H/60;i++){
      rect(rand()*W,rand()*H,1+rand()*5,1+rand()*2,rand()<.5?'#49301512':'#fff8df1c')
    }
    map.needsUpdate=true
    panel(wall,x,key==='study'?-.1:-.086,z,w,h,new T.MeshBasicMaterial({map,toneMapped:false,alphaTest:cut?.45:0,side:T.DoubleSide}))
  }
  if(key==='main'||key==='study'){
    const small=key==='study',size=small?.34:.435
    hang(small?.386:-1.938,small?1.82:1.848,size,size,512,512,({c,rect,oval,line})=>{
      const gold=small?'#c91e12':'#ffd577'
      c.save();c.translate(256,256);c.rotate(Math.PI/4)
      if(!small)rect(-180,-180,360,360,'#b81f12')
      c.strokeStyle=gold;c.lineWidth=small?12:5;c.strokeRect(-171,-171,342,342)
      c.lineWidth=3;c.strokeRect(-161,-161,322,322)
      for(let i=0;i<4;i++){
        line(gold,7,-161,-91,-139,-91,-139,-139,-91,-139,-91,-161)
        line(gold,5,-137,-109,-109,-109,-109,-137)
        oval(-88,-88,9,9,gold)
        c.rotate(Math.PI/2)
      }
      c.restore()
      if(small){
        c.strokeStyle=gold;c.lineWidth=8;c.beginPath();c.arc(256,256,151,0,tau);c.stroke()
        for(let i=0;i<4;i++){
          c.save();c.translate(256,256);c.rotate(i*Math.PI/2)
          for(let j=-1;j<=1;j++)oval(j*18,-187,9,22,gold,j*.62)
          c.restore()
        }
      }
      c.font='bold 246px '+script;c.textAlign='center';c.textBaseline='middle';c.fillStyle=gold;c.fillText('福',256,266,243)
    },true)
    return
  }
  if(key==='suite'){
    hang(-1.72,1.99,1.22,.78,1220,780,({c,W,H,rect,line,oval,frame,seal})=>{
      rect(0,0,W,H,'#462f21');frame(10,4,'#875832');frame(30,5,'#a9824f')
      rect(38,38,W-76,H-76,'#cdc29c');frame(75,3,'#88724f')
      c.save();c.beginPath();c.rect(78,78,W-156,H-156);c.clip()
      rect(78,78,W-156,H-156,ivory)
      oval(899,261,86,86,'#c76549')
      function bloom(x,y,r){
        const shade=rand()<.4?'#9c2722dd':'#c6493be8'
        for(let i=0;i<5;i++){
          const a=i*tau/5+x
          oval(x+r*Math.cos(a)*.6,y+r*Math.sin(a)*.6,r*.6,r*.51,shade,a)
        }
        oval(x,y,r*.24,r*.24,'#55231e')
        for(let i=0;i<6;i++){
          const a=i*tau/6
          oval(x+r*Math.cos(a)*.37,y+r*Math.sin(a)*.37,1.7,1.7,'#ffdc92')
        }
      }
      function branch(x,y,a,len,t,depth){
        for(let i=0;i<5;i++){
          a+=(rand()-.5)*.83
          const nx=x+len*Math.cos(a)/5,ny=y+len*Math.sin(a)/5
          line('#322e29e8',t,x,y,nx,ny)
          for(let j=0;j<t/3;j++)line('#edcf9827',rand()*2,x+rand()*t*.2,y,nx,ny+rand()*t*.22)
          if(depth&&i%2===0)branch(nx,ny,a+(i===2?1:-1)*(.5+.52*rand()),len*.48,t*.44,depth-1)
          if(!depth&&rand()<.53)bloom(nx+(rand()-.5)*30,ny-6,5+rand()*13)
          x=nx;y=ny;t*=.81
        }
      }
      branch(35,690,-.55,720,67,3)
      branch(34,571,-.86,443,29,3)
      branch(1160,504,-2.78,316,14,2)
      for(let j=0;j<20;j++)oval(140+rand()*935,457+rand()*230,5,9,'#ae272298',rand()*tau)
      seal(146,151);c.restore()
    })
    return
  }
  function silk({W,H,rect,line,frame},side){
    rect(0,0,W,H,'#b9a272')
    for(let y=0;y<H;y+=28)for(let x=0;x<W;x+=28){
      line('#efe5be45',2,x,y+14,x+14,y,x+28,y+14,x+14,y+28,x,y+14)
    }
    frame(5,6,'#554b34')
    const d=side?17:54,m=side?66:122
    rect(d-7,m-7,W-2*d+14,H-2*m+14,'#786641')
    rect(d,m,W-2*d,H-2*m,ivory)
    for(const y of [0,H-24]){
      rect(0,y,W,24,'#3b2c22');rect(0,y+6,W,5,'#78593c')
    }
  }
  for(const [sign,verse] of [[1,'青山不墨千秋画'],[-1,'绿水无弦万古琴']]){
    hang(-.46+sign*.75,1.96,.26,1.6,260,1600,art=>{
      silk(art,true)
      const {c,seal}=art
      c.font='bold 174px '+script;c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink
      Array.from(verse).forEach((s,i)=>c.fillText(s,130,213+i*197,199))
      seal(45,1479)
    })
  }
  hang(-.46,1.96,1.06,1.6,1060,1600,art=>{
    silk(art,false)
    const {c,oval,rect,line,seal}=art
    c.save();c.beginPath();c.rect(54,122,952,1356);c.clip()
    oval(732,358,96,96,'#c85639')
    function ridge(points,base,color,fade){
      const wash=c.createLinearGradient(0,base-fade,0,base)
      wash.addColorStop(0,color);wash.addColorStop(1,'#ece2c700')
      let noise=0
      const top=[]
      for(let i=2;i<points.length;i+=2){
        const [x,y,X,Y]=points.slice(i-2,i+2)
        for(let p=x;p<X;p+=3){
          noise=noise*.91+(rand()-.49)*11
          top.push([p,y+(Y-y)*(p-x)/(X-x)+noise])
        }
      }
      c.beginPath();c.moveTo(0,base)
      for(const [x,y] of top)c.lineTo(x,y)
      c.lineTo(1060,base);c.closePath();c.fillStyle=wash;c.fill()
      for(const [x,y] of top){
        if(y>base-25)continue
        const l=(base-y)*rand()*.61
        line('#373e3430',1+rand()*5,x,y,x-7,y+l*.3,x-14-rand()*32,y+l)
        if(rand()<.39)oval(x,y-1,rand()*8,rand()*5,'#1b332b58')
      }
    }
    ridge([0,490,144,391,225,427,344,274,400,341,468,293,552,436,661,413,740,526,915,374,1060,443],736,'#899389',340)
    ridge([0,620,90,565,179,643,337,519,414,568,504,437,602,593,666,551,760,709,961,550,1060,586],900,'#506a62',340)
    ridge([0,728,101,635,224,726,307,690,460,865,548,911,692,834,784,757,841,785,968,644,1060,688],1040,'#384f48',271)
    for(let i=0;i<430;i++){
      const x=rand()*1060,y=974+rand()*504
      line('#48594f35',1+rand()*2,x,y,x+rand()*92,y)
    }
    for(const [x,y,r] of [[526,302,22],[597,278,16],[545,248,10],[634,247,11],[470,235,8]]){
      line(ink,3,x-r,y-8,x-r*.48,y-6,x,y,x+r*.42,y-10,x+r,y-13)
    }
    function pine(x,y,h){
      const t=x+h*.12
      line('#292d25',h*.053,x,y,x-h*.04,y-h*.26,t,y-h*.69,t-7,y-h)
      for(let j=0;j<9;j++){
        const dx=(j%2?-1:1)*(.13+rand()*.24)*h*(1-j*.08),Y=y-h*(.47+.064*j)
        const X=t+dx
        line(ink,h*.018,t-(j<4?.08:0)*h,Y,X,Y-h*.048)
        for(let k=0;k<23;k++)oval(X+(rand()-.5)*h*.32,Y-h*(.044+rand()*.069),rand()*.09*h,rand()*.036*h,'#1a342bc4',rand()-.5)
      }
    }
    ridge([0,977,364,1046,545,1228,796,1444,1060,1497],1810,'#48584b',427)
    ridge([0,1129,505,1129,626,1056,762,978,876,1006,1060,871],1130,'#637261',162)
    for(let j=0;j<11;j++)pine(765+j*26,1006-rand()*26,63+rand()*132)
    pine(152,1162,342);pine(308,1198,287);pine(392,1212,163);pine(960,1485,308)
    line(ink,8,567,1141,595,1155,693,1155,722,1140)
    oval(642,1143,35,13,'#796042')
    line(ink,5,600,1146,594,1126,597,1117);oval(597,1112,6,7,ink)
    line(ink,3,557,1168,615,1116);line(tao,5,584,1112,598,1104,611,1112)
    seal(112,196);c.restore()
  })
}

