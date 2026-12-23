in vec2 st;
layout(location=0) out vec4 result;
layout(location=1) out vec2 motion;
uniform vec3 eye,toSun;
uniform float clock;
uniform sampler2D atmosphere;
uniform mat4 invVP;
// Paint a chart of all directions for the image lighting instead of the view.
uniform bool chart;
const vec3 horizon=vec3(.659,.728,.819);

      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      float cloud(vec2 p) {
        float v=0.,a=.5;
        for(int i=0;i<6;i++){
          v+=a*noise(p);
          p=mat2(1.7,1.18,-1.18,1.7)*p;
          a*=.5;
        }
        return v;
      }
      void main(){
        motion=vec2(1.e-6);
        vec4 farPoint=invVP*vec4(st*2.-1.,.84,1.);
        vec3 d=normalize(farPoint.xyz/farPoint.w-eye);
        if(chart){
          float a=(st.x-.5)*6.2831853,b=(st.y-.5)*3.14159265;
          d=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));
        }
        float h=max(d.y,0.);
        float late=1.-smoothstep(.09,.57,toSun.y);
        float dist=length(d-toSun);
        vec3 warm=mix(vec3(1.,.93,.79),vec3(1.,.59,.25),late);
        vec3 blue=mix(vec3(.16,.31,.52),vec3(.032,.092,.226),sqrt(h));
        vec3 color=mix(horizon,blue,1.-exp(-h*6.3));
        color+=vec3(.48,.18,.037)*late*exp(-h*6.)*smoothstep(.0,.08,h);
        if(h>.0){
          vec2 p=d.xz/(h+.065)*vec2(2.31,2.9)+clock*vec2(.0061,.0027);
          float vapor=.75*cloud(p+vec2(-1.9,.81))+.25*cloud(p*3.4);
          float coverage=smoothstep(.51,.74,vapor)*smoothstep(.02,.19,h);
          color=mix(color,mix(vec3(.44,.49,.53),warm*.89,smoothstep(.5,.74,vapor)),.59*coverage);
        }
        if(d.y>0.){
            vec2 skyUV=vec2(fract(atan(d.z,d.x)*.159155+.773+clock*.00002),asin(h)*.31831+.5);
            vec3 cirrus=textureLod(atmosphere,skyUV,0.).rgb;
            cirrus=cirrus/(1.+dot(cirrus,vec3(.19,.32,.082)));
            color=mix(color,cirrus*vec3(.561,.728,.84),.47*smoothstep(.02,.24,h));
        }else if(chart){
            // From the square the lower half is sunlit paving and façades.
            vec3 sun=mix(vec3(1.,.869,.672),vec3(1.,.514,.19),late)*(1.65+.83*toSun.y);
            color=vec3(.27,.248,.217)*(sun*max(toSun.y,0.)*.62+vec3(.36,.43,.54));
            color=mix(horizon*.62,color,smoothstep(0.,.16,-d.y));
        }else{
            float lengthToSea=max(0.,eye.y+12.)/max(.0001,-d.y);
            vec2 sea=eye.xz+lengthToSea*d.xz;
            float wind=noise(sea*vec2(.019,.051)+clock*.031)*.59+noise(sea*vec2(.008,.017))*.41;
            vec3 water=mix(vec3(.024,.116,.168),vec3(.103,.246,.273),wind);
            if(lengthToSea<450.){
              float ripples=noise(sea*vec2(.59,3.67)+wind+clock*vec2(.21,.83))+.45*noise(sea*vec2(2.38,11.)+clock*vec2(-.6,1.9));
              float weight=1.-smoothstep(26.,390.,lengthToSea);
              water=mix(water,vec3(.042,.299,.323),weight*.67);
              water*=1.+weight*.52*(ripples-.68);
              water+=vec3(.48,.71,.75)*weight*smoothstep(.93,1.31,ripples);
            }
            float line=pow(max(0.,dot(normalize(toSun.xz),normalize(d.xz))),22.);
            water+=warm*line*pow(wind,3.)*.71;
            color=mix(water,horizon,1.-exp(-lengthToSea*.000143));
        }
        float glow=.23*exp(-dist*2.7)+1.35*exp(-dist*15.)+(chart?0.:22.*(1.-smoothstep(.004,.006,dist)));
        result=vec4(color+warm*glow,1.);

}
