// How the model is painted: every grain of the ground is worked out for the pixel it falls on, so the map stays as
// sharp from close by as from above. Colours are those of the game's battlefield.

import { CLEARING_FRAGMENT, CLEARING_VERTEX } from "../clearing-gl"
import { SIGHT_FRAGMENT } from "../sight-gl"

/** Random numbers and soft noise shared by both painters. */
const NOISE = `
float hash(ivec2 p) {
  uvec2 q = uvec2(p) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15;
  return float(n * 2246822519u) * (1. / 4294967296.);
}
float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = p - cell;
  f = f * f * (3. - 2. * f);
  ivec2 i = ivec2(cell);
  return mix(mix(hash(i), hash(i + ivec2(1, 0)), f.x), mix(hash(i + ivec2(0, 1)), hash(i + ivec2(1, 1)), f.x), f.y);
}
// Finer grain fades out before it is smaller than a pixel.
float grain(vec2 p, float pixel) {
  float sum = 0.;
  float part = .5;
  float total = 0.;
  for (int i = 0; i < 5; i++) {
    float kept = part * (1. - smoothstep(.35, .9, pixel));
    sum += kept * noise(p);
    total += part;
    sum += (part - kept) * .5;
    p = mat2(1.62, 1.18, -1.18, 1.62) * p + 7.3;
    pixel *= 2.;
    part *= .5;
  }
  return sum / total;
}`

/** Sunlight and shadow, the same for the ground and what stands on it. */
const SUN = `
uniform highp sampler2DShadow shadows;
uniform vec3 sun;
float lightAt(vec4 at) {
  vec3 p = at.xyz / at.w * .5 + .5;
  if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) return 1.;
  float sum = 0.;
  vec2 texel = 1.2 / vec2(textureSize(shadows, 0));
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) sum += texture(shadows, vec3(p.xy + vec2(x, y) * texel, p.z));
  return sum / 9.;
}`

export const LAND_VERTEX = `#version 300 es
in vec3 point;
uniform mat4 view;
uniform mat4 fromSun;
out vec3 place;
out vec4 inShadow;
void main() {
  gl_Position = view * vec4(point, 1.);
  inShadow = fromSun * vec4(point, 1.);
  place = point;
}`

export const LAND_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
in vec3 place;
in vec4 inShadow;
uniform sampler2D ground;
uniform sampler2D places;
uniform sampler2D lit;
uniform float margin;
uniform float fade;
uniform bool water;
uniform vec3 bases[2];
out vec4 color;
${NOISE}
${SUN}
${SIGHT_FRAGMENT}
// The slab of a paved road a point lies on: how far it is from the slab's edge, and the slab's own number.
vec2 slab(vec2 p, float pixel) {
  ivec2 cell = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 best = vec2(9.);
  vec2 nearest = vec2(0.);
  ivec2 mine = ivec2(0);
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      ivec2 n = ivec2(x, y);
      vec2 r = vec2(n) + .5 + .42 * (vec2(hash(cell + n), hash(cell + n + 91)) * 2. - 1.) - f;
      float d = dot(r, r);
      if (d < best.x) { best.x = d; nearest = r; mine = n; }
    }
  float edge = 9.;
  for (int y = -2; y <= 2; y++)
    for (int x = -2; x <= 2; x++) {
      ivec2 n = mine + ivec2(x, y);
      if (x == 0 && y == 0) continue;
      vec2 r = vec2(n) + .5 + .42 * (vec2(hash(cell + n), hash(cell + n + 91)) * 2. - 1.) - f;
      edge = min(edge, dot(.5 * (nearest + r), normalize(r - nearest)));
    }
  return vec2(edge, hash(cell + mine + 17));
}
void main() {
  vec2 p = place.xy;
  vec2 at = (p + margin) / (100. + 2. * margin);
  vec4 g = texture(ground, at);
  vec4 s = texture(places, at);
  float pixel = length(fwidth(p));
  float side = s.w;
  float soft = grain(p * .35, pixel * .35);
  float fine = grain(p * 2.4, pixel * 2.4);
  float bank = g.x + (noise(p * 1.7) - .5) * .5 + (noise(p * 5.3) - .5) * .16;
  vec3 paint;
  float shine = 0.;

  if (water) {
    if (bank > .1) discard;
    float deep = smoothstep(.1, -3.2, bank);
    vec2 flow = vec2(p.x + p.y, p.y - p.x) * .7;
    float ripple = noise(flow * vec2(.55, 1.9) + soft * 3.);
    paint = mix(vec3(.10, .43, .42), vec3(.012, .235, .315), deep);
    paint += (ripple - .5) * vec3(.03, .085, .08);
    float glint = smoothstep(.88, .96, noise(flow * vec2(1.1, 4.2) + ripple * 3.)) * (1. - smoothstep(.3, .8, pixel * 5.));
    paint += glint * vec3(.07, .20, .20) * (.35 + deep * .5);
    // A pale line of foam along the bank.
    float foam = 1. - smoothstep(.0, .22 + pixel, abs(bank + .12));
    paint = mix(paint, vec3(.46, .74, .70), foam * .42);
    float light = lightAt(inShadow);
    paint = inSight(paint * mix(.62, 1., light), p);
    vec4 over = texture(lit, at);
    paint = paint * (1. - over.a) + over.rgb;
    color = vec4(paint, 1.) * mix(.72, .95, deep);
    return;
  }

  // Grass: broad patches, tufts, and single blades from close by.
  vec3 grass = mix(vec3(.205, .400, .268), vec3(.392, .560, .322), smoothstep(.25, .75, soft));
  grass = mix(grass, vec3(.470, .600, .350), smoothstep(.55, .85, grain(p * .16 + 40., pixel * .16)) * .55);
  grass *= .80 + .40 * fine;
  float blade = noise(vec2(p.x * 9. + noise(p * .9) * 4., p.y * 2.3)) - .5;
  grass += blade * vec3(.075, .110, .050) * (1. - smoothstep(.3, .9, pixel * 9.));
  // The jungle lies in a cooler light than the lanes.
  float jungle = smoothstep(3., 9., g.y);
  grass = mix(grass, grass * vec3(.78, .90, 1.02), jungle * .75);
  paint = grass;

  // Bare earth round the camps and at the foot of rocks.
  float camp = 1. - smoothstep(1.6, 4.2, s.y + (soft - .5) * 3.);
  float worn = clamp(camp + (1. - smoothstep(.0, 1.1, g.w + (fine - .5) * .8)) * .6, 0., 1.);
  vec3 earth = mix(vec3(.300, .352, .330), vec3(.420, .452, .400), fine) * (.86 + soft * .3);
  paint = mix(paint, earth, worn * .62);

  // Lanes: worn slabs in the grass, more of them along the middle.
  float road = g.y + (soft - .5) * 1.6;
  if (road < 4.2) {
    vec2 bent = p * .62 + vec2(noise(p * .5), noise(p * .5 + 31.)) * 1.1;
    vec2 piece = slab(bent, pixel);
    float laid = step(piece.y, mix(.98, .16, smoothstep(.6, 3.6, road)));
    float gap = .055 + fine * .05;
    float stoneAt = smoothstep(gap, gap + .035 + pixel * .6, piece.x) * laid * (1. - smoothstep(3.2, 3.9, road));
    vec3 worked = mix(vec3(.375, .440, .470), vec3(.530, .565, .570), piece.y / .98);
    worked *= .84 + fine * .32;
    // A lit upper edge and a dark lower one make the slab stand out of the grass.
    worked += (smoothstep(.0, .12, piece.x - gap) - .85) * .10;
    paint = mix(paint * mix(1., .82, laid * (1. - stoneAt) * (1. - smoothstep(2.6, 3.8, road))), worked, stoneAt * .86);
  }

  // The floor of a base: flowing cream stone among grass for blue, cracked stone with fire under it for red.
  float floorAt = g.z + (soft - .5) * 1.4;
  if (floorAt < 1.) {
    bool red = side > .5;
    vec3 base = red ? bases[1] : bases[0];
    vec2 from = p - base.xy;
    float far = length(from);
    float inner = 1. - smoothstep(-.1, .5, floorAt);
    if (red) {
      vec2 bent = p * .30 + vec2(noise(p * .33), noise(p * .33 + 31.)) * 1.5;
      vec2 piece = slab(bent, pixel);
      vec3 worked = mix(vec3(.560, .535, .480), vec3(.720, .690, .610), piece.y) * (.86 + fine * .26);
      worked *= .93 + .10 * smoothstep(.02, .10, piece.x);
      float crack = 1. - smoothstep(.012, .034 + pixel * .3, piece.x);
      float corner = smoothstep(9., 2., min(100. - p.x, p.y) + (soft - .5) * 5.);
      vec3 seam = mix(vec3(.30, .26, .24), vec3(1., .36, .10), corner);
      worked = mix(worked, seam, crack * .85);
      shine += crack * corner;
      float ring = abs(fract(far * .16) - .5);
      worked *= 1. - .16 * (1. - smoothstep(.0, .03 + pixel * .1, ring)) * step(far, 17.);
      paint = mix(paint, worked, inner);
    } else {
      // Flames of stone that run out from the altar, thinner the further they get.
      float turn = atan(from.y, from.x);
      float flow = turn * 3. + sin(far * .42 + turn * 2.) * 1.15 + (noise(p * .22) - .5) * 3.4;
      float wave = abs(fract(flow / 3.14159 * 1.5) - .5) * 2.;
      float cover = mix(.12, .66, smoothstep(4., 21., far)) + (soft - .5) * .26 + smoothstep(-3., .4, floorAt) * .3;
      float body = smoothstep(cover, cover + .05 + pixel * .12, wave);
      vec3 worked = mix(vec3(.470, .555, .545), vec3(.690, .705, .650), smoothstep(cover, 1., wave)) * (.88 + fine * .22);
      float line = abs(fract(flow / 3.14159 * 4.5) - .5) * 2.;
      worked *= 1. - .20 * (1. - smoothstep(.0, .10 + pixel * .5, line));
      vec3 moss = mix(vec3(.265, .455, .390), vec3(.375, .560, .440), fine);
      paint = mix(paint, mix(moss, worked, body), inner);
    }
    // A kerb round the red floor; the blue one runs out into the grass.
    float kerb = 1. - smoothstep(.0, .16 + pixel, abs(floorAt - .1) - .12);
    paint = mix(paint, vec3(.62, .52, .44), red ? kerb * .7 : 0.);
  }

  // The caves of the big monsters: dark stone with light in its cracks.
  float cave = 1. - smoothstep(4.6, 7.6, s.z + (soft - .5) * 3.);
  if (cave > 0.) {
    bool caesar = p.x < 50.;
    vec2 piece = slab(p * .52 + noise(p * .6) * 1.2, pixel);
    vec3 worked = caesar ? mix(vec3(.155, .140, .270), vec3(.250, .225, .380), fine)
                         : mix(vec3(.300, .345, .275), vec3(.455, .480, .370), fine);
    worked *= .85 + .2 * smoothstep(.02, .12, piece.x);
    float vein = (1. - smoothstep(.008, .040 + pixel * .5, piece.x)) * smoothstep(.45, .8, noise(p * .7 + 9.));
    vec3 ember = caesar ? vec3(.56, .26, 1.) : vec3(.42, .40, .95);
    worked = mix(worked, ember, vein * .9);
    paint = mix(paint, worked, cave);
    shine += vein * cave * .8;
  }

  // Round paving under every tower.
  if (s.x < 3.6) {
    float disc = 1. - smoothstep(2.25, 2.35 + pixel, s.x + (fine - .5) * .3);
    float ring = min(abs(s.x - 1.5), abs(s.x - 2.05));
    vec3 worked = (side > .5 ? vec3(.545, .505, .465) : vec3(.485, .555, .625)) * (.86 + fine * .28);
    worked *= 1. - .20 * (1. - smoothstep(.02, .07 + pixel, ring));
    paint = mix(paint, worked, disc * .72);
  }

  // The bank: wet sand down to a dark bed.
  paint = mix(paint, vec3(.420, .450, .350) * (.8 + fine * .4), 1. - smoothstep(.1, .9 + soft * .8, bank));
  paint = mix(paint, vec3(.080, .250, .260), 1. - smoothstep(-.8, .1, bank));

  float light = lightAt(inShadow);
  float under = mix(.70, 1., smoothstep(-.4, 1.3, g.w));
  paint *= mix(vec3(.50, .56, .74), vec3(1.10, 1.07, .98), light) * under;
  paint = inSight(paint + shine * mix(vec3(0.), paint, .5) * .8, p);
  vec4 over = texture(lit, at);
  paint = paint * (1. - over.a) + over.rgb;
  float past = max(max(-p.x, p.x - 100.), max(-p.y, p.y - 100.));
  paint *= mix(vec3(1.), vec3(.42, .50, .72), smoothstep(-.5, 3.5, past));
  float shown = 1. - smoothstep(2.5, fade, past + (soft - .5) * 3.);
  color = vec4(paint * shown, shown);
}`

/** The ground of a map that has pictures of it: their colours as they are, darker where a figure keeps the sun off. */
export const PICTURED_VERTEX = `#version 300 es
in vec3 point;
in float hidden;
uniform mat4 view;
uniform mat4 fromSun;
uniform mat4x3 first;
uniform mat4x3 second;
out vec3 inFirst;
out vec3 inSecond;
out vec4 inShadow;
out vec3 place;
out float missed;
${CLEARING_VERTEX}
void main() {
  place = cleared(point, first, second);
  gl_Position = view * vec4(place, 1.);
  inFirst = first * vec4(point, 1.);
  inSecond = second * vec4(point, 1.);
  inShadow = fromSun * vec4(place, 1.);
  missed = hidden;
}`

export const PICTURED_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
in vec3 inFirst;
in vec3 inSecond;
in vec4 inShadow;
in vec3 place;
in float missed;
uniform sampler2D firstPicture;
uniform sampler2D secondPicture;
uniform sampler2D lit;
uniform float behind;
uniform float margin;
uniform float fade;
out vec4 color;
${CLEARING_FRAGMENT}
${SUN}
${SIGHT_FRAGMENT}
void main() {
  vec3 a = texture(firstPicture, inFirst.xy / inFirst.z).rgb;
  vec3 b = texture(secondPicture, inSecond.xy / inSecond.z).rgb;
  vec3 ground = cleared(mix(a, b, max(missed, behind)), firstPicture, secondPicture, behind);
  ground = inSight(ground * mix(vec3(.46, .52, .66), vec3(1.), lightAt(inShadow)), place.xy);
  vec4 light = texture(lit, (place.xy + margin) / (100. + 2. * margin));
  light *= 1. - smoothstep(.14, .38, place.z);
  ground = ground * (1. - light.a) + light.rgb;
  float past = max(max(-place.x, place.x - 100.), max(-place.y, place.y - 100.));
  float shown = 1. - smoothstep(0.6, fade, past);
  color = vec4(ground * shown, shown);
}`

export const THING_VERTEX = `#version 300 es
in vec3 point;
in vec4 normal;
in vec4 paint;
uniform mat4 view;
uniform mat4 fromSun;
uniform vec3 sun;
uniform vec3 foot;
// The cosine and sine a figure is turned by.
uniform vec2 pose;
out vec3 place;
out vec4 inShadow;
out vec3 faces;
out vec4 look;
flat out int kind;
void main() {
  mat2 round = mat2(pose.x, pose.y, -pose.y, pose.x);
  place = vec3(round * point.xy, point.z) + foot;
  gl_Position = view * vec4(place, 1.);
  faces = vec3(round * normal.xy, normal.z);
  // Read the shadow a little off the surface on its sunny side, so it does not lie on itself.
  vec3 out_ = normalize(faces + 1e-4);
    inShadow = fromSun * vec4(place + (dot(out_, sun) < 0. ? -out_ : out_) * .09, 1.);
  look = paint;
  kind = int(normal.w * 127. + .5);
}`

export const THING_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
in vec3 place;
in vec4 inShadow;
in vec3 faces;
in vec4 look;
flat in int kind;
uniform vec3 eye;
uniform float fade;
uniform mat4x3 first;
uniform sampler2D firstPicture;
out vec4 color;
${NOISE}
${SUN}
${SIGHT_FRAGMENT}
void main() {
  vec3 n = normalize(faces);
  vec3 toEye = normalize(eye - place);
  float pixel = length(fwidth(place));
  vec3 flatFace = normalize(cross(dFdx(place), dFdy(place)));
  if (dot(flatFace, toEye) < 0.) flatFace = -flatFace;
  if (kind == 1) n = normalize(mix(n, flatFace, .82));
  if (kind == 3) n = flatFace;
  if (kind != 1 && kind != 3 && dot(n, toEye) < 0.) n = -n;
  vec3 paint = look.rgb;
  float glow = look.a;
  float light = lightAt(inShadow);
  float past = max(max(-place.x, place.x - 100.), max(-place.y, place.y - 100.));
  float shown = 1. - smoothstep(3., fade, past);
  // Read here for every kind, as a picture may only be read outside of a condition.
  vec3 onPicture = first * vec4(place, 1.);
  vec3 pictured = texture(firstPicture, onPicture.xy / onPicture.z).rgb;
  if (kind == 4) {
    // Lit already by the game: only what lies in the shadow of a tower or a monster gets darker.
    vec3 seen = inSight(pictured * paint * 2. * mix(vec3(.46, .52, .66), vec3(1.), light), place.xy);
    color = vec4(seen * shown, shown);
    return;
  }

  if (kind == 1) {
    // Stone: grain and thin cracks from the side the face looks to, moss where it looks up.
    vec2 over = abs(n.z) > .6 ? place.xy : abs(n.x) > abs(n.y) ? place.yz : place.xz;
    float coarse = grain(over * .9, pixel * .9);
    float fine = grain(over * 4.5 + 3., pixel * 4.5);
    paint *= .74 + coarse * .30 + fine * .24;
    float crack = 1. - smoothstep(.0, .05 + pixel * 1.5, abs(noise(over * 1.1 + coarse * 1.5) - .5));
    paint *= 1. - crack * .20 * (1. - smoothstep(.1, .4, pixel));
    float moss = smoothstep(.62, .95, n.z + (coarse - .5) * 1.1) * smoothstep(.42, .62, noise(place.xy * .55 + 5.));
    paint = mix(paint, vec3(.285, .445, .270) * (.75 + fine * .5), moss * .62);
    float foot = 1. - smoothstep(.0, .55, place.z + (coarse - .5) * .5);
    paint = mix(paint, vec3(.200, .300, .215) * (.7 + fine * .6), foot * .65);
  }
  float facing = dot(n, sun);
  float sunny = max(0., facing) * light;
  if (kind == 2) sunny = (.30 + .70 * abs(facing)) * light;
  vec3 sky = mix(vec3(.340, .390, .500), vec3(.620, .680, .780), n.z * .5 + .5);
  // The game lights its figures from the reader's side as well, so what faces them is never dark.
  float front = max(0., dot(n, normalize(vec3(-.25, .8, .5))));
  vec3 seen = paint * (sky * .92 + vec3(.22, .21, .20) * front + vec3(1.00, .94, .82) * sunny * .52);
  // Smooth things catch a soft light, cut ones a hard one.
  vec3 half_ = normalize(sun + toEye);
  if (kind == 0 || kind == 3) {
    float hard = kind == 3 ? 40. : 22.;
    seen += pow(max(0., dot(n, half_)), hard) * light * (kind == 3 ? .30 : .16);
    seen += pow(1. - max(0., dot(n, toEye)), 3.) * paint * .28;
  }
  // Light from within: brightest where the reader looks straight at it.
  float core = pow(max(0., dot(n, toEye)), 1.6);
  seen = mix(seen, mix(paint * .92, min(vec3(1.), paint * 1.25 + .16), core), glow);
  // What stands close to the ground gets less of the sky.
  seen *= mix(.70, 1., smoothstep(-.1, .9, place.z + glow));
  seen *= mix(vec3(1.), vec3(.62, .68, .86), smoothstep(1.5, 6., past));
  color = vec4(inSight(seen, place.xy) * shown, shown);
}`

export const SHADOW_VERTEX = `#version 300 es
in vec3 point;
uniform mat4 fromSun;
uniform vec3 foot;
uniform vec2 pose;
void main() {
  mat2 round = mat2(pose.x, pose.y, -pose.y, pose.x);
  gl_Position = fromSun * vec4(vec3(round * point.xy, point.z) + foot, 1.);
}`

export const SHADOW_FRAGMENT = `#version 300 es
precision mediump float;
void main() {}`
