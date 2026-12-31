  function d2(p,q){return Math.hypot(p.x-q.x,p.y-q.y)}
  function clear(a,b){
    const n=Math.ceil(d2(a,b)*16)
    for(let i=1;i<=n;i++)if(!ok(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n))return false
    return true
  }
  function pathTo(end){
    if(clear(g,end))return [end]
    // Local visibility shortcuts over a half-metre grid, also for paths between districts.
    const step=inside()?.22:.49,dist=d2(g,end)
    if(dist>165)return []
    const start={x:g.x,y:g.y,i:0,j:0,cost:0,score:0},open=[start],seen=new Map([[0,0]])
    for(let count=0;open.length&&count<6200;count++){
      let best=0;for(let i=1;i<open.length;i++)if(open[i].score<open[best].score)best=i
      const p=open[best];open[best]=open[open.length-1];open.pop()
      if(d2(p,end)<1.35&&clear(p,end)){
        const full=[end]
        for(let q=p;q.prev;q=q.prev)full.push(q)
        const path=[];let last=g
        while(full.length){
          let i=0;while(i<full.length-1&&!clear(last,full[i]))i++
          last=full[i];path.push(last);full.length=i
        }
        return path
      }
      for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
        if(!dx&&!dy)continue
        const i=p.i+dx,j=p.j+dy,key=i*65536+j,cost=p.cost+step*Math.hypot(dx,dy)
        if(cost>dist+46||(seen.get(key)??Infinity)<=cost+.001)continue
        const q={i,j,x:g.x+i*step,y:g.y+j*step,cost,prev:p}
        if(!clear(p,q))continue
        q.score=cost+1.14*d2(q,end);seen.set(key,cost);open.push(q)
      }
    }
    return []
  }
  function cancel(){route=[];autoDest=null;if(!chatting)focus=null}
  function follow(t,doAction=true){
    if(job||mode!=='play'||jumpBusy())return
    if(!ok(t.x,t.y)){toast('这里有障碍，试试点旁边的空地');return}
    route=pathTo(t);if(!route.length){toast('这里不好走，试试从旁边绕过去');return}
    autoDest=doAction?t:null
    if(!inside()&&camStyle!==1)setCam(1)
    if(t.npc)focus=t.npc.id
    sync()
  }
