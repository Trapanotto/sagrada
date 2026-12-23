// Bloom, on the way up: widen each level with a tent and add it to the next.
in vec2 st;
out vec4 result;
uniform sampler2D frame;
uniform vec2 pixel;
void main(){
    vec3 c=texture(frame,st).rgb*4.;
    c+=2.*(texture(frame,st+vec2(pixel.x,0.)).rgb+texture(frame,st-vec2(pixel.x,0.)).rgb+
           texture(frame,st+vec2(0.,pixel.y)).rgb+texture(frame,st-vec2(0.,pixel.y)).rgb);
    c+=texture(frame,st+pixel).rgb+texture(frame,st-pixel).rgb+
       texture(frame,st+vec2(pixel.x,-pixel.y)).rgb+texture(frame,st+vec2(-pixel.x,pixel.y)).rgb;
    result=vec4(c*.0625,1.);
}
