import * as T from "three";

// Use the existing instanced facade geometry for illuminated windows.
// The pattern is stable across frames and varies by facade and window bay.
export function lighting(scene, renderer, mesh, sun, ambient, W, D, world, el) {
  const night = { value: 0 },
    day = { value: 1 },
    dusk = { value: 0 },
    direction = { value: new T.Vector3() };
  const shader = mesh.material;
  shader.onBeforeCompile = (s) => {
    s.uniforms.uNight = night;
    s.vertexShader =
      "varying vec3 building; varying vec3 localPane;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n building=instanceMatrix[3].xyz; localPane=position;",
      );
    s.fragmentShader =
      "uniform float uNight; varying vec3 building; varying vec3 localPane;\n" +
      s.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
    #include <emissivemap_fragment>
    if(vColor.r<.028 && vColor.b>.082 && vColor.g>.049 && vColor.g<.074){
      vec3 pane=floor(vec3(building.x*13.,building.y*19.,building.z*23.)+floor((localPane+.5)*vec3(3.,0.,3.)));
      float noise=fract(sin(dot(pane,vec3(17.4,32.64,25.97)))*43758.5);
      totalEmissiveRadiance+=uNight*(noise>.38?mix(vec3(1.,.49,.124),vec3(1.,.85,.51),noise)*.92:vec3(.012,.043,.09));
    }`,
      );
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(480, 40, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { night, day, dusk, direction },
      vertexShader: `varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;uniform vec3 direction;uniform float night,day,dusk;
    void main(){
      vec3 v=normalize(ray);
      float h=pow(clamp(v.y,0.,1.),.51);
      vec3 sky=mix(vec3(.81,.905,.98),vec3(.085,.397,.866),h);
      sky=mix(sky,mix(vec3(.98,.293,.082),vec3(.141,.126,.367),h),dusk);
      sky=mix(sky,mix(vec3(.038,.068,.156),vec3(.002,.006,.026),h),night);
      vec3 cell=floor(v*335.);
      float star=fract(sin(dot(cell,vec3(17.3,29.4,47.7)))*17129.);
      sky+=night*smoothstep(.997,1.,star)*smoothstep(.04,.42,v.y);
      float d=dot(v,direction);
      sky+=vec3(1.,.75,.35)*(pow(max(0.,d),38.)*.44+smoothstep(.9989,.9991,d)*3.)*day;
      sky+=vec3(.67,.78,.96)*(smoothstep(.9991,.9992,-d)+.18*pow(max(0.,-d),60.))*night;
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  scene.add(sky);
  const fog = new T.FogExp2(0xc7e3ef, 0.025);
  const max = Math.max(W, D);
  if (max <= 65) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    sun.castShadow = mesh.castShadow = mesh.receiveShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const span = max * 0.76 + 3;
    Object.assign(sun.shadow.camera, {
      left: -span,
      right: span,
      top: span,
      bottom: -span,
      near: 1,
      far: 240,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.032;
    sun.shadow.bias = -0.00017;
  }
  let last = -99,
    prevColor = "";
  const warm = new T.Color(0xff9b5f),
    white = new T.Color(0xfff6e5),
    moon = new T.Color(0x87abff);
  const top = new T.Color(0xf4f6f6),
    bottom = new T.Color(0x142238),
    evening = new T.Color(0xf8d7bf);
  const air = new T.Color(0xbcdcf5),
    haze = new T.Color(0xfbba92),
    dark = new T.Color(0x162540);
  return (walk, camera) => {
    const hour = world.hour,
      a = ((hour - 6) * Math.PI) / 12,
      alt = Math.sin(a);
    const d = T.MathUtils.smoothstep(alt, -0.16, 0.22);
    const twilight = 1 - T.MathUtils.smoothstep(Math.abs(alt), 0, 0.42);
    day.value = d;
    night.value = 1 - T.MathUtils.smoothstep(alt, -0.22, 0.08);
    dusk.value = twilight;
    direction.value.set(Math.cos(a), alt, -0.48).normalize();
    sky.visible = walk;
    if (walk) sky.position.copy(camera.position);
    scene.fog = walk ? fog : null;
    fog.color.copy(air).lerp(haze, twilight).lerp(dark, night.value);
    ambient.intensity = 0.82 + 1.03 * d;
    ambient.color.copy(moon).lerp(white, d);
    sun.color.copy(white).lerp(warm, twilight).lerp(moon, night.value);
    sun.intensity = 0.62 + 1.57 * d;
    sun.position.copy(direction.value).multiplyScalar(100 * (alt < 0 ? -1 : 1));
    sun.position.y = Math.max(23, sun.position.y);
    if (Math.abs(last - hour) > 0.15) {
      renderer.shadowMap.needsUpdate = true;
      last = hour;
    }
    const bg = top
      .clone()
      .lerp(evening, twilight)
      .lerp(bottom, night.value)
      .getStyle();
    if (bg !== prevColor) {
      el.style.background =
        "radial-gradient(#7591a637 .85px, transparent 1px) 0 0 / 19px 19px " +
        bg;
      prevColor = bg;
    }
    return night.value;
  };
}
