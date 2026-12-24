import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
export const GRADE = /* glsl */`
  float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
  vec3 grade(vec3 c,float ex){c=aces(c*ex);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.82);c=mix(c*vec3(.93,1.01,1.05),c*vec3(1.04,1.,.94),smoothstep(.0,.55,l));return pow(c,vec3(1./2.2));}`;
// Oclusão de ambiente em espaço de tela a partir da profundidade (o GTAOPass saiu do three r188).
class AOPass extends ShaderPass {
  constructor(cam) {
    super({ uniforms: { tDiffuse: { value: null }, tD: { value: null }, P: { value: cam.projectionMatrix }, I: { value: cam.projectionMatrixInverse }, asp: { value: 1 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse,tD;uniform mat4 P,I;uniform float asp;varying vec2 vUv;
      vec3 vp(vec2 u){vec4 q=I*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.);return q.xyz/q.w;}
      void main(){vec4 c=texture2D(tDiffuse,vUv);vec3 p=vp(vUv);float ao=0.;if(-p.z>.7&&-p.z<25.){vec3 n=normalize(cross(dFdx(p),dFdy(p)));float R=.42,r=min(.5*R*P[1][1]/-p.z,.22),j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
        for(int i=0;i<14;i++){float f=(float(i)+j)/14.,a=(float(i)+j)*2.4;vec3 d=vp(vUv+vec2(cos(a)/asp,sin(a))*r*sqrt(f))-p;float l=length(d);ao+=max(0.,dot(n,d)/(l+1e-4)-.12)*smoothstep(R*1.6,R*.3,l);}ao/=14.;}
        gl_FragColor=vec4(c.rgb*pow(clamp(1.-ao*1.9,0.,1.),1.4),1.);}` });
  }
  render(r, w, rd, ...a) { this.uniforms.tD.value = rd.depthTexture; super.render(r, w, rd, ...a); }
}
export class Post {
  constructor(renderer, scene, camera, high) {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.c = new EffectComposer(renderer, new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: high ? 4 : 0 }));
    this.c.addPass(new RenderPass(scene, camera));
    if (high) { for (const t of [this.c.renderTarget1, this.c.renderTarget2]) t.depthTexture = new THREE.DepthTexture(s.x, s.y); this.ao = new AOPass(camera); this.ao.uniforms.P.value = camera.projectionMatrix; this.ao.uniforms.I.value = camera.projectionMatrixInverse; this.c.addPass(this.ao); }
    if (high) this.c.addPass(new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), .16, .6, 1.1));
    this.f = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, asp: { value: 1 }, evf: { value: 0 }, noise: { value: 0 }, hurt: { value: 0 }, white: { value: 0 }, black: { value: 0 }, ex: { value: 1.5 }, sig: { value: 0 }, burst: { value: 0 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform float t,asp,evf,noise,hurt,white,black,ex,sig,burst;varying vec2 vUv;${GRADE}
      void main(){vec2 u=vUv,d=u-.5;float r=dot(d*vec2(asp,1.),d*vec2(asp,1.));
        float ln=floor(u.y*220.);float g=step(1.-noise*.16,hash(vec2(ln,floor(t*18.))));u.x+=g*(hash(vec2(ln,t))-.5)*.05*noise;
        float tr=0.; if(sig>0.){ // fita estragada: só na tela inicial e na pausa
          float b=floor(u.y*240.),q=floor(t*11.),bk=floor(u.y*13.); u.x+=(hash(vec2(b,floor(t*24.)))-.5)*.003*sig;
          tr=smoothstep(.07,0.,abs(u.y-1.15+fract(t*.09)*1.3))*sig; u.x+=tr*(hash(vec2(b,floor(t*30.)))-.3)*.07;
          u.x+=burst*step(.5,hash(vec2(bk,q)))*(hash(vec2(bk,q+7.))-.5)*.34; u.y=fract(u.y+burst*step(.6,hash(vec2(q,3.)))*.17); d=u-.5; }
        float ca=noise*.002+hurt*.003+sig*.006+burst*.03;vec3 c=vec3(texture2D(tDiffuse,u+d*ca).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-d*ca).b);
        c=grade(c,ex*(1.+evf*.35+sig*.9));float l=dot(c,vec3(.33));float n=hash(gl_FragCoord.xy+fract(t)*917.)-.5;c+=n*mix(.016,.006,l)*(1.+evf*1.6+noise*4.);
        c*=1.-smoothstep(.12,1.05,r)*(.62+hurt*.3);c=mix(c,vec3(l*.7+.12*r,l*.12,l*.1),hurt*smoothstep(.02,.6,r));
        if(sig>0.){float m=dot(c,vec3(.4,.45,.15));c=mix(c,vec3(.70,.86,.70)*pow(m,.85)*1.15,sig*.82);float s=hash(floor(gl_FragCoord.xy/2.)+floor(t*24.)*17.);
          c=mix(c,vec3(s*.62),sig*.10+tr*.42+burst*.24);c*=1.-sig*.2*(.5+.5*sin(vUv.y*1400.));}
        c=mix(c,vec3(.95,.97,1.),white);c*=1.-black;gl_FragColor=vec4(c,1.);}` });
    this.c.addPass(this.f); this.u = this.f.uniforms;
  }
  size(w, h, pr) { this.c.setPixelRatio(pr); this.c.setSize(w, h); this.u.asp.value = w / h; if (this.ao) this.ao.uniforms.asp.value = w / h; }
  dispose() { this.c.renderTarget1.dispose(); this.c.renderTarget2.dispose(); this.c.dispose(); }
  render() { this.c.render(); }
}
