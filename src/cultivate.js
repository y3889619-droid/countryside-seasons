  const varieties={
    corn:['早熟甜玉米','黄粒籽玉米','丰产糯玉米'],
    potato:['早熟黄心薯','白皮马铃薯','丰产红皮薯'],
    wheat:['早熟春麦','普通春麦','丰产春麦'],
    buckwheat:['早熟甜荞','本地苦荞','丰产荞麦']
  }
  const seedTitle=(crop,f)=>varieties[crop]?.[f?.strain]||cropLex[crop]
  const cropFactor=f=>f?.strain===0?.91:f?.strain===2?1.16:1
  function fieldAtFeet(){
    const n=neighborsAt(g.x,g.y,2.28).sort(byDistance)[0]
    if(n?.source==='home')return n
    const observed=fieldEdges.observe(g.x,g.y,cal,2.48)
    if(observed?.demo&&(!n||observed.distance<=d2(n,g)+.1))return {...observed,source:'plot'}
    return n
  }
  function isSpent(key){
    const marks=fieldWork.patches[key]?.marks
    return !!marks&&Object.keys(marks).length===patches.get(key)?.nodes.length&&Object.values(marks).every(v=>v===fullMask(patches.get(key)))
  }
  const emptyForSowing=(crop,source)=>{
    if(source==='home')return !g.fields[crop]
    if(source!=='plot')return false
    const q=meadowCropStage(crop,currentPlotStages[crop]||cal)
    return q.index===0||q.index===7||isSpent(source+'-'+crop)
  }
  function pickSeed(n){
    const {crop,source}=n
    const text=['生长快约一成，产量略低','正常成熟，产量均衡','生长期长一成，产量上限提高 16%']
    const key=source+'-'+crop
    if(!emptyForSowing(crop,source)||bagFor(key))return toast('先将收成扎口放在地头')
    if(Object.values(fieldWork.patches[key]?.marks||{}).some(m=>m!==fullMask(n)))return toast('这块地里还有没拾完的收成')
    showDepot('选种播种',cropLex[crop]+'田 · '+termName(),'<div class="seedChoices">'+varieties[crop].map((v,i)=>'<button data-extra="seedpick-'+source+'-'+crop+'-'+i+'"><span>'+v+'</span><small>'+text[i]+'</small></button>').join('')+'</div>')
  }
  function plantAtFeet(source,crop,strain){
    const n=fieldAtFeet()
    closeDepot()
    if(!n||n.crop!==crop||n.source!==source||!emptyForSowing(crop,source)||!varieties[crop][strain]||job)return
    const title=varieties[crop][strain]
    begin({id:'sow-'+crop,type:'harvest',label:'播种 · '+title,dir:d2(g,n)>.1?Math.atan2(n.x-g.x,g.y-n.y):g.yaw,resolved(){
      const key=source+'-'+crop
      delete fieldWork.patches[key]
      markOutdoors()
      if(source==='home'){
        F.run('sow-'+crop,'home')
        if(g.fields[crop])g.fields[crop].strain=strain
      }else{
        g.plots[crop]={index:0,day:g.day,phase:'sow',strain};appliedDay=-1;syncPlots()
      }
      F.write('播下'+title);toast('已播种 · '+title)
    }})
  }
  function fieldCare(id,n){
    const op=F.ops('home').find(o=>o.id===id)
    if(!op||job)return
    begin({...op,type:'harvest',dir:Math.atan2(n.x-g.x,g.y-n.y),resolved(){toast(F.run(id,'home'))}})
  }
  function cultivationActions(){
    const n=fieldAtFeet()
    if(!n)return []
    const {crop:k,source}=n,key=source+'-'+k,list=[]
    const add=(id,label,run)=>list.push({id:id+'-'+key,label,run})
    const homeField=source==='home',plot=source==='plot'
    const f=homeField?g.fields[k]:plot?g.plots[k]:null
    const q=patchStage(n),short=seedTitle(k,f)
    const open=bagFor(key)
    if(open?.weight)add('seal','扎口 · '+open.weight+' 斤',()=>tieBag(key))
    const focus=isRowCrop(k)&&closestRow(k,source,2.32)
    if(focus&&readyAt(focus)){
      const msg=pickedMask(focus)>=0?'捡起装袋':k==='corn'?'掰玉米':'挖土豆'
      add('pull',msg,()=>workHere(k,source,focus))
    }else if(!isRowCrop(k)&&q.harvest&&plot)add('reap',k==='wheat'?'割麦子':'收荞麦',()=>startHand(k,'plot'))
    else if(!open&&emptyForSowing(k,source))add('seed','播种 · 选种子',()=>pickSeed(n))
    if(homeField&&f&&!F.ready(f)){
      const care=(cmd,label)=>add(cmd,label,()=>fieldCare(cmd+'-'+k,n))
      if(!f.weed&&g.day-f.day>=6)care('weed','田间除草')
      if(f.water>64)care('drain','排积水')
      if(!f.fert)care('fert','施肥')
      if(f.water<55)care('water','补水')
    }
    const canInspect=homeField?!!f:plot||q.index>0&&q.index<7
    if(canInspect)add('see',short+' · '+(isSpent(key)?'留茬':q.stage),()=>{
      if(plot){if(isSpent(key))return toast('已经收完，可以重新选种');return plotAction('inspect')}
      const state=homeField?'墒情 '+Math.round(f.water)+'%　'+(f.fert?'已施肥':'未施肥')+'　预计 '+F.yieldOf(k,f)+' 斤':q.tip
      toast(short+' · '+q.stage+'　'+state,3.2)
    })
    return list
  }

