(() => {
  'use strict';

  const dialog = document.querySelector('#planet-dialog');
  const canvas = document.querySelector('#planet-canvas');
  const status = document.querySelector('#planet-viewer-status');
  const title = document.querySelector('#planet-dialog-title');
  const feature = document.querySelector('#planet-model-feature');
  const controls = document.querySelector('#planet-view-controls');
  const compareToggle = document.querySelector('#star-compare');
  const compareLabels = document.querySelector('#star-compare-labels');
  const sunMarker = document.querySelector('#star-sun-marker');
  const sunMarkerNote = document.querySelector('#star-sun-marker-note');
  const zoomIn = document.querySelector('#planet-zoom-in');
  const zoomOut = document.querySelector('#planet-zoom-out');
  const moonNear = document.querySelector('#moon-near');
  const moonFar = document.querySelector('#moon-far');
  let renderer, target, textures, pointer;
  let comparing = false, modelReady = false;
  let yaw = 0, pitch = 0, zoom = 1, loadVersion = 0;

  const colorStops = [
    [3200, [1, 0.43, 0.23]],
    [4700, [1, 0.73, 0.49]],
    [5800, [1, 0.91, 0.74]],
    [10000, [0.81, 0.89, 1]]
  ];
  function stellarColor(temperature) {
    if (!Number.isFinite(temperature)) return [0.93, 0.93, 0.93];
    const index = colorStops.findIndex(([limit]) => temperature <= limit);
    if (index <= 0) return colorStops[index === 0 ? 0 : colorStops.length - 1][1];
    const [lower, cold] = colorStops[index - 1];
    const [upper, hot] = colorStops[index];
    const fraction = (temperature - lower) / (upper - lower);
    return cold.map((channel, i) => channel + (hot[i] - channel) * fraction);
  }

  // Spheres and rings share the same coordinate frame. The ring's U axis runs radially.
  function buildMesh(gl, isRing) {
    const rows = isRing ? 1 : 48;
    const segments = 96;
    const vertices = [], indices = [];
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      const radius = isRing ? 1.25 + 1.05 * v : Math.sin(Math.PI * v);
      const y = isRing ? 0 : Math.cos(Math.PI * v);
      for (let column = 0; column <= segments; column++) {
        const u = column / segments, angle = u * 2 * Math.PI;
        vertices.push(radius * Math.cos(angle), y, radius * Math.sin(angle), isRing ? v : u, isRing ? 0.5 : v);
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < segments; column++) {
        const a = row * (segments + 1) + column;
        const b = a + segments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const vertexBuffer = gl.createBuffer(), indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    return { vertexBuffer, indexBuffer, count: indices.length };
  }

  function createRenderer() {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) throw Error('此浏览器无法打开 WebGL 三维视图。');
    const program = gl.createProgram();
    const shaders = [];
    function attach(type, text) {
      const shader = gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error('三维渲染器初始化失败。');
      gl.attachShader(program, shader);
    }
    try {
      attach(gl.VERTEX_SHADER, `
        attribute vec3 aPosition;
        attribute vec2 aUV;
        uniform float uYaw, uPitch, uScale, uOffset;
        uniform vec2 uAspect;
        varying mediump vec3 vPosition;
        varying mediump vec3 vSurface;
        varying mediump vec2 vUV;
        void main() {
          float sy = sin(uYaw), cy = cos(uYaw), sx = sin(uPitch), cx = cos(uPitch);
          vec3 turn = vec3(cy*aPosition.x + sy*aPosition.z, aPosition.y, -sy*aPosition.x + cy*aPosition.z);
          vPosition = vec3(turn.x, cx*turn.y - sx*turn.z, sx*turn.y + cx*turn.z);
          vSurface = aPosition;
          vUV = aUV;
          gl_Position = vec4(vPosition.xy * uAspect * uScale + vec2(uOffset, 0.0), -vPosition.z * 0.35, 1.0);
        }
      `);
      attach(gl.FRAGMENT_SHADER, `
        #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        #else
        precision mediump float;
        #endif
        uniform sampler2D uMap;
        uniform bool uRing, uStar, uSun, uMoon;
        uniform vec3 uStarColor;
        varying mediump vec3 vPosition;
        varying mediump vec3 vSurface;
        varying mediump vec2 vUV;

        // Smooth lattice noise follows the sphere as it rotates.
        float hash(vec3 p) {
          p = fract(p * vec3(0.1031, 0.11369, 0.13787));
          p += dot(p, p.yzx + 19.19);
          return fract((p.x + p.y) * p.z);
        }
        float noise(vec3 p) {
          vec3 cell = floor(p), f = fract(p);
          vec3 blend = f * f * (3.0 - 2.0 * f);
          float low = mix(
            mix(hash(cell), hash(cell + vec3(1,0,0)), blend.x),
            mix(hash(cell + vec3(0,1,0)), hash(cell + vec3(1,1,0)), blend.x), blend.y);
          float high = mix(
            mix(hash(cell + vec3(0,0,1)), hash(cell + vec3(1,0,1)), blend.x),
            mix(hash(cell + vec3(0,1,1)), hash(cell + vec3(1,1,1)), blend.x), blend.y);
          return mix(low, high, blend.z);
        }

        void main() {
          if (uStar) {
            vec3 surface = normalize(vSurface);
            float grains = 0.65 * noise(surface * 24.0) + 0.35 * noise(surface * 66.0);
            float limb = smoothstep(0.0, 0.95, max(normalize(vPosition).z, 0.0));
            vec3 glow = mix(uStarColor, vec3(1.0), 0.23 * limb);
            if (uSun) {
              // Illustrative sunspot groups are fixed to the rotating surface.
              float activity = noise(surface * 8.0) + 0.24 * noise(surface * 29.0);
              float spots = smoothstep(0.94, 1.08, activity) * (1.0 - smoothstep(0.35, 0.65, abs(surface.y)));
              glow *= 1.0 - 0.78 * spots;
            }
            gl_FragColor = vec4(glow * (0.58 + 0.25 * limb + 0.23 * grains), 1.0);
            return;
          }
          vec2 uv = uMoon ? vec2(1.0 - vUV.x, vUV.y) : vUV;
          vec4 color = texture2D(uMap, uv);
          if (color.a < 0.025) discard;
          vec3 light = normalize(vec3(-0.55, 0.6, 0.95));
          float shading = uRing ? 0.88 : 0.28 + 0.72 * max(dot(normalize(vPosition), light), 0.0);
          if (uMoon) shading = 0.7 + 0.3 * max(normalize(vPosition).z, 0.0);
          gl_FragColor = vec4(color.rgb * shading, color.a);
        }
      `);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('三维渲染器初始化失败。');
    } catch (error) {
      gl.deleteProgram(program);
      throw error;
    } finally {
      shaders.forEach(shader => gl.deleteShader(shader));
    }
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const uniforms = Object.fromEntries(['Yaw', 'Pitch', 'Scale', 'Offset', 'Aspect', 'Map', 'Ring', 'Star', 'StarColor', 'Sun', 'Moon']
      .map(name => [name, gl.getUniformLocation(program, 'u' + name)]));
    const position = gl.getAttribLocation(program, 'aPosition');
    const uv = gl.getAttribLocation(program, 'aUV');
    gl.enableVertexAttribArray(position);
    gl.enableVertexAttribArray(uv);
    gl.uniform1i(uniforms.Map, 0);
    const neutralTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, neutralTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    return { gl, position, uv, uniforms, neutralTexture, sphere: buildMesh(gl, false), ring: buildMesh(gl, true) };
  }

  function makeTexture(gl, image) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const powerOfTwo = value => (value & (value - 1)) === 0;
    if (powerOfTwo(image.width) && powerOfTwo(image.height)) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    return texture;
  }

  function draw() {
    if (!dialog.open || !renderer || !modelReady) return;
    const { gl, uniforms, position, uv, sphere, ring } = renderer;
    const pixelRatio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(canvas.clientWidth * pixelRatio));
    const height = Math.max(1, Math.round(canvas.clientHeight * pixelRatio));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0.026, 0.052, 0.082, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const shortSide = Math.min(comparing ? width / 2 : width, height);
    gl.uniform2f(uniforms.Aspect, shortSide / width, shortSide / height);
    gl.uniform1f(uniforms.Yaw, yaw);
    gl.uniform1f(uniforms.Pitch, pitch);

    function drawMesh(mesh, texture, isRing) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertexBuffer);
      gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 20, 0);
      gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 20, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(uniforms.Ring, Number(isRing));
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    function drawStar(temperature, scale, offset) {
      gl.uniform1f(uniforms.Scale, scale);
      gl.uniform1f(uniforms.Offset, offset);
      gl.uniform3fv(uniforms.StarColor, stellarColor(temperature));
      drawMesh(sphere, renderer.neutralTexture, false);
    }

    gl.uniform1i(uniforms.Star, Number(Boolean(target.stellar)));
    gl.uniform1i(uniforms.Sun, Number(target.id === 'sun'));
    gl.uniform1i(uniforms.Moon, Number(target.id === 'moon'));
    gl.uniform1f(uniforms.Offset, 0);
    if (target.stellar) {
      if (comparing) {
        const scale = 0.84 / Math.max(1, target.radiusSolar);
        sunMarker.hidden = sunMarkerNote.hidden = scale * shortSide >= pixelRatio;
        drawStar(5772, scale, -0.5);
        drawStar(target.temperature, scale * target.radiusSolar, 0.5);
      } else {
        drawStar(target.temperature, zoom * 0.77, 0);
      }
    } else {
      gl.uniform1f(uniforms.Scale, zoom * (textures.rings ? 0.39 : 0.77));
      drawMesh(sphere, textures.surface, false);
      if (textures.rings) drawMesh(ring, textures.rings, true);
    }
  }

  function readImage(file) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(Error('天体贴图加载失败。'));
      image.src = 'assets/planets/' + file;
    });
  }

  function releaseTextures() {
    if (renderer && textures) Object.values(textures).forEach(t => renderer.gl.deleteTexture(t));
    textures = null;
  }

  async function load() {
    const current = target;
    const version = ++loadVersion;
    releaseTextures();
    modelReady = false;
    controls.disabled = true;
    canvas.hidden = true;
    status.hidden = false;
    status.textContent = '正在生成三维模型…';
    try {
      renderer ??= createRenderer();
      if (!current.stellar) {
        const [surface, rings] = await Promise.all([
          readImage(current.id + '.jpg'),
          current.rings ? readImage('saturn-rings.png') : null
        ]);
        if (version !== loadVersion || !dialog.open) return;
        textures = { surface: makeTexture(renderer.gl, surface) };
        if (rings) textures.rings = makeTexture(renderer.gl, rings);
      }
      modelReady = true;
      controls.disabled = false;
      canvas.hidden = false;
      status.hidden = true;
      draw();
    } catch (error) {
      if (version !== loadVersion || !dialog.open) return;
      releaseTextures();
      modelReady = false;
      canvas.hidden = true;
      status.textContent = error.message;
    }
  }

  function faceMoon(farSide) {
    yaw = farSide ? -Math.PI / 2 : Math.PI / 2;
    pitch = 0;
    zoom = 1;
    draw();
  }

  function resetView() {
    if (target.id === 'moon') return faceMoon(false);
    yaw = target?.id === 'jupiter' ? 1.6 : 0.7;
    pitch = target?.rings ? 0.48 : 0.16;
    zoom = 1;
    draw();
  }

  function rotate(dx, dy) {
    yaw = (yaw + dx) % (Math.PI * 2);
    pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch + dy));
    draw();
  }

  function changeZoom(factor) {
    if (comparing) return;
    zoom = Math.max(0.65, Math.min(2.25, zoom * factor));
    draw();
  }

  function setComparing(enabled) {
    comparing = enabled;
    compareToggle.setAttribute('aria-pressed', String(enabled));
    compareLabels.hidden = !enabled;
    sunMarker.hidden = sunMarkerNote.hidden = true;
    zoomIn.disabled = zoomOut.disabled = enabled;
    draw();
  }

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(pointer.id);
  });
  canvas.addEventListener('pointermove', event => {
    if (pointer?.id !== event.pointerId) return;
    rotate((event.clientX - pointer.x) * 0.009, (event.clientY - pointer.y) * 0.009);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = null; });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    changeZoom(event.deltaY < 0 ? 1.13 : 1 / 1.13);
  }, { passive: false });
  canvas.addEventListener('keydown', event => {
    const directions = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] };
    const step = directions[event.key];
    if (step) {
      event.preventDefault();
      rotate(...step);
    }
  });

  zoomIn.onclick = () => changeZoom(1.25);
  zoomOut.onclick = () => changeZoom(1 / 1.25);
  compareToggle.onclick = () => setComparing(!comparing);
  moonNear.onclick = () => faceMoon(false);
  moonFar.onclick = () => faceMoon(true);
  document.querySelector('#planet-reset-view').onclick = resetView;
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    ++loadVersion;
    releaseTextures();
    modelReady = false;
    pointer = null;
  });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    ++loadVersion;
    renderer = null;
    textures = null;
    modelReady = false;
    controls.disabled = true;
    canvas.hidden = true;
    status.hidden = false;
    status.textContent = '正在恢复三维视图…';
  });
  canvas.addEventListener('webglcontextrestored', () => { if (dialog.open) load(); });
  new ResizeObserver(draw).observe(canvas);

  window.CelestialViewer = {
    open(object) {
      if (dialog.open) return;
      target = object;
      const star = Boolean(object.stellar);
      const moon = object.id === 'moon';
      title.textContent = [object.name, object.ancientName || object.english].filter(Boolean).join(' · ');
      feature.textContent = object.feature;
      const canCompare = star && object.id !== 'sun' && object.radiusSolar > 0;
      compareToggle.hidden = !canCompare;
      moonNear.hidden = moonFar.hidden = !moon;
      const note = document.querySelector('#star-model-note');
      note.hidden = !star;
      note.textContent = object.temperature ? '颜色按温度近似映射，表面纹理由程序生成。' : '表面纹理由程序生成。';
      if (canCompare) note.textContent += '对比模式按列出的半径比例绘制。';
      document.querySelector('#planet-model-credit').hidden = star || moon;
      document.querySelector('#moon-model-credit').hidden = !moon;
      const parameters = document.querySelector('#star-model-parameters');
      parameters.hidden = !star || !(object.temperature || object.spectralType);
      if (star) {
        const radiusLabel = object.radiusSolar ? `约 ${object.radiusSolar} 个太阳半径` : '';
        const temperature = object.temperature ? `约 ${object.temperature.toLocaleString('zh-CN')} K` : '';
        parameters.textContent = [object.spectralType, temperature, canCompare && radiusLabel].filter(Boolean).join(' · ');
        if (canCompare) document.querySelector('#star-compare-label').textContent = `${object.name} · ${radiusLabel}`;
      }
      setComparing(false);
      dialog.showModal();
      resetView();
      load();
    }
  };
})();
