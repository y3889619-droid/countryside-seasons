// Local metres. Keep the south doorway and the path to the window open.
function furnishWing(key,{box,oval,rod,stop,seat,print}){
  const {PI,sin,cos}=Math
  const walnut=0x69412e,oak=0x9d6441,honey=0xc88e52,brass=0xd2a35a,
    bone=0xf1e6ca,iron=0x302e2b,steel=0xa6b4b5,jade=0x45746b,red=0xb64633
  function table(x,y,w,d,h){
    stop(x-w/2,x+w/2,y-d/2,y+d/2)
    for(const i of [-1,1])for(const j of [-1,1]){
      const a=x+i*(w/2-.085),b=y+j*(d/2-.085)
      box(a,b,h/2,.073,.073,h,walnut)
      box(a,b,.06,.082,.082,.04,oak)
    }
    box(x,y,h-.1,w-.11,d-.11,.11,oak)
    box(x,y,h-.035,w,d,.07,walnut)
    box(x,y,h-.012,w+.01,d+.01,.024,honey)
  }
  function round(x,y,z,r,h,c){
    rod([x,y,z],[x,y,z+h],r,c)
  }
  function pot(x,y,z,s){
    round(x,y,z,.105*s,.18*s,0xab5839)
    round(x,y,z+.15*s,.122*s,.04*s,0xd08153)
    round(x,y,z+.187*s,.109*s,.008*s,walnut)
    for(let i=0;i<9;i++){
      const a=i*2.4,r=s*(.1+.048*(i%3)),u=r*cos(a),v=r*sin(a),h=z+s*(.52-.085*(i%3))
      rod([x,y,z+.19*s],[x+u,y+v,h],s*.007,0x486338)
      oval(x+u,y+v,h,.104*s,.043*s,.033*s,i%2?0x698348:0x446948,a)
    }
  }
  function cup(x,y,z){
    round(x,y,z,.05,.097,bone)
    round(x,y,z+.085,.052,.013,jade)
    round(x,y,z+.098,.043,.003,0x794627)
    oval(x+.058,y,z+.052,.023,.012,.027,bone)
  }
  if(key==='kitchen'){
    // Tiled hearth with a recessed iron wok and two forged ears.
    stop(-1.7,2.59,1.06,1.96)
    box(0,1.52,.48,1.34,.86,.96,0xab9882)
    for(let i=-2;i<=2;i++)for(let j=0;j<4;j++)
      box(i*.267,1.083,.124+j*.235,.259,.026,.228,(i+j)%2?0xede4cd:0xe5dac2)
    box(0,1.05,.38,.51,.06,.41,iron)
    box(0,1.01,.38,.435,.035,.345,0x5e5044)
    for(let j=0;j<4;j++)box(0,.989,.29+j*.047,.28,.01,.021,iron)
    box(.18,.963,.495,.135,.051,.032,brass)
    box(0,1.51,.966,1.38,.91,.073,0x747977)
    round(0,1.49,.998,.399,.034,iron)
    oval(0,1.49,1.029,.357,.357,.08,0x515556)
    round(0,1.49,1.083,.379,.02,steel)
    round(0,1.49,1.102,.355,.005,0x272729)
    for(const i of [-1,1]){
      for(const j of [-1,1])rod([i*.358,1.49+j*.066,1.089],[i*.455,1.49+j*.066,1.163],.017,iron)
      rod([i*.455,1.424,1.163],[i*.455,1.556,1.163],.024,walnut)
    }
    // Pale green cupboards and a stainless sink to the west.
    stop(1.9,2.59,-.79,1.24)
    for(const [x,w,n] of [[-1.185,1.01,2],[1.64,1.9,4]]){
      box(x,1.6,.414,w,.69,.828,0x496058)
      box(x,1.59,.851,w,.745,.067,0xede3ce)
      for(let i=0;i<n;i++){
        const a=x+w*((i+.5)/n-.5)
        box(a,1.24,.445,w/n-.015,.036,.74,0x77968a)
        box(a,1.216,.427,w/n-.094,.016,.61,0x6c897e)
        box(a,1.195,.694,.144,.036,.02,brass)
      }
    }
    box(2.26,.216,.418,.622,2.002,.836,0x48665c)
    box(2.25,.216,.851,.695,2.002,.067,0xede3ce)
    for(let j=0;j<4;j++){
      box(1.94,j*.495-.53,.445,.04,.47,.74,0x77968a)
      box(1.899,j*.495-.53,.712,.043,.173,.024,brass)
    }
    box(-1.19,1.54,.891,.813,.482,.026,steel)
    box(-1.19,1.54,.908,.74,.405,.012,0x516366)
    oval(-1.19,1.54,.915,.05,.05,.005,steel)
    rod([-1.19,1.845,.89],[-1.19,1.845,1.24],.027,steel)
    rod([-1.19,1.845,1.23],[-1.19,1.607,1.23],.024,steel)
    round(-1.19,1.607,1.153,.026,.086,steel)
    // Noodle board, rolling pin, scallions and an enamel basin of tomatoes.
    box(2.23,.26,.915,.5,.8,.055,honey)
    rod([2.418,-.07,.977],[2.418,.584,.977],.035,0xe3b275)
    oval(2.16,.277,.95,.19,.239,.015,bone)
    for(let i=0;i<5;i++){
      const x=2.06+i*.044
      rod([x,.781,.909],[x+.052,1.19,.909],.019,0x708e4a)
      rod([x,.781,.909],[x+.018,.89,.909],.02,bone)
    }
    oval(2.23,-.467,.971,.222,.217,.127,bone)
    round(2.23,-.467,1.021,.221,.022,0x366480)
    for(let i=0;i<6;i++){
      const x=2.23+.119*sin(i*1.047),y=-.467+.119*cos(i*1.047)
      oval(x,y,1.075,.067,.066,.058,i%2?red:0xd25d2d)
      oval(x,y,1.13,.023,.024,.008,0x536835)
    }
    seat(1.29,.17,PI/2)
    // Crockery shelf, pantry jars and a hanging string of chillies.
    for(const x of [1.048,2.431])box(x,1.824,1.761,.05,.252,1.013,walnut)
    for(const z of [1.3,1.765,2.244])box(1.74,1.805,z,1.53,.309,.05,oak)
    for(let i=0;i<4;i++){
      const x=1.219+i*.346
      for(let j=0;j<3;j++){
        oval(x,1.8,1.393+j*.059,.133,.133,.077,bone)
        round(x,1.8,1.43+j*.059,.134,.013,0x395b76)
      }
      round(x,1.8,1.792,.105,.277,[0xbd9455,0x984936,0xb68963,0x6e4936][i])
      round(x,1.8,2.067,.113,.038,walnut)
      print(x,1.691,1.928,.125,.134,'米辣面茶'[i],bone,walnut)
    }
    rod([-.996,1.792,1.38],[-.996,1.792,2.384],.011,honey)
    for(let i=0;i<13;i++){
      const x=-.996+(i%2?.054:-.054),z=2.262-i*.064
      rod([-.996,1.792,z+.066],[x,1.755,z],.012,0x706930)
      oval(x,1.753,z-.05,.04,.031,.084,i%3?red:0xd55a2e)
    }
    stop(-2.575,-1.757,1.154,1.948)
    box(-2.166,1.577,.915,.811,.734,1.803,0x929d9c)
    for(const [z,h] of [[.365,.653],[1.267,1.106]]){
      box(-2.166,1.187,z,.805,.076,h,0xe0e4dc)
      box(-1.861,1.122,z,.045,.055,.29,steel)
    }
    print(-2.26,1.143,1.421,.265,.185,'平安',red,bone)
    table(-2.201,-.51,.7,1.796,.706)
    for(const y of [-1.096,.073]){
      oval(-2.193,y,.946,.25,.241,.302,0x895332)
      round(-2.193,y,1.141,.176,.086,walnut)
      round(-2.193,y,1.228,.204,.035,honey)
      round(-2.193,y,1.26,.045,.053,walnut)
    }
    return
  }
  if(key==='suite'){
    // West bed with a pieced quilt, a turned-down cuff and two bolsters.
    stop(-2.57,-.96,-.31,1.95)
    box(-1.765,.821,.258,1.59,2.21,.468,walnut)
    box(-1.765,1.883,.63,1.61,.108,1.17,oak)
    box(-1.765,1.887,1.204,1.66,.14,.067,walnut)
    for(let i=0;i<9;i++)box(-2.415+i*.162,1.819,.91,.133,.032,.458,walnut)
    box(-1.765,.767,.543,1.564,2.093,.174,bone)
    for(const x of [-2.136,-1.394]){
      oval(x,1.525,.676,.367,.234,.128,0xe6ceb2)
      oval(x,1.532,.692,.329,.235,.121,bone)
    }
    box(-1.765,.5,.644,1.587,1.606,.128,0x924242)
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){
      const x=-2.373+i*.304,y=-.12+j*.297
      box(x,y,.707,.292,.285,.017,(i+j)%2?0xb5564c:0x86423f)
      box(x,y,.722,.109,.109,.014,(i+j)%2?0xe3b683:0xe0cda4,PI/4)
      oval(x,y,.734,.034,.034,.012,0xa34936)
    }
    box(-1.765,1.207,.728,1.581,.196,.061,bone)
    for(const y of [1.138,1.17])box(-1.765,y,.76,1.585,.014,.005,red)
    box(-1.765,-.301,.46,1.58,.023,.44,red)
    for(const z of [.28,.318])box(-1.765,-.314,z,1.58,.008,.017,brass)
    table(-.599,1.605,.612,.622,.602)
    round(-.56,1.657,.603,.121,.041,jade)
    round(-.56,1.657,.635,.023,.266,brass)
    round(-.56,1.657,.849,.157,.199,0xf5ce8c)
    // Vanity, wooden framed mirror, comb and face cream.
    table(1.734,1.655,1.479,.567,.787)
    oval(1.73,1.89,1.403,.508,.06,.615,walnut)
    oval(1.73,1.836,1.403,.477,.038,.579,brass)
    oval(1.73,1.807,1.403,.451,.035,.549,0x9cb5bd)
    oval(1.588,1.779,1.582,.154,.018,.261,0xc9dada)
    for(const x of [1.37,2.09]){
      box(x,1.364,.65,.686,.079,.177,oak)
      oval(x,1.309,.65,.042,.022,.027,brass)
    }
    for(const [x,r,h,c] of [[1.214,.061,.186,jade],[1.36,.052,.122,0xd39f92],[1.494,.07,.072,bone]]){
      round(x,1.591,.787,r,h,c)
      round(x,1.591,.787+h,r*.833,.036,brass)
    }
    box(1.81,1.506,.801,.212,.025,.026,walnut)
    for(let i=0;i<11;i++)box(1.722+i*.017,1.539,.801,.009,.06,.024,walnut)
    pot(2.219,1.636,.787,.848)
    seat(1.726,.764,PI)
    // Treadle machine, flywheel, spool and a blue work shirt over the edge.
    table(-1.687,-1.588,1.502,.675,.769)
    box(-1.655,-1.588,.801,.79,.373,.06,iron)
    box(-1.407,-1.588,.986,.149,.189,.379,iron)
    box(-1.662,-1.588,1.121,.603,.168,.138,iron)
    box(-1.662,-1.498,1.12,.533,.009,.02,brass)
    oval(-1.926,-1.588,1.075,.104,.088,.133,iron)
    round(-1.934,-1.588,.841,.011,.156,steel)
    round(-1.62,-1.588,1.19,.041,.083,red)
    round(-1.62,-1.588,1.274,.048,.012,bone)
    for(let i=0;i<12;i++){
      const a=i*PI/6,b=a+PI/6
      const rim=t=>[-1.259,-1.588+.157*cos(t),1.09+.157*sin(t)]
      rod(rim(a),rim(b),.019,iron)
      if(i%2===0)rod([-1.259,-1.588,1.09],rim(a),.009,brass)
    }
    box(-1.978,-1.456,.836,.393,.397,.012,0x597995)
    box(-1.978,-1.245,.606,.393,.027,.45,0x597995)
    box(-1.695,-1.594,.136,.435,.338,.043,iron)
    rod([-1.497,-1.593,.149],[-1.278,-1.591,.766],.015,iron)
    // Upholstered reading bench at the foot of the east wall.
    stop(1.723,2.59,-1.867,-.321)
    box(2.171,-1.086,.237,.801,1.506,.388,walnut)
    box(2.477,-1.086,.692,.18,1.492,.819,jade)
    for(const y of [-.747,-1.431]){
      box(2.082,y,.441,.667,.651,.176,0x7f9d88)
      oval(2.36,y,.78,.128,.36,.341,0x739581)
    }
    for(const y of [-.367,-1.804])box(2.171,y,.491,.843,.115,.524,oak)
    oval(2.154,-.707,.691,.172,.197,.212,0xe0ab64)
    stop(2.019,2.581,-.17,.399)
    pot(2.299,.111,.001,1.476)
    return
  }
  if(key!=='parlor')return
  // Slatted vegetable bins leave the centre aisle open for carrying baskets.
  function crate(x,y,z,kind){
    const w=1.012,d=.698
    box(x,y,z+.03,w,d,.06,walnut)
    for(const i of [-1,1]){
      for(const j of [-1,1])box(x+i*.472,y+j*.314,z+.195,.057,.057,.39,oak)
      for(let k=0;k<3;k++){
        box(x,y+i*.335,z+.082+k*.121,w,.026,.09,k===1?oak:honey)
        box(x+i*.49,y,z+.082+k*.121,.026,d,.09,k===1?oak:honey)
      }
    }
    box(x,y,z+.164,.916,.59,.198,0x60452d)
    const cabbage=kind==='白菜',n=cabbage?3:5
    for(let j=0;j<(cabbage?2:3);j++)for(let i=0;i<n;i++){
      const a=x+.91*((i+.5)/n-.5),b=y+(j-(cabbage?.5:1))*(cabbage?.282:.186)
      const t=i*2.43+j*3.62,h=z+.337+.027*sin(t)
      if(cabbage){
        oval(a,b,h,.139,.127,.181,0x739446,t)
        oval(a,b,h+.057,.106,.101,.158,0xb6c774,t)
        oval(a-.04,b-.076,h,.06,.044,.164,0xd4da90,t)
      }else if(kind==='萝卜'){
        oval(a,b,h,.078,.081,.161,0xebe2bb,t)
        oval(a,b,h+.141,.068,.034,.061,0x668844,t)
      }else oval(a,b,h,.105,.078,.088,i%2?0xb7874b:0xcc9f62,t)
    }
    print(x,y-.357,z+.208,.32,.172,kind,bone,walnut)
  }
  stop(-2.59,2.59,1.189,1.961)
  for(let i=0;i<5;i++)crate((i-2)*1.032,1.576,0,['白菜','洋芋','萝卜','洋芋','白菜'][i])
  // West shelves of pickles and preserved tomatoes.
  stop(-2.58,-1.85,-1.673,1.032)
  for(const x of [-2.522,-1.913])for(const y of [-1.61,.973])box(x,y,1.036,.072,.072,2.072,walnut)
  for(const z of [.159,.795,1.429,2.046]){
    box(-2.221,-.318,z,.698,2.695,.069,oak)
    if(z>2)continue
    for(let i=0;i<5;i++){
      const y=-1.337+i*.508
      if(z<1){
        oval(-2.206,y,z+.27,.222,.217,.256,z<.2?0x70432d:0x945b37)
        round(-2.206,y,z+.439,.149,.073,walnut)
        round(-2.206,y,z+.512,.17,.034,red)
      }else{
        round(-2.201,y,z+.035,.137,.305,i%2?0x86773d:0xb54a2b)
        round(-2.201,y,z+.338,.126,.043,brass)
      }
    }
  }
  table(2.128,-.359,.87,2.568,.786)
  seat(1.083,-.33,PI/2)
  // Ribbed winter squash, a scale and a tied bundle of spring onions.
  for(const y of [-1.29,-.71,.602]){
    for(let i=0;i<8;i++){
      const a=i*PI/4
      oval(2.129+.123*cos(a),y+.123*sin(a),.945,.151,.094,.165,y>0?0x78834a:0xcf792a,a)
    }
    round(2.129,y,1.051,.03,.121,0x646334)
  }
  box(2.143,-.05,.893,.445,.386,.214,jade)
  oval(2.143,-.05,1.017,.272,.239,.055,steel)
  oval(1.912,-.05,.904,.024,.105,.101,bone)
  rod([1.886,-.05,.904],[1.886,-.089,.974],.008,red)
  box(2.128,-.359,.132,.74,2.407,.048,oak)
  for(let i=0;i<7;i++){
    const y=-1.504+i*.039
    rod([1.856,y,.183],[2.396,y,.183],.027,0x799647)
    rod([1.819,y,.183],[1.983,y,.183],.027,bone)
  }
  box(2.061,-1.387,.214,.037,.292,.013,honey)
  for(const y of [-.94,-.38,.18,.596]){
    oval(2.119,y,.315,.268,.207,.174,0xe0c79c)
    box(2.119,y,.423,.472,.246,.045,0xe6cea5)
  }
}
