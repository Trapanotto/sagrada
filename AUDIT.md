# Greenfield review

Baseline [b142236](https://github.com/Trapanotto/sagrada/tree/b142236) was cloned into an empty workspace. This is a source review and local build comparison. I did not measure comparative frame rates or audit the historical accuracy of every object.

| Priority | Evidence in the original revision | Consequence and decision |
| --- | --- | --- |
| High | `src/main.ts:1136–1199` reveals the entry gate before the BVH promise settles. The click hides the loading layer immediately. A failure can reach a hidden error surface and the separate entry promise has no rejection handler. | The new visit constructs walking obstacles with the architecture and enters after the first render. Loading failures keep a retry button visible. |
| High | `src/main.ts:1164–1184` starts audio and requests pointer lock on entry. `PlayerController.ts:77–109` takes arrow keys and space away from buttons and sliders. | Begin with a view the visitor controls. Mouse drag and keyboard looking work without capture. Range inputs keep their keys. |
| High | `src/main.ts:115–1210` owns UI, imports, scene loading, benchmarks, transitions, input, rendering and recovery. Several tools share the same camera. | One camera controls the visit. The route module owns destinations and collision math. Scene construction, materials, ornamental geometry, rendering and UI have separate modules. |
| Medium | The legacy project couples exported GLBs, Python layout data, lightmaps and runtime code. `layout:check` depends on Python and cannot check all final scene or shader output. | The visitor scene combines TypeScript geometry with original stonework from `blender/Portal.blend`. The production build consumes two prepared assets. The Cycles path reads the same instance stream and camera transforms as the custom WebGL2 renderer. |
| Medium | The legacy render loop starts while the entry screen is still visible. The original CI checks layout and compilation but lacks a visitor journey. | Render on input and resize. A stationary view accumulates seven jittered samples and then stops rendering. Browser checks exercise all destinations, verify sound and reject legacy models and the former renderer. |
| Medium | Original `npm ci` reported nine high-severity development dependency findings. Production-only audit reported zero. | Replaced the browser harness dependency and lockfile. Fresh install reported zero findings locally. |
| Product | The previous README calls the model complete and describes AgX, while the head revision moved to ACES. It mixes modeled future construction with claims about the building. | Present this as an artistic interpretation of the completed design. Place movement and inspection first. |

## Trade-offs

This is a high-end desktop application. The new browser download includes locally hosted image maps and an HDR sky. It prioritizes depth and close inspection over first-load size. A map and free flight replace the old menu of modes. The old crypt, elevator, construction timeline, bilingual switch, weather, touch joystick and photography editor are outside this replacement. Walking uses rectangular boundaries at ground level and separate rules on the staircase, gallery and bell bridge. Free flight ignores walls. The new guided walks use the same navigation as free exploration. Spatial audio is synthesized, opt-in and uncalibrated. Because the new application generates its own meshes, visual similarity to any specific historical state requires independent validation.

Six independent review rounds are recorded in [the review log](REVIEW.md).

The original build passed locally. I could not run its Python layout check or Blender export because these executables were unavailable. The web build needs neither. Blender 4.5.9 LTS was subsequently installed locally and tested with the new authoring and comparison tools.
