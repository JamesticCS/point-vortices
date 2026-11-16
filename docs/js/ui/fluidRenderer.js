import { ADVECT_DYE_FRAGMENT, DISPLAY_FRAGMENT, FULL_SCREEN_VERTEX, MAX_FLUID_VORTICES } from './fluidShaders.js';

const GEOMETRY_KIND = { free: 0, wall: 1, cylinder: 2, periodic: 3, 'two-layer': 4 };
const MAX_DYE_WIDTH = 1100;
const DYE_RESOLUTION = 0.75;
const SMOOTHING_RADIUS = 0.03;

// The "Fluid" view: a dye texture carried by the flow, on the GPU (WebGL 2).
// Each frame, every texel looks back along the velocity field and takes the dye
// it finds there, so the picture is the actual transport of fluid.
export class FluidRenderer {
  static isSupported() {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  }

  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false });
    this.gl = gl;
    const floatTargets = Boolean(gl.getExtension('EXT_color_buffer_float'));
    this.textureFormat = floatTargets
      ? { internal: gl.RGBA16F, type: gl.HALF_FLOAT }
      : { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE };
    this.advectProgram = createProgram(gl, FULL_SCREEN_VERTEX, ADVECT_DYE_FRAGMENT);
    this.displayProgram = createProgram(gl, FULL_SCREEN_VERTEX, DISPLAY_FRAGMENT);
    this.uniforms = uniformLocations(gl, this.advectProgram, [
      'previousDye', 'vortices', 'vortexCount', 'geometryKind', 'geometryParameters', 'view', 'previousView',
      'timeStep', 'restart', 'smoothingRadius', 'fluidColor', 'bandColor', 'positiveColor', 'negativeColor',
    ]);
    this.displayUniforms = uniformLocations(gl, this.displayProgram, ['dyeTexture', 'texelSize']);
    this.vortexData = new Float32Array(4 * MAX_FLUID_VORTICES);
    this.createFullScreenTriangle();
    this.targets = [];
    this.needsRestart = true;
  }

  createFullScreenTriangle() {
    const { gl } = this;
    this.vertexArray = gl.createVertexArray();
    gl.bindVertexArray(this.vertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    for (const program of [this.advectProgram, this.displayProgram]) {
      const location = gl.getAttribLocation(program, 'position');
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    }
  }

  resize(width, height) {
    const { gl } = this;
    const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(width * pixelRatio);
    this.canvas.height = Math.round(height * pixelRatio);
    const scale = Math.min(DYE_RESOLUTION, MAX_DYE_WIDTH / width);
    const dyeWidth = Math.max(1, Math.round(width * scale));
    const dyeHeight = Math.max(1, Math.round(height * scale));
    for (const target of this.targets) {
      gl.deleteTexture(target.texture);
      gl.deleteFramebuffer(target.framebuffer);
    }
    this.targets = [0, 1].map(() => createTarget(gl, dyeWidth, dyeHeight, this.textureFormat));
    this.dyeSize = [dyeWidth, dyeHeight];
    this.restart();
  }

  restart() {
    this.needsRestart = true;
    this.previousView = null;
  }

  // Advance the dye by `timeStep` of simulated time and draw it.
  render(simulation, view, timeStep, colors) {
    const { gl, uniforms } = this;
    const currentView = [view.centerX, view.centerY, view.width / 2 / view.scale, view.height / 2 / view.scale];
    const [source, destination] = this.targets;

    gl.useProgram(this.advectProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination.framebuffer);
    gl.viewport(0, 0, ...this.dyeSize);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, source.texture);
    gl.uniform1i(uniforms.previousDye, 0);
    this.uploadVortices(simulation);
    this.uploadGeometry(simulation.geometry);
    gl.uniform4fv(uniforms.view, currentView);
    gl.uniform4fv(uniforms.previousView, this.previousView ?? currentView);
    gl.uniform1f(uniforms.timeStep, timeStep);
    gl.uniform1i(uniforms.restart, this.needsRestart ? 1 : 0);
    gl.uniform1f(uniforms.smoothingRadius, SMOOTHING_RADIUS);
    gl.uniform3fv(uniforms.fluidColor, rgb(colors.stage));
    gl.uniform3fv(uniforms.bandColor, mix(colors.stage, colors.soft, 0.3));
    gl.uniform3fv(uniforms.positiveColor, rgb(colors.pos));
    gl.uniform3fv(uniforms.negativeColor, rgb(colors.neg));
    gl.bindVertexArray(this.vertexArray);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(this.displayProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, destination.texture);
    gl.uniform1i(this.displayUniforms.dyeTexture, 0);
    gl.uniform2f(this.displayUniforms.texelSize, 1 / this.dyeSize[0], 1 / this.dyeSize[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    this.targets.reverse();
    this.previousView = currentView;
    this.needsRestart = false;
  }

  uploadVortices(simulation) {
    const count = Math.min(simulation.count, MAX_FLUID_VORTICES);
    const { positions, model } = simulation;
    for (let i = 0; i < count; i++) {
      this.vortexData.set([positions[2 * i], positions[2 * i + 1], model.circulations[i], model.layers[i]], 4 * i);
    }
    this.gl.uniform4fv(this.uniforms.vortices, this.vortexData);
    this.gl.uniform1i(this.uniforms.vortexCount, count);
  }

  uploadGeometry(geometry) {
    const { gl, uniforms } = this;
    const { kind } = geometry;
    gl.uniform1i(uniforms.geometryKind, GEOMETRY_KIND[kind]);
    const parameters = {
      cylinder: [geometry.radius, geometry.freeStreamSpeed],
      periodic: [geometry.period, 0],
      'two-layer': [geometry.deformationRadius, 0],
    }[kind] ?? [0, 0];
    gl.uniform2fv(uniforms.geometryParameters, parameters);
  }
}

// Theme colours arrive as CSS "rgb(r, g, b)" strings.
function rgb(cssColor) {
  return cssColor.match(/[\d.]+/g).slice(0, 3).map(value => Number(value) / 255);
}

function mix(a, b, t) {
  const [from, to] = [rgb(a), rgb(b)];
  return from.map((value, i) => value + (to[i] - value) * t);
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

function createProgram(gl, vertexSource, fragmentSource) {
  const program = gl.createProgram();
  gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource));
  gl.bindAttribLocation(program, 0, 'position');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

function uniformLocations(gl, program, names) {
  return Object.fromEntries(names.map(name => [name, gl.getUniformLocation(program, name)]));
}

function createTarget(gl, width, height, format) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, format.internal, width, height, 0, gl.RGBA, format.type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  return { texture, framebuffer };
}
