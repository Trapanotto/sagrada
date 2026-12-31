in vec3 world,color;
in float range;
out vec4 outColor;
uniform vec2 daylight;
uniform float presence,reach;
uniform vec3 eye;
void main(){
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  vec2 tile=world.xz*vec2(.6,1.);
  vec2 edge=abs(fract(tile+.5)-.5)/max(fwidth(tile),vec2(.001));
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  if(noise>=presence*(1.-smoothstep(reach*.72,reach,range)))discard;
  float sun=daylight.x, dusk=daylight.y;
  vec3 light=normalize(vec3(-sun*1.6,1.1-.88*dusk,.58));
  float y=world.y,x=world.x,z=world.z;
  float inside=(1.-smoothstep(21.,24.,abs(x)))*(1.-smoothstep(30.,47.,y))*step(z,0.)*step(-90.,z);
  float key=max(dot(n,light),0.);
  float sky=.65+.17*n.y+.09*n.z+.06*n.x;
  vec3 c=color*(sky+key*.42)*mix(vec3(1.06,1.02,.98),vec3(1.,.73,.61),dusk);
  if(eye.y<0.){
    c=color*(.62+.31*max(dot(n,normalize(vec3(-.3,.8,-.4))),0.))*vec3(1.12,.93,.81);
    c+=color*.28*max(0.,1.-range*.13);
  }else{
    c*=1.-.14*inside;
    // Warm contact shading at the foot of piers and walls.
    c*=1.-vec3(.16,.18,.2)*(1.-abs(n.y))*(1.-smoothstep(.0,.85,y));
    if(inside>0.){
      float path=22.5+x*clamp(sun*8.,-1.,1.);
      float pane=mod(-z+path*(.42-.78*abs(sun)),7.5)-3.75;
      float source=y+path*(1.45-1.18*abs(sun));
      float beam=(1.-smoothstep(.35,.51,abs(fract(pane+.5)-.5)))*smoothstep(2.,4.,source)
        *(1.-smoothstep(18.,24.,source+1.3*abs(pane)));
      vec3 glass=.53+.46*cos(1.25*floor(pane+.5)+vec3(.0,2.,4.)+sun*2.);
      // Transverse lead bars soften as the projected light travels farther.
      float bar=abs(fract(source*.66+.5)-.5);
      beam*=mix(.54,1.,smoothstep(.0,.055+.007*path,bar))+.22*smoothstep(6.,24.,path);
      c+=glass*beam*(.26+.26*abs(sun))*inside;
      if(color.b>color.r*1.8 || (color.r>.96&&color.g<.48)){
        c=mix(color,glass,.46)*(.87+.23*cos(2.*y+floor(z)));
      }
    }
    if(abs(y)<.08 && n.y>.5){
      c*=.88+.12*smoothstep(.0,.85,min(edge.x,edge.y));
      if(x>30.)c*=mix(vec3(.66,.72,.82),vec3(1.),smoothstep(31.,33.,x+abs(z+60.)*.2-8.*max(0.,sun)));
    }
    c=mix(c,vec3(.9,.83,.74),smoothstep(35.,178.,range)*.54);
  }
  outColor=vec4(c+(noise-.5)*.012,1.);
}
