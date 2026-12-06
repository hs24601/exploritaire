import * as THREE from 'three';

/** Boundless Woods spell sky, shared by camera-driven scene transitions. */
export function createCinematicSky() {
const cosmos=new THREE.Scene(),quadCamera=new THREE.Camera();
 const skyMaterial=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{alpha:{value:0},clock:{value:0},rise:{value:0},aspect:{value:1},dropPoint:{value:new THREE.Vector2(.5,.5)},dropAge:{value:10},preview:{value:0}},vertexShader:'varying vec2 uvv;void main(){uvv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
 varying vec2 uvv;uniform float alpha,clock,rise,aspect,dropAge,preview;uniform vec2 dropPoint;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 void main(){vec2 p=(uvv-.5)*vec2(aspect,1.);p.y+=rise*.2;
 vec2 delta=(uvv-dropPoint)*vec2(aspect,1.);float distance=length(delta);
 float wave=sin((distance-dropAge*.65)*65.)*exp(-pow((distance-dropAge*.65)*12.,2.))*exp(-dropAge*1.5);
 p+=delta/max(.001,distance)*wave*.014;
 float mist=exp(-pow((p.x*.45+p.y-.1)*3.,2.));vec3 col=vec3(.009,.015,.043)+vec3(.035,.026,.075)*mist;
 for(int i=0;i<2;i++){float layer=float(i)+1.;vec2 q=p*(185./layer),cell=floor(q),f=fract(q);float h=hash(cell+layer*17.);vec2 c=vec2(hash(cell+7.),hash(cell+11.));float d=length(f-c);float s=smoothstep(.055,.005,d)*step(.965,h);col+=s*vec3(.65,.76,1.)*(.75+.25*sin(clock*.8+h*70.)+preview*(.5+.5*sin(clock*2.5+h*90.))+abs(wave)*5.);}
 gl_FragColor=vec4(col,alpha);}`});
 cosmos.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),skyMaterial));
 return { cosmos, quadCamera, skyMaterial, dispose() { skyMaterial.dispose(); (cosmos.children[0] as THREE.Mesh).geometry.dispose(); } };
}
