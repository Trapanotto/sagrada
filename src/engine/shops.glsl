// The leftmost coordinate of each two-unit interval selects the finish.
// Shop windows project onto a recessed interior wall. The timber framing,
// displayed goods and metalwork are independent geometry in front of it.
void shopSurface(inout vec3 color,inout vec3 n,vec3 view,inout float gloss){
    float kind=floor(uv.x*.5);
    vec2 p=vec2(uv.x-kind*2.,uv.y);
    vec2 plan=abs(n.y)>.6?point.xz:vec2(dot(point.xz,vec2(n.z,-n.x)),point.y);
    float grit=field2(plan*22.7);
    float wear=field2(plan*vec2(1.73,.46)+.043*grit);
    float age=lotNoise(floor(pivot.xz*2.73));
    float detail=1.-smoothstep(.015,.139,length(fwidth(plan)));
    if(kind==5.){
        // Tile inset prevents unrelated lettering bleeding in through the mips.
        color=texture(surface,p).rgb*(1.09+.12*grit);
        lampGlow+=color*vec3(.55,.46,.34)*hours.x;
        gloss=.53;
    }else if(kind==4.||kind>=8.){
        vec3 tangent=vec3(n.z,0.,-n.x);
        float angle=max(.025,dot(view,n));
        vec2 slope=vec2(dot(view,tangent),view.y)/max(.26,angle);
        vec2 q=p-slope*vec2(.215,.312);
        float edge=min(min(q.x,q.y),min(1.-q.x,1.-q.y));
        vec3 inside;
        if(kind>=8.){
            float cell=kind-8.;
            vec2 tile=vec2(mod(cell,4.),3.-floor(cell*.25));
            vec2 at=clamp(q*.76+.12,.017,.983);
            vec2 chart=(tile+at)*vec2(.25,.125);
            inside=textureGrad(surface,chart,dFdx(p)*vec2(.19,.095),dFdy(p)*vec2(.19,.095)).rgb;
            inside*=mix(.11,1.3+.64*age,smoothstep(-.156,.026,edge));
        }else{
            float linen=field2(q*vec2(22.,1.));
            float curtain=1.-smoothstep(.116,.183,min(q.x,1.-q.x)+.022*linen);
            inside=color*(.343+.76*age)+vec3(.165,.132,.093)*curtain*(.24+linen);
            inside*=.38+.62*smoothstep(.0,.22,edge);
        }
        vec3 R=reflect(-view,normalize(n+.0024*(grit-.5)*tangent));
        float elevation=R.y;
        vec2 otherSide=vec2(dot(R,tangent),R.y)/max(.19,dot(n,R));
        vec2 cell=otherSide*5.1+plan*.314;
        vec2 pane=abs(fract(cell)-.5);
        vec2 aa=min(vec2(.35),fwidth(cell)*.61);
        float opening=(1.-smoothstep(.23-aa.x,.26+aa.x,pane.x))*(1.-smoothstep(.31-aa.y,.34+aa.y,pane.y));
        float sky=smoothstep(.5,.78,elevation+.1*age);
        vec3 reflected=mix(vec3(.27,.242,.211)*(1.-.814*opening),vec3(.49,.697,.923),sky);
        reflected*=smoothstep(-.57,-.023,elevation)*(.55+.6*age);
        float glare=.108+.54*pow(1.-angle,3.);
        lampGlow+=inside*vec3(.95,.7,.44)*(1.-glare)*hours.x;
        reflected*=1.-.9*hours.x;
        color=inside*(1.-glare)+reflected*glare+vec3(.014,.021,.026);
        color*=.895+.12*wear+.053*grit;
        gloss=.216+.091*wear;
    }else if(kind==3.){
        float fold=.5+.5*sin(33.78*plan.x);
        color*=.835+.149*fold+.12*grit;
        gloss=.89;
    }else if(kind==2.){
        float grain=field2(plan*vec2(47.,2.6)+.69*wear);
        color*=.67+.45*grain+.16*grit;
        gloss=.482+.237*wear;
    }else if(kind==6.||kind==1.){
        color*=.82+.21*grit+.125*wear;
        gloss=kind==6.?.246:.403;
    }else if(kind==7.){
        lampGlow+=color*vec3(3.4,2.1,1.)*hours.x;
        color*=3.6;
        gloss=.247;
    }else{
        color*=.83+.225*wear+.145*grit;
        color*=.684+.316*smoothstep(.04,.72,point.y-pivot.y+.17*wear);
        n=normalize(n+detail*.116*vec3(grit-.5,wear-.5,.5-grit));
        gloss=.86;
    }
}
