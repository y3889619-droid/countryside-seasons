  // Mobile memory: read each embedded view directly from the original GLB. Parsing
  // a separate copy of the entire BIN chunk would temporarily retain another 44 MB.
  async function loadScene(){
    bootPhase='场景解压'
    const data=await unpack()
    const parser=new GLTFLoader()
    bootPhase='读取模型'
    if(!phoneGraphics)return (await parser.parseAsync(data,'')).scene
    const header=new DataView(data)
    const jsonLength=header.getUint32(12,true),binStart=jsonLength+28
    if(header.getUint32(0,true)!==0x46546c67||header.getUint32(8,true)!==data.byteLength||
        binStart>data.byteLength||header.getUint32(binStart-4,true)!==0x004e4942)
      throw Error('Incomplete embedded scene')
    const manifest=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,jsonLength)))
    if(manifest.buffers.length!==1||manifest.buffers[0].uri||manifest.buffers[0].byteLength>data.byteLength-binStart)
      throw Error('Incomplete embedded scene')
    parser.register(()=>({
      name:'LocalBufferViews',
      loadBufferView(index){
        const view=manifest.bufferViews[index],offset=binStart+(view.byteOffset||0),end=offset+view.byteLength
        if(view.buffer!==0||offset<binStart||end>data.byteLength)throw Error('Incomplete embedded scene')
        return Promise.resolve(data.slice(offset,end))
      }
    }))
    return (await parser.parseAsync(manifest,'')).scene
  }
  const world=await loadScene()
  bootPhase='人物骨骼'
