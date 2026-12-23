// Convolve the sky with the GGX lobe of one roughness. Each mip level of the
// result holds one roughness, so a single fetch gives a blurred reflection.
in vec2 st;
out vec4 result;
uniform sampler2D sky;
uniform float rough,texels;
const float pi=3.14159265;
vec3 heading(vec2 uv){
    float a=(uv.x-.5)*2.*pi,h=(uv.y-.5)*pi;
    return vec3(cos(a)*cos(h),sin(h),sin(a)*cos(h));
}
vec2 chart(vec3 d){
    return vec2(atan(d.z,d.x)/(2.*pi)+.5,asin(clamp(d.y,-1.,1.))/pi+.5);
}
void main(){
    vec3 n=heading(st);
    if(rough<.01){result=vec4(textureLod(sky,st,0.).rgb,1.);return;}
    vec3 t=normalize(cross(abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),n)),b=cross(n,t);
    float a=rough*rough,total=0.;
    vec3 sum=vec3(0.);
    const int count=96;
    for(int i=0;i<count;i++){
        float u=(float(i)+.5)/float(count),phi=float(i)*2.399963;
        float c=sqrt((1.-u)/(1.+(a*a-1.)*u)),s=sqrt(1.-c*c);
        vec3 h=normalize(t*cos(phi)*s+b*sin(phi)*s+n*c);
        vec3 l=2.*dot(n,h)*h-n;
        float nl=dot(n,l);
        if(nl<=0.)continue;
        // Read rare directions from a coarser level, or bright clouds leave dots.
        float d=c*c*(a*a-1.)+1.,density=a*a/(pi*d*d)*.25;
        float lod=.5*log2(texels/(float(count)*density*4.*pi))+1.;
        sum+=textureLod(sky,chart(l),max(0.,lod)).rgb*nl;
        total+=nl;
    }
    result=vec4(sum/max(total,.001),1.);
}
