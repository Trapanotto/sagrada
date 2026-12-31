// Step 3 of the bake. Assembles the levels into a tree of cells, then gathers
// light by tracing rays: sky, daylight through the eastern and western glass,
// and lamps, each with bounces. Also records what can be seen from where.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>
using namespace std;
typedef uint32_t u32; typedef uint8_t u8;
struct V { float x, y, z; };
static inline V operator+(V a, V b) { return {a.x+b.x, a.y+b.y, a.z+b.z}; }
static inline V operator-(V a, V b) { return {a.x-b.x, a.y-b.y, a.z-b.z}; }
static inline V operator*(V a, float s) { return {a.x*s, a.y*s, a.z*s}; }
static inline float dot(V a, V b) { return a.x*b.x+a.y*b.y+a.z*b.z; }
static inline V cross(V a, V b) { return {a.y*b.z-a.z*b.y, a.z*b.x-a.x*b.z, a.x*b.y-a.y*b.x}; }
static inline float len(V a) { return sqrtf(dot(a,a)); }
static inline V norm(V a) { float l = len(a); return l > 1e-12f ? a*(1/l) : V{0,1,0}; }
static inline float& at(V& v, int k) { return (&v.x)[k]; }
static inline float at(const V& v, int k) { return (&v.x)[k]; }
enum { PLASTER, ASHLAR, CARVED, PAVING, MARBLE, POLISHED, WOOD, BARK, GRASS, ASPHALT, ROCK, METAL, GOLD, CERAMIC, PAINT, DARKGLASS, LAMP, WATER, EAST, WEST, LEAF, PEOPLE };
struct Rng { u32 s; float f() { s ^= s<<13; s ^= s>>17; s ^= s<<5; return (s>>8)*(1.f/16777216); } };
const int threads = getenv("THREADS") ? atoi(getenv("THREADS")) : max(2u, thread::hardware_concurrency()-2);
template<class F> void parallel(size_t n, size_t grain, F f) {
  atomic<size_t> next{0}; vector<thread> pool;
  for (int t = 0; t < threads; t++) pool.emplace_back([&]{ for (;;) { size_t a = next.fetch_add(grain); if (a >= n) break; f(a, min(n, a+grain)); } });
  for (auto& t : pool) t.join();
}

// ---- input
static vector<char> slurp(const string& p) { FILE* f = fopen(p.c_str(),"rb"); if (!f) { perror(p.c_str()); exit(1); } fseek(f,0,SEEK_END); long n = ftell(f); rewind(f); vector<char> b(n); if (fread(b.data(),1,n,f)!=(size_t)n) exit(1); fclose(f); return b; }
struct Shape { double vertices, indices, position, normal, color, index, reed; };
struct Item { int shape, job, kind, vertex; float base[3], m[16]; };
struct Level { float size, error, edge, voxel; };

struct Vert { V p, n; V c; u8 kind; u8 extra; float light[4]; };
struct Node { int level; int x, y, z; vector<Vert> v; vector<u32> t; vector<V> owner; u32 ranges[4]; }; // owner: per triangle, a point inside its home cell
struct Tri { V p[3], n[3], c[3]; };
static float corner = cosf(48*M_PI/180);

struct Mesh { // simplified, creased mesh in local space
  vector<V> p, n, c; vector<u32> t;
};

static u32 hashv(int a, int b, int c) { return (u32)a*73856093u ^ (u32)b*19349663u ^ (u32)c*83492791u; }

// ---- BVH
struct Box { V lo{1e30f,1e30f,1e30f}, hi{-1e30f,-1e30f,-1e30f}; void add(V p){ for(int k=0;k<3;k++){ at(lo,k)=min(at(lo,k),at(p,k)); at(hi,k)=max(at(hi,k),at(p,k)); } } void add(const Box&b){ add(b.lo); add(b.hi);} float area() const { V d=hi-lo; return d.x<0?0:d.x*d.y+d.y*d.z+d.z*d.x; } };
struct BNode { V lo; u32 a; V hi; u32 n; };
struct Hit { float t; u32 tri; float u, v; bool back; };
struct Bvh {
  vector<V> p; vector<u32> t; vector<u8> kind; vector<u32> order; vector<BNode> nodes;
  struct Flat { V a, e, f; u32 id; }; vector<Flat> flat;
  void build() {
    size_t n = t.size()/3; order.resize(n); vector<Box> b(n); vector<V> c(n);
    parallel(n, 4096, [&](size_t i0, size_t i1){ for (size_t i=i0;i<i1;i++){ order[i]=i; for(int k=0;k<3;k++) b[i].add(p[t[3*i+k]]); c[i]=(b[i].lo+b[i].hi)*.5f; } });
    nodes.resize(2*n+16); atomic<u32> used{1}; atomic<int> live{0}; 
    struct Rec { static void go(Bvh& s, vector<Box>& b, vector<V>& c, atomic<u32>& used, atomic<int>& live, u32 at_, u32 l, u32 r) {
      Box box, cb; for (u32 i=l;i<r;i++){ box.add(b[s.order[i]]); cb.add(c[s.order[i]]); }
      s.nodes[at_].lo=box.lo; s.nodes[at_].hi=box.hi;
      u32 n=r-l; if (n<=3) { s.nodes[at_].a=l; s.nodes[at_].n=n; return; }
      float best=1e30f; int axis=-1, cut=0; const int B=16;
      for (int k=0;k<3;k++){ float lo=at(cb.lo,k), w=at(cb.hi,k)-lo; if (w<1e-6f) continue; Box bb[B]; int cnt[B]={0}; float s2=B*.9999f/w;
        for (u32 i=l;i<r;i++){ int q=(at(c[s.order[i]],k)-lo)*s2; bb[q].add(b[s.order[i]]); cnt[q]++; }
        float right[B]; Box acc; int m=0; for(int q=B-1;q>0;q--){ acc.add(bb[q]); if(!cnt[q]){} m+=cnt[q]; right[q]=m? acc.area()*m:0; }
        Box la; m=0; for(int q=0;q<B-1;q++){ if(cnt[q]) la.add(bb[q]); m+=cnt[q]; if(!m||m==(int)n) continue; float cost=la.area()*m+right[q+1]; if(cost<best){best=cost;axis=k;cut=q;} } }
      u32 mid; if (axis<0) mid=(l+r)/2; else { float lo=at(cb.lo,axis), s2=B*.9999f/(at(cb.hi,axis)-lo); mid=partition(s.order.begin()+l,s.order.begin()+r,[&](u32 i){ return (int)((at(c[i],axis)-lo)*s2)<=cut; })-s.order.begin(); if(mid==l||mid==r) mid=(l+r)/2; }
      u32 kids=used.fetch_add(2); s.nodes[at_].a=kids; s.nodes[at_].n=0;
      if (n>40000 && live.load()<threads) { live++; thread th([&,kids,l,mid]{ go(s,b,c,used,live,kids,l,mid); }); go(s,b,c,used,live,kids+1,mid,r); th.join(); live--; }
      else { go(s,b,c,used,live,kids,l,mid); go(s,b,c,used,live,kids+1,mid,r); }
    } };
    Rec::go(*this,b,c,used,live,0,0,n); nodes.resize(used);
    flat.resize(n); for (size_t i=0;i<n;i++){ u32 q=order[i]; V a=p[t[3*q]]; flat[i]={a,p[t[3*q+1]]-a,p[t[3*q+2]]-a,q}; }
  }
  bool trace(V o, V d, float tmin, float tmax, Hit& h) const {
    V inv{1/(fabsf(d.x)<1e-9f?1e-9f:d.x),1/(fabsf(d.y)<1e-9f?1e-9f:d.y),1/(fabsf(d.z)<1e-9f?1e-9f:d.z)};
    u32 stack[96]; int sp=0; stack[sp++]=0; h.t=tmax; bool hit=false;
    auto slab=[&](const BNode& n)->float{ float t0=tmin,t1=h.t; for(int k=0;k<3;k++){ float a=(at(n.lo,k)-at(o,k))*at(inv,k), b=(at(n.hi,k)-at(o,k))*at(inv,k); if(a>b) swap(a,b); t0=max(t0,a); t1=min(t1,b); } return t0<=t1?t0:1e30f; };
    while(sp){ const BNode& n=nodes[stack[--sp]];
      if(n.n){ for(u32 i=n.a;i<n.a+n.n;i++){ const Flat& f=flat[i]; V P=cross(d,f.f); float det=dot(f.e,P); if(fabsf(det)<1e-12f) continue; float iv=1/det; V T=o-f.a; float u=dot(T,P)*iv; if(u<0||u>1) continue; V Q=cross(T,f.e); float v=dot(d,Q)*iv; if(v<0||u+v>1) continue; float t=dot(f.f,Q)*iv; if(t>tmin&&t<h.t){ h={t,f.id,u,v,det<0}; hit=true; } } }
      else { float a=slab(nodes[n.a]), b=slab(nodes[n.a+1]); if(a<b){ if(b<1e29f) stack[sp++]=n.a+1; if(a<1e29f) stack[sp++]=n.a; } else { if(a<1e29f) stack[sp++]=n.a; if(b<1e29f) stack[sp++]=n.a+1; } } }
    return hit; }
};

static void basis(V n, V& a, V& b) { a = fabsf(n.y)<.9f ? norm(cross(n,V{0,1,0})) : norm(cross(n,V{1,0,0})); b = cross(n,a); }

int main(int argc, char** argv) {
  setvbuf(stdout,0,_IOLBF,0); string dir = argv[1]; int finalRays = argc>2 ? atoi(argv[2]) : 96;
  auto raw = slurp(dir+"/raw.bin"); auto lod = slurp(dir+"/lods.bin");
  char* c = lod.data(); auto take=[&](size_t n){ char* r=c; c+=n; return r; };
  int head[4]; memcpy(head,take(16),16); int L=head[0];
  vector<Level> levels(L); memcpy(levels.data(),take(16*L),16*L);
  vector<Shape> shapes(head[1]); memcpy(shapes.data(),take(sizeof(Shape)*head[1]),sizeof(Shape)*head[1]);
  vector<vector<vector<u32>>> jobs(head[2], vector<vector<u32>>(L));
  for (auto& j : jobs) for (auto& a : j) { int n; memcpy(&n,take(4),4); a.resize(n); memcpy(a.data(),take(4*n),4*n); }
  vector<Item> items(head[3]); memcpy(items.data(),take(sizeof(Item)*head[3]),sizeof(Item)*head[3]);
  double grid[6]; memcpy(grid,take(48),48);

  // ---- assemble the tree
  vector<vector<Node>> tree(L);
  // The city ends at a coarser level than the church. Decided per level 3 cell, so that parents and children agree.
  auto ends=[](V p){ float x=(floorf((p.x+1024)/64)+.5f)*64-1024, z=(floorf((p.z+1024)/64)+.5f)*64-1024; return hypotf(x,z+50)>340?3:fabsf(x)<128&&z>-192&&z<128?0:2; };
  // Light only changes quickly close to the church. Elsewhere large faces stay whole.
  auto calm=[](V p){ if(fabsf(p.x)<125&&p.z<80&&p.z>-165) return 1.f; return hypotf(p.x,p.z+50)<300?4.f:1e6f; };
  parallel(L,1,[&](size_t lv0,size_t){ const int lv=lv0;
    const Level& level=levels[lv];
    unordered_map<uint64_t,int> index; auto& nodes=tree[lv];
    auto node=[&](V p)->Node&{ int x=floorf((p.x+1024)/level.size), y=floorf((p.y+64)/level.size), z=floorf((p.z+1024)/level.size); uint64_t k=((uint64_t)x<<40)|((uint64_t)y<<20)|z; auto it=index.find(k); if(it==index.end()){ index[k]=nodes.size(); Node n; n.level=lv; n.x=x;n.y=y;n.z=z; nodes.push_back(n); return nodes.back(); } return nodes[it->second]; };
    // creased meshes per job and shape colour
    unordered_map<uint64_t,Mesh> cache;
    struct Key { int px,py,pz; };
    vector<unordered_map<uint64_t,u32>> welds;
    auto emit=[&](Node& n, unordered_map<uint64_t,u32>& weld, const Tri& t, int kind, V owner){ n.owner.push_back(owner);
      for(int k=0;k<3;k++){ V p=t.p[k], q=t.n[k], col=t.c[k];
        uint64_t h=1469598103934665603ull; auto mix=[&](int v){ h=(h^(u32)v)*1099511628211ull; h^=h>>29; };
        mix(lrintf(p.x*2000));mix(lrintf(p.y*2000));mix(lrintf(p.z*2000));mix(lrintf(q.x*40));mix(lrintf(q.y*40));mix(lrintf(q.z*40));mix(lrintf(col.x*90));mix(lrintf(col.y*90));mix(lrintf(col.z*90));mix(kind);
        auto it=weld.find(h); u32 id; if(it==weld.end()){ id=n.v.size(); weld[h]=id; Vert v{}; v.p=p; v.n=q; v.c=col; v.kind=kind; n.v.push_back(v);} else id=it->second; n.t.push_back(id); } };
    unordered_map<uint64_t,unordered_map<uint64_t,u32>> weldOf;
    auto weldFor=[&](Node& n)->unordered_map<uint64_t,u32>&{ return weldOf[((uint64_t)n.x<<40)|((uint64_t)n.y<<20)|n.z]; };
    Rng rng{12345u+lv*77};
    // Coarse levels merge neighbouring corners into one, across all pieces, so that no gaps open.
    struct Sum { V p{0,0,0}; float n=0; }; unordered_map<uint64_t,Sum> clusters; unordered_map<uint64_t,char> known; const float grid1=level.error*1.35f; const bool merge=lv>=2;
    auto clusterKey=[&](V p){ return ((uint64_t)(int)floorf(p.x/grid1+20000)<<42)|((uint64_t)(int)floorf(p.y/grid1+20000)<<21)|(uint64_t)(int)floorf(p.z/grid1+20000); };
    // Where a piece belongs follows from its original shape, so every level agrees.
    vector<Box> bounds(shapes.size()); for(size_t i=0;i<shapes.size();i++){ const float* P=(float*)(raw.data()+(size_t)shapes[i].position); for(size_t k=0;k<(size_t)shapes[i].vertices;k++) bounds[i].add(V{P[3*k],P[3*k+1],P[3*k+2]}); }
    for (int pass = merge?0:1; pass<2; pass++) for (auto& it : items) { if(!pass&&it.kind==LEAF) continue;
      const Shape& s=shapes[it.shape]; const float* P=(float*)(raw.data()+(size_t)s.position); const float* N=(float*)(raw.data()+(size_t)s.normal); const float* C= s.color>=0 && it.vertex ? (float*)(raw.data()+(size_t)s.color) : nullptr;
      const float* m=it.m; auto place=[&](V p){ return V{m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12], m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13], m[2]*p.x+m[6]*p.y+m[10]*p.z+m[14]}; };
      V ax{m[0],m[1],m[2]}, ay{m[4],m[5],m[6]}, az{m[8],m[9],m[10]}; float sx=len(ax),sy=len(ay),sz=len(az);
      float flip = dot(cross(ax,ay),az)<0?-1:1;
      auto turn=[&](V n){ return norm(ax*(n.x/(sx*sx))+ay*(n.y/(sy*sy))+az*(n.z/(sz*sz))); };
      V base{it.base[0],it.base[1],it.base[2]};
      auto colour=[&](u32 i){ return C ? V{base.x*C[3*i],base.y*C[3*i+1],base.z*C[3*i+2]} : base; };
      if (it.kind==LEAF) {
        // Leaves become clusters: one quad per voxel that turns towards the eye.
        const u32* I = s.index>=0 ? (u32*)(raw.data()+(size_t)s.index) : nullptr;
        float vox=level.voxel; bool reed=s.reed==1; if(reed) vox=max(.3f,vox*.8f); if(reed&&lv>2) continue;
        struct Acc { V p{0,0,0}, n{0,0,0}, c{0,0,0}; float a=0; Box b; }; unordered_map<uint64_t,Acc> cells; Box all;
        int step = s.indices>30000&&lv>1 ? 4 : 1;
        for (u32 i=0;i+2<s.indices;i+=3*step){ u32 a=I?I[i]:i,b=I?I[i+1]:i+1,d=I?I[i+2]:i+2; V p=place({P[3*a],P[3*a+1],P[3*a+2]}), q=place({P[3*b],P[3*b+1],P[3*b+2]}), r=place({P[3*d],P[3*d+1],P[3*d+2]}); V g=cross(q-p,r-p); float w=len(g)*.5f*step; if(w<1e-9f) continue; V mid=(p+q+r)*(1/3.f); V n=g*(1/(2*w/step)); if(n.y<0) n=n*-1.f; V col=colour(a);
          int x=floorf(mid.x/vox),y=floorf(mid.y/(reed?100:vox)),z=floorf(mid.z/vox); auto& A=cells[((uint64_t)(x+100000)<<40)|((uint64_t)(y+1000)<<20)|(uint64_t)(z+100000)]; A.p=A.p+mid*w; A.n=A.n+n*w; A.c=A.c+col*w; A.a+=w; A.b.add(p); all.add(mid); }
        V centre=(all.lo+all.hi)*.5f; float rad=len(all.hi-all.lo)*.5f+.01f;
        float need = reed?0:vox*vox*.10f;
        for (auto& [k,A] : cells) { if(A.a<need && rng.f()>A.a/need) continue; V p=A.p*(1/A.a), n=norm(norm(A.n)*.55f+(p-centre)*(.95f/rad)+V{0,.25f,0}), col=A.c*(1/A.a);
          float h = reed ? min(.75f,max(.12f,(A.b.hi.y-A.b.lo.y)*.5f+.03f)) : vox*.86f; if(reed) p.y=A.b.lo.y+h;
          if(lv<ends(p)) continue; Node& nd=node(p); u32 b=nd.v.size(); int variant=rng.f()*4; float tone=.86f+.28f*rng.f(); for(int q=0;q<4;q++){ Vert v{}; v.p=p; v.n=n; v.c=col*tone; v.kind=LEAF; v.extra=q|(variant<<2)|(reed?16:0); v.light[0]=h; nd.v.push_back(v);} u32 f[6]={b,b+1,b+2,b,b+2,b+3}; nd.t.insert(nd.t.end(),f,f+6); nd.owner.push_back(p); nd.owner.push_back(p); }
        continue;
      }
      auto& src=jobs[it.job][lv]; if(src.empty()) continue;
      uint64_t key=((uint64_t)it.shape<<32)|((uint64_t)it.job<<1);
      auto found=cache.find(key);
      if(found==cache.end()){ // find creases again in the proportions of this placement
        Mesh mesh; size_t n=src.size()/3; mesh.p.reserve(n*3);mesh.n.reserve(n*3);mesh.c.reserve(n*3); vector<V> fn(n); unordered_map<u32,vector<u32>> around; vector<V> wp(src.size());
        for(size_t i=0;i<n;i++){ V q[3]; for(int k=0;k<3;k++){ u32 a=src[3*i+k]; q[k]={P[3*a]*sx,P[3*a+1]*sy,P[3*a+2]*sz}; } fn[i]=cross(q[1]-q[0],q[2]-q[0]); for(int k=0;k<3;k++) around[src[3*i+k]].push_back(i); }
        for(size_t i=0;i<n;i++) for(int k=0;k<3;k++){ u32 a=src[3*i+k]; V me=norm(fn[i]), sum{0,0,0}; for(u32 j:around[a]) if(dot(norm(fn[j]),me)>corner) sum=sum+fn[j]; V nn=norm(sum); if(dot(nn,me)<.2f) nn=me; 
          if(lv==0 && n>36){ V o=norm(V{N[3*a]/sx,N[3*a+1]/sy,N[3*a+2]/sz}); if(dot(o,me)>.55f) nn=o; }
          mesh.p.push_back({P[3*a],P[3*a+1],P[3*a+2]}); mesh.n.push_back({nn.x*sx,nn.y*sy,nn.z*sz}); mesh.c.push_back(C?V{C[3*a],C[3*a+1],C[3*a+2]}:V{1,1,1}); }
        found=cache.emplace(key,std::move(mesh)).first; }
      const Mesh& mesh=found->second;
      if(!pass){ for(auto& q:mesh.p){ V p=place(q); auto& c=clusters[clusterKey(p)]; c.p=c.p+p; c.n++; } continue; }
      const Box& box=bounds[it.shape]; V mid=place((box.lo+box.hi)*.5f), extent=box.hi-box.lo; float radius=len({extent.x*sx,extent.y*sy,extent.z*sz})*.5f;
      bool whole=radius<5.5f; int kind=it.kind; 
      if(whole&&lv<ends(mid)) continue;
      float edge=level.edge; if(kind==WATER||kind==EAST||kind==WEST||kind==LAMP) edge=1e9f;
      auto tess=[&](auto&& self, Node& nd, unordered_map<uint64_t,u32>& w, const Tri& t, V owner, int depth)->void{
        float e[3]; for(int k=0;k<3;k++) e[k]=len(t.p[(k+1)%3]-t.p[k])/(edge*calm((t.p[(k+1)%3]+t.p[k])*.5f));
        if((e[0]<=1&&e[1]<=1&&e[2]<=1)||depth>9){ emit(nd,w,t,kind,owner); return; }
        auto half=[&](int k,V&p,V&n,V&c){ int j=(k+1)%3; p=(t.p[k]+t.p[j])*.5f; n=norm(t.n[k]+t.n[j]); c=(t.c[k]+t.c[j])*.5f; };
        // Cut the longest edge only. Both neighbours reach the same midpoints.
        int k=0; for(int q=1;q<3;q++) if(e[q]>e[k]+1e-4f) k=q; int j=(k+1)%3,o=(k+2)%3; V p,n,c; half(k,p,n,c);
        Tri a,d; a.p[0]=t.p[k];a.n[0]=t.n[k];a.c[0]=t.c[k];a.p[1]=p;a.n[1]=n;a.c[1]=c;a.p[2]=t.p[o];a.n[2]=t.n[o];a.c[2]=t.c[o];
        d.p[0]=p;d.n[0]=n;d.c[0]=c;d.p[1]=t.p[j];d.n[1]=t.n[j];d.c[1]=t.c[j];d.p[2]=t.p[o];d.n[2]=t.n[o];d.c[2]=t.c[o]; self(self,nd,w,a,owner,depth+1); self(self,nd,w,d,owner,depth+1); };
      Node* home = whole ? &node(mid) : nullptr; auto* homeWeld = whole ? &weldFor(*home) : nullptr;
      for(size_t i=0;i<mesh.p.size();i+=3){ Tri t; for(int k=0;k<3;k++){ int q=flip<0?2-k:k; t.p[k]=place(mesh.p[i+q]); V n=mesh.n[i+q]; t.n[k]=turn(V{n.x,n.y,n.z}); t.c[k]={base.x*mesh.c[i+q].x,base.y*mesh.c[i+q].y,base.z*mesh.c[i+q].z}; }
        if(merge){ uint64_t id[3]; for(int k=0;k<3;k++){ id[k]=clusterKey(t.p[k]); auto& c=clusters[id[k]]; t.p[k]=c.p*(1/c.n); } if(id[0]==id[1]||id[1]==id[2]||id[0]==id[2]) continue; sort(id,id+3); uint64_t h=(id[0]*0x9E3779B97F4A7C15ull^id[1])*0xC2B2AE3D27D4EB4Full^id[2]; h^=h>>31; if(known.count(h)) continue; known[h]=1;
          V g=norm(cross(t.p[1]-t.p[0],t.p[2]-t.p[0])); for(int k=0;k<3;k++) if(dot(g,t.n[k])<.35f) t.n[k]=g; }
        if(home){ tess(tess,*home,*homeWeld,t,mid,0); continue; }
        if(lv<3&&hypotf(t.p[0].x,t.p[0].z+50)>440+max(len(t.p[1]-t.p[0]),len(t.p[2]-t.p[0]))) continue;
        // Large pieces are cut exactly along the cell borders, which all levels share.
        struct Poly { vector<V> p,n,c; }; vector<Poly> polys(1); for(int k=0;k<3;k++){ polys[0].p.push_back(t.p[k]); polys[0].n.push_back(t.n[k]); polys[0].c.push_back(t.c[k]); }
        for(int k=0;k<3;k++){ float off=k==1?64:1024; vector<Poly> next; for(auto& poly:polys){ float lo=1e30f,hi=-1e30f; for(V& p:poly.p){ lo=min(lo,at(p,k)); hi=max(hi,at(p,k)); } int a=floorf((lo+off)/level.size+1e-4f), b=floorf((hi+off)/level.size-1e-4f); Poly rest=poly;
            for(int q=a+1;q<=b;q++){ float cut=q*level.size-off; Poly l,r; size_t n=rest.p.size(); for(size_t u=0;u<n;u++){ size_t w=(u+1)%n; float du=at(rest.p[u],k)-cut, dw=at(rest.p[w],k)-cut; auto put=[&](Poly& x,size_t g){ x.p.push_back(rest.p[g]);x.n.push_back(rest.n[g]);x.c.push_back(rest.c[g]); }; if(du<=0) put(l,u); if(du>=0) put(r,u); if((du<0&&dw>0)||(du>0&&dw<0)){ float f=du/(du-dw); V p=rest.p[u]+(rest.p[w]-rest.p[u])*f, nn=norm(rest.n[u]+(rest.n[w]-rest.n[u])*f), cc=rest.c[u]+(rest.c[w]-rest.c[u])*f; at(p,k)=cut; for(Poly* x:{&l,&r}){ x->p.push_back(p);x->n.push_back(nn);x->c.push_back(cc);} } } if(l.p.size()>2) next.push_back(l); rest=r; if(rest.p.size()<3) break; }
            if(rest.p.size()>2) next.push_back(rest); } polys.swap(next); }
        for(auto& poly:polys){ V mean{0,0,0}; for(V& p:poly.p) mean=mean+p; mean=mean*(1.f/poly.p.size()); if(lv<ends(mean)) continue; Node& nd=node(mean); auto& w=weldFor(nd); for(size_t u=2;u<poly.p.size();u++){ Tri q; int id[3]={0,(int)u-1,(int)u}; for(int k=0;k<3;k++){ q.p[k]=poly.p[id[k]];q.n[k]=poly.n[id[k]];q.c[k]=poly.c[id[k]]; } if(len(cross(q.p[1]-q.p[0],q.p[2]-q.p[0]))<1e-7f) continue; tess(tess,nd,w,q,mean,0); } }
      }
    }
    if(getenv("STATS")){ size_t s[4][22]={{0}}; for(auto&n:nodes) for(size_t i=0;i<n.t.size();i+=3){ V p=n.v[n.t[i]].p; int zone=(fabsf(p.x)<46&&p.z<12&&p.z>-108)?0:(fabsf(p.x)<115&&p.z<75&&p.z>-165)?1:(fabsf(p.x)<300&&fabsf(p.z)<300)?2:3; s[zone][min(21,(int)n.v[n.t[i]].kind)]++; } for(int z=0;z<4;z++){ printf("L%d zone %d:",lv,z); for(int k=0;k<22;k++) if(s[z][k]>2000) printf(" %d=%zuk",k,s[z][k]/1000); puts(""); } }
    size_t v=0,t=0; for(auto&n:nodes){v+=n.v.size();t+=n.t.size()/3;} printf("level %d: %zu cells, %zu vertices, %zu triangles\n",lv,nodes.size(),v,t); fflush(stdout);
  });

  if(getenv("STATS")) return 0;
  // ---- navigation: free raster, then an exact distance field
  int W=grid[3],H=grid[4]; const u8* freeAt=(u8*)raw.data()+(size_t)grid[5]; vector<float> dist(W*H);
  { auto edt=[&](vector<float>& f,int n,int stride,int start,vector<float>& d,vector<int>& v,vector<float>& z){ int k=0; v[0]=0; z[0]=-1e20f; z[1]=1e20f; auto F=[&](int q){return f[start+q*stride];}; for(int q=1;q<n;q++){ float s; for(;;){ s=((F(q)+q*(float)q)-(F(v[k])+v[k]*(float)v[k]))/(2.f*q-2.f*v[k]); if(s<=z[k]&&k>0) k--; else break; } k++; v[k]=q; z[k]=s; z[k+1]=1e20f; } k=0; for(int q=0;q<n;q++){ while(z[k+1]<q) k++; d[q]=(q-v[k])*(float)(q-v[k])+F(v[k]); } for(int q=0;q<n;q++) f[start+q*stride]=d[q]; };
    vector<float> in(W*H),out(W*H); for(int i=0;i<W*H;i++){ in[i]=freeAt[i]?1e9f:0; out[i]=freeAt[i]?0:1e9f; } vector<float> d(max(W,H)),z(max(W,H)+1); vector<int> v(max(W,H)); for(auto* f:{&in,&out}){ for(int x=0;x<W;x++) edt(*f,H,W,x,d,v,z); for(int y=0;y<H;y++) edt(*f,W,1,y*W,d,v,z); } for(int i=0;i<W*H;i++) dist[i]=(sqrtf(in[i])-sqrtf(out[i]))*(float)grid[2]; }

  // The finest level is only kept near walkable ground, see encode.mjs. The rest needs no light.
  vector<V> spots; for(int j=0;j<H;j+=12) for(int i=0;i<W;i+=12) if(dist[j*W+i]>0) spots.push_back({(float)(grid[0]+i*grid[2]),0,(float)(grid[1]+j*grid[2])});
  auto near0=[&](const Node& n){ V c{(n.x+.5f)*8-1024,(n.y+.5f)*8-64,(n.z+.5f)*8-1024}; for(V s:spots) if(len({max(0.f,fabsf(c.x-s.x)-4),max(0.f,c.y-5.7f),max(0.f,fabsf(c.z-s.z)-4)})<48) return true; return false; };
  parallel(tree[0].size(),16,[&](size_t i0,size_t i1){ for(size_t i=i0;i<i1;i++) if(!near0(tree[0][i])){ vector<Vert>().swap(tree[0][i].v); vector<u32>().swap(tree[0][i].t); } });
  for(int l=0;l<L;l++) if(l==0||l==4) for(auto& n:tree[l]) vector<V>().swap(n.owner);

  // ---- scene for the rays: level 1
  const int base=1; Bvh bvh; vector<Vert*> verts; vector<V> owner;
  unordered_map<uint64_t,u32> leafId; // visible sets are stored per finest cell
  auto cellKey=[&](V p){ int x=floorf((p.x+1024)/8),y=floorf((p.y+64)/8),z=floorf((p.z+1024)/8); return ((uint64_t)x<<40)|((uint64_t)y<<20)|(uint64_t)z; };
  for(u32 i=0;i<tree[0].size();i++){ auto&n=tree[0][i]; leafId[((uint64_t)n.x<<40)|((uint64_t)n.y<<20)|(uint64_t)n.z]=i; }
  // City cells are the finest of their place: they take part in the visible sets themselves.
  unordered_map<uint64_t,u32> endId[4]; vector<Node*> scene; auto centre=[&](const Node& n){ float s=levels[n.level].size; return V{(n.x+.5f)*s-1024,(n.y+.5f)*s-64,(n.z+.5f)*s-1024}; };
  auto endKey=[&](V p,int l){ float s=levels[l].size; int x=floorf((p.x+1024)/s),y=floorf((p.y+64)/s),z=floorf((p.z+1024)/s); return ((uint64_t)x<<40)|((uint64_t)y<<20)|(uint64_t)z; };
  u32 cells=tree[0].size(); for(auto& n:tree[base]) if(!ends(centre(n))) scene.push_back(&n);
  for(int l:{2,3}) for(auto& n:tree[l]) if(ends(centre(n))==l){ endId[l][endKey(centre(n),l)]=cells++; scene.push_back(&n); }
  const size_t cellCount=cells;
  for(Node* np:scene) { Node& n=*np; u32 b=verts.size(); vector<u32> t=n.t; 
    for(auto& v:n.v){ verts.push_back(&v); V p=v.p; if(v.kind==LEAF){ int q=v.extra&3; Rng r{hashv(p.x*100,p.y*100,p.z*100)|1}; V d=norm({r.f()-.5f,r.f()-.5f,r.f()-.5f}),a,bb; basis(d,a,bb); float h=v.light[0]; p=p+a*((q==1||q==2)?h:-h)+bb*(q>1?h:-h); } bvh.p.push_back(p); }
    for(u32 i:t) bvh.t.push_back(b+i); owner.insert(owner.end(),n.owner.begin(),n.owner.end()); }
  size_t nt=bvh.t.size()/3; bvh.kind.resize(nt); for(size_t i=0;i<nt;i++) bvh.kind[i]=verts[bvh.t[3*i]]->kind; bvh.build(); printf("bvh %zu triangles %zu nodes\n",nt,bvh.nodes.size()); fflush(stdout);
  // Light changes slowly. Vertices close together that face the same way share one gathering point.
  struct Point { Vert* r[3]; int n; float out[4]; };
  auto collect=[&](const vector<Vert*>& list, float grid, vector<Point>& points, vector<u32>& id){ points.clear(); id.assign(list.size(),0); unordered_map<uint64_t,u32> map; map.reserve(list.size()/2);
    for(size_t i=0;i<list.size();i++){ Vert& v=*list[i]; if(v.kind==LEAF){ if((v.extra&3)==0) points.push_back({{&v,0,0},1,{0,0,0,0}}); id[i]=points.size()-1; continue; }
      uint64_t h=1469598103934665603ull; auto mix=[&](int q){ h=(h^(u32)q)*1099511628211ull; h^=h>>29; }; mix(floorf(v.p.x/grid+.31f));mix(floorf(v.p.y/grid+.31f));mix(floorf(v.p.z/grid+.31f));mix(lrintf(v.n.x*2));mix(lrintf(v.n.y*2));mix(lrintf(v.n.z*2));
      auto it=map.find(h); if(it==map.end()){ map[h]=id[i]=points.size(); points.push_back({{&v,0,0},1,{0,0,0,0}}); } else { id[i]=it->second; Point& p=points[id[i]]; if(p.n<3) p.r[p.n++]=&v; } } };
  vector<Point> points; vector<u32> pid; collect(verts,.3f,points,pid); printf("%zu of %zu vertices gather light\n",points.size(),verts.size());
  vector<float> bounce(points.size()*4,0), albedo(verts.size()); for(size_t i=0;i<verts.size();i++){ V q=verts[i]->c; albedo[i]=min(.75f,.3f*q.x+.55f*q.y+.15f*q.z); }

  // ---- lamps, merged into small clusters
  struct Lamp { V p; float w; }; vector<Lamp> lamps; { unordered_map<uint64_t,Lamp> grid2; for(auto& it:items) if(it.kind==LAMP){ V p{it.m[12],it.m[13],it.m[14]}; float r=(len({it.m[0],it.m[1],it.m[2]})+len({it.m[4],it.m[5],it.m[6]})+len({it.m[8],it.m[9],it.m[10]}))/3; float w=min(1.f,r*r*12); auto& l=grid2[((uint64_t)(floorf(p.x/1.6f)+5000)<<40)|((uint64_t)(floorf(p.y/1.6f)+500)<<20)|(uint64_t)(floorf(p.z/1.6f)+5000)]; l.p=l.p+p*w; l.w+=w; } for(auto&[k,l]:grid2){ if(l.w<1e-5f) continue; lamps.push_back({l.p*(1/l.w),min(3.f,l.w)}); } } printf("%zu lamp clusters\n",lamps.size());
  unordered_map<uint64_t,vector<int>> near; for(int i=0;i<(int)lamps.size();i++){ V p=lamps[i].p; for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++)for(int z=-2;z<=2;z++) near[((uint64_t)(floorf(p.x/10)+x+500)<<40)|((uint64_t)(floorf(p.y/10)+y+50)<<20)|(uint64_t)(floorf(p.z/10)+z+500)].push_back(i); }

  auto gather=[&](const Vert& v, float bias, int rays, Rng& rng, float out[4], bool direct){
    V a,b; basis(v.n,a,b); double sum[4]={0,0,0,0}; V o=v.p+v.n*(bias+.012f); bool leaf=v.kind==LEAF; int side=sqrt((float)rays); int n=side*side;
    for(int i=0;i<n;i++){ float u=((i%side)+rng.f())/side, w=((i/side)+rng.f())/side; float r=sqrtf(u), ph=6.2831853f*w; V d=norm(a*(r*cosf(ph))+b*(r*sinf(ph))+v.n*sqrtf(1-u+1e-5f));
      if(leaf){ float z=1-2*u, q=sqrtf(max(0.f,1-z*z)); d={q*cosf(ph),z,q*sinf(ph)}; d=norm(d+v.n*.8f); }
      float weight=1; int glass=0; V p=o; float tmin=.0f; 
      for(int step=0;step<10;step++){ Hit h; if(!bvh.trace(p,d,tmin,900,h)){ float sky = d.y>-.02f ? 1.f : .22f; sum[glass]+=weight*sky; break; }
        int k=bvh.kind[h.tri]; if(k==EAST||k==WEST){ if(!glass) glass=k==EAST?1:2; else weight*=.4f; p=p+d*h.t; tmin=.01f; continue; }
        if(k==LEAF){ if(rng.f()<.42f){ p=p+d*h.t; tmin=.02f; continue; } }
        else if(h.back && step==0 && h.t<bias*2.2f+.03f){ p=p+d*h.t; tmin=.004f; continue; }
        const u32* t=&bvh.t[3*h.tri]; float q=1-h.u-h.v; float al=albedo[t[0]]; for(int c2=0;c2<4;c2++){ float e=bounce[pid[t[0]]*4+c2]*q+bounce[pid[t[1]]*4+c2]*h.u+bounce[pid[t[2]]*4+c2]*h.v; e*=al*weight; if(c2==0&&glass) sum[glass]+=e*.6f; else sum[c2]+=e; } break; } }
    for(int k=0;k<4;k++) out[k]=sum[k]/n;
    if(direct){ auto it=near.find(((uint64_t)(floorf(v.p.x/10)+500)<<40)|((uint64_t)(floorf(v.p.y/10)+50)<<20)|(uint64_t)(floorf(v.p.z/10)+500)); if(it!=near.end()) for(int i:it->second){ V d=lamps[i].p-v.p; float r=len(d); if(r>24) continue; d=d*(1/r); float cs=leaf?.5f:dot(d,v.n); if(cs<=.01f) continue; float e=lamps[i].w*cs*6/(r*r+1.2f)*(1-r/24)*(1-r/24); if(e<.0008f) continue; Hit h; V p=o; float left=r-.55f, tmin=.01f; bool blocked=false; for(int s2=0;s2<4&&left>tmin;s2++){ if(!bvh.trace(p,d,tmin,left,h)) break; int k=bvh.kind[h.tri]; if(k==LAMP){ break; } blocked=true; break; } if(!blocked) out[3]+=e; } }
  };
  auto all=[&](vector<Point>& list,float bias,int rays,u32 seed){ parallel(list.size(),512,[&](size_t i0,size_t i1){ Rng r{(u32)(i0*7919+seed*104729+1)}; for(size_t i=i0;i<i1;i++){ Point& p=list[i]; float s[4]={0,0,0,0},o[4]; bool leaf=p.r[0]->kind==LEAF; for(int k=0;k<p.n;k++){ gather(*p.r[k],leaf?.05f:bias,max(4,rays/p.n),r,o,true); for(int c2=0;c2<4;c2++) s[c2]+=o[c2]/p.n; } memcpy(p.out,s,16); } }); };
  const int soft=finalRays<50?9:25; for(int pass=0;pass<4;pass++){ all(points,levels[base].error,pass==3?soft*2:soft,pass); for(size_t i=0;i<points.size();i++) memcpy(&bounce[i*4],points[i].out,16); printf("bounce %d\n",pass); fflush(stdout); }

  // ---- final gather for every level. The two finest share their points.
  for(int first:{0,2,3,4}){ vector<Vert*> list; int last=first?first:1; for(int lv=first;lv<=last;lv++) for(auto&n:tree[lv]) for(auto&v:n.v) list.push_back(&v);
    vector<Point> own; vector<u32> id; collect(list,first==0?.2f:first==2?.4f:first==3?.8f:2.f,own,id); printf("%zu points for %zu vertices\n",own.size(),list.size());
    all(own,max(levels[first].error,levels[base].error)*1.1f,finalRays,first+9);
    for(size_t i=0;i<list.size();i++){ Vert& v=*list[i]; float* o=own[id[i]].out; float size=v.light[0]; memcpy(v.light,o,16); if(v.kind==LEAF) v.light[2]=size; } }
  for(int lv=0;lv<L;lv++){
    // Denoise along shared positions and edges, twice for the cheap levels.
    parallel(tree[lv].size(),1,[&](size_t i0,size_t i1){ for(size_t q=i0;q<i1;q++){ auto&n=tree[lv][q]; for(int it=0;it<2;it++){ vector<float> s(n.v.size()*5,0); for(size_t i=0;i<n.t.size();i+=3) for(int k=0;k<3;k++){ u32 a=n.t[i+k],b=n.t[i+(k+1)%3]; if(n.v[a].kind==LEAF) continue; float w=max(0.f,dot(n.v[a].n,n.v[b].n)); w=w*w*.35f/(1+len(n.v[a].p-n.v[b].p)*2); for(int c2=0;c2<4;c2++){ s[a*5+c2]+=n.v[b].light[c2]*w; s[b*5+c2]+=n.v[a].light[c2]*w; } s[a*5+4]+=w; s[b*5+4]+=w; } for(size_t i=0;i<n.v.size();i++) if(n.v[i].kind!=LEAF) for(int c2=0;c2<4;c2++) n.v[i].light[c2]=(n.v[i].light[c2]+s[i*5+c2])/(1+s[i*5+4]); } } });
    printf("light level %d\n",lv); fflush(stdout); }

  // ---- visible sets
  const int step=8; int gw=ceil(W*grid[2]/step), gh=ceil(H*grid[2]/step); size_t words=(cellCount+7)/8; vector<u8> pvs((size_t)gw*gh*words,0); vector<u8> used(gw*gh,0);
  parallel(gw*gh,1,[&](size_t i0,size_t i1){ for(size_t g=i0;g<i1;g++){ int gx=g%gw,gy=g/gw; Rng r{(u32)(g*2654435761u+17)}; vector<V> eyes; for(int tries=0;tries<4000&&eyes.size()<(finalRays<30?20:36);tries++){ float x=grid[0]+(gx+r.f()*1.2f-.1f)*step, z=grid[1]+(gy+r.f()*1.2f-.1f)*step; int i=lrintf((x-grid[0])/grid[2]), j=lrintf((z-grid[1])/grid[2]); if(i<0||j<0||i>=W||j>=H||dist[j*W+i]<.02f) continue; eyes.push_back({x,1.1f+r.f()*1.1f,z}); } if(eyes.empty()) continue; used[g]=1; u8* bits=&pvs[g*words];
      const int R=4200; for(V e:eyes) for(int i=0;i<R;i++){ float y=1-2*(i+r.f())/R; if(y<-.4f&&(i&3)) continue; float q=sqrtf(max(0.f,1-y*y)),ph=i*2.39996323f+r.f(); V d{q*cosf(ph),y,q*sinf(ph)}; V p=e; float tmin=0; for(int s2=0;s2<24;s2++){ Hit h; if(!bvh.trace(p,d,tmin,900,h)) break; p=p+d*h.t; 
            auto mark=[&](V w){ int l=ends(w); auto& ids=l?endId[l]:leafId; auto f=ids.find(l?endKey(w,l):cellKey(w)); if(f!=ids.end()) bits[f->second>>3]|=1<<(f->second&7); }; const u32* t=&bvh.t[3*h.tri]; mark(p); mark(owner[h.tri]); for(int k=0;k<3;k++){ mark(bvh.p[t[k]]*.98f+p*.02f); }
            for(float dx:{-.8f,.8f}){ mark(p+V{dx,0,0}); mark(p+V{0,dx,0}); mark(p+V{0,0,dx}); }
            u8 k=bvh.kind[h.tri]; if(k!=LEAF&&k!=EAST&&k!=WEST) break; if(k==EAST||k==WEST){ if(s2>6) break; } tmin=.02f; } } } });
  { size_t on=0,cells=0; for(size_t g=0;g<used.size();g++) if(used[g]){ cells++; for(size_t i=0;i<words;i++) on+=__builtin_popcount(pvs[g*words+i]); } printf("visible sets: %zu places, %.0f of %zu cells on average\n",cells,(double)on/cells,cellCount); }

  // ---- output
  FILE* f=fopen((dir+"/nodes.bin").c_str(),"wb"); int counts[2]={L,0}; fwrite(counts,4,2,f);
  for(int lv=0;lv<L;lv++){ int n=tree[lv].size(); fwrite(&n,4,1,f); for(auto& nd:tree[lv]){ int h[6]={nd.level,nd.x,nd.y,nd.z,(int)nd.v.size(),(int)nd.t.size()}; fwrite(h,4,6,f); for(auto&v:nd.v){ float q[13]={v.p.x,v.p.y,v.p.z,v.n.x,v.n.y,v.n.z,v.c.x,v.c.y,v.c.z,v.light[0],v.light[1],v.light[2],v.light[3]}; fwrite(q,4,13,f); u32 k=v.kind|(v.extra<<8); fwrite(&k,4,1,f); } fwrite(nd.t.data(),4,nd.t.size(),f); } } fclose(f);
  f=fopen((dir+"/nav.bin").c_str(),"wb"); fwrite(dist.data(),4,dist.size(),f); fclose(f);
  f=fopen((dir+"/pvs.bin").c_str(),"wb"); int ph[4]={gw,gh,step,(int)words}; fwrite(ph,4,4,f); fwrite(used.data(),1,used.size(),f); fwrite(pvs.data(),1,pvs.size(),f); fclose(f);
}
