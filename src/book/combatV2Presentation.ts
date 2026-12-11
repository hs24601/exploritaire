import * as THREE from 'three';
/** World-space additive sparks and shock rings; a selective two-pass grade preserves combatants' color. */
export function createCombatV2Presentation(scene:THREE.Scene){
 const group=new THREE.Group();group.name='Combat v2 impact effects';scene.add(group);
 const count=96,positions=new Float32Array(count*3),velocities=new Float32Array(count*3),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 const material=new THREE.PointsMaterial({color:0xffd290,size:.11,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
 const sparks=new THREE.Points(geometry,material);sparks.frustumCulled=false;group.add(sparks);
 const ringMaterial=new THREE.MeshBasicMaterial({color:0xffce85,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending});
 const ring=new THREE.Mesh(new THREE.RingGeometry(.92,1,64),ringMaterial);ring.rotation.x=-Math.PI/2;group.add(ring);
 const slashMaterial=new THREE.MeshBasicMaterial({color:0xffe3af,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending});
 const slash=new THREE.Mesh(new THREE.TorusGeometry(.8,.035,5,40,Math.PI*1.45),slashMaterial);group.add(slash);
 let age=10,power=1;
 function burst(point:THREE.Vector3,strength:number,haste=false){age=0;power=Math.min(3,1+strength*.1);sparks.position.copy(point);ring.position.copy(point);ring.position.y-=.6;slash.position.copy(point);slash.rotation.set(.3,0,-.7);material.color.set(haste?0x85e9ff:0xffca79);ringMaterial.color.copy(material.color);slashMaterial.color.copy(material.color);
  for(let i=0;i<count;i++){positions[i*3]=positions[i*3+1]=positions[i*3+2]=0;const angle=i*2.39996,speed=(.7+(i%9)*.19)*power;velocities[i*3]=Math.cos(angle)*speed;velocities[i*3+1]=.5+(i%7)*.24;velocities[i*3+2]=Math.sin(angle)*speed;}
 }
 function update(dt:number,reduced:boolean){age+=dt;group.visible=!reduced&&age<.65;if(!group.visible)return;for(let i=0;i<count;i++){positions[i*3]+=velocities[i*3]*dt;positions[i*3+1]+=velocities[i*3+1]*dt;positions[i*3+2]+=velocities[i*3+2]*dt;velocities[i*3+1]-=dt*5;}geometry.attributes.position.needsUpdate=true;material.opacity=Math.max(0,1-age/.65);ringMaterial.opacity=Math.max(0,.7-age);ring.scale.setScalar((.25+age*5)*power);slashMaterial.opacity=Math.max(0,1-age/.35);slash.scale.setScalar(power*(.6+age*2));slash.rotation.z-=dt*4;}
 const color=new THREE.WebGLRenderTarget(1,1),mask=new THREE.WebGLRenderTarget(1,1);
 const passScene=new THREE.Scene(),passCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 const grade=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{image:{value:color.texture},mask:{value:mask.texture},amount:{value:0}},vertexShader:'varying vec2 uvp;void main(){uvp=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 uvp;uniform sampler2D image;uniform sampler2D mask;uniform float amount;void main(){vec4 c=texture2D(image,uvp);float protected=texture2D(mask,uvp).a;float l=dot(c.rgb,vec3(.299,.587,.114));vec3 sepia=vec3(l*1.08,l*.96,l*.76);gl_FragColor=vec4(mix(c.rgb,sepia,amount*(1.-protected)),c.a);\n#include <colorspace_fragment>\n}'});
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),grade);passScene.add(quad);
 const size=new THREE.Vector2(),clear=new THREE.Color();
 function render(renderer:THREE.WebGLRenderer,camera:THREE.Camera,amount:number,protectedRoots:THREE.Object3D[]){if(amount<=.001)return;
  renderer.getDrawingBufferSize(size);const ratio=Math.min(1,1600/Math.max(size.x,size.y)),w=Math.max(1,Math.round(size.x*ratio)),h=Math.max(1,Math.round(size.y*ratio));if(color.width!==w||color.height!==h){color.setSize(w,h);mask.setSize(w,h);}
  const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();renderer.getClearColor(clear);const background=scene.background,auto=renderer.autoClear;
  const hidden:THREE.Object3D[]=[];const protectedObject=(object:THREE.Object3D)=>{for(let n:THREE.Object3D|null=object;n;n=n.parent)if(protectedRoots.includes(n)||n===group)return true;return false;};
  try{renderer.autoClear=true;renderer.setRenderTarget(color);renderer.clear();renderer.render(scene,camera);
   scene.traverse(object=>{if((object instanceof THREE.Mesh||object instanceof THREE.Points||object instanceof THREE.Line)&&object.visible&&!protectedObject(object)){hidden.push(object);object.visible=false;}});
   scene.background=null;renderer.setClearColor(0,0);renderer.setRenderTarget(mask);renderer.clear();renderer.render(scene,camera);
   for(const object of hidden)object.visible=true;hidden.length=0;scene.background=background;grade.uniforms.amount.value=amount;renderer.setRenderTarget(target);renderer.setClearColor(clear,alpha);renderer.render(passScene,passCamera);
  }finally{for(const object of hidden)object.visible=true;scene.background=background;renderer.setRenderTarget(target);renderer.setClearColor(clear,alpha);renderer.autoClear=auto;}
 }
 return {group,burst,update,render,dispose(){group.removeFromParent();geometry.dispose();material.dispose();ring.geometry.dispose();ringMaterial.dispose();slash.geometry.dispose();slashMaterial.dispose();color.dispose();mask.dispose();quad.geometry.dispose();grade.dispose();}};
}
