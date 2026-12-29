  // A room lasts only for this play session. Never send a save, player name or game passphrase.
  const villageRoom=(()=>{
    const box=document.createElement('dialog')
    box.id='together'
    box.setAttribute('aria-labelledby','visitTitle')
    box.innerHTML=`<div class="visitTitle"><div><small>WILLOWBANK　/　CO-OP</small><h2 id="visitTitle">好友同游</h2></div><button id="visitClose" aria-label="返回游戏">×</button></div>
      <p id="visitNotice" role="status" aria-live="polite">邀请一位朋友，在同一个村里碰面。</p>
      <div id="visitStart">
        <button id="makeRoom" class="sunBtn">创建双人房间</button>
        <form id="visitJoin"><input id="visitCode" type="text" placeholder="粘贴好友的房间码" aria-label="房间码" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="32"><button class="sunBtn">加入</button></form>
        <p class="visitInfo">可用手机流量或不同的 Wi-Fi。联机通过 PeerJS 配对，直连时对方可能看到你的网络地址。只和信任的朋友分享房间码。</p>
      </div>
      <section id="visitLive" hidden>
        <div id="visitInvite"><output id="visitToken"></output><button id="visitCopy">复制房间码</button></div>
        <div id="visitPair" hidden>
          <div id="visitWhere"></div>
          <div id="visitTask"></div>
          <div class="visitBtns"><button id="visitWave" class="sunBtn">打招呼</button><button id="visitMeet">叫他来帮忙</button></div>
        </div>
        <div class="visitBtns"><button id="visitBack">回村里</button><button id="visitLeave">退出房间</button></div>
      </section>
      <div class="visitFoot">双人一起收完 6 株玉米或土豆，每人至少 1 株。田块、物资和时间各自存档。</div>`
    document.body.appendChild(box)
    const ui=id=>box.querySelector('#visit'+id)
    let peer=null,link=null,host=false,code='',stage='idle',timer,deadline,lastSeen=0
    let mine=0,theirs=0,done=false,lastCall=0,lastHeard=0
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    const tell=s=>{ui('Notice').textContent=s}
    const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>alphabet[b%32]).join('')
    const updatePair=()=>{
      if(stage!=='paired')return
      const text=villageFriend.locate()
      if(ui('Where').textContent!==text)ui('Where').textContent=text
      const total=mine+theirs
      const complete=total>=6&&mine>0&&theirs>0
      if(complete&&!done){done=true;toast('双人秋收完成！合力收了 '+total+' 株',4)}
      ui('Task').textContent=(done?'秋收完成':'合力秋收 '+Math.min(6,total)+' / 6')+'　我 '+mine+' 株 · 好友 '+theirs+' 株'
    }
    function view(state,text){
      stage=state
      ui('Start').hidden=stage!=='idle'
      ui('Live').hidden=stage==='idle'
      ui('Pair').hidden=stage!=='paired'
      ui('Invite').hidden=stage!=='waiting'
      ui('Token').textContent=stage==='waiting'?code.match(/.{4}/g).join('-'):''
      ui('Copy').textContent='复制房间码'
      tell(text)
      updatePair()
    }
    function stop(reason='已退出，单人进度保留。',alert=false){
      clearInterval(timer);clearTimeout(deadline)
      const old=peer,wire=link
      peer=link=null;code='';mine=theirs=lastHeard=lastCall=0;done=false
      villageFriend.clear()
      view('idle',reason)
      if(alert&&!box.open)toast(reason,4)
      try{wire?.close()}catch{}
      try{old?.destroy()}catch{}
    }
    function send(kind='move'){
      if(!link?.open||link.bufferSize>4)return
      try{
        link.send(JSON.stringify({v:1,k:kind,pos:villageFriend.sample(),count:mine}))
      }catch{stop('联机已断开，可重新建房。',true)}
    }
    function pulse(){
      if(stage!=='paired')return
      if(Date.now()-lastSeen>35000)return stop('好友连接超时，请重新建房。',true)
      send()
      if(box.open)updatePair()
    }
    function hear(data){
      if(typeof data!=='string'||data.length>1300)return
      let p
      try{p=JSON.parse(data)}catch{return}
      if(p?.v!==1||!['move','wave','help'].includes(p.k)||!Number.isSafeInteger(p.count)||p.count<theirs||p.count>99999)return
      if(!villageFriend.receive(p.pos))return
      lastSeen=Date.now()
      if(p.count!==theirs){
        theirs=p.count
        if(!done&&mine+theirs<6)toast('好友收获了 1 株 · 合力 '+(mine+theirs)+' / 6')
        updatePair()
      }
      if(p.k!=='move'&&Date.now()-lastHeard>1400){
        lastHeard=Date.now()
        villageFriend.wave()
        const msg=p.k==='help'?'好友喊你帮忙 · '+villageFriend.locate():'好友向你打招呼！'
        tell(msg);toast(msg,4)
      }
    }
    function connect(wire){
      if(link||!peer||wire.metadata?.game!=='village-211'){wire.close();return}
      link=wire
      const fail=()=>{if(wire===link)stop('好友已离开或连接中断，请重新建房。',true)}
      clearTimeout(deadline)
      deadline=setTimeout(()=>{if(wire===link)stop('暂时连不上好友，请换个网络或重新建房。',true)},30000)
      wire.on('close',fail);wire.on('error',fail)
      wire.on('data',data=>{if(wire===link&&stage==='paired')hear(data)})
      wire.on('open',()=>{
        if(wire!==link)return
        clearTimeout(deadline)
        lastSeen=Date.now()
        view('paired','已在同一个村里 · 2 / 2')
        toast('好友进村了！在菜单里查看好友位置。',4)
        timer=setInterval(pulse,150)
        send()
      })
    }
    function begin(create){
      if(stage!=='idle')return
      if(!navigator.onLine)return tell('当前离线，联网后再试。单人可以照常游玩。')
      if(!window.RTCPeerConnection||!window.Peer||!window.crypto?.getRandomValues)return tell('此浏览器不支持联机，请用新版 Safari、Edge 或 Chrome。')
      host=create
      const c=host?newCode():ui('Code').value.toUpperCase().replace(/[\s-]/g,'')
      if(c.length!==12||[...c].some(ch=>!alphabet.includes(ch)))return tell('房间码有 12 位，请复制朋友发来的完整房间码。')
      code=c
      view('starting',host?'正在创建房间…':'正在寻找好友…')
      const id='sc211-'+c
      try{
        const session=new window.Peer(host?id:'guest-'+newCode()+newCode(),{secure:true,debug:0})
        peer=session
        const fail=msg=>{if(session===peer)stop(msg,true)}
        deadline=setTimeout(()=>fail('配对服务暂时无法连接，请稍后重试。'),20000)
        session.on('open',()=>{
          if(session!==peer||stage!=='starting')return
          clearTimeout(deadline)
          if(host)view('waiting','把房间码发给朋友，等他加入。你可以先回村里。')
          else {
            const wire=session.connect(id,{reliable:true,serialization:'json',metadata:{game:'village-211'}})
            if(!wire)return fail('暂时无法加入，请让朋友重新建房。')
            connect(wire)
          }
        })
        session.on('connection',wire=>{
          if(session!==peer||!host||stage!=='waiting'||link||!/^guest-[A-Z2-9]{24}$/.test(wire.peer)){wire.on('open',()=>wire.close());return}
          connect(wire)
        })
        session.on('error',e=>{
          if(stage==='paired'&&link?.open)return
          const msg={'peer-unavailable':'没找到房间，请核对房间码，确认房主还在游戏里。','unavailable-id':'房间码已占用，请重新创建。','webrtc':'当前网络无法建立连接，请换个网络重试。'}
          fail(msg[e.type]||'配对服务暂时无法连接，请检查网络后重试。')
        })
        session.on('disconnected',()=>{if(stage!=='paired')fail('配对服务断开，请重新建房。')})
      }catch{stop('当前浏览器无法联机，请换新版浏览器重试。')}
    }
    ui('Join').onsubmit=e=>{e.preventDefault();begin(false)}
    $('#makeRoom').onclick=()=>begin(true)
    ui('Copy').onclick=async()=>{
      try{await navigator.clipboard.writeText(ui('Token').textContent);ui('Copy').textContent='已复制'}
      catch{const range=document.createRange();range.selectNodeContents(ui('Token'));const sel=getSelection();sel.removeAllRanges();sel.addRange(range);tell('请长按或按 Ctrl+C 复制选中的房间码。')}
    }
    function call(kind){
      if(stage!=='paired'||Date.now()-lastCall<1600)return
      lastCall=Date.now();send(kind);box.close()
      toast(kind==='wave'?'已向好友打招呼':'已邀请好友过来帮忙')
    }
    ui('Wave').onclick=()=>call('wave')
    ui('Meet').onclick=()=>call('help')
    ui('Leave').onclick=()=>stop()
    ui('Back').onclick=ui('Close').onclick=()=>box.close()
    box.onclose=()=>{if(!box.open&&!document.querySelector('dialog[open]')){paused=false;release();last=0;forceFrame=true}}
    window.addEventListener('pagehide',()=>{if(peer)stop()})
    window.addEventListener('offline',()=>{if(peer)stop('网络已断开，继续单人游玩。',true)})
    return {
      label:()=>stage==='paired'?'好友 · 2/2':stage==='waiting'?'等待好友':'好友同游',
      open(){release();drag=null;paused=true;updatePair();box.showModal()},
      pick(){if(stage==='paired'){mine++;updatePair();send()}}
    }
  })()

