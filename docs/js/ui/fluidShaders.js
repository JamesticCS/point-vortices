// GLSL for the dye view. The velocity field is evaluated exactly, per pixel,
// from the same Green's functions as js/physics/geometries (images included).

export const MAX_FLUID_VORTICES = 32;

export const FULL_SCREEN_VERTEX = `#version 300 es
in vec2 position;
out vec2 screenUv;
void main() {
  screenUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

export const ADVECT_DYE_FRAGMENT = `#version 300 es
precision highp float;

const int MAX_VORTICES = ${MAX_FLUID_VORTICES};
const int SUBSTEPS = 3;
const float TWO_PI = 6.28318530718;
const float FOUR_PI = 12.5663706144;

const int FREE = 0;
const int WALL = 1;
const int CYLINDER = 2;
const int PERIODIC = 3;
const int TWO_LAYER = 4;

uniform sampler2D previousDye;
uniform vec4 vortices[MAX_VORTICES];   // x, y, circulation, layer
uniform int vortexCount;
uniform int geometryKind;
uniform vec2 geometryParameters;       // cylinder: (radius, stream speed); periodic: (period, 0); two layers: (L_d, 0)
uniform vec4 view;                     // centre x, centre y, half width, half height, in world units
uniform vec4 previousView;
uniform float timeStep;                // simulated time since the last frame
uniform bool restart;
uniform float smoothingRadius;
uniform vec3 fluidColor;
uniform vec3 bandColor;
uniform vec3 positiveColor;
uniform vec3 negativeColor;

in vec2 screenUv;
out vec4 dye;

vec2 worldFromUv(vec2 uv, vec4 frame) { return frame.xy + (uv * 2.0 - 1.0) * frame.zw; }
vec2 uvFromWorld(vec2 p, vec4 frame) { return ((p - frame.xy) / frame.zw + 1.0) * 0.5; }

bool insideFluid(vec2 p) {
  if (geometryKind == WALL) return p.y > 0.0;
  if (geometryKind == CYLINDER) return dot(p, p) > geometryParameters.x * geometryParameters.x;
  return true;
}

float polynomial7(float t, float c0, float c1, float c2, float c3, float c4, float c5, float c6) {
  return c0 + t * (c1 + t * (c2 + t * (c3 + t * (c4 + t * (c5 + t * c6)))));
}

// Abramowitz & Stegun 9.8.3 and 9.8.7–8, as in js/math/besselK.js.
float besselI1(float x) {
  float t = (x / 3.75) * (x / 3.75);
  return x * polynomial7(t, 0.5, 0.87890594, 0.51498869, 0.15084934, 0.02658733, 0.00301532, 0.00032411);
}

float besselK1(float x) {
  if (x <= 2.0) {
    float y = x * x / 4.0;
    return log(x / 2.0) * besselI1(x)
      + polynomial7(y, 1.0, 0.15443144, -0.67278579, -0.18156897, -0.01919402, -0.00110404, -0.00004686) / x;
  }
  float y = 2.0 / x;
  return exp(-x) / sqrt(x)
    * polynomial7(y, 1.25331414, 0.23498619, -0.03655620, 0.01504268, -0.00780353, 0.00325614, -0.00068245);
}

vec2 logarithmicGreenGradient(vec2 d) {
  return -d / (TWO_PI * dot(d, d));
}

vec2 greenGradient(vec2 p, vec2 source, float sourceLayer) {
  vec2 d = p - source;
  if (geometryKind == WALL) {
    return logarithmicGreenGradient(d) - logarithmicGreenGradient(p - vec2(source.x, -source.y));
  }
  if (geometryKind == CYLINDER) {
    vec2 image = source * geometryParameters.x * geometryParameters.x / dot(source, source);
    return logarithmicGreenGradient(d) - logarithmicGreenGradient(p - image) + logarithmicGreenGradient(p);
  }
  if (geometryKind == PERIODIC) {
    // cosh a − cos b, written without cancellation (float32 loses it next to a vortex).
    float k = TWO_PI / geometryParameters.x;
    float sh = sinh(0.5 * k * d.y);
    float sn = sin(0.5 * k * d.x);
    float denominator = 2.0 * (sh * sh + sn * sn);
    return -k / (FOUR_PI * denominator) * vec2(sin(k * d.x), sinh(k * d.y));
  }
  if (geometryKind == TWO_LAYER) {
    // The dye shows the upper layer, layer 0.
    float r = length(d);
    float deformationRadius = geometryParameters.x;
    float sameLayer = sourceLayer < 0.5 ? 1.0 : -1.0;
    float radial = -(1.0 / r + sameLayer * besselK1(r / deformationRadius) / deformationRadius) / FOUR_PI;
    return radial * d / r;
  }
  return logarithmicGreenGradient(d);
}

vec2 separation(vec2 p, vec2 source) {
  vec2 d = p - source;
  if (geometryKind == PERIODIC) d.x -= geometryParameters.x * round(d.x / geometryParameters.x);
  return d;
}

vec2 velocity(vec2 p) {
  vec2 u = vec2(0.0);
  if (geometryKind == CYLINDER) {
    float a2 = geometryParameters.x * geometryParameters.x;
    float r4 = dot(p, p) * dot(p, p);
    u = geometryParameters.y * vec2(1.0 - a2 * (p.x * p.x - p.y * p.y) / r4, -2.0 * a2 * p.x * p.y / r4);
  }
  for (int i = 0; i < MAX_VORTICES; i++) {
    if (i >= vortexCount) break;
    vec4 v = vortices[i];
    vec2 gradient = greenGradient(p, v.xy, v.w);
    vec2 d = separation(p, v.xy);
    float r2 = dot(d, d);
    float smoothing = r2 / (r2 + smoothingRadius * smoothingRadius);
    u += v.z * smoothing * vec2(gradient.y, -gradient.x);
  }
  return u;
}

// Undisturbed fluid: faint bands that the flow stretches into marbling.
vec3 restingFluid(vec2 p) {
  float bands = 0.5 + 0.5 * sin(TWO_PI * (p.y / 0.55 + 0.15 * sin(TWO_PI * p.x / 2.3)));
  return mix(fluidColor, bandColor, bands * bands);
}

void main() {
  vec2 p = worldFromUv(screenUv, view);
  if (!insideFluid(p)) {
    dye = vec4(fluidColor, 1.0);
    return;
  }
  if (restart) {
    // A drop of ink around each vortex, ready to be wound up.
    vec3 color = restingFluid(p);
    for (int i = 0; i < MAX_VORTICES; i++) {
      if (i >= vortexCount) break;
      vec4 v = vortices[i];
      vec2 d = separation(p, v.xy);
      float radius = 0.32 * max(sqrt(abs(v.z) / TWO_PI), 0.6);
      float layerStrength = v.w < 0.5 ? 0.9 : 0.45;
      color = mix(color, v.z > 0.0 ? positiveColor : negativeColor, layerStrength * exp(-dot(d, d) / (radius * radius)));
    }
    dye = vec4(color, 1.0);
    return;
  }

  // Semi-Lagrangian step: follow the flow backwards and pick up the dye found there.
  vec2 origin = p;
  float h = timeStep / float(SUBSTEPS);
  for (int s = 0; s < SUBSTEPS; s++) {
    vec2 k1 = velocity(origin);
    vec2 k2 = velocity(origin - 0.5 * h * k1);
    origin -= h * k2;
  }
  vec2 uv = uvFromWorld(origin, previousView);
  bool seenBefore = all(greaterThanEqual(uv, vec2(0.0))) && all(lessThanEqual(uv, vec2(1.0))) && insideFluid(origin);
  vec3 color = seenBefore ? texture(previousDye, uv).rgb : restingFluid(origin);
  if (any(isnan(color)) || any(isinf(color))) color = restingFluid(p);

  // Each vortex sheds ink of its own colour (fainter from the lower layer).
  for (int i = 0; i < MAX_VORTICES; i++) {
    if (i >= vortexCount) break;
    vec4 v = vortices[i];
    vec2 d = separation(p, v.xy);
    float radius = 0.12 * max(sqrt(abs(v.z) / TWO_PI), 0.6);
    float layerStrength = v.w < 0.5 ? 1.0 : 0.4;
    float weight = layerStrength * exp(-dot(d, d) / (radius * radius));
    vec3 ink = v.z > 0.0 ? positiveColor : negativeColor;
    color = mix(color, ink, 1.0 - exp(-timeStep * 4.0 * weight));
  }
  dye = vec4(color, 1.0);
}`;

// Light the dye as if it were a slightly uneven liquid surface: brightness
// differences become a gentle relief, which reads as depth.
export const DISPLAY_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D dyeTexture;
uniform vec2 texelSize;
in vec2 screenUv;
out vec4 color;

float brightness(vec2 uv) {
  return dot(texture(dyeTexture, uv).rgb, vec3(0.299, 0.587, 0.114));
}

void main() {
  vec3 dye = texture(dyeTexture, screenUv).rgb;
  float dx = brightness(screenUv + vec2(texelSize.x, 0.0)) - brightness(screenUv - vec2(texelSize.x, 0.0));
  float dy = brightness(screenUv + vec2(0.0, texelSize.y)) - brightness(screenUv - vec2(0.0, texelSize.y));
  vec3 normal = normalize(vec3(-dx, -dy, 0.08));
  float light = dot(normal, normalize(vec3(-0.4, 0.6, 1.0)));
  color = vec4(dye * (0.82 + 0.25 * light), 1.0);
}`;
