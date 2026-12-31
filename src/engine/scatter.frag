// Bloom, on the way up: widen each level with a tent and add it to the next.
in vec2 st;
out vec4 result;
uniform sampler2D frame;
uniform vec2 pixel;
vec4 readFrame(vec2 uv){
    vec2 size=round(1./pixel);
    return texture(frame,clamp(uv*size,vec2(.5),size-.5)/vec2(textureSize(frame,0)));
}
void main(){
    vec3 c=readFrame(st).rgb*4.;
    c+=2.*(readFrame(st+vec2(pixel.x,0.)).rgb+readFrame(st-vec2(pixel.x,0.)).rgb+
           readFrame(st+vec2(0.,pixel.y)).rgb+readFrame(st-vec2(0.,pixel.y)).rgb);
    c+=readFrame(st+pixel).rgb+readFrame(st-pixel).rgb+
       readFrame(st+vec2(pixel.x,-pixel.y)).rgb+readFrame(st+vec2(-pixel.x,pixel.y)).rgb;
    result=vec4(c*.0625,1.);
}
