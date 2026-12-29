  // A day at the family cattle shed. The farm already records both actions,
  // consumes hay and awards manure. Only the completed days belong here.
  const daywork=(()=>{
    const seasons=['春','夏','秋','冬']
    const memories=['春风吹过棚门，牛低头嚼着草。','水槽添满了，牛凑过来喝水。','草料堆得蓬松，牛慢慢嚼着。','棚里有了草和水，牛挤在一处。']
    const care=()=>Number(g.yardFeed===g.day)+Number(g.yardWater===g.day)
    const count=record=>Number.isSafeInteger(record?.days)&&record.days>0?record.days:0
    const seasonAt=day=>seasons.indexOf(F.c.calendar(day).season)
    const marks=record=>seasons.filter((_,i)=>record?.seasons&(1<<i))
    let previous=care(),previousDay=g.day,pending=''

    function advice(){
      if(care()===2)return ''
      if(g.yardFeed===g.day)return '草已添，去下坡中棚西侧加水'
      if(g.yardWater===g.day)return '水已满，去下坡中棚东侧添草'
      const weather=F.weather()
      if(weather.high>=25)return '今天热，去下坡中棚先给牛加水'
      if(weather.low<=0)return '夜里冷，去下坡中棚先给牛添草'
      return '去下坡中棚，给自家牛添草、加水'
    }

    // Farm actions update the care date before spending game time. A final
    // action just before midnight can therefore finish yesterday's pair.
    function newEntry(){
      const day=g.yardFeed,old=g.cattleCare
      if(day!==g.yardWater||day<0||day<= (old?.last??-1))return
      if(day!==g.day&&day!==g.day-1)return
      return {last:day,days:count(old)+1,seasons:(old?.seasons|0)|(1<<seasonAt(day))}
    }

    function tick(){
      const step=care()
      if(previousDay!==g.day){previousDay=g.day;previous=0;pending=''}
      if(step!==previous){
        previous=step
        pending=step===1?advice():''
      }
      const entry=newEntry()
      if(entry){
        const season=seasonAt(entry.last),before=marks(g.cattleCare).length,after=marks(entry).length
        g.cattleCare=entry
        const title=after===4&&before===3?'牛棚四季集齐了':after>before?'牛棚小记 · '+seasons[season]:'牛棚小记 · 累计照料 '+entry.days+' 天'
        pending=title+'　'+memories[season]
        F.write(pending,entry.last)
        save()
      }
      // Let the original action message (including the manure reward) finish.
      if(locationId!=='midpen'){pending='';return}
      if(pending&&elapsed>=toastUntil&&activeWorld()){
        toast(pending,3.6)
        pending=''
      }
    }

    function summary(){
      const n=care(),record=newEntry()||g.cattleCare,collected=marks(record)
      const progress=collected.length?collected.join('')+' · '+collected.length+'/4 季':'四季留念'
      const heading='牛棚小记　'+(n===2?'今日已照料':n+'/2')+'　·　'+progress
      const detail=n===2?memories[seasonAt(g.day)]+' 累计 '+count(record)+' 天。':advice()
      const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
      return '<div class="festivalIntro"><strong>'+escape(heading)+'</strong><br>'+escape(detail)+'</div>'
    }
    return {tick,advice,summary}
  })()
