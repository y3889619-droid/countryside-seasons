// Small earthworks on the two surveyed plots. Coordinates use the same
// east/north axes and metres as createLand. No change to the saved game here.
function createBunds(THREE,scene,world,surface,bench={y:0,z:0}) {
  const T=THREE, {sin,cos,hypot,PI,max,min,abs}=Math;
  const clamp=x=>max(0,min(1,x));
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  const group=new T.Group();
  group.name='FieldEarthworks';
  group.position.set(0,bench.z,-bench.y);
  const ground=(x,y)=>surface(x,y+bench.y)-bench.z;
  scene.add(group);
  const clay=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.93});
  const stone=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.81});
  const water=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.27});
  const timer={value:0};
  // Thin irregular bands of reflected light drift downstream in the open runs.
  // The path distance is baked into the UVs, so no per-frame mesh updates.
  water.onBeforeCompile=shader=>{
    shader.uniforms.bundTime=timer;
    shader.vertexShader='varying vec2 vRun;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvRun=uv;');
    shader.fragmentShader='varying vec2 vRun;uniform float bundTime;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float eddy=sin(vRun.x*24.-bundTime*4.+sin(vRun.y*6.+vRun.x*4.));
      float glint=smoothstep(.81,1.,eddy)*smoothstep(.1,.82,sin(vRun.x*8.2+vRun.y*4.-bundTime*1.2));
      diffuseColor.rgb*=.99+.064*eddy;
      diffuseColor.rgb+=vec3(.097,.108,.095)*glint;`);
  };
  const palette=new Map();
  function color(hex){
    if(!palette.has(hex))palette.set(hex,new T.Color(hex));
    return palette.get(hex);
  }
  // One mesh per class of surface. Replace only geometry that has changed
  // after a storm, a repair, or a diversion. Stable seeded clods never jump.
  function batch(name,mat){
    const mesh=new T.Mesh(new T.BufferGeometry(),mat);
    mesh.name=name;
    mesh.castShadow=mat!==water;
    mesh.receiveShadow=true;
    if(mat===water)mesh.onBeforeRender=()=>{timer.value=performance.now()*.001;};
    group.add(mesh);
    const pos=[],hues=[],indices=[],uv=[];
    function point(x,y,z,hex,brightness=1,dist=0,side=0){
      const c=color(hex),k=pos.length/3;
      pos.push(x,z,-y);hues.push(c.r*brightness,c.g*brightness,c.b*brightness);
      if(mat===water)uv.push(dist,side);
      return k;
    }
    const face=(a,b,c)=>indices.push(a,b,c);
    const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d);
    function block(x,y,z,w,d,h,c,angle=0){
      const u=cos(angle),v=sin(angle),i=pos.length/3;
      for(const sign of [-1,1]){
        for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
          point(x+.5*(w*a*u-d*b*v),y+.5*(w*a*v+d*b*u),z+sign*h*.5,c,sign===1?1:.61);
        }
      }
      quad(i+4,i+5,i+6,i+7);
      for(let k=0;k<4;k++){
        const j=(k+1)%4;
        quad(i+k,i+j,i+j+4,i+k+4);
      }
    }
    function flush(){
      mesh.visible=indices.length>0;
      const g=new T.BufferGeometry();
      if(mesh.visible){
        g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
        g.setAttribute('color',new T.Float32BufferAttribute(hues,3));
        if(mat===water)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(indices);
        g.computeVertexNormals();
        g.computeBoundingSphere();
      }
      mesh.geometry.dispose();
      mesh.geometry=g;
      pos.length=hues.length=indices.length=uv.length=0;
    }
    return {point,face,quad,block,flush,mesh};
  }
  const fields=[
    {key:'potato',l:-11.89,r:-2.264,seed:623,
      cuts:[[-2.264,-8.33,1,0,1],[-4.91,-13.066,0,-1,.79],[-10.22,-7.17,0,1,.48]]},
    {key:'corn',l:2.728,r:13.97,seed:1238,
      cuts:[[6.093,-7.17,0,1,1],[3.68,-13.066,0,-1,.81],[12.8,-13.066,0,-1,.52]]}
  ];
  for(const f of fields){
    f.bank=batch('EarthBank_'+f.key,clay);
    f.pool=batch('MuddyBreach_'+f.key,water);
  }
  function formBank(f,damage,wet,snow){
    let seed=f.seed;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    const {point,face,quad}=f.bank;
    const lo=-13.066,hi=-7.17;
    // A series of flattened, irregular cross sections. Each breach widens
    // at its mouth first and then eats back through the crest of the bund.
    function eaten(x,y,cross){
      let loss=0;
      for(const [cx,cy,nx,ny,strength] of f.cuts){
        const a=damage*strength;
        if(a<=0)continue;
        const d=hypot(x-cx,y-cy);
        const width=.11+.96*a*(.83+.19*cross);
        const tooth=.043*sin(33*x-27*y)+.028*cos(68*y+37*x);
        const head=smooth(.02,.69,a+.095*cross);
        loss=max(loss,(1-smooth(width*.59,width*1.11,d+tooth))*head);
      }
      return loss;
    }
    function clod(x,y,z,size,hex){
      const a=random()*6.28;
      const top=point(x+size*.12,y,z+size*.82,hex,1.09);
      const bottom=point(x,y,z-size*.61,hex,.42);
      for(let i=0;i<5;i++){
        const t=a+i*2*PI/5,d=size*(.74+.38*random());
        point(x+cos(t)*d,y+sin(t)*d*.78,z+(.24*random()-.11)*size,hex,.7+random()*.26);
      }
      for(let i=0;i<5;i++){
        const a=bottom+1+i,b=bottom+1+(i+1)%5;
        face(a,b,top);face(b,a,bottom);
      }
    }
    function rim(x0,y0,x1,y1){
      const length=hypot(x1-x0,y1-y0),n=Math.ceil(length/.095);
      const nx=(y1-y0)/length,ny=(x0-x1)/length;
      const spans=[-1,-.72,-.42,-.13,.19,.43,.76,1];
      const profile=[0,.42,.84,.98,1,.85,.43,0];
      let previous=0;
      for(let i=0;i<=n;i++){
        const k=i/n,x=x0+(x1-x0)*k,y=y0+(y1-y0)*k;
        const lane=f.key==='corn' ? smooth(.33,.75,abs(x-5.23)) : 1;
        const swing=.019*cos(x*6.12-y*5.93)+.014*sin(x*2.73+y*3.51);
        const width=.243+.029*sin(6.1*x+3.2*y)+random()*.017;
        const top=(.195+.016*sin(x*9-y*4)+.014*sin(x*2.3+y*7)+random()*.013)*(.112+.888*lane);
        let rowStart=0;
        for(let j=0;j<spans.length;j++){
          const s=spans[j],r=width*s+swing,xx=x+nx*r,yy=y+ny*r;
          const wash=eaten(x,y,s);
          const crest=top*profile[j]*(1-.984*wash);
          const bed=ground(xx,yy);
          const z=bed+crest*(1-min(.6,max(0,bed)*3.75))-.012*(1-profile[j]);
          const c=j<2?0x8d5d40:j<5?0xb58053:0x9c6743;
          const tint=wash>.67?0x64422e:wash>.25?0x8a5130:c;
          const lum=(.71+.28*profile[j])*(.84+random()*.26)*(1-.29*wet);
          const idx=point(xx,yy,z, snow*profile[j]>.44+random()*.31?0xdfe1dc:tint,lum);
          if(j===0)rowStart=idx;
          if(i&&j)quad(previous+j-1,previous+j,idx,idx-1);
        }
        previous=rowStart;
        const q=random();
        if(q<.68){
          const a=random()*.9-.45,dx=(a*width+swing)*nx,dy=(a*width+swing)*ny;
          const s=.014+.028*random(),wear=eaten(x,y,a),h=ground(x+dx,y+dy);
          const level=h+top*(1-.72*a*a)*(1-wear)*(1-min(.6,max(0,h)*3.75))-.008;
          clod(x+dx,y+dy,level,s,q<.28?0x986844:0xb0865e);
          if(q<.132&&wear<.55&&lane>.6){
            for(let k=0;k<5;k++){
              const t=6.28*random(),h=.043+.095*random(),r=.02+.05*random();
              const x0=x+dx,y0=y+dy,b=level-.017,c=k%2?0x969349:0x777334;
              const a=point(x0-.009*cos(t),y0-.009*sin(t),b,c,.65);
              point(x0+.009*cos(t),y0+.009*sin(t),b,c,.65);
              point(x0+r*sin(t),y0-r*cos(t),b+h,c,1.25);
              face(a,a+1,a+2);
            }
          }
        }
      }
    }
    rim(f.l,lo,f.r,lo);rim(f.r,lo,f.r,hi);rim(f.r,hi,f.l,hi);rim(f.l,hi,f.l,lo);
    // Exposed loam, fallen chunks and a fan of silt beyond the broken face.
    for(const [cx,cy,nx,ny,strength] of f.cuts){
      const loss=damage*strength;
      if(loss<.055)continue;
      const reach=(nx?.94:ny<0?.59:.49)*smooth(.055,.77,loss);
      for(let row=0;row<=12;row++){
        const u=row/12;
        const width=(.09+.77*loss)*(.51+.43*sin(u*PI))*(.84+.26*random());
        for(let col=0;col<7;col++){
          const v=col/3-1,dist=(u-.16)*reach;
          const drift=width*v+.049*sin(u*6.4);
          const x=cx+nx*dist+ny*drift,y=cy+ny*dist-nx*drift;
          const z=ground(x,y)+.013+.013*loss*sin(u*PI)*(1-abs(v))+.003*random();
          const p=point(x,y,z,abs(v)<.54?0x724731:0x926342,(.76+.3*random())*(1-.28*wet));
          if(row&&col)quad(p-8,p-7,p,p-1);
        }
      }
      for(let i=0;i<28*loss;i++){
        const q=random(),along=(random()-.5)*loss*1.52,dist=.12+q*reach*.9;
        const x=cx+dist*nx+along*ny,y=cy+dist*ny-along*nx;
        const r=(.017+random()*.077)*(1-.46*q);
        clod(x,y,ground(x,y)+.01+r*.24,r,i%4===0?0x8b7660:0x86563b);
      }
    }
    f.bank.flush();
  }
  function runoff(f,damage,wet){
    const mesh=f.pool;
    for(const [cx,cy,nx,ny,strength] of f.cuts){
      const strengthNow=smooth(.29,.94,damage*strength)*wet;
      if(strengthNow<.025)continue;
      for(let i=0;i<=22;i++){
        const u=i/22,dist=(u-.32)*(nx?1.15:.72);
        const width=.46*strengthNow*(.65-.15*cos(u*9.2))*sin(PI*u)**.4;
        for(let j=0;j<5;j++){
          const v=j*.5-1,drift=v*width+.043*sin(u*8.4);
          const x=cx+nx*dist+ny*drift,y=cy+ny*dist-nx*drift;
          const z=ground(x,y)+.031+strengthNow*(.018-.012*u);
          const k=mesh.point(x,y,z,abs(v)>.85?0x88684b:0x93795b,1+.065*sin(38*u+v),dist,v);
          if(i&&j)mesh.quad(k-6,k-5,k,k-1);
        }
      }
    }
    mesh.flush();
  }
  // A grated drain across the northern headland with four lift boards.
  const works=batch('GateDrain',stone),gates=batch('DiversionBoards',stone);
  const stream=batch('IrrigationRuns',water);
  const y0=-6.692,bx=-1.846;
  const runs=[
    ['feed',0,y0,bx,y0],
    ['cistern',bx,y0,-4.69,y0],
    ['corn',0,y0,6.093,y0],
    ['corn',6.093,y0,6.093,-7.253],
    ['drain',bx,y0,bx,-8.33],
    ['drain',bx,-8.33,bx,-13.51],
    ['potato',bx,-8.33,-2.46,-8.33]
  ];
  function channel(name,x,y,X,Y){
    const d=hypot(X-x,Y-y),ux=(X-x)/d,uy=(Y-y)/d,a=Math.atan2(uy,ux);
    const grate=Y===y&&x===0;
    const n=Math.ceil(d/.44);
    for(let i=0;i<n;i++){
      const l=d/n,h=(i+.5)*l,xx=x+ux*h,yy=y+uy*h;
      works.block(xx,yy,.0002,l+.004,.291,.029,0x49392c,a);
      for(const side of [-1,1]){
        // Leave junctions open where the two side arms enter the beds.
        if(h<.16||d-h<.16)continue;
        const dx=xx-uy*.162*side,dy=yy+ux*.162*side;
        const top=(abs(xx)<2.03&&grate?.061:.079)+.003*sin(13*h);
        works.block(dx,dy,(top-.032)/2,l-.006,.066,top+.032,i%3?0x918271:0xa29584,a);
      }
    }
  }
  runs.forEach(q=>channel(...q));
  // Cast iron slats sit just above the water, leaving the central track clear.
  for(let i=0;i<51;i++){
    const x=-1.95+i*.078;
    works.block(x,y0,.073,.024,.384,.018,i%3?0x4e504a:0x60615c);
  }
  for(const off of [-.178,0,.178])works.block(0,y0+off,.066,3.97,.022,.029,0x575953);
  // Recessed silt trap and a round slotted well cover at the cistern inlet.
  const wx=-4.85,wy=y0;
  for(let i=0;i<18;i++){
    const a=i*PI/9;
    works.block(wx+.247*cos(a),wy+.247*sin(a),.034,.094,.076,.113,i%2?0x867866:0xa1917a,a+PI/2);
  }
  works.block(wx,wy,.025,.34,.35,.075,0x443c30);
  for(let i=-4;i<=4;i++)works.block(wx+i*.043,wy,.071,.023,2*Math.sqrt(.042-i*i*.043**2),.027,0x595750);
  const sliders=[
    ['cistern',-3.23,y0,PI],
    ['corn',3.1,y0,0],
    ['drain',bx,-8.829,-PI/2],
    ['potato',-2.098,-8.33,PI]
  ];
  for(const [,x,y,a] of sliders){
    for(const side of [-1,1]){
      const xx=x-side*.153*sin(a),yy=y+side*.153*cos(a);
      works.block(xx,yy,.122,.062,.056,.286,0x66513a,a);
      works.block(xx,yy,.264,.068,.064,.024,0x524535,a);
    }
  }
  works.flush();
  function route(mode,wet){
    for(const [name,x,y,a] of sliders){
      const open=mode===name||(name==='drain'&&mode==='natural');
      const z=mode===name?.192:open?.099:.056;
      gates.block(x,y,z,.034,.268,.104,open?0xb68c54:0x7f593a,a);
      gates.block(x,y,z+.047,.05,.286,.029,mode===name?0xc4873f:0x75513a,a);
      gates.block(x,y,z+.082,.025,.038,.065,0x53514a,a);
      gates.block(x,y,z+.113,.031,.114,.021,0x793c2c,a);
    }
    gates.flush();
    for(const [name,x,y,X,Y] of runs){
      const natural=mode==='natural';
      const open=name===mode||name==='feed'&&mode!=='corn'||
        name==='drain'&&(natural||mode==='potato'&&y===y0);
      const flow=wet*(open?(natural?.59:1):.116);
      if(flow<.045)continue;
      const d=hypot(X-x,Y-y),nx=(Y-y)/d,ny=(x-X)/d,n=Math.ceil(d/.087);
      const width=.117*Math.sqrt(flow);
      for(let i=0;i<=n;i++){
        const u=i/n,l=d*u;
        for(let j=0;j<=4;j++){
          const side=j*.5-1,off=width*side*(1+.078*sin(l*14+side));
          const xx=x+(X-x)*u+off*nx,yy=y+(Y-y)*u+off*ny;
          const h=.023+.028*flow+.003*sin(l*11+side*2)+.0011*sin(30*l);
          const p=stream.point(xx,yy,h,open?0x86735a:0x6f513a,1.03-.26*abs(side),l,side);
          if(i&&j)stream.quad(p-6,p-5,p,p-1);
        }
      }
    }
    stream.flush();
  }
  let previous='';
  return function update(g,w={}){
    const mm=/雪/.test(w.type||'')?0:(w.mm||0);
    const wet=Math.round(24*clamp(max((g.pond||0)/75,Math.sqrt(mm/38))))/24;
    const snow=Math.round(8*clamp((g.snow||0)/44))/8;
    const mode=g.channel||'natural';
    const current=mode+'/'+wet+'/'+snow;
    if(current!==previous){
      route(mode,wet);
      clay.roughness=.95-.31*wet;
      previous=current;
    }
    for(const f of fields){
      const amount=Math.round(clamp((g.banks?.[f.key]||0)*.01)*100);
      const stamp=amount+'/'+wet+'/'+snow;
      if(f.stamp===stamp)continue;
      formBank(f,amount*.01,wet,snow);
      runoff(f,amount*.01,wet);
      f.stamp=stamp;
    }
  };
}
