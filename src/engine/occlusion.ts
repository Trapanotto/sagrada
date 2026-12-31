import { Box3, Vector3, type InstancedMesh, type Matrix4 } from 'three'
import { program } from './device'

const vertex = `
uniform mat4 vp;
uniform vec3 low,high;
void main(){
 int k=int[36](0,2,1,1,2,3,4,5,6,5,7,6,0,1,4,1,5,4,2,6,3,3,6,7,0,4,2,2,4,6,1,3,5,3,7,5)[gl_VertexID];
 gl_Position=vp*vec4(mix(low,high,vec3(k&1,(k>>1)&1,k>>2)),1.);
}`

/**
 * Skip objects that stood behind solid masonry a moment ago. The card counts the
 * pixels of each bounding box against the finished depth buffer, and the answer
 * is used one or two frames later. A margin around the box covers the distance
 * the camera travels in the meantime.
 */
export function occlusion(gl: WebGL2RenderingContext, limit = 320) {
  const boxes = program(gl, vertex, 'void main(){}')
  type State = { box: Box3; hidden: boolean; cut: boolean; query?: WebGLQuery; pending: boolean; void: boolean; checked: number; seen: number }
  const states = new Map<InstancedMesh, State>()
  const spare: WebGLQuery[] = []
  // WebGL queries complete in command order. Poll the head of the queue,
  // never every object ever visited, and bound outstanding work on a slow GPU.
  const issued: State[] = []
  let cursor = 0
  let frame = 0,
    turned = false
  function state(mesh: InstancedMesh) {
    let s = states.get(mesh)
    if (!s) {
      if (!mesh.boundingBox) mesh.computeBoundingBox()
      s = { box: mesh.boundingBox!, hidden: false, cut: false, pending: false, void: false, checked: -9, seen: -9 }
      states.set(mesh, s)
    }
    return s
  }
  const low = new Vector3(),
    high = new Vector3()
  return {
    /** `turning` tells whether the camera looks elsewhere than in the frame before. */
    begin(turning: boolean) {
      frame++
      turned = turning
      let done = 0
      for (const s of issued) {
        if (!gl.getQueryParameter(s.query!, gl.QUERY_RESULT_AVAILABLE)) break
        done++
        if (!s.void) s.hidden = !gl.getQueryParameter(s.query!, gl.QUERY_RESULT)
        s.pending = s.void = false
        spare.push(s.query!)
      }
      if (done) issued.splice(0, done)
    },
    /** Everything entering the view counts as visible until the card has checked it. */
    hidden(mesh: InstancedMesh) {
      const s = state(mesh)
      // The card only counts what lies inside the picture. An object that reaches
      // past the edge may be hidden there and stand in the open a few degrees on.
      if (s.seen < frame - 1 || (turned && s.cut) || frame - s.checked > 6) {
        s.hidden = false
        s.void = s.pending
      }
      s.seen = frame
      return s.hidden
    },
    /** After a jump. Answers still under way describe the place just left. */
    forget() {
      for (const s of states.values()) {
        s.hidden = false
        s.void = s.pending
      }
    },
    /** Test against the depth of the current frame. Hidden objects are due every other frame, visible ones in turn. */
    test(meshes: InstancedMesh[], vp: Matrix4, eye: Vector3, margin: number) {
      boxes.use()
      boxes.mat('vp', vp.elements)
      gl.bindVertexArray(null)
      gl.disable(gl.CULL_FACE)
      gl.depthMask(false)
      gl.colorMask(false, false, false, false)
      const e = vp.elements
      /** Whether part of the box lies outside the picture. */
      const reachesOut = () => {
        for (let i = 0; i < 8; i++) {
          const x = i & 1 ? high.x : low.x,
            y = i & 2 ? high.y : low.y,
            z = i & 4 ? high.z : low.z
          const w = 0.99 * (e[3] * x + e[7] * y + e[11] * z + e[15])
          if (w <= 0 || Math.abs(e[0] * x + e[4] * y + e[8] * z + e[12]) > w || Math.abs(e[1] * x + e[5] * y + e[9] * z + e[13]) > w)
            return true
        }
        return false
      }
      let budget = Math.min(limit, 2 * limit - issued.length)
      // Rotate through the candidates so a busy foreground cannot starve
      // the end of the list. A stale answer always defaults to visible.
      for (let i = 0; i < meshes.length && budget > 0; i++) {
        if (cursor >= meshes.length) cursor = 0
        const s = state(meshes[cursor++])
        if (s.pending || frame - s.checked < (s.hidden ? 2 : 6)) continue
        low.copy(s.box.min).subScalar(margin)
        high.copy(s.box.max).addScalar(margin)
        s.checked = frame
        const inside =
          eye.x > low.x - 1 && eye.x < high.x + 1 && eye.y > low.y - 1 && eye.y < high.y + 1 && eye.z > low.z - 1 && eye.z < high.z + 1
        if (inside) {
          s.hidden = false
          continue
        }
        s.cut = reachesOut()
        if (s.cut && turned) {
          s.hidden = false
          continue
        }
        budget--
        s.query = spare.pop() ?? gl.createQuery()!
        s.pending = true
        issued.push(s)
        boxes.v3('low', low.x, low.y, low.z)
        boxes.v3('high', high.x, high.y, high.z)
        gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, s.query)
        gl.drawArrays(gl.TRIANGLES, 0, 36)
        gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE)
      }
      gl.colorMask(true, true, true, true)
      gl.depthMask(true)
    },
  }
}
