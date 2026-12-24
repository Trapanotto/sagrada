in vec2 st;
out vec4 result;
uniform vec3 eye,toSun;
uniform float clock;
uniform vec2 hours;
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
        vec4 farPoint=invVP*vec4(st*2.-1.,.84,1.);
        vec3 d=normalize(farPoint.xyz/farPoint.w-eye);
        if(chart){
          float a=(st.x-.5)*6.2831853,b=(st.y-.5)*3.14159265;
          d=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b));
        }
        float h=max(d.y,0.);
        float late=1.-smoothstep(.09,.57,toSun.y);
        float dist=length(d-toSun);
        float night=hours.x,moon=step(.5,night);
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
            // The photograph holds a sun of its own. Clouds from beside it cover it,
            // or a second star would stand opposite the real one.
            vec2 ghost=(skyUV-vec2(.596,.728))*vec2(1.23,1.);
            float veil=1.-smoothstep(.035,.075,length(ghost));
            if(veil>0.)cirrus=mix(cirrus,textureLod(atmosphere,vec2(fract(skyUV.x+.17),skyUV.y),0.).rgb,veil);
            cirrus=cirrus/(1.+dot(cirrus,vec3(.19,.32,.082)));
            color=mix(color,cirrus*vec3(.561,.728,.84),.47*smoothstep(.02,.24,h));
        }else if(chart){
            // From the square the lower half is sunlit paving and façades.
            vec3 sun=mix(vec3(1.,.869,.672),vec3(1.,.514,.19),late)*(1.65+.83*toSun.y);
            color=vec3(.27,.248,.217)*(sun*max(toSun.y,0.)*.62*hours.y+vec3(.36,.43,.54));
            color=mix(horizon*.62,color,smoothstep(0.,.16,-d.y));
            // After dark the light comes from the lanterns below.
            color=mix(color,vec3(.05,.03,.014),night);
        }else{
            float lengthToSea=max(0.,eye.y+12.)/max(.0001,-d.y);
            vec2 sea=eye.xz+lengthToSea*d.xz;
            // Waves finer than a pixel no longer tilt the surface, they widen its glitter.
            vec2 px=dFdx(sea),py=dFdy(sea);
            float breezy=.55+.75*noise(sea*vec2(.0041,.0083)+clock*.011);
            vec2 slope=vec2(0.);
            float rough=.0009;
            vec2 bend=vec2(noise(sea*.043),noise(sea.yx*.037+7.))*5.;
            float k=.21,heading=1.18;
            for(int i=0;i<9;i++){
              vec2 way=vec2(cos(heading),sin(heading));
              float steep=.052*breezy*(i<2?.62:1.);
              float seen=1.-smoothstep(.7,2.6,k*(abs(dot(px,way))+abs(dot(py,way))));
              // Crests are short and crooked: each band is torn along its own length.
              vec2 local=vec2(dot(sea,way),dot(sea,vec2(-way.y,way.x)))*k;
              float tear=noise(local*vec2(.19,.34)+float(i)*3.7);
              float phase=local.x+7.5*tear+.2*dot(bend,way)-sqrt(9.8*k)*clock+float(i)*2.4;
              float gust=.15+1.7*noise(local*vec2(.13,.23)-float(i)*5.1);
              slope+=way*cos(phase)*steep*gust*seen;
              rough+=.5*steep*steep*(1.-seen*seen);
              k*=1.79;
              heading+=(i%2==0?1.:-1.)*(.42+.21*float(i));
            }
            vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
            float facing=max(dot(n,-d),.02);
            // Rough water seen at a low angle shows the waves turned to the viewer.
            float fresnel=.02+.98*pow(1.-facing,5.)/(1.+34.*sqrt(rough));
            vec3 r=reflect(d,n);
            float lift=clamp(abs(r.y)+.9*sqrt(rough),0.,1.);
            vec3 mirrored=mix(horizon,vec3(.115,.235,.43),1.-exp(-lift*4.6));
            mirrored+=vec3(.48,.18,.037)*late*exp(-lift*6.);
            vec3 body=mix(vec3(.006,.036,.056),vec3(.011,.058,.072),noise(sea*vec2(.008,.017)));
            body*=.45+.75*smoothstep(0.,.6,toSun.y);
            // Light shines through the crests that lean towards the viewer.
            body*=1.+2.2*max(0.,dot(slope,normalize(d.xz)));
            vec3 water=mix(body,mirrored,fresnel);
            vec3 halfway=normalize(toSun-d);
            float nh=max(dot(n,halfway),.05),spread=rough+.0035;
            float tan2=(1.-nh*nh)/(nh*nh);
            float glint=exp(-tan2/spread)/(12.6*spread*nh*nh*nh*nh);
            float mirror=.02+.98*pow(1.-max(dot(halfway,toSun),0.),5.);
            water*=mix(vec3(1.),vec3(.03,.045,.075),night);
            water+=mix(warm*hours.y,vec3(.75,.88,1.)*.06*hours.y/.035,moon)*min(glint*mirror*2.2*smoothstep(0.,.05,toSun.y)/max(facing,.12),6.);
            // Torn foam only on the steepest crests, more of it in gusts.
            color=mix(water,mix(horizon,vec3(.062,.047,.044),night),1.-exp(-lengthToSea*.000143));
        }
        if(d.y>0.&&night>0.){
            // First the light goes, last of all in the west. Then the lamps of the
            // city colour the haze from below, and only bright stars get through.
            float dusk=smoothstep(0.,.3,night)*(1.-smoothstep(.45,1.,night));
            float west=.5-.5*normalize(d.xz+vec2(.0001)).x;
            float cover=smoothstep(.25,.8,dot(color,vec3(.4,.4,.2)));
            vec3 dark=mix(vec3(.034,.027,.028),vec3(.0045,.0085,.024),1.-exp(-h*8.));
            dark+=vec3(.03,.021,.017)*cover*(1.-.6*h);
            dark+=dusk*(vec3(.02,.05,.13)+vec3(.62,.23,.06)*exp(-h*10.)*west*west);
            color=mix(color,dark,smoothstep(0.,.62,night));
            // Stars on rings of equal height, each a point of about a pixel.
            float ring=floor(asin(h)*30.),turn=atan(d.z,d.x);
            for(int j=0;j<2&&!chart;j++){
              float row=ring+float(j)*(fract(asin(h)*30.)>.5?1.:-1.);
              float count=max(3.,floor(188.*cos((row+.5)/30.)));
              float slot=floor((turn*.1591549+.5)*count);
              float lot=hash(vec2(slot,row)+17.);
              if(lot<.8)continue;
              float up=(row+.2+.6*hash(vec2(slot,row)+3.1))/30.,at=((slot+.2+.6*hash(vec2(slot,row)+8.7))/count-.5)*6.2831853;
              float gap=length(d-vec3(cos(at)*cos(up),sin(up),sin(at)*cos(up)));
              float bright=pow((lot-.8)/.2,6.),size=.0008+.0007*bright;
              float twinkle=.8+.2*sin(clock*(2.+3.*lot)+lot*900.);
              vec3 tint=mix(vec3(1.,.8,.6),vec3(.75,.87,1.),fract(lot*91.));
              color+=tint*(.05+1.5*bright)*twinkle*exp(-gap*gap/(size*size))*
                smoothstep(.5,1.,night)*smoothstep(.05,.45,h)*(1.-.9*cover);
            }
        }
        if(moon>0.){
            // A moon two days before it is full, with its seas.
            vec3 side=normalize(cross(toSun,vec3(0.,1.,0.))),over=cross(side,toSun);
            vec2 q=vec2(dot(d,side),dot(d,over))/.0085;
            float r=length(q);
            float seas=.72+.5*smoothstep(.35,.65,noise(q*1.7+4.)*.7+noise(q*4.3)*.3);
            float full=smoothstep(-.05,.25,sqrt(max(0.,1.-r*r))*.55+q.x*.75+.35);
            float shine=hours.y*28.;
            color+=shine*(chart?vec3(.0):vec3(1.,.95,.84)*2.6*seas*full*(1.-smoothstep(.95,1.02,r))*step(0.,dot(d,toSun)));
            color+=shine*vec3(.11,.13,.17)*(exp(-dist*9.)*.35+exp(-dist*42.));
            result=vec4(color,1.);
            return;
        }
        float glow=.23*exp(-dist*2.7)+1.35*exp(-dist*15.)+(chart?0.:22.*(1.-smoothstep(.004,.006,dist)));
        result=vec4(color+warm*glow*hours.y,1.);

}
