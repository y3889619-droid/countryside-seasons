// Furniture is local to each rear room. Keep the middle aisle clear of props.
function furnishAnnex(key,{box,oval,rod,stop,seat,print}){
  const {PI,sin,cos}=Math,pm=[-1,1]
  const bark=0x593a2b,oak=0x925936,elm=0xad7546,edge=0xc58f55,brass=0xc39a54
  const linen=0xe6d9ba,white=0xf1e8d3,blue=0x37526b,teal=0x37665f,red=0xa04335
  const coal=0x282b2b,steel=0x89928e,iron=0x4a504d,clay=0xa6603f
  const post=(x,y,z,t,r,c)=>rod([x,y,z],[x,y,t],r,c)
  const path=(r,c,...points)=>{
    for(let i=1;i<points.length;i++)rod(points[i-1],points[i],r,c)
  }
  function hoop(x,y,z,r,t,c,n=12,vertical=false){
    const points=[]
    for(let j=0;j<=n;j++){
      const a=2*PI*j/n
      points.push([x+r*cos(a),vertical?y:y+r*sin(a),vertical?z+r*sin(a):z])
    }
    path(t,c,...points)
  }
  function table(x,y,w,d,h,paint){
    stop(x-w/2,x+w/2,y-d/2,y+d/2)
    box(x,y,h-.05,w,d,.04,bark)
    for(let i=-1;i<=1;i++)box(x,y+i*d/3,h-.018,w,d/3-.003,.036,i?elm:edge)
    for(const s of pm){
      const xx=x+s*(w/2-.083),yy=y+s*(d/2-.077)
      box(x,yy,h-.119,w-.14,.05,.11,paint)
      box(xx,y,h-.119,.05,d-.12,.11,paint)
      box(xx,y,.18,.045,d-.14,.057,paint)
      for(const side of pm){
        const b=y+side*(d/2-.077)
        box(xx,b,(h-.06)/2,.074,.074,h-.06,paint)
        box(xx,b,.045,.08,.08,.09,bark)
      }
    }
    box(x,y,.18,w-.2,.048,.072,paint)
  }
  function cup(x,y,z){
    post(x,y,z,z+.108,.057,white)
    post(x,y,z+.102,z+.112,.061,blue)
    post(x,y,z+.111,z+.113,.051,0x774824)
    hoop(x+.06,y,z+.06,.031,.008,white,8,true)
  }
  function runner(x,y,w,d,c){
    box(x,y,.011,w,d,.017,c)
    for(const s of pm){
      for(const t of [.055,.106])box(x+s*(w/2-t),y,.022,.023,d,.005,linen)
      box(x,y+s*(d/2-.055),.022,w-.28,.018,.005,linen)
      for(let j=-6;j<=6;j++)box(x+s*(w/2+.03),y+j*d/14,.011,.064,.025,.012,linen)
    }
    for(let j=-2;j<=2;j++){
      box(x+j*.245,y,.024,.159,.159,.005,linen,PI/4)
      box(x+j*.245,y,.028,.11,.11,.005,red,PI/4)
      box(x+j*.245,y,.032,.057,.057,.005,brass,PI/4)
    }
  }

  if(key==='study'){
    stop(-2.55,-1.37,-1.038,1.154)
    ;((box,oval)=>{
    for(const x of [-2.471,-1.457])for(const y of [-1.31,.708])box(x,y,.226,.092,.092,.452,bark)
    box(-1.96,-.302,.369,1.158,2.15,.151,oak)
    box(-1.96,.726,.598,1.158,.084,.624,oak)
    box(-1.96,.726,.897,1.19,.106,.066,elm)
    box(-1.96,-.322,.507,1.132,2.006,.146,white)
    oval(-1.89,.443,.684,.403,.218,.113,linen)
    box(-1.96,-.548,.61,1.153,1.56,.085,blue)
    for(let j=0;j<11;j++){
      box(-1.96,-1.251+j*.134,.655,1.15,.022,.005,0x88a9b7)
      box(-2.47+j*.102,-.548,.658,.01,1.56,.004,0x668ca0)
    }
    box(-1.96,.137,.678,1.16,.192,.059,linen)
    })((x,y,...a)=>box(x,y+.36,...a),(x,y,...a)=>oval(x,y+.36,...a))
    table(0,1.46,1.94,.79,.79,oak)
    seat(.06,.59,PI)
    for(const x of [-.59,.59]){
      box(x,1.038,.662,.51,.07,.146,bark)
      box(x,.999,.662,.469,.019,.113,elm)
      oval(x,.977,.661,.032,.029,.023,brass)
    }
    // Exercise book, red margins, ruled pages, pencil and eraser.
    box(.065,1.34,.8,.44,.273,.017,blue)
    for(const s of pm){
      const x=.065+s*.105
      box(x,1.34,.814,.202,.257,.014,white)
      box(x-.073,1.34,.823,.002,.224,.002,red)
      for(let j=0;j<10;j++)box(x,1.24+j*.021,.823,.184,.002,.002,0x96a8a8)
    }
    rod([.27,1.18,.8],[.365,1.335,.8],.009,0xd5a343)
    rod([.365,1.335,.8],[.378,1.355,.8],.005,coal)
    box(.378,1.24,.804,.044,.03,.028,0xe1aaa0,.24)
    post(.54,1.65,.79,.922,.066,teal)
    post(.54,1.65,.92,.927,.061,coal)
    const covers=[blue,red,teal,0xce9b50,0x74644a,0x8f473a,0x627885]
    for(let i=0;i<6;i++){
      const x=i*.017-.044
      rod([.54+x*.65,1.65,.922],[.54+x*1.8,1.65+.034*sin(i*3),1.026+.024*cos(i)],.009,covers[i])
    }
    // Green enamel study lamp with a jointed neck.
    oval(-.659,1.59,.817,.123,.12,.041,teal)
    path(.017,brass,[-.66,1.59,.83],[-.75,1.59,1.128],[-.53,1.5,1.29])
    oval(-.75,1.59,1.128,.032,.029,.029,teal)
    oval(-.53,1.5,1.216,.141,.124,.098,teal)
    oval(-.53,1.5,1.18,.151,.134,.032,teal)
    oval(-.53,1.5,1.157,.132,.115,.032,0xffedb0)
    for(let j=0;j<4;j++){
      box(-.525,1.279,.813+j*.043,.282,.205,.042,covers[j],-.08*j)
      box(-.52,1.273,.813+j*.043,.275,.205,.031,linen,-.08*j)
    }
    cup(.747,1.345,.79)
    // Books of slightly different heights grouped between upright dividers.
    stop(-2.51,-1.067,1.403,1.91)
    box(-1.79,1.858,1.028,1.39,.043,2.05,bark)
    for(const x of [-2.462,-1.792,-1.122])box(x,1.674,1.02,.054,.417,2.04,oak)
    for(let j=0;j<=5;j++)box(-1.79,1.665,.079+j*.393,1.44,.449,.054,elm)
    for(let j=0;j<5;j++){
      for(let s=0;s<2;s++){
        let p=-2.42+s*.67
        for(let i=0;i<8;i++){
          const k=9*j+2*s+i,w=.047+.012*(k%4),h=.234+.027*(k%5)
          if(p+w> -1.848+s*.67)break
          const fy=1.514+.021*cos(k),x=p+w/2,z=.106+j*.393
          box(x,fy+.124,z+h/2,w,.248,h,covers[(i*3+j+s)%7])
          box(x,fy-.002,z+h*.754,w*.72,.006,.03,linen)
          box(x,fy-.002,z+.043,w*.94,.006,.008,brass)
          p+=w+.003
        }
      }
    }
    // A school satchel on a low red bench under the calligraphy.
    table(1.791,1.562,1.194,.553,.447,red)
    box(1.68,1.543,.627,.459,.191,.36,0x667257)
    box(1.68,1.431,.725,.476,.048,.187,0x838965)
    for(const x of [1.55,1.81]){
      box(x,1.395,.667,.044,.027,.234,bark)
      box(x,1.375,.629,.053,.018,.043,brass)
    }
    path(.016,bark,[1.579,1.53,.8],[1.59,1.53,.87],[1.77,1.53,.87],[1.781,1.53,.8])
    box(1.759,1.878,1.766,1.302,.04,.523,bark)
    print(1.759,1.849,1.766,1.232,.455,'耕 读 传 家',0xe6d7ae,0x3c362d)
    return
  }
  if(key==='guest'){
    // Raised sleeping platform. Lime plaster over brick, timber lip and rush mat.
    stop(-2.56,-.151,.17,1.95)
    box(-1.36,1.062,.313,2.31,1.708,.626,0xb89f7c)
    box(-1.36,1.062,.086,2.326,1.718,.147,0x846049)
    box(-1.36,1.056,.624,2.39,1.763,.087,bark)
    box(-1.36,.168,.636,2.394,.038,.038,elm)
    box(-1.36,1.056,.683,2.31,1.695,.044,0xcba86f)
    for(let j=0;j<36;j++)box(-2.471+j*.0635,1.055,.707,.01,1.676,.006,0xb38958)
    for(const y of [.314,1.765])box(-1.36,y,.712,2.317,.048,.008,oak)
    box(-2.506,1.046,1.066,.075,1.725,.767,oak)
    for(let j=0;j<14;j++)box(-2.46,.246+j*.12,1.109,.029,.034,.568,elm)
    box(-2.497,1.046,1.439,.133,1.77,.083,bark)
    // Folded quilts have contrasting bindings and piped, round folds.
    ;((box,rod)=>{
    for(let j=0;j<3;j++){
      const x=-1.902+.022*sin(j),z=.806+j*.19,c=[teal,red,blue][j]
      box(x,1.394,z,.89,.627,.186,c)
      for(const s of pm){
        rod([x+s*.426,1.083,z],[x+s*.426,1.705,z],.093,c)
        box(x,1.074,z+s*.062,.913,.02,.015,linen)
      }
      box(x,1.067,z,.933,.023,.014,bark)
      for(let i=-3;i<=3;i++)box(x+i*.117,1.394,z+.095,.026,.63,.006,linen)
    }
    })((x,y,...a)=>box(x,y+.144,...a),([x,y,z],[a,b,c],...arg)=>rod([x,y+.144,z],[a,b+.144,c],...arg))
    for(const y of [.477,.842]){
      oval(-2.04,y,.794,.308,.177,.097,white)
      oval(-1.813,y,.798,.09,.135,.078,0x9c4745)
    }
    // Pegged doors with raised panels, round lock plates and drop pulls.
    stop(1.047,2.536,1.066,1.925)
    const cx=1.795
    box(cx,1.579,1.059,1.372,.645,1.89,bark)
    for(const z of [.15,1.973,2.049])box(cx,1.558,z,1.47,.729,.093,oak)
    for(const s of pm){
      const x=cx+s*.333
      for(const y of [1.287,1.808])box(cx+s*.589,y,.103,.114,.125,.206,bark)
      box(x,1.215,1.216,.647,.083,1.467,oak)
      for(const z of [.845,1.559]){
        box(x,1.169,z,.511,.016,.593,bark)
        box(x,1.149,z,.469,.032,.549,0x875032)
        for(const k of pm)box(x+s*.279,1.143,z+.191*k,.093,.027,.036,iron)
      }
      box(x,1.211,.337,.646,.088,.23,elm)
      oval(x,1.15,.337,.043,.032,.034,brass)
      const u=cx+s*.094
      oval(u,1.159,1.205,.083,.024,.086,brass)
      hoop(u,1.118,1.17,.046,.011,0x8d652c,10,true)
      oval(u,1.114,1.217,.023,.032,.024,brass)
    }
    box(1.683,1.537,2.23,.946,.502,.266,0x674837)
    for(const x of [1.397,1.97])box(x,1.534,2.23,.054,.529,.28,0xb08251)
    box(1.68,1.271,2.229,.078,.033,.093,brass)
    runner(-1.295,-.336,1.917,.717,teal)
    table(2.011,-.626,.995,.672,.704,oak)
    seat(1.012,-.641,PI/2)
    oval(2.053,-.564,.72,.395,.262,.022,bark)
    cup(1.856,-.671,.73)
    cup(1.905,-.438,.73)
    oval(2.177,-.588,.839,.126,.108,.105,clay)
    oval(2.177,-.588,.93,.081,.081,.029,clay)
    oval(2.177,-.588,.96,.026,.026,.02,bark)
    hoop(2.288,-.588,.856,.068,.017,clay,10,true)
    path(.027,clay,[2.124,-.588,.814],[2.02,-.588,.87],[1.991,-.588,.931])
    return
  }

  function basket(x,y,greens){
    stop(x-.367,x+.367,y-.367,y+.367)
    post(x,y,.018,.323,.301,0xa7743d)
    oval(x,y,.246,.338,.338,.195,0xb3854f)
    for(let j=0;j<16;j++){
      const a=j*PI/8
      rod([x+.276*cos(a),y+.276*sin(a),.034],[x+.365*cos(a),y+.365*sin(a),.432],.017,edge)
    }
    for(let j=0;j<6;j++)post(x,y,.054+j*.068,.081+j*.068,.304+j*.011,j%2?0xcf9e5f:0xc89350)
    hoop(x,y,.432,.357,.024,0xd5a96b,16)
    post(x,y,.397,.422,.336,bark)
    for(let j=0;j<9;j++){
      const a=j*PI*.75,u=x+.201*cos(a),v=y+.201*sin(a),z=.45+.039*(j%2)
      if(greens){
        oval(u,v,z,.125,.099,.122,j%2?0x718346:0x99a555,a)
        oval(u+.036*cos(a),v+.036*sin(a),z+.039,.073,.056,.108,0xcad18c,a)
      }else oval(u,v,z,.127,.077,.07,j%3?0xab5033:0xc6835a,a+.4)
    }
    oval(x,y,.521,.123,.12,.115,greens?0x8c9e59:0xb46141)
  }
  function crate(x,y,z,c){
    for(const s of pm){
      for(const t of pm)box(x+s*.342,y+t*.223,z+.207,.053,.055,.414,bark)
      for(let i=0;i<4;i++){
        box(x,y+s*.255,z+.055+i*.096,.762,.03,.079,i%2?elm:c)
        box(x+s*.374,y,z+.055+i*.096,.032,.493,.079,i%2?c:elm)
      }
    }
    for(let j=-1;j<=1;j++)box(x,y+j*.172,z+.411,.753,.163,.027,c)
    box(x,y-.279,z+.293,.214,.015,.045,bark)
  }
  if(key==='grain'){
    // Raised slatted pallet keeps the grain sacks off the floor.
    stop(-2.538,-.464,.588,1.927)
    for(const x of [-2.341,-1.54,-.735])box(x,1.254,.057,.138,1.267,.114,bark)
    for(let j=0;j<7;j++)box(-1.506,.7+j*.182,.136,2.04,.153,.044,j%2?oak:elm)
    function sack(x,y,z,c){
      oval(x,y,z+.319,.325,.304,.376,c)
      oval(x,y,z+.129,.319,.281,.131,c)
      oval(x,y,z+.619,.137,.119,.101,c)
      post(x,y,z+.671,z+.705,.084,bark)
      oval(x,y,z+.739,.126,.104,.059,c)
      path(.009,bark,[x+.049,y-.065,z+.685],[x+.116,y-.14,z+.663],[x+.151,y-.193,z+.523])
      for(const s of pm)rod([x+s*.19,y-.24,z+.201],[x+s*.19,y-.231,z+.459],.009,oak)
    }
    for(let j=0;j<3;j++)for(let i=0;i<2;i++)
      sack(-2.171+.654*j,.96+.611*i,.157,[0xc8b084,0xb59a6c,0xdac9a5][(j+i)%3])
    for(const x of [-1.843,-1.194])sack(x,1.267,.744,0xd8bf91)
    // Paired ears of maize drying under a beam.
    rod([1.028,1.717,2.178],[2.49,1.717,2.178],.038,bark)
    for(const x of [1.083,2.443])rod([x,1.717,2.173],[x,1.925,2.174],.04,oak)
    for(let j=0;j<6;j++){
      const x=1.2+j*.225,z=1.758+.105*sin(j*2)
      post(x,1.717,z+.161,2.21,.012,0xa28359)
      for(const s of pm){
        const u=x+s*.054,v=1.714+.052*s
        rod([x,1.717,z+.204],[u,v,z+.091],.031,0xc8ac65)
        oval(u,v,z,.055,.056,.18,j%2?0xe39b2e:0xe8b134)
        for(let i=-2;i<=2;i++)post(u,v,z+.04*i,z+.04*i+.018,.058-.004*i*i,0xffc24b)
      }
    }
    basket(1.353,1.453,false)
    basket(2.121,1.357,true)
    crate(-2.054,-.903,0,edge)
    crate(-2.054,-.903,.426,elm)
    stop(-2.456,-1.65,-1.19,-.62)
    seat(1.443,.433,PI)
    return
  }
  if(key==='tools'){
    table(-.641,1.476,2.665,.749,.84,bark)
    seat(-.51,.602,PI)
    // Pinned tools, wooden rake and a long-handled spade.
    for(const z of [1.281,1.815])box(-1.769,1.859,z,1.382,.08,.094,oak)
    for(let i=0;i<4;i++){
      const x=-2.25+i*.318
      rod([x,1.825,1.889],[x,1.779,1.016],.025,edge)
      box(x,1.785,1.759,.109,.11,.037,iron)
      if(i===0){
        box(x,1.751,1.889,.396,.078,.054,steel)
        for(let j=-3;j<=3;j++)post(x+j*.058,1.75,1.893,2.027,.013,iron)
      }else if(i===1){
        box(x,1.76,1.968,.182,.049,.217,steel)
        oval(x,1.76,2.058,.092,.025,.104,steel)
        post(x,1.73,1.856,2.079,.014,iron)
      }else{
        box(x,1.761,1.897,.235,.077,.091,iron)
        box(x-.1,1.761,1.897,.053,.092,.114,steel)
      }
    }
    // Blue bench vise, hand saw and a tin full of nails.
    box(-1.582,1.164,.878,.293,.217,.076,blue)
    for(const y of [1.084,1.244]){
      box(-1.582,y,.97,.217,.083,.127,teal)
      box(-1.582,y,1.041,.231,.083,.037,steel)
    }
    rod([-1.58,.927,.951],[-1.58,1.266,.951],.032,iron)
    path(.015,steel,[-1.724,.928,.868],[-1.419,.928,1.043])
    box(-.789,1.278,.854,.413,.118,.026,steel)
    box(-.51,1.278,.866,.155,.148,.052,oak)
    for(let j=0;j<13;j++)box(-.987+j*.032,1.218,.854,.023,.023,.02,iron,PI/4)
    post(.293,1.677,.84,1.036,.112,red)
    post(.293,1.677,1.036,1.044,.117,steel)
    post(.293,1.677,1.044,1.047,.102,coal)
    for(let i=0;i<10;i++)rod([.293,1.677,.976],[.293+.076*cos(i*4),1.677+.078*sin(i*4),1.107+.044*cos(i)],.009,steel)
    // Roadster parked sideways at the east wall. Wheels lie in the YZ plane.
    const point=(y,z,x=2.18)=>[x,y,z]
    for(const y of [-.833,.302]){
      for(let j=0;j<24;j++){
        const a=j*PI/12,b=(j+1)*PI/12
        const rim=t=>point(y+.344*cos(t),.372+.344*sin(t))
        rod(rim(a),rim(b),.031,coal)
        if(j%2===0)rod(point(y,.372),rim(a),.005,steel)
        if(j>=1&&j<=10)rod(point(y+.39*cos(a),.372+.39*sin(a)),point(y+.39*cos(b),.372+.39*sin(b)),.013,steel)
      }
      rod(point(y,.372,2.107),point(y,.372,2.248),.035,iron)
    }
    const rear=point(-.833,.372),saddle=point(-.489,.833),hub=point(-.348,.32),fork=point(.144,.856)
    path(.027,teal,rear,saddle,fork,hub,rear)
    path(.029,teal,hub,saddle,point(-.527,.966))
    path(.024,teal,point(.302,.372),fork,point(.101,1.032))
    oval(2.18,-.54,.977,.104,.167,.048,bark)
    path(.018,steel,point(.104,1.022,1.905),point(.104,1.022,2.459))
    for(const x of [1.905,2.459])rod(point(.104,1.022,x),point(-.049,1.002,x),.023,coal)
    rod(point(-.348,.32,2.105),point(-.348,.32,2.253),.107,iron)
    for(const s of pm){
      const x=2.18+s*.089
      rod(point(-.348,.32,x),point(-.348+.107*s,.32+.075*s,x),.016,steel)
      box(x+s*.058,-.348+.107*s,.32+.075*s,.125,.07,.039,coal)
    }
    box(2.18,-.861,.807,.222,.45,.032,iron)
    for(const x of [2.098,2.262])rod(point(-.833,.372,x),point(-.957,.801,x),.014,iron)
    stop(1.882,2.494,-1.242,.706)
    crate(-2.118,-.777,0,edge)
    crate(-2.118,-.777,.426,elm)
    stop(-2.511,-1.723,-1.06,-.492)
    basket(-2.053,.107,true)
    basket(1.532,1.378,false)
  }
}
