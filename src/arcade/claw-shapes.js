// Shared dimensions are the source of truth for the visual mesh and collision bodies.
// The plush is deliberately constructed from soft, rounded volumes; its collision
// volumes cover the fabric, not a single invisible bounding sphere.
export const total = 22;
export const kinds = ['bear', 'bunny', 'panda', 'kitten'];
export const bin = { x: 3.35, z: 2.55, height: 5.95 };
export const chute = { x: -2.27, z: 1.47, width: 2.0, depth: 1.90 };
// Glass walls stand just outside the opening, leaving the full chute clear.
export const guardHeight = 1.25;
export const guardThickness = .10;
export const guardPanels = [
  {x:chute.x+chute.width/2+guardThickness/2,z:chute.z,w:guardThickness,d:chute.depth+guardThickness},
  {x:chute.x,z:chute.z-chute.depth/2-guardThickness/2,w:chute.width,d:guardThickness},
];
export const aimSeconds = 30;
export const rest = 5.03;
export const fingerRadius = .10;
export const pivotRadius = .245;
export const openAngle = -.52;
export const closedAngle = .20;
export const fingerYaw = i => i * 2 * Math.PI / 3 + Math.PI + .20;
// Finger centreline in hinge coordinates. A spherical chain along the exact
// same line that is drawn as a swept tube prevents thin fingers tunnelling.
export const fingerPath = [
  [0,0,0], [0,-.22,.29], [0,-.53,.43],
  [0,-.84,.42], [0,-1.08,.25], [0,-1.18,.06],
];
export function fingerSamples(spacing = .09) {
  const samples = [fingerPath[0]];
  for(let i=1;i<fingerPath.length;i++){
    const a=fingerPath[i-1],b=fingerPath[i];
    const n=Math.ceil(Math.hypot(...b.map((v,j)=>v-a[j]))/spacing);
    for(let j=1;j<=n;j++)samples.push(a.map((v,k)=>v+(b[k]-v)*j/n));
  }
  return samples;
}
export function toyParts(kind) {
  // Coordinates relative to centre of mass. All collision spheres are visibly
  // represented by matching fabric sections (decorative details stay inside).
  const parts = [
    {name:'body',x:0,y:-.17,z:0,r:.43},
    {name:'head',x:0,y:.38,z:.025,r:.53},
    {name:'armL',x:-.39,y:-.16,z:.055,r:.20},
    {name:'armR',x:.39,y:-.16,z:.055,r:.20},
    {name:'footL',x:-.23,y:-.47,z:.20,r:.22},
    {name:'footR',x:.23,y:-.47,z:.20,r:.22},
  ];
  for(const side of [-1,1]){
    if(kind==='bunny'){
      parts.push({name:'ear',x:side*.25,y:.82,z:0,r:.17},
                 {name:'ear',x:side*.29,y:1.03,z:0,r:.16});
    } else {
      parts.push({name:'ear',x:side*.37,y:.73,z:0,r:kind==='kitten'?.15:.175});
    }
  }
  return parts;
}
export function toySpec(id){
  return {id,kind:kinds[(id+Math.floor(id/4))%kinds.length],
    scale:[.91,1,.95,1.06,.88,1.02][id%6],
    color:['#c78a4e','#e08fa9','#ad9cdd','#64b8ad','#e6b65f','#d5a178'][id%6]};
}

// Joystick directions remain relative to the screen after orbiting.
export function cameraInput(x,z,yaw){
  return [x*Math.cos(yaw)+z*Math.sin(yaw),-x*Math.sin(yaw)+z*Math.cos(yaw)];
}
