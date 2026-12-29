// One static, ground-relative height buffer for the roofs, walls and
// shade structures of the core settlement. It supplements the moving
// 42-m shadow frustum so houses outside it still projectedShade shadows at sundown.
function localRoofAtlas(T,scene,ground){
  const n=1536,k=n/624,c=n/2-.5
  const roofY=new Float32Array(n*n).fill(-2000), rgba=new Uint8Array(n*n*2)
  const {floor,ceil,min,max,abs}=Math,pt=new T.Vector3()
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||!/^((House(Brick|Stores|Kitchen|Carport|GrainRack))|WestFamily|SideWall|FrontWall|Settlement ham0|Stock shelters|Sheaves|Steel braces|砖畦)/.test(o.name))return
    const g=o.geometry,p=g.attributes.position,ix=g.index?.array
    if(!p)return
    const v=new Float32Array(3*p.count)
    for(let j=0;j<p.count;j++){
      pt.fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld)
      v[3*j]=pt.x*k+c;v[3*j+1]=pt.z*k+c;v[3*j+2]=pt.y
    }
    for(let j=0,end=ix?ix.length:p.count;j<end;j+=3){
      const a=ix?3*ix[j]:j*3,b=ix?3*ix[j+1]:a+3,d=ix?3*ix[j+2]:a+6
      const x=v[a],y=v[a+1],z=v[a+2],bx=v[b]-x,by=v[b+1]-y,dx=v[d]-x,dy=v[d+1]-y
      const det=bx*dy-by*dx
      if(abs(det)<.012)continue
      const x0=max(0,ceil(min(x,v[b],v[d]))),x1=min(n-1,floor(max(x,v[b],v[d]))),
            y0=max(0,ceil(min(y,v[b+1],v[d+1]))),y1=min(n-1,floor(max(y,v[b+1],v[d+1])))
      for(let s=y0;s<=y1;s++)for(let u=x0;u<=x1;u++){
        const alpha=((u-x)*dy-(s-y)*dx)/det,beta=((s-y)*bx-(u-x)*by)/det
        if(alpha<-.012||beta<-.012||alpha+beta>1.012)continue
        const i=s*n+u
        roofY[i]=max(roofY[i],z+(v[b+2]-z)*alpha+(v[d+2]-z)*beta)
      }
    }
  })
  const exclude=new Float32Array(n*n)
  for(let j=0;j<roofY.length;j++){
    if(roofY[j]<-1000)continue
    const h=roofY[j]-ground((j%n-c)/k,(c-floor(j/n))/k)
    if(h<=.35)continue
    rgba[2*j]=min(255,h*32)
    const occ=min(1,h*.51)
    for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
      const i=j+y*n+x
      exclude[i]+=occ/(1+x*x+y*y)
    }
  }
  for(let j=0;j<exclude.length;j++)rgba[2*j+1]=min(255,exclude[j]*22)
  const map=new T.DataTexture(rgba,n,n,T.RGFormat)
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
const localShadowGLSL=`
  if((xjPaved||xjLand)&&areaWeight>.01){
    vec2 homeUV=xz/624.+.5;
    vec2 occ=texture(xjBlock,homeUV).rg;
    float extra=smoothstep(15.,26.,distance(xjTarget,xz));
    float projectedShade=0.;
    float gateGain=1.-smoothstep(.035,.66,xjAir.x);
    if(extra>.02 && xjBeam.y>.025){
      vec2 walk=clamp(xjBeam.xz/max(.21,xjBeam.y),vec2(-4.),vec2(4.))/624.;
      if(xjEconomy>.5){
        float casterY=textureLod(xjBlock,homeUV+walk*2.12,1.).r*7.97;
        projectedShade=smoothstep(.49,3.1,casterY);
      }else for(int j=0;j<6;j++){
        float h=.58+.76*float(j);
        float hMax=textureLod(xjBlock,homeUV+h*walk,clamp(.13+log2(max(.1,xjRange*.009)),.14,1.38)).r*7.97;
        projectedShade=max(projectedShade,smoothstep(h-.32,h+.34,hMax));
      }
      projectedShade=projectedShade*extra*gateGain;
    }
    float bough=texture(crownShade,homeUV).r*extra*gateGain;
    bough*=.57*xjSeason.x+.67*xjSeason.y+.42*xjSeason.z+.12*xjSeason.w;
    float ambient=.37*occ.g;
    float block=max(.51*projectedShade,bough);
    vec3 shade=mix(vec3(1.),vec3(.27,.36,.50),block*1.18);
    pigment*=mix(vec3(1.),shade*(1.-ambient),areaWeight);
  }
`
