"use client";

import { createElement, useEffect, useRef } from "react";

const vertexShader = `
attribute vec3 aPosition;
attribute vec3 aNormal;
uniform mat4 uViewProjection;
uniform mat4 uModel;
uniform vec3 uScale;
varying vec3 vNormal;
void main() {
  vec3 correctedNormal = aNormal / max(uScale, vec3(0.0001));
  vNormal = normalize(mat3(uModel) * correctedNormal);
  gl_Position = uViewProjection * uModel * vec4(aPosition, 1.0);
}`;

const fragmentShader = `
precision mediump float;
uniform vec4 uColor;
varying vec3 vNormal;
void main() {
  vec3 normal = normalize(vNormal);
  vec3 light = normalize(vec3(-0.42, 0.78, 0.9));
  float diffuse = max(dot(normal, light), 0.0);
  float rim = pow(1.0 - max(dot(normal, vec3(0.0, 0.0, 1.0)), 0.0), 2.0);
  vec3 lit = uColor.rgb * (0.34 + 0.66 * diffuse) + vec3(0.17, 0.2, 0.24) * rim;
  gl_FragColor = vec4(lit, uColor.a);
}`;

function makeSphere(latitudeBands = 20, longitudeBands = 28) {
  const positions = [];
  const normals = [];
  const indices = [];
  for (let lat = 0; lat <= latitudeBands; lat += 1) {
    const theta = (lat * Math.PI) / latitudeBands;
    const sinTheta = Math.sin(theta);
    const cosTheta = Math.cos(theta);
    for (let lon = 0; lon <= longitudeBands; lon += 1) {
      const phi = (lon * 2 * Math.PI) / longitudeBands;
      const x = Math.cos(phi) * sinTheta;
      const y = cosTheta;
      const z = Math.sin(phi) * sinTheta;
      positions.push(x, y, z);
      normals.push(x, y, z);
    }
  }
  for (let lat = 0; lat < latitudeBands; lat += 1) {
    for (let lon = 0; lon < longitudeBands; lon += 1) {
      const first = lat * (longitudeBands + 1) + lon;
      const second = first + longitudeBands + 1;
      indices.push(first, second, first + 1, second, second + 1, first + 1);
    }
  }
  return { positions, normals, indices };
}

function makeCone(segments = 28) {
  const positions = [0, 0.5, 0];
  const normals = [0, 1, 0];
  const indices = [];
  for (let index = 0; index <= segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    const x = Math.cos(angle) * 0.5;
    const z = Math.sin(angle) * 0.5;
    positions.push(x, -0.5, z);
    const normal = [Math.cos(angle), 0.5, Math.sin(angle)];
    const length = Math.hypot(...normal);
    normals.push(normal[0] / length, normal[1] / length, normal[2] / length);
  }
  for (let index = 1; index <= segments; index += 1) indices.push(0, index, index + 1);
  return { positions, normals, indices };
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    throw new Error("Unable to compile Christmas 3D shader");
  }
  return shader;
}

function createMesh(gl, geometry) {
  const vertexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geometry.positions), gl.STATIC_DRAW);
  const normalBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geometry.normals), gl.STATIC_DRAW);
  const indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(geometry.indices), gl.STATIC_DRAW);
  return { vertexBuffer, normalBuffer, indexBuffer, count: geometry.indices.length };
}

function identity() {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}

function multiply(a, b) {
  const out = new Float32Array(16);
  for (let column = 0; column < 4; column += 1) {
    for (let row = 0; row < 4; row += 1) {
      out[column * 4 + row] =
        a[row] * b[column * 4] +
        a[4 + row] * b[column * 4 + 1] +
        a[8 + row] * b[column * 4 + 2] +
        a[12 + row] * b[column * 4 + 3];
    }
  }
  return out;
}

function translate(x, y, z) {
  const out = identity();
  out[12] = x;
  out[13] = y;
  out[14] = z;
  return out;
}

function scaleMatrix(x, y, z) {
  const out = identity();
  out[0] = x;
  out[5] = y;
  out[10] = z;
  return out;
}

function rotateX(angle) {
  const out = identity();
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  out[5] = c;
  out[6] = s;
  out[9] = -s;
  out[10] = c;
  return out;
}

function rotateY(angle) {
  const out = identity();
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  out[0] = c;
  out[2] = -s;
  out[8] = s;
  out[10] = c;
  return out;
}

function rotateZ(angle) {
  const out = identity();
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  out[0] = c;
  out[1] = s;
  out[4] = -s;
  out[5] = c;
  return out;
}

function compose(x, y, z, rx, ry, rz, sx, sy, sz) {
  let out = translate(x, y, z);
  out = multiply(out, rotateY(ry));
  out = multiply(out, rotateX(rx));
  out = multiply(out, rotateZ(rz));
  return multiply(out, scaleMatrix(sx, sy, sz));
}

function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

export default function ChristmasPenguin3D({ mode, direction = 1 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, powerPreference: "low-power" });
    if (!gl) return undefined;

    let program;
    let animationFrame = 0;
    try {
      const vertex = compile(gl, gl.VERTEX_SHADER, vertexShader);
      const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentShader);
      program = gl.createProgram();
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Unable to link Christmas 3D scene");
    } catch {
      return undefined;
    }

    const sphere = createMesh(gl, makeSphere());
    const cone = createMesh(gl, makeCone());
    const attributes = {
      position: gl.getAttribLocation(program, "aPosition"),
      normal: gl.getAttribLocation(program, "aNormal"),
    };
    const uniforms = {
      viewProjection: gl.getUniformLocation(program, "uViewProjection"),
      model: gl.getUniformLocation(program, "uModel"),
      scale: gl.getUniformLocation(program, "uScale"),
      color: gl.getUniformLocation(program, "uColor"),
    };

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    const draw = (mesh, model, color, sx, sy, sz) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertexBuffer);
      gl.enableVertexAttribArray(attributes.position);
      gl.vertexAttribPointer(attributes.position, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normalBuffer);
      gl.enableVertexAttribArray(attributes.normal);
      gl.vertexAttribPointer(attributes.normal, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer);
      gl.uniformMatrix4fv(uniforms.model, false, model);
      gl.uniform3f(uniforms.scale, sx, sy, sz);
      gl.uniform4fv(uniforms.color, color);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    };

    const renderFrame = (timestamp) => {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.6);
      const width = Math.max(1, Math.round(canvas.clientWidth * pixelRatio));
      const height = Math.max(1, Math.round(canvas.clientHeight * pixelRatio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);
      const projection = perspective(Math.PI / 5, width / height, 0.1, 30);
      const view = translate(0, -0.12, -6.1);
      const vp = multiply(projection, view);
      gl.uniformMatrix4fv(uniforms.viewProjection, false, vp);

      const time = timestamp / 1000;
      const isTwerk = mode === "twerk";
      const isBoogie = mode === "boogie";
      const isMoonwalk = mode === "moonwalk";
      const isSpin = mode === "spin";
      const isKnock = mode === "knock";
      const isDance = mode === "dance" || isTwerk || isBoogie || isMoonwalk || isSpin;
      const isGag = mode === "gag" || mode === "escape";
      const bounce = mode === "static" ? 0 : isKnock
        ? Math.abs(Math.sin(time * 20)) * 0.025
        : isTwerk
        ? Math.abs(Math.sin(time * 10)) * 0.1 - 0.05
        : isSpin
          ? Math.sin(time * 10) * 0.08
          : isBoogie
            ? Math.abs(Math.sin(time * 8)) * 0.085 - 0.025
            : isMoonwalk
              ? Math.sin(time * 6) * 0.025
              : isDance
                ? Math.sin(time * 9) * 0.11
                : Math.sin(time * 7) * 0.035;
      const hip = isTwerk ? Math.sin(time * 18) * 0.48
        : isBoogie ? Math.sin(time * 5) * 0.22
          : mode === "roam" ? Math.sin(time * 6) * 0.08 : 0;
      const yaw = isTwerk ? 2.55 + hip
        : isSpin ? time * 1.4
          : isBoogie ? Math.sin(time * 4) * 0.48
            : isMoonwalk ? -0.16 + Math.sin(time * 2.4) * 0.08
              : mode === "roam" ? Math.sin(time * 3.2) * 0.18 : 0;
      const lean = isKnock ? -0.12 + Math.sin(time * 20) * 0.045
        : isTwerk ? Math.sin(time * 18) * 0.17
          : isBoogie ? Math.sin(time * 4.5) * 0.13
          : isMoonwalk ? 0.16 + Math.sin(time * 5) * 0.04
            : isSpin ? Math.sin(time * 7) * 0.08
              : isDance ? Math.sin(time * 4.5) * 0.08 : 0;
      const drift = isMoonwalk ? Math.sin(time * 2.2) * 0.25 : isBoogie ? Math.sin(time * 4) * 0.06 : 0;
      const world = compose(drift, bounce, 0, lean, yaw, 0, 1, 1, 1);
      const dark = [0.045, 0.075, 0.105, 1];
      const feather = [0.11, 0.16, 0.21, 1];
      const belly = [0.94, 0.93, 0.87, 1];
      const orange = [0.98, 0.43, 0.1, 1];
      const red = [0.76, 0.08, 0.1, 1];
      const white = [1, 0.97, 0.88, 1];

      const part = (mesh, parent, x, y, z, rx, ry, rz, sx, sy, sz, color) => {
        const model = multiply(parent, compose(x, y, z, rx, ry, rz, sx, sy, sz));
        draw(mesh, model, color, sx, sy, sz);
      };

      part(sphere, world, 0, -0.16, 0, 0.06, 0, 0, 0.64, 0.96, 0.51, dark);
      part(sphere, world, 0, -0.22, 0.425, 0, 0, 0, 0.47, 0.72, 0.14, belly);
      part(sphere, world, 0, 0.69, 0.015, 0, 0, 0, 0.47, 0.46, 0.43, dark);
      part(sphere, world, 0, 0.65, 0.375, 0, 0, 0, 0.35, 0.29, 0.115, belly);
      part(sphere, world, -0.15, 0.72, 0.472, 0, 0, 0, 0.07, 0.082, 0.045, white);
      part(sphere, world, 0.15, 0.72, 0.472, 0, 0, 0, 0.07, 0.082, 0.045, white);
      part(sphere, world, -0.145, 0.72, 0.512, 0, 0, 0, 0.036, 0.05, 0.027, dark);
      part(sphere, world, 0.155, 0.72, 0.512, 0, 0, 0, 0.036, 0.05, 0.027, dark);
      part(cone, world, 0, 0.54, 0.54, Math.PI / 2, 0, 0, 0.31, 0.32, 0.31, orange);

      const flap = mode === "static" ? 0 : isTwerk
        ? Math.sin(time * 13) * 0.48
        : isDance
          ? Math.sin(time * 10) * 0.62
          : Math.sin(time * 7) * 0.14;
      const leftWing = isKnock ? 1.05 + Math.sin(time * 18) * 0.12
        : isGag ? -1.05
          : isSpin ? 1.05 + Math.sin(time * 8) * 0.12
            : isMoonwalk ? 0.74 + Math.sin(time * 5) * 0.12
              : isBoogie ? Math.sin(time * 7) * 0.62 + 0.08 : flap;
      const rightWing = isGag ? -0.14
        : isSpin ? -1.05 - Math.sin(time * 8) * 0.12
          : isMoonwalk ? -0.74 - Math.sin(time * 5) * 0.12
            : isBoogie ? -Math.sin(time * 7) * 0.62 - 0.08 : -flap;
      const leftWingReach = isKnock ? 1.25 + Math.sin(time * 18) * 0.32 : 0;
      part(sphere, world, -0.59, 0.01, 0.04, leftWingReach, 0, leftWing, 0.2, 0.56, 0.25, feather);
      part(sphere, world, 0.59, 0.01, 0.04, 0, 0, rightWing, 0.2, 0.56, 0.25, feather);

      const step = mode === "static" ? 0 : isMoonwalk
        ? Math.sin(time * 7) * 0.24
        : isSpin
          ? Math.sin(time * 9) * 0.5
          : isDance
            ? Math.sin(time * 11) * 0.42
            : Math.sin(time * 7) * 0.2;
      const leftFootX = isMoonwalk ? -0.28 + Math.sin(time * 7) * 0.12 : -0.28;
      const rightFootX = isMoonwalk ? 0.28 - Math.sin(time * 7) * 0.12 : 0.28;
      part(sphere, world, leftFootX, -0.93, 0.11, step, 0, 0.08, 0.23, 0.13, 0.38, orange);
      part(sphere, world, rightFootX, -0.93, 0.11, -step, 0, -0.08, 0.23, 0.13, 0.38, orange);

      // The rounded tail and paired plush shapes read clearly when the bird turns its back to twerk.
      part(sphere, world, 0, -0.47, -0.5, 0, 0, 0, 0.24, 0.2, 0.25, feather);
      part(sphere, world, -0.22, -0.46, -0.48, 0, 0, 0, 0.34, 0.31, 0.22, dark);
      part(sphere, world, 0.22, -0.46, -0.48, 0, 0, 0, 0.34, 0.31, 0.22, dark);
      part(sphere, world, -0.34, -0.33, -0.65, 0.1, 0, 0.2, 0.12, 0.07, 0.035, [0.25, 0.3, 0.34, 1]);
      part(sphere, world, 0.1, -0.33, -0.66, 0.1, 0, 0.2, 0.12, 0.07, 0.035, [0.25, 0.3, 0.34, 1]);

      part(sphere, world, 0, 1.06, 0, 0, 0, 0, 0.48, 0.12, 0.45, white);
      part(cone, world, -0.08, 1.42, -0.015, 0, 0, -0.22, 0.43, 0.82, 0.43, red);
      part(sphere, world, -0.34, 1.77, -0.02, 0, 0, 0, 0.12, 0.12, 0.12, white);

      // A tiny three-dimensional raised flipper gives the rare knock gag its cheeky silhouette.
      if (isGag) {
        const hand = multiply(world, compose(-0.96, 0.64, 0.02, 0, 0, 0.1, 1, 1, 1));
        part(sphere, hand, 0, 0, 0, 0, 0, 0, 0.13, 0.17, 0.13, feather);
        part(sphere, hand, 0, 0.2, 0, 0, 0, 0, 0.055, 0.23, 0.055, feather);
        part(sphere, hand, -0.1, 0.05, 0, 0, 0, 0, 0.055, 0.1, 0.055, feather);
        part(sphere, hand, 0.1, 0.05, 0, 0, 0, 0, 0.055, 0.1, 0.055, feather);
      }

    };

    const cleanup = () => {
      window.cancelAnimationFrame(animationFrame);
      gl.deleteBuffer(sphere.vertexBuffer);
      gl.deleteBuffer(sphere.normalBuffer);
      gl.deleteBuffer(sphere.indexBuffer);
      gl.deleteBuffer(cone.vertexBuffer);
      gl.deleteBuffer(cone.normalBuffer);
      gl.deleteBuffer(cone.indexBuffer);
      gl.deleteProgram(program);
    };

    if (mode === "static" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      renderFrame(0);
      return cleanup;
    }
    const tick = (timestamp) => {
      renderFrame(timestamp);
      animationFrame = window.requestAnimationFrame(tick);
    };
    animationFrame = window.requestAnimationFrame(tick);
    return () => {
      cleanup();
    };
  }, [direction, mode]);

  return createElement("canvas", {
    ref: canvasRef,
    className: "vip-christmas-penguin-canvas",
    "aria-hidden": true,
  });
}
