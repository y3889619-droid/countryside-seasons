// The clock counts solar days continuously, beginning with the first spring term.
// The local Chinese calendar keeps alternating month lengths and leap months.
const valleyLunar=(()=>{
  let dayCache=new Map(),calendar
  try{
    const df=new Intl.DateTimeFormat('zh-CN-u-ca-chinese',{month:'long',day:'numeric',timeZone:'Asia/Shanghai'})
    if(df.resolvedOptions().calendar==='chinese')calendar=df
  }catch{}
  const digits='〇一二三四五六七八九十'
  const dateText=d=>d===30?'三十':d===20?'二十':(d<=10?'初':d<20?'十':'廿')+digits[(d-1)%10+1]
  function getDay(d){
    if(dayCache.has(d))return dayCache.get(d)
    let month='',date,len
    if(calendar)try{
      const parts=k=>calendar.formatToParts(Date.UTC(2025,1,4+k,4))
      const number=arr=>{
        const label=arr.find(v=>v.type==='day')?.value
        const day=Number(label)
        if(Number.isInteger(day)&&day>=1&&day<=30)return day
        for(let i=1;i<=30;i++)if(label===dateText(i))return i
        return 0
      }
      const today=parts(d)
      date=number(today)
      if(date){
        month=today.find(v=>v.type==='month')?.value||''
        len=number(parts(d+30-date))===30?30:29
      }
    }catch{date=0;month=''}
    if(!date){
      const since=d+6,n=Math.floor((since+.5)/29.53059)
      date=since-Math.round(n*29.53059)+1
      len=Math.round((n+1)*29.53059)-Math.round(n*29.53059)
    }
    const data={month,date,len,text:month+dateText(date)}
    if(dayCache.size>500)dayCache.clear()
    dayCache.set(d,data)
    return data
  }
  return (day,hour=12,term=5,previewPhase)=>{
    const lunar=getDay(day)
    const p=previewPhase??((lunar.date-1+(hour-12)/24)/lunar.len+1)%1
    const r=Math.PI/180,theta=2*Math.PI*p
    const dec=(21.8*Math.cos((term-9)*Math.PI/12+theta)+4.7*Math.sin(day*.231+.8))*r
    const lat=36*r,a=(hour-13)*15*r-theta,m=Math.cos(a)*Math.cos(dec)
    const dir=[-Math.cos(dec)*Math.sin(a),Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*m,Math.sin(lat)*m-Math.cos(lat)*Math.sin(dec)]
    const phase=p<.035||p>.965?'新月':p<.211?'蛾眉月':p<.28?'上弦月':p<.46?'盈凸月':p<.538?'满月':p<.71?'亏凸月':p<.79?'下弦月':'残月'
    const half=Math.acos(-Math.tan(lat)*Math.tan(dec))*12/Math.PI
    const mid=13+24*p,clock=h=>{const q=Math.round((h+24)*60)%1440;return String(Math.floor(q/60)).padStart(2,'0')+':'+String(q%60).padStart(2,'0')}
    return {...lunar,p,phase,dir,illum:.5-.5*Math.cos(theta),rise:clock(mid-half),set:clock(mid+half)}
  }
})()
