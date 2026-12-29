// Local ground coordinates are in metres. Each site faces its own road entrance.
function createPlaces(THREE,scene,height){
  const T=THREE, PI=Math.PI, places=[];
  const stone=0x887e6f, light=0xc1b49d, wood=0x875537, timber=0xb27b46, steel=0x414b47, cream=0xeee4c9;
  const matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.86});
  const cube=new T.BoxGeometry(),round=new T.SphereGeometry(1,9,6),pipe=new T.CylinderGeometry(1,1,1,10);
  const vec=(x,y,z)=>new T.Vector3(x,z,-y), up=vec(0,0,1);
  function site(id,name,X,Y,s,A,B){
    const wx=x=>X+x*s,wy=y=>Y+y*s;
    let top=-Infinity,low=Infinity;
    for(let i=0;i<=16;i++)for(let j=0;j<=12;j++){
      const h=height(wx(A*(i/8-1)),wy(B*(j/6-1)));
      top=Math.max(top,h);low=Math.min(low,h);
    }
    const z=top+(id==='lookout'?.29:.13),rise=z-low+.24;
    const group=new T.Group();
    group.name='Place_'+id;
    group.position.copy(vec(X,Y,z));group.rotation.y=s<0?PI:0;
    const area=(a,b,c,d)=>s>0?[wx(a),wx(b),wy(c),wy(d)]:[wx(b),wx(a),wy(d),wy(c)];
    const p={id,name,x:X,y:Y,z,roadX:X,entry:[X,wy(-B+1.1)],bounds:area(-A,A,-B,B),blocks:[],actions:[]};
    places.push(p);
    function block(...box){p.blocks.push(area(...box))}
    function action(id,label,x,y,px,py,h,dir=PI){
      p.actions.push({id,label,x:wx(x),y:wy(y),px:wx(px),py:wy(py),h,dir:(dir+(s<0?PI:0))%(PI*2)});
    }
    // Bake primitive transforms and a subdued contact gradient into one indexed mesh.
    const pos=[],norm=[],rgb=[],idx=[],m=new T.Matrix4(),n=new T.Matrix3(),v=new T.Vector3(),color=new T.Color();
    const quat=new T.Quaternion();
    function add(g,center,scale,c,q){
      const base=pos.length/3;
      m.compose(center,q,scale);n.getNormalMatrix(m);color.setHex(c);
      for(let i=0;i<g.attributes.position.count;i++){
        v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m);
        pos.push(v.x,v.y,v.z);
        const f=.83+.17*Math.min(1,Math.max(0,v.y*3));
        rgb.push(color.r*f,color.g*f,color.b*f);
        v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(n);norm.push(v.x,v.y,v.z);
      }
      for(const k of g.index.array)idx.push(k+base);
    }
    const box=(x,y,z,w,d,h,c,tilt=0)=>add(cube,vec(x,y,z),new T.Vector3(w,h,d),c,quat.setFromAxisAngle(vec(1,0,0),tilt));
    const oval=(x,y,z,a,b,h,c)=>add(round,vec(x,y,z),new T.Vector3(a,h,b),c,quat.identity());
    function rod(a,b,r,c){
      const u=vec(...a),w=vec(...b),delta=w.clone().sub(u);
      add(pipe,u.lerp(w,.5),new T.Vector3(r,delta.length(),r),c,quat.setFromUnitVectors(up,delta.normalize()));
    }
    function board(x,y,z,w,h,txt,bg='#355e50',ink='#fff1d2'){
      box(x,y,z,w,.084,h,steel);
      const canvas=document.createElement('canvas');
      canvas.width=768;canvas.height=Math.round(768*h/w);
      const ctx=canvas.getContext('2d'),ch=canvas.height;
      ctx.fillStyle=bg;ctx.fillRect(0,0,768,ch);
      ctx.strokeStyle=ctx.fillStyle=ink;ctx.lineWidth=3;ctx.strokeRect(8,8,752,ch-16);
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='bold '+Math.floor(Math.min(655/txt.length,ch*.69))+'px "Microsoft YaHei","PingFang SC",sans-serif';
      ctx.fillText(txt,384,ch*.53,712);
      const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
      const label=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
      label.position.copy(vec(x,y-.043,z));label.name=txt;group.add(label);
    }
    const scenic=id==='lookout';
    box(0,0,-rise/2-.075,A*2-.04,B*2-.04,rise-.15,stone);
    box(0,0,-.087,A*2,B*2,.12,0x978e7c);
    const nx=scenic?10:8,ny=scenic?9:6;
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)
      box(A*((i*2+1)/nx-1),B*((j*2+1)/ny-1),-.015,2*A/nx-.014,2*B/ny-.014,.03,
        (scenic?[0xb4a996,0xb3a593,0xb8ab96]:[0xc6b9a5,0xc3b5a1,0xc8baa4])[(i*i+j*7+i*j)%3]);
    for(const side of [-1,1]){
      for(let i=0;i<5;i++)box(side*(A-.04),B*(i*.4-.8),-rise/2,.17,.24,rise-.09,0x998875);
      for(let i=0;i<6;i++)box(A*((i+.5)/3-1),side*(B-.04),-rise/2,.22,.15,rise-.1,0x998875);
      // Wheel stops mark the pull-off without crossing the central pedestrian access.
      for(let j=0;j<4;j++)box(side*(A-.16-j*.54),-B+.12,.081,.532,.205,.162,j%2?0xd2a54c:steel);
      if(!scenic){
        for(const dx of [2.46,5.22])box(side*dx,-2.55,.004,.07,3.2,.008,cream);
        box(side*3.84,-.97,.004,2.81,.075,.008,cream);
      }
    }
    function pallet(x,y){
      for(const u of [-.58,0,.58])box(x+u,y,.069,.11,.85,.136,wood);
      for(let i=-2;i<=2;i++)box(x,y+.179*i,.153,1.39,.15,.046,timber);
    }
    function sacks(x,y,count,c,band){
      pallet(x,y);
      for(let i=0;i<count;i++)for(const j of [-1,1]){
        const a=x+j*.322+.035*Math.sin(4.6*i),b=y+.043*Math.sin(i+j),z=.30+i*.233;
        oval(a,b,z,.346,.448,.164,c);
        oval(a,b-.004,z,.351,.453,.033,band);
        box(a,b-.4,z+.046,.36,.054,.033,c);
      }
    }
    function crate(x,y,z,type){
      box(x,y,z+.045,.83,.62,.09,wood);
      for(const s of [-1,1]){
        for(const t of [-1,1])box(x+.385*s,y+.27*t,z+.141,.061,.067,.29,timber);
        for(const h of [.114,.235]){
          box(x,y+s*.295,z+h,.83,.034,.083,0xc68f55);
          box(x+s*.403,y,z+h,.036,.59,.083,timber);
        }
      }
      const colors=[[0xc59450,0xb28142,0xd0a262],[0x688342,0xa9b85c,0x799446],[0xb93f2a,0xd25a2e,0xcc412a],[0xe0a136,0xc98921,0xe7b13e]][type];
      for(let i=0;i<4;i++)for(let j=0;j<3;j++){
        const a=x+(i-1.5)*.17,b=y+(j-1)*.151;
        oval(a,b,z+.22+.024*Math.cos(i+5*j),.098,.086,type===1?.142:.093,colors[(j+i*2)%3]);
        if(type===1)oval(a-.039,b-.03,z+.218,.071,.069,.114,0x789442);
        if(type===2)oval(a,b,z+.311,.037,.037,.016,0x59632c);
      }
    }
    if(id==='market'){
      for(const side of [-1,1]){
        const x=side*2.62,tone=side<0?0x973f32:0x376957;
        for(const u of [-2.29,2.29])for(const v of [.25,3.52]){
          rod([x+u,v,0],[x+u,v,2.59],.051,steel);
          rod([x+u,v,2.07],[x+u*.79,v,2.55],.027,steel);
          box(x+u,v,.12,.23,.23,.24,stone);
        }
        for(const k of [-1,1]){
          box(x,1.885+k*1.03,2.874,5.16,2.17,.068,tone,-k*.27);
          for(let i=-4;i<=4;i++)box(x+i*.568,1.885+k*1.03,2.92,.025,2.17,.036,cream,-k*.27);
        }
        box(x,1.885,3.16,5.19,.132,.108,tone);
        box(x,-.188,2.51,5.17,.067,.226,tone);
        box(x,-.192,2.403,5.17,.073,.032,cream);
        for(const u of [-2.08,-.66,.66,2.08])box(x+u,.922,.387,.086,.72,.77,wood);
        box(x,.92,.78,4.42,.928,.083,timber);
        box(x,.537,.495,4.27,.06,.446,wood);
        board(x,.477,.49,1.46,.332,side<0?'粮食收购':'米面鲜蔬',side<0?'#893728':'#375744');
        for(let i=-2;i<=2;i++)if(side>0||Math.abs(i)>0)crate(x+.863*i,.92,.822,side<0?(i<0?0:3):[2,1,0,2,1][i+2]);
        if(side<0){
          // Counter scale with metal pan and digital readout.
          box(x,.896,.889,.621,.577,.135,steel);
          box(x,.896,.987,.68,.615,.078,0xbdc3ba);
          rod([x,1.134,.956],[x,1.134,1.458],.042,steel);
          board(x,1.09,1.427,.552,.198,'0.00 kg','#202c28','#add58a');
        }
        for(const u of [-1.42,.03,1.47])sacks(x+u,2.923,side<0?5:3,side<0?0xc9a572:cream,tone);
      }
      board(0,-.245,2.89,4.36,.646,'HILL MARKET','#813629');
      block(-5.06,5.06,.09,3.82);
      action('sell','卖粮',-2.62,-.59,-2.62,.53,1.77);
      action('buy','购买口粮',2.62,-.59,2.62,.53,1.61);
    }else if(id==='coop'){
      box(0,2.486,1.782,10.82,3.696,3.564,0xdad4bf);
      box(0,2.486,.292,10.87,3.734,.584,0x78736a);
      box(0,2.412,3.66,11.21,4.078,.218,0x425c65,.043);
      for(let i=-17;i<=17;i++)box(i*.315,2.412,3.79,.051,4.088,.059,0x54717a,.043);
      box(0,.422,3.39,11.25,.31,.34,0x39535b);
      board(0,.221,3.492,6.27,.668,'FARM CO-OP','#285a4b');
      for(let i=-1;i<=1;i++){
        const x=i*3.44;
        box(x,.61,1.39,3.18,.173,2.78,steel);
        box(x,.506,1.38,2.937,.086,2.6,0x758789);
        for(let j=0;j<24;j++)box(x,.449,.173+j*.105,2.937,.04,.028,0x899999);
        box(x,.423,.103,2.974,.08,.124,steel);
        board(x,.375,1.81,1.528,.432,['种薯','饲料','复合肥'][i+1]);
        sacks(x-.653,-.174,4,[0xc39c63,0xdfcea7,0xe4e2d8][i+1],[wood,0x586d3f,0x39769b][i+1]);
        if(i<0){
          pallet(x+.727,-.163);
          crate(x+.731,-.163,.18,0);
        }else sacks(x+.732,-.183,3,i>0?0xeae3d5:0xd7bd94,i>0?0xa94226:0x5a733f);
      }
      for(const x of [-5.285,-1.715,1.715,5.285]){
        box(x,.45,1.5,.148,.23,3.003,0x485a59);
        rod([x,.424,2.514],[x,-.67,2.853],.035,steel);
      }
      box(0,-.139,2.953,10.942,1.462,.081,0x54727a,.128);
      box(0,-.889,2.84,10.978,.077,.168,0x354b51);
      block(-5.49,5.49,-.73,4.434);
      for(const [i,id,label] of [[-1,'seed','购买种薯'],[0,'hay','购买饲料'],[1,'fert','购买肥料']])
        action(id,label,i*3.44,-1.63,i*3.44,-.48,1.55);
    }else{
      function rail(a,b,n){
        const point=(i,z)=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,z];
        for(let i=0;i<=n;i++){
          const [x,y]=point(i,0);
          box(x,y,.529,.116,.116,1.058,wood);box(x,y,.123,.2,.2,.246,stone);
          box(x,y,1.081,.149,.149,.069,timber);
        }
        for(const h of [.34,.66,1.016])rod(point(0,h),point(n,h),h>1?.054:.031,h>1?timber:steel);
      }
      rail([-4.33,3.52],[4.33,3.52],7);
      for(const s of [-1,1]){
        rail([s*4.33,-3.47],[s*4.33,3.46],5);
        rail([s*4.28,-3.53],[s*3.583,-3.53],1);
        // Two side flights leave the centre clear for the road access ramp.
        const x=s*2.88;
        const drop=Math.max(.32,z-height(wx(x),wy(-B-1.15)));
        const n=Math.ceil(drop/.169),step=drop/n;
        for(let j=0;j<n;j++){
          const y=-B-.15-j*.305,cap=-(j+.45)*step;
          const base=Math.min(height(wx(x),wy(y))-z-.26,cap-.179);
          box(x,y,(cap+base)/2,1.246,.309,cap-base,stone);
          box(x,y,cap-.04,1.29,.327,.082,light);
          if(j===0||j===n-1||j%4===0)
            for(const side of [-1,1])rod([x+.586*side,y,cap],[x+.586*side,y,cap+.864],.043,steel);
        }
        for(const side of [-1,1]){
          const u=x+.586*side;
          rod([u,-B-.15,.866-.45*step],[u,-B-.15-(n-1)*.305,.866-(n-.55)*step],.046,timber);
        }
      }
      const bx=-2.339,by=1.38;
      for(const x of [bx-.881,bx+.881]){
        box(x,by,.214,.218,.56,.428,stone);
        box(x,by+.252,.731,.09,.093,.752,steel);
      }
      for(let j=-2;j<=2;j++)box(bx,by+j*.111,.469,2.55,.099,.082,timber);
      for(let i=0;i<3;i++)box(bx,by+.193,.71+.155*i,2.55,.076,.133,wood);
      block(-3.64,-1.04,1.066,1.745);
      for(const x of [-3.716,-2.228])box(x,-2.61,.938,.119,.137,1.876,wood);
      board(-2.972,-2.72,1.544,2.098,.531,'West Rest','#61462e');
      block(-4.1,-1.86,-2.851,-2.476);
      action('rest','坐长凳歇脚',bx,.429,bx,by,1.235,0);
      action('view','看群山',2.069,2.668,2.069,3.442,1.412);
    }
    const geo=new T.BufferGeometry();
    for(const [key,data] of [['position',pos],['normal',norm],['color',rgb]])geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
    geo.setIndex(idx);geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,matte);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);scene.add(group);
  }
  site('market','Hill Market',132,-65,-1,6,4.5);
  site('coop','Farm Co-op',84,-15,1,6,4.5);
  site('lookout','West Rest',-119,5,1,4.5,3.7);
  cube.dispose();pipe.dispose();round.dispose();
  return places;
}
