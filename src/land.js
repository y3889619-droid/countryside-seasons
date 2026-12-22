// Horizontal coordinates are Blender metres: +x east, +y north, height up.
// Static scenery only. The moving trike, villagers and pets belong to the game.
function createLand(world,terrainHeight,transit,places,valley) {
  const {abs,min,max,floor,hypot,sin,cos,atan2,PI}=Math;
  const limit=valley?.region?.limit||3126, home=places.find(p=>p.id==='home');
  const stations=places.filter(p=>p.id!=='home');
  const solids=new Map(), floors=new Map(), approaches=[];
  // Split static colliders and floor triangles into separate maps so that
  // checking a tyre against a tree never visits the terrain mesh.
  const key=(i,j)=>i*16384+j;
  function put(map,cell,a,b,c,d,obj){
    for(let i=floor(a/cell);i<=floor(b/cell);i++){
      for(let j=floor(c/cell);j<=floor(d/cell);j++){
        const k=key(i,j);
        let row=map.get(k);
        if(!row){row=[];map.set(k,row);}
        row.push(obj);
      }
    }
  }
  function solid(x,y,halfX,halfY,angle=0,radius=0){
    const u=cos(angle),v=sin(angle),w=abs(u)*halfX+abs(v)*halfY+radius,
      d=abs(v)*halfX+abs(u)*halfY+radius;
    put(solids,6,x-w,x+w,y-d,y+d,{x,y,u,v,halfX,halfY,radius});
  }
  const box=(a,b,c,d)=>solid((a+b)*.5,(c+d)*.5,(b-a)*.5,(d-c)*.5);
  const pole=(x,y,r)=>solid(x,y,0,0,0,r);
  function overlaps(x,y,r){
    for(let i=floor((x-r)/6);i<=floor((x+r)/6);i++){
      for(let j=floor((y-r)/6);j<=floor((y+r)/6);j++){
        const cell=solids.get(key(i,j));
        if(!cell)continue;
        for(const s of cell){
          const dx=x-s.x,dy=y-s.y;
          const a=max(0,abs(dx*s.u+dy*s.v)-s.halfX);
          const b=max(0,abs(dy*s.u-dx*s.v)-s.halfY);
          if(a*a+b*b<=(r+s.radius)**2)return true;
        }
      }
    }
    return false;
  }

  // The old map blocked its parked trike and both entire maize beds.
  // Plants, unlike the masonry and the feed trough, can be walked through.
  for(const rect of home.blocks){
    const [l,r,b,t]=rect;
    if(l< -6.12&&r> -6.12&&b< -1.49&&t> -1.49)continue;
    if(t< -7&&l>2)continue;
    box(l,r,b,t);
  }
  // Bench and wash stand below the windows.
  box(-6.08,-3.33,2.33,2.66);
  for(const site of stations){
    const {x,y,z,id,bounds:[l,r,b,t]}=site;
    const s=y>transit.road(x)?1:-1, edge=s>0?b:t, half=(r-l)*.5;
    const approach={site,s,edge,half,stairs:[]};
    approaches.push(approach);
    if(id==='market'){
      // Model each counter and stack separately so the stall keeper and
      // shoppers can also use the passage behind the counters.
      for(const side of [-1,1]){
        const cx=x+side*2.62;
        box(cx-2.21,cx+2.21,y+.44,y+1.39);
        box(cx-2.13,cx+2.17,y+2.43,y+3.41);
        for(const dx of [-2.29,2.29])for(const dy of [.25,3.52])pole(cx+dx,y+dy,.118);
      }
    }else for(const block of site.blocks)box(...block);
    for(const side of [-1,1]){
      // Actual marker posts flanking each drive. Cars can still turn in
      // either direction across the shoulder of the through road.
      const px=x+side*1.876;
      const rise=(transit.road(px+.3)-transit.road(px-.3))/.6;
      const start=transit.road(px)+s*2.11*hypot(1,rise);
      for(const u of [.44,.93])pole(px,start+(edge-start)*u,.086);
      if(id==='lookout'){
        const cx=x+side*2.88;
        const drop=max(.32,z-terrainHeight(cx,edge-1.15*s));
        const n=Math.ceil(drop/.169), length=n*.305;
        approach.stairs.push({cx,drop,n,length});
        for(const dx of [-.586,.586])solid(cx+dx,edge-length*s/2,.046,length/2);
        solid(x+side*4.33,y,.078,3.53);
        solid(x+side*3.93,y-3.53*s,.424,.078);
      }
    }
    if(id==='lookout')solid(x,y+3.52*s,4.37,.078);
  }

  // Project the actual low-poly farm rows and branch roads onto XY. Store
  // their affine interpolation once. No frame-time ray casting or world scan.
  function triangle(ax,ay,az,bx,by,bz,cx,cy,cz,det){
    const u=(cy-ay)/det,v=(ax-cx)/det,w=(ay-by)/det,h=(bx-ax)/det;
    put(floors,1,min(ax,bx,cx),max(ax,bx,cx),min(ay,by,cy),max(ay,by,cy),
      {ax,ay,az,u,v,w,h,bz:bz-az,cz:cz-az});
  }
  const yards=new Map();
  function readFloor(geo,homes){
    const p=geo.attributes.position,index=geo.index?.array,n=index?index.length:p.count;
    for(let k=0;k<n;k+=3){
      const a=index?index[k]:k,b=index?index[k+1]:k+1,c=index?index[k+2]:k+2;
      const ax=p.getX(a),ay=-p.getZ(a),az=p.getY(a);
      const bx=p.getX(b),by=-p.getZ(b),bz=p.getY(b);
      const cx=p.getX(c),cy=-p.getZ(c),cz=p.getY(c);
      const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if(abs(det)<1e-7)continue;
      if(homes){
        // neighbor.py: three overlapping rectangular slabs per closed
        // courtyard. Each top comprises two triangles, each over 44 m².
        if(det>88&&az===bz&&az===cz){
          const w=hypot(bx-ax,by-ay),d=hypot(cx-bx,cy-by);
          if(w>10&&d>8&&w<15&&d<13&&abs((bx-ax)*(cx-bx)+(by-ay)*(cy-by))<.01){
            const x=(ax+cx)/2,y=(ay+cy)/2,tag=Math.round(x*100)+','+Math.round(y*100);
            const current=yards.get(tag);
            if(!current||az>current.z)yards.set(tag,{x,y,z:az,w,d,a:atan2(by-ay,bx-ax)});
          }
          continue;
        }
        // The narrow lanes leading up to the gates have a 2.498 m cross
        // section. Their top surfaces can be metres above the original DEM.
        if(abs(det)<1||abs(det)>6)continue;
        if(abs(hypot(bx-ax,by-ay)-2.498)>.0003&&abs(hypot(cx-bx,cy-by)-2.498)>.0003&&
           abs(hypot(ax-cx,ay-cy)-2.498)>.0003)continue;
      }
      triangle(ax,ay,az,bx,by,bz,cx,cy,cz,det);
    }
  }
  world.traverse(o=>{
    const geo=o.geometry,name=o.name||'';
    if(!geo?.attributes?.position||name.startsWith('Grove'))return;
    const p=geo.attributes.position;
    if(name.startsWith('村宅'))readFloor(geo,true);
    else if(name==='LoessPotato'||name==='LoessMaize')readFloor(geo,false);
    else if(name==='沟间疏林'&&p.count%120===0){
      // Five-sided trunk and three crowns. Transit has already moved the
      // clump at the lookout clear of the road, so read its current vertices.
      for(let i=0;i<p.count;i+=120)pole(p.getX(i)-.128,-p.getZ(i),.132);
    }else if(name.startsWith('公路两旁')){
      // Six-sided trunks have duplicated rim vertices and a tall, narrow
      // second ring. Ignore the short branches and the surrounding shrubs.
      for(let i=0;i+35<p.count;i++){
        if(p.getY(i+18)-p.getY(i)<2.72||p.getX(i)!==p.getX(i+1)||p.getX(i)!==p.getX(i+2))continue;
        const x=(p.getX(i)+p.getX(i+9))*.5,y=-(p.getZ(i)+p.getZ(i+9))*.5;
        if(abs(p.getY(i)+.23-terrainHeight(x,y))>.08)continue;
        pole(x,y,hypot(p.getX(i)-x,-p.getZ(i)-y)+.016);
        i+=35;
      }
    }else if(name.includes('防风白杨')||name.includes('苹果树')){
      pole(o.position.x,-o.position.z,name.includes('苹果树') ? .211 : .148);
    }
  });
  for(const pad of yards.values()){
    solid(pad.x,pad.y,pad.w*.5+.112,pad.d*.5+.112,pad.a);
    pad.u=cos(pad.a);pad.v=sin(pad.a);
  }
  function ground(x,y){
    let z=transit.surface(x,y);
    if(x< -275||x>225||y< -154||y>75)return z;
    // The unfenced apron under the farm is slightly above the DEM.
    if(x>=-20&&x<=23&&y>=-15&&y<=18)z=max(-.009,z);
    const cell=floors.get(key(floor(x),floor(y)));
    if(cell)for(const q of cell){
      const dx=x-q.ax,dy=y-q.ay;
      const s=q.u*dx+q.v*dy,t=q.w*dx+q.h*dy;
      if(s>=-1e-6&&t>=-1e-6&&s+t<=1.000001)z=max(z,q.az+s*q.bz+t*q.cz);
    }
    if(abs(x)>24||y>25)for(const pad of yards.values()){
      const dx=x-pad.x,dy=y-pad.y;
      if(abs(dx)>10||abs(dy)>10)continue;
      if(abs(dx*pad.u+dy*pad.v)<=pad.w*.5+.11&&abs(dy*pad.u-dx*pad.v)<=pad.d*.5+.11)
        z=max(z,pad.z);
    }
    for(const p of approaches){
      if(!p.stairs.length||abs(x-p.site.x)>4)continue;
      const t=(p.edge-y)*p.s;
      for(const stair of p.stairs){
        if(t<0||t>stair.length||abs(stair.cx-x)>.645)continue;
        const step=min(stair.n-1,floor(t/.305));
        z=max(z,p.site.z-stair.drop*(step+.45)/stair.n+.001);
      }
    }
    return z;
  }
  function area(x,y){
    if((x>=-10.72&&x<=15.62&&y>=-6.32&&y<=10.72)||
       (x>=-12.14&&x<=14.3&&y>=-13.55&&y< -6.32))return 'home';
    for(const {site,s,edge} of approaches){
      const [l,r,b,t]=site.bounds;
      if((x>=l&&x<=r&&y>=b&&y<=t)||
         (abs(x-site.x)<=1.97&&(edge-y)*s>=0&&(edge-y)*s<=2.42))return site.id;
    }
    return 'wild';
  }
  function free(x,y,r=.22){
    if(valley&&!valley.walkable(x,y))return false
    if(!(r>=0&&abs(x)+r<=limit&&abs(y)+r<=limit)||overlaps(x,y,r))return false;
    // Check actual retaining-wall drops, not rectangular level boundaries.
    // A low uphill edge is walkable, as are the driveway and side stairs.
    for(const {site,s,edge,half,stairs} of approaches){
      const dx=abs(x-site.x);
      if(dx>half+r)continue;
      const [l,h,b,t]=site.bounds;
      if(y<b-r||y>t+r)continue;
      const front=abs(edge-y)<=r;
      if(front&&(dx<1.97-r||stairs.some(v=>abs(x-v.cx)<.586-r)))continue;
      if(front||dx>half-r||abs((s>0?t:b)-y)<=r){
        const ex=max(l,min(h,x)),ey=max(b,min(t,y));
        if(site.z-terrainHeight(ex,ey)>.37)return false;
      }
    }
    return true;
  }
  // Chassis dimensions and axle offsets follow the GLB. Overlapping circles
  // cover the rear cargo bed and running boards, tapering to the single nose.
  const probes=[[-1.22,.4,.27],[-1.22,-.4,.27],[-1.22,0,.27],
                [-.8,.34,.34],[-.8,-.34,.34],[-.29,.34,.34],[-.29,-.34,.34],
                [.18,.29,.32],[.18,-.29,.32],[.65,.18,.29],[.65,-.18,.29],
                [1.02,.2,.26],[1.02,-.2,.26],[1.315,0,.182]];
  function canDrive(x,y,yaw){
    const fx=sin(yaw),fy=-cos(yaw);
    if(valley&&!valley.drivable(x,y))return false
    if(!free(x,y,.4))return false;
    for(const [a,b,r] of probes)if(!free(x+a*fx-b*fy,y+a*fy+b*fx,r))return false;
    // The DEM is ungraded underneath the tarmac, especially on the eastern
    // switchback. Do not turn a road's cross slope into an invisible barrier.
    if((valley?.lane(x,y)?.edge??50)<-.52)
      return true;
    // Reject a wheel hanging off a tall embankment while keeping ordinary
    // hill grades traversable. Check the actual contact patch, not site IDs.
    const front=ground(x+1.178*fx,y+1.178*fy);
    const rx=x-.805*fx,ry=y-.805*fy;
    const left=ground(rx+.523*fy,ry-.523*fx),right=ground(rx-.523*fy,ry+.523*fx);
    return abs(left-right)<.70&&abs(front-(left+right)*.5)<1.55;
  }
  return {ground,free,canDrive,limit,area,yards:[...yards.values()]};
}
