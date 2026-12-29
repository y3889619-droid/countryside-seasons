// Foreground contact shading. One depth resolve and one full-screen draw in
// detail mode, with a direct path for the other quality levels and mobile.
const renderValley=(()=>{
  const T=THREE,bufferSize=new T.Vector2()
  let pass=null
  function make(w,h){
    const target=new T.WebGLRenderTarget(w,h,{
      samples:Math.min(2,renderer.capabilities.maxSamples||0),
      depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType),depthBuffer:true,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,
      colorSpace:T.SRGBColorSpace
    })
    const display=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
    const uniforms={frameMap:{value:target.texture},depthMap:{value:target.depthTexture},pixelStep:{value:new T.Vector2()},lens:{value:new T.Vector4()},effect:{value:1}}
    const mat=new T.ShaderMaterial({
      uniforms,depthTest:false,depthWrite:false,transparent:false,toneMapped:false,
      vertexShader:`varying vec2 tc;
      void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`uniform sampler2D frameMap,depthMap;
      uniform vec2 pixelStep;
      uniform vec4 lens;
      uniform float effect;
      varying vec2 tc;
      float depthZ(vec2 p){
        float d=texture2D(depthMap,p).x;
        return lens.x/(1.-d*lens.y);
      }
      vec3 positionAt(vec2 p){
        return vec3((2.*p-1.)*lens.zw,-1.)*depthZ(p);
      }
      void main(){
        vec3 rgb=texture2D(frameMap,tc).rgb;
        vec3 centre=positionAt(tc);
        float z=-centre.z;
        vec3 cr=dFdx(centre),cu=dFdy(centre);
        if(z<95.&&z>.1){
          vec3 N=normalize(cross(cr,cu)+vec3(.0000001));
          float depthEdge=max(abs(cr.z),abs(cu.z));
          float ao=0.;
          float radius=clamp(.12+.028*z,.16,1.43);
          float span=clamp(radius/(2.*z*lens.w*pixelStep.y),3.,45.);
          // Golden-angle disk taps in view space. Reject disocclusions.
          float bias=max(.0034,z*.00082);
          vec2 dir=vec2(.893,.450);
          for(int i=0;i<12;i++){
            float r=(float(i)+.62)/12.;
            vec2 p=clamp(tc+dir*pixelStep*(1.6+r*r*span),vec2(.0002),vec2(.9998));
            vec3 delta=positionAt(p)-centre;
            float l2=dot(delta,delta)+.000001;
            float projected=max(0.,(dot(delta,N)-bias)*inversesqrt(l2)-.072);
            ao+=projected*(1.-smoothstep(.05,1.,l2/(radius*radius)));
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          }
          float fade=(1.-smoothstep(54.,95.,z))*(1.-smoothstep(.034,.16,depthEdge/z));
          float shade=1.-min(.52,ao*.14)*fade*effect;
          rgb*=vec3(shade,shade,.012+.988*shade);
          // Retain a short shoulder on sunlit lime and concrete.
          vec3 shoulder=rgb*(1.026-.052*rgb);
          float lum=dot(shoulder,vec3(.213,.715,.072));
          rgb=mix(rgb,mix(vec3(lum),shoulder,.971),fade*effect);
        }
        // Local contrast in the foreground; limit amplification at silhouettes.
        if(z<155.){
          vec3 soft=texture2D(frameMap,tc+vec2(pixelStep.x,0.)).rgb
            +texture2D(frameMap,tc-vec2(pixelStep.x,0.)).rgb
            +texture2D(frameMap,tc+vec2(0.,pixelStep.y)).rgb
            +texture2D(frameMap,tc-vec2(0.,pixelStep.y)).rgb;
          vec3 diff=texture2D(frameMap,tc).rgb-.25*soft;
          float fade=1.-smoothstep(35.,155.,z);
          rgb+=effect*fade*clamp(.335*diff,-.109*rgb,.022+.065*rgb);
        }
        // Smooth roll-off for highlights and a small cool lift in deep shade.
        vec3 c=max(rgb,vec3(0.));
        vec3 graded=c*(.83+1.46*c)/(.952+1.43*c)+vec3(.0024,.0031,.0049);
        float gray=dot(graded,vec3(.239,.667,.094));
        rgb=mix(rgb,mix(vec3(gray),graded,.961),effect);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
    })
    const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat)
    mesh.frustumCulled=false
    display.add(mesh)
    return {display,ortho,target,uniforms}
  }
  const desktop=!matchMedia('(pointer:coarse)').matches&&!stableBuffer
  return ()=>{
    const range=Math.hypot(camera.position.x,camera.position.z)
    if(range>=300||mode!=='play'||outing||testSky||inside()||renderTier>0||!desktop){
      renderer.render(scene,camera);return
    }
    renderer.getDrawingBufferSize(bufferSize)
    const {x:w,y:h}=bufferSize
    pass??=make(w,h)
    const {display,ortho,target,uniforms}=pass
    if(target.width!==w||target.height!==h)target.setSize(w,h)
    uniforms.pixelStep.value.set(1/w,1/h)
    uniforms.effect.value=1-T.MathUtils.smoothstep(range,265,300)
    const pm=camera.projectionMatrix.elements
    uniforms.lens.value.set(camera.near,1-camera.near/camera.far,1/pm[0],1/pm[5])
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(display,ortho)
  }
})()
