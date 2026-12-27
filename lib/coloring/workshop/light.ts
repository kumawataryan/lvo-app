import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, Vector4, type Texture } from "three";
import { once, seeded } from "../canvas";

// The daylight everything is seen in, and what things are made of. There is one light for all: a tall window on the
// upper left, a pale wall on the right and a white table below. It is worked out in one small shader, so there is only one
// program to prepare, a picture costs next to nothing, and a color comes out as the child picked it: a surface that looks
// at us has exactly its own color, and only the sides grow lighter or darker.

export type Finish = {
  /** How clearly the window mirrors in it, 0 to 1, and how blurred. */
  shine: number;
  blur: number;
  metal?: boolean;
  /** Light goes in and comes out on the far side, as in wax, rubber and water. */
  glow?: number;
  /** Fibers and hairs: how often they repeat around and along, how much they color, how deep they are. */
  fibers?: [around: number, along: number, tone: number, depth: number];
  /** Specks of dust instead of fibers. */
  dusty?: boolean;
  /** Small flakes that flash when they are turned. */
  sparkle?: number;
  /** A clear wall around what is seen, like the tube of the glitter. */
  clear?: number;
};

/** Which way things are turned on the screen, for the light stays where it is, and how bright it is. The same for all, set before each picture. */
const turned = { value: new Vector3(1, 0, 1) };
export const setLight = (degrees: number, strength: number) => { const angle = (degrees * Math.PI) / 180; turned.value.set(Math.cos(angle), Math.sin(angle), strength); };

const VERTEX = /* glsl */ `
attribute float open;
varying vec3 vNormal, vPlace;
varying vec2 vUv;
varying float vOpen;
void main() {
  vUv = uv;
  vOpen = open;
  vNormal = normalMatrix * normal;
  vec4 place = modelViewMatrix * vec4(position, 1.0);
  vPlace = place.xyz;
  gl_Position = projectionMatrix * place;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 color;
uniform sampler2D map, grain, relief;
uniform vec3 turned;
uniform vec4 finish; // shine, blur, metal, glow
uniform vec4 fibers; // around, along, tone, depth
uniform vec4 raised; // the gray that is lowest, the gray that is highest, depth, dusty
uniform vec2 extra;  // sparkle, clear
varying vec3 vNormal, vPlace;
varying vec2 vUv;
varying float vOpen;

float fiber(vec2 uv) { vec4 both = texture2D(grain, uv * fibers.xy); return mix(both.g, both.r, raised.w); }

float height(vec2 uv) {
  float high = fibers.w * fiber(uv);
  if (raised.z != 0.0) high += raised.z * clamp((texture2D(relief, uv, 1.4).r - raised.x) / (raised.y - raised.x), 0.0, 1.0);
  return high;
}

// Leans the surface the way its small hills do.
vec3 uneven(vec3 normal) {
  vec3 px = dFdx(vPlace), py = dFdy(vPlace);
  vec3 a = cross(py, normal), b = cross(normal, px);
  float area = dot(px, a), here = height(vUv);
  vec2 climb = vec2(height(vUv + dFdx(vUv)) - here, height(vUv + dFdy(vUv)) - here);
  return normalize(abs(area) * normal - sign(area) * (climb.x * a + climb.y * b));
}

vec3 onScreen(vec3 v) { return vec3(v.x * turned.x + v.y * turned.y, v.y * turned.x - v.x * turned.y, v.z); }
float band(float away, float wide, float blur) { return 1.0 - smoothstep(wide - blur, wide + blur, abs(away)); }
float random(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec3 normal = normalize(vNormal);
  if (fibers.w != 0.0 || raised.z != 0.0) normal = uneven(normal);
  vec3 eye = normalize(-vPlace);
  float facing = clamp(dot(normal, eye), 0.0, 1.0), edge = 1.0 - facing;
  vec3 mirror = onScreen(reflect(-eye, normal));
  normal = onScreen(normal);

  vec3 paint = color * texture2D(map, vUv).rgb * (1.0 + fibers.z * (fiber(vUv) - 0.5));
  // Pure white would swallow the light: it is kept a little below, so its form shows.
  float pale = min(paint.r, min(paint.g, paint.b));
  pale = smoothstep(0.45, 1.0, pale);
  paint *= 1.0 - 0.12 * pale;

  // Daylight on the surface itself: 1 where it looks at us.
  float window = clamp((dot(normal, vec3(-0.5, 0.52, 0.69)) + 0.5) / 1.5, 0.0, 1.0);
  float light = mix(0.36 + 0.82 * window, 1.0, 0.36 * pale) * (1.0 - (0.16 + 0.16 * pale) * edge * edge);
  float through = pow(clamp(dot(normal, vec3(0.5, -0.62, 0.3)) * 0.5 + 0.5, 0.0, 1.0), 3.0);
  light = mix(light, 0.86 + 0.6 * through, finish.w * 0.62) * vOpen * turned.z;

  // The window, mirrored: sharp in wet paint, wide and faint in rubber.
  float around = atan(mirror.x, mirror.z), blur = finish.y;
  float glass = band(around + 0.95, 0.26, 0.05 + blur) * band(mirror.y - 0.18, 0.62, 0.1 + blur);
  float wall = band(around - 1.95, 0.4, 0.3 + blur) * band(mirror.y, 0.7, 0.35), wet = 1.0 - smoothstep(0.04, 0.11, blur);
  float rim = pow(edge, 5.0);

  vec3 seen;
  if (finish.z > 0.5) {
    // Metal shows only what is around it: the window with a dark frame, the dim room in front, the wall.
    float room = 0.7 + 0.12 * smoothstep(-0.7, 0.8, mirror.y) + 0.6 * band(around - 1.9, 0.45, 0.55) - 0.2 * band(around + 1.9, 0.2, 0.3) - 0.36 * band(abs(around) - 3.14, 0.3, 0.4);
    seen = (paint * room + 0.62 * glass) * vOpen;
  } else {
    // Shade keeps the strength of a color instead of turning it gray.
    seen = pow(paint, vec3(1.0 + 0.32 * (1.0 - light))) * light * mix(vec3(1.0), vec3(1.01, 0.95, 1.05), clamp(1.0 - light, 0.0, 1.0));
    if (extra.y > 0.0) seen = mix(seen, vec3(0.8, 0.86, 0.94) * light, extra.y * smoothstep(0.42, 0.9, edge));
    seen += finish.x * (0.68 * glass + (0.015 + 0.09 * wet) * wall + 0.4 * rim * (0.35 + 0.65 * window)) * mix(1.0, vOpen, 0.7);
  }
  if (extra.x > 0.0) {
    vec2 spot = mat2(0.8, 0.6, -0.6, 0.8) * vUv * 46.0, cell = floor(spot);
    vec3 flake = normalize(vec3(random(cell), random(cell + 17.0), random(cell + 41.0)) - vec3(0.5, 0.5, 0.1));
    seen += extra.x * pow(clamp(dot(flake, mirror), 0.0, 1.0), 22.0) * (1.0 - smoothstep(0.2, 0.5, length(spot - cell - 0.5)));
  }
  gl_FragColor = vec4(seen, 1.0);
  #include <colorspace_fragment>
  // Long soft shades would show steps without it.
  gl_FragColor.rgb += (random(gl_FragCoord.xy) - 0.5) / 255.0;
}`;

/** Noise to make things of: green has long streaks for hairs and wood, red has specks of two sizes for dust. */
const grain = once(() => {
  const size = 128, random = seeded(7), data = new Uint8Array(size * size * 4), numbers = () => Float32Array.from({ length: size * size }, random);
  const streaks = numbers(), phase = numbers(), fine = numbers(), coarse = numbers();
  const at = (list: Float32Array, x: number, y: number) => list[(y % size) * size + (x % size)];
  // Between four numbers of a grid that is `step` pixels wide.
  const soft = (list: Float32Array, x: number, y: number, step: number) => {
    const cells = size / step, left = Math.floor(x / step), top = Math.floor(y / step), tx = x / step - left, ty = y / step - top;
    const row = (line: number) => at(list, left % cells, line % cells) * (1 - tx) + at(list, (left + 1) % cells, line % cells) * tx;
    return row(top) * (1 - ty) + row(top + 1) * ty;
  };
  const streak = (column: number, y: number) => { const fade = 0.5 + 0.5 * Math.sin((y / size + at(phase, column, 0)) * Math.PI * 2); return at(streaks, column, 0) * fade + at(streaks, column, 1) * (1 - fade); };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pixel = (y * size + x) * 4;
      data[pixel] = (soft(fine, x, y, 2) * 0.75 + soft(coarse, x, y, 8) * 0.25) * 255;
      data[pixel + 1] = (streak(x, y) * 0.6 + streak(x + 1, y) * 0.4) * 255;
    }
  }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
});

/** For everything that has no pattern. */
const blank = once(() => {
  const texture = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
});

export class Coat extends ShaderMaterial {
  constructor({ shine, blur, metal = false, glow = 0, fibers = [1, 1, 0, 0], dusty = false, sparkle = 0, clear = 0 }: Finish, color = "#FFFFFF") {
    super({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        color: { value: new Color(color) }, map: { value: blank() }, grain: { value: grain() }, relief: { value: blank() }, turned,
        finish: { value: new Vector4(shine, blur, metal ? 1 : 0, glow) }, fibers: { value: new Vector4(...fibers) }, raised: { value: new Vector4(0, 1, 0, dusty ? 1 : 0) }, extra: { value: new Vector2(sparkle, clear) },
      },
    });
  }

  tint(color: string) { (this.uniforms.color.value as Color).set(color); }
  /** A pattern instead of a plain color. */
  wear(map: Texture | null) { this.uniforms.map.value = map ?? blank(); }
  /** Lifts the parts of a gray picture that are lighter than `low`, up to `depth` where it reaches `high`. */
  emboss(relief: Texture | null, low = 0, high = 1, depth = 0) {
    this.uniforms.relief.value = relief ?? blank();
    const raised = this.uniforms.raised.value as Vector4;
    raised.set(low, high, relief ? depth : 0, raised.w);
  }
}
