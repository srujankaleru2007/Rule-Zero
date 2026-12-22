# Phase 9 — Physics, graphics and character polish

## Implementation status

The solo slice now uses Rapier terrain and landmark collision, an articulated
procedural explorer, dimension-specific scenery, sky shading, shadows and bloom.
Automated physics and Director tests pass. Visual review and performance
profiling in a desktop browser remain outstanding. Multiplayer remains a later
phase.

## Goal

Make the solo slice feel responsive, visually distinctive and readable while preserving the whole-world shift and geographical continuity.

## 9A — Physics and movement

- Replace the basic height-based controller with a capsule and Rapier character controller.
- Add terrain and landmark colliders, slope limits, step climbing, ground snapping and reliable jumping.
- Tune acceleration, braking, ice traction and gravity within bounded Director values.
- Use a fixed simulation timestep and reconcile colliders safely during shifts.
- Add camera obstruction checks and verify the player cannot become trapped.

## 9B — Graphics

- Establish a coherent art direction with volcanic and glacial reference boards.
- Improve terrain silhouettes, layered materials, lighting, shadows and atmospheric depth.
- Add restrained bloom for lava and energy, heat distortion or snow particles, and a readable shift effect.
- Add quality presets and reduced-motion support. Profile frame time and reduce effects on slower devices.

## 9C — Character design

- Design an original expedition suit with a recognizable silhouette and fire/ice lighting readability.
- Create a low-poly or optimized stylized 3D model with a rig.
- Supply idle, walk, run, jump and landing animations. Blend clips with Three.js AnimationMixer.
- Export a GLB with materials and animations. Check scale, orientation, pivots and license provenance.
- Keep the current procedural avatar as a loading and failure fallback.

## Packages and tools

- Recommended npm dependency: @dimforge/rapier3d-compat for physics. Verify initialization and production build compatibility.
- Existing three package includes addons such as GLTFLoader, EffectComposer, RenderPass and UnrealBloomPass. No additional graphics package is required for these.
- Blender is an optional external modeling and animation tool. Its glTF export supports GLB. A model can also be created procedurally.
- Optional asset compression can be evaluated after measuring model size. No paid tools or browser extensions are required.

## Acceptance checks

- Walk, run, jump, land and slide on both surfaces without falling through terrain or getting stuck.
- Camera avoids major obstacles. Shifts preserve geographical position and facing with safe ground reconciliation.
- Both dimensions remain clearly distinguishable and hazards remain readable.
- Character animations switch smoothly and the model loads in the production build.
- Test reduced motion and quality settings on a desktop browser. Record frame timing and any limitations.

## Order

Complete movement and collision first, then character asset integration, then rendering effects and performance tuning. Keep multiplayer and deployment in their later phases.
