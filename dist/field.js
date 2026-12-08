/* The scenery and plants are separate: scrubbing changes living crop geometry, light and sky. */
(() => {
  'use strict';
  const lerp = (a, b, t) => a + (b - a) * t;
  const noise = seed => {
    const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const plots = [
    { corners: [[270, 292], [1260, 277], [1170, 325], [180, 347]], rows: 5, columns: 32, scale: 0.30 },
    { corners: [[480, 381], [1290, 355], [1500, 450], [270, 510]], rows: 9, columns: 32, scale: 0.65 },
    { corners: [[480, 580], [1510, 490], [1660, 720], [70, 930]], rows: 12, columns: 34, scale: 1 }
  ];
  const northPlots = [
    { corners: [[0, 396], [1600, 374], [1600, 461], [0, 498]], rows: 9, columns: 72, scale: .26 },
    { corners: [[0, 504], [1600, 464], [1670, 575], [-40, 672]], rows: 10, columns: 65, scale: .59 },
    { corners: [[-40, 683], [1515, 581], [1775, 822], [-165, 923]], rows: 10, columns: 52, scale: 1.04 }
  ];
  const dipperOffsets = [
    [22, -26], [34, -18], [40, -28], [26, -34],
    [48, -42], [60, -49], [76, -45]
  ];

  function point(plot, u, v) {
    const [a, b, c, d] = plot.corners;
    return [
      lerp(lerp(a[0], b[0], u), lerp(d[0], c[0], u), v),
      lerp(lerp(a[1], b[1], u), lerp(d[1], c[1], u), v)
    ];
  }

  function buildPlants(fieldPlots) {
    const spread = fieldPlots === northPlots ? .78 : .18;
    return fieldPlots.map((plot, plotIndex) => Array.from({ length: plot.rows * plot.columns }, (_, i) => {
      const row = Math.floor(i / plot.columns);
      const column = i % plot.columns;
      const seed = plotIndex * 1000 + i;
      const u = (column + 0.5 + (noise(seed) - 0.5) * spread) / plot.columns;
      const v = (row + 0.5 + (noise(seed + 2) - 0.5) * spread * .67) / plot.rows;
      const [x, y] = point(plot, u, v);
      return { x, y, u, seed, scale: plot.scale * (0.65 + v * 0.45), variation: 0.8 + noise(seed + 4) * 0.35, column, row };
    }));
  }

  function polygon(ctx, points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }

  function createRenderer(backdrops, region) {
    const northern = region === 'north';
    const fieldPlots = northern ? northPlots : plots;
    let plants;

    function drawBackdrop(ctx, width, height, position) {
      const { from, to, mix } = window.FarmModel.getLandscapeBlend(position);
      const a = backdrops[from];
      const b = backdrops[to];
      const base = a.naturalWidth ? a : backdrops.summer.naturalWidth ? backdrops.summer : b;
      if (base.naturalWidth) ctx.drawImage(base, 0, 0, width, height);
      else {
        ctx.fillStyle = northern ? '#d7c19b' : '#cfdfc6';
        ctx.fillRect(0, 0, width, height);
      }
      if (b !== base && b.naturalWidth && mix > 0) {
        ctx.globalAlpha = mix;
        ctx.drawImage(b, 0, 0, width, height);
        ctx.globalAlpha = 1;
      }
    }

    function drawWater(ctx, plot, state, rain, time, still, night, eco) {
      const water = state.water;
      ctx.save();
      polygon(ctx, plot.corners);
      ctx.clip();
      ctx.globalAlpha = night ? 0.24 : 0.17;
      const tone = ctx.createLinearGradient(0, 320, 0, 900);
      if (night) {
        tone.addColorStop(0, `hsl(${lerp(185, 195, water)},22%,${lerp(22, 34, water)}%)`);
        tone.addColorStop(1, `hsl(${lerp(178, 190, water)},26%,${lerp(18, 28, water)}%)`);
      } else {
        tone.addColorStop(0, `hsl(${lerp(38, 151, water)},${lerp(19, 15, water)}%,${lerp(49, 74, water)}%)`);
        tone.addColorStop(1, `hsl(${lerp(34, 147, water)},${lerp(25, 19, water)}%,${lerp(42, 64, water)}%)`);
      }
      ctx.fillStyle = tone;
      ctx.fillRect(0, 280, 1600, 650);
      if (water > 0.1) {
        ctx.globalAlpha = 0.46;
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = night ? `rgba(194,225,210,${water * 0.36})` : `rgba(244,252,237,${water * 0.48})`;
        for (let i = 0; i < 42; i++) {
          const x = noise(i + 30) * 1600;
          const y = 340 + noise(i + 40) * 520;
          const drift = still ? 0 : Math.sin(time * 0.35 + i) * 7;
          ctx.beginPath();
          ctx.moveTo(x + drift, y);
          ctx.lineTo(x + drift + 12 + noise(i) * 42, y);
          ctx.stroke();
        }

        ctx.globalAlpha = 1;
        const ripples = Math.floor((16 + plot.scale * 36) * rain * water * (eco ? .55 : 1));
        const tint = night ? '164,225,213' : '244,252,231';
        for (let i = 0; i < ripples; i++) {
          const seed = plot.rows * 150 + i;
          const depth = noise(seed + 30);
          const [x, y] = point(plot, noise(seed + 11), depth);
          const scale = plot.scale * (.7 + depth * .55);
          const phase = ((still ? 0 : time * (.84 + noise(seed + 21) * .29)) + noise(seed)) % 1;
          const radius = (4 + phase * 29) * scale;
          const opacity = (1 - phase) * rain * (.74 + depth * .30);
          ctx.lineWidth = Math.max(.8, scale * 1.45);
          ctx.strokeStyle = `rgba(36,75,74,${opacity * .45})`;
          ctx.beginPath();
          ctx.ellipse(x, y + scale, radius, Math.max(.8, radius * .22), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = `rgba(${tint},${opacity})`;
          ctx.beginPath();
          ctx.ellipse(x, y, radius, Math.max(.8, radius * .22), 0, 0, Math.PI * 2);
          ctx.stroke();
          if (!eco && scale > .7 && phase < .26) {
            const splash = (1 - phase / .26) * scale;
            ctx.beginPath();
            ctx.moveTo(x - 1, y);
            ctx.lineTo(x - 4 * splash, y - 5 * splash);
            ctx.moveTo(x + 1, y);
            ctx.lineTo(x + 3 * splash, y - 8 * splash);
            ctx.stroke();
          }
        }
      }
      if (state.frost > 0) {
        ctx.globalAlpha = .36;
        ctx.fillStyle = night ? `rgba(182,206,214,${state.frost * 0.28})` : `rgba(229,235,223,${state.frost * 0.46})`;
        ctx.fillRect(0, 300, 1600, 650);
      }
      ctx.restore();
    }

    function drawRice(ctx, plant, state, time, still, night, eco, nursery = false, close = false) {
      const { x, y, seed, variation, scale } = plant;
      const growth = nursery ? state.nursery * 0.24 : state.height;
      const density = nursery ? 1 : state.density;
      const show = noise(seed + 7) < density;
      if (growth > 0.005 && show) {
        const h = (12 + growth * 115) * scale * variation;
        const mature = nursery ? 0 : state.ripeness;
        const hue = lerp(99, 38, mature) + (noise(seed + 9) - .5) * 14;
        const wind = still ? 0 : Math.sin(time * 1.25 + seed * 0.45) * (0.8 + growth * 2.7) * scale;
        const stems = nursery ? 3 : eco ? 3 + Math.floor(density * 2) : 4 + Math.floor(density * 3);
        const leafCount = eco ? 2 : 3;
        const lightShift = night ? -16 : 0;

        ctx.fillStyle = `rgba(38,44,27,${0.09 + growth * 0.16})`;
        ctx.beginPath();
        ctx.ellipse(x + h * .11, y, (8 + growth * 13) * scale, 2.4 * scale, -.12, 0, Math.PI * 2);
        ctx.fill();

        for (let j = 0; j < stems; j++) {
          const angle = (j - (stems - 1) / 2) * .18 + (noise(seed + j + 105) - .5) * .16;
          const stalkH = h * (0.74 + noise(seed + j + 20) * 0.28);
          const tipX = x + Math.sin(angle) * stalkH * 0.67 + wind;
          const tipY = y - stalkH;
          ctx.strokeStyle = `hsl(${hue},${lerp(32, 48, mature)}%,${Math.max(18, lerp(35, 50, mature) + j * 1.6 + lightShift)}%)`;
          ctx.lineWidth = Math.max(0.6, scale * (1 + growth * 0.6) * (eco ? 1.15 : 1));
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x + (j - stems / 2) * scale * (close ? 2.3 : 0.7), y);
          ctx.quadraticCurveTo(x + wind * 0.3, y - stalkH * 0.6, tipX, tipY);
          ctx.stroke();

          for (let leaf = 0; leaf < leafCount; leaf++) {
            const direction = (j + leaf) % 2 ? 1 : -1;
            const startY = y - stalkH * (0.23 + leaf * 0.19);
            const length = stalkH * (0.45 - leaf * 0.065);
            if (close || (!eco && scale > 1 && leaf === 0 && j % 2 === 0)) {
              const baseX = x + (tipX - x) * (.29 + leaf * .14);
              const tip = baseX + direction * length;
              const wide = Math.min(8 * scale, length * .14);
              const leafShade = lerp(35, 49, mature) + j * 1.6 + leaf * 2 + lightShift;
              ctx.fillStyle = `hsl(${hue + 7}, 45%, ${leafShade}%)`;
              ctx.beginPath();
              ctx.moveTo(baseX, startY);
              ctx.quadraticCurveTo(baseX + direction * length * .55, startY - length * .83, tip, startY - length * .32);
              ctx.quadraticCurveTo(baseX + direction * length * .49, startY - length * .7 + wide, baseX, startY);
              ctx.fill();
              ctx.strokeStyle = `hsla(${hue + 4}, 52%, ${72 + lightShift}%, .55)`;
              ctx.lineWidth = Math.max(.35, scale * .38);
              ctx.beginPath();
              ctx.moveTo(baseX, startY);
              ctx.quadraticCurveTo(baseX + direction * length * .55, startY - length * .75, tip, startY - length * .32);
              ctx.stroke();
              continue;
            }
            ctx.strokeStyle = `hsl(${hue + 3},${lerp(35, 55, mature)}%,${Math.max(20, lerp(37, 49, mature) + leaf * 3 + lightShift)}%)`;
            ctx.lineWidth = Math.max(0.7, scale * (1.4 + growth * 1.9 - leaf * 0.3) * (eco ? 1.15 : 1));
            ctx.beginPath();
            ctx.moveTo(x + wind * 0.3, startY);
            ctx.quadraticCurveTo(
              x + direction * length * 0.58 + wind,
              startY - length * 0.85,
              x + direction * length * 0.94 + wind,
              startY - length * 0.36
            );
            ctx.stroke();
          }

          const grain = nursery ? 0 : state.grain;
          if (grain > 0.015 && j % 2 === 0) {
            const bend = (8 + grain * (13 + mature * 5)) * scale;
            const direction = angle < 0 ? -1 : 1;
            ctx.strokeStyle = `hsl(${lerp(83, 36, mature)},48%,${Math.max(26, lerp(43, 49, mature) + lightShift)}%)`;
            ctx.lineWidth = scale;
            ctx.beginPath();
            ctx.moveTo(tipX, tipY);
            ctx.quadraticCurveTo(tipX + bend * direction * .8, tipY - 8 * scale, tipX + bend * direction, tipY + bend * .72);
            ctx.stroke();
            const count = Math.ceil(grain * (eco ? 6 : 10));
            for (let k = 0; k < count; k++) {
              const p = (k + 1) / (eco ? 7 : 11);
              const gx = tipX + bend * direction * (1 - (1 - p) ** 2);
              const gy = tipY - 12 * scale * p * (1 - p) + bend * 0.72 * p * p;
              ctx.fillStyle = `hsl(${lerp(85, 39, mature)},${lerp(37, 66, mature)}%,${Math.max(30, lerp(48, 56, mature) + noise(k + seed) * 14 + lightShift)}%)`;
              ctx.beginPath();
              ctx.ellipse(gx + (k % 2 ? 2 : -2) * scale, gy, 1.5 * scale, 3.2 * scale, -.48 * direction, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
      if (!nursery && state.stubble > 0.01 && noise(seed + 13) < state.stubble) {
        ctx.strokeStyle = `rgba(${night ? '141,129,90' : '132,97,50'},${0.4 + state.stubble * 0.5})`;
        ctx.lineWidth = 1.6 * scale;
        for (let j = 0; j < 4; j++) {
          const dx = (j - 1.5) * 2.2 * scale;
          ctx.beginPath();
          ctx.moveTo(x + dx, y);
          ctx.lineTo(x + dx + (j - 1.5) * scale, y - (6 + noise(seed + j) * 9) * scale);
          ctx.stroke();
        }
        if (state.frost > 0 && noise(seed + 90) < state.frost) {
          ctx.strokeStyle = night ? '#d5e4e2' : '#f2f1de';
          ctx.lineWidth = 1.3 * scale;
          ctx.beginPath();
          ctx.moveTo(x - 3 * scale, y - 6 * scale);
          ctx.lineTo(x + 3 * scale, y - 7 * scale);
          ctx.stroke();
        }
      }
    }

    function drawDryCrop(ctx, plant, crop, state, time, still, night, close = false) {
      const { x, y, seed, scale, variation, row, column } = plant;
      const corn = crop === 'corn';
      const { height, density, grain, ripeness, stubble, frost } = state;
      // Corn needs more room between plants than the smaller wheat stems.
      if (corn && (row % 2 || column % 2)) return;
      if (height < .008 || noise(seed + 7) > density) {
        if (noise(seed + 7) > stubble) return;
        ctx.strokeStyle = night ? '#8c7b53' : '#a67a42';
        ctx.lineWidth = Math.max(.65, scale * 1.5);
        ctx.beginPath();
        ctx.moveTo(x - 4 * scale, y);
        ctx.lineTo(x - 6 * scale, y - 6 * scale);
        ctx.moveTo(x, y);
        ctx.lineTo(x + scale, y - 9 * scale);
        ctx.lineTo(x + 7 * scale, y - 11 * scale);
        ctx.stroke();
        return;
      }
      const h = (corn ? 184 : 113) * height * scale * variation;
      const sway = still ? 0 : Math.sin(time * 1.43 + seed * .17) * scale * height * (corn ? 5 : 7);
      const hue = lerp(corn ? 104 : 100, 44, ripeness);
      const shade = 32 + noise(seed + 4) * 11 + ripeness * 9 - (night ? 17 : 0) - frost * 6;
      ctx.fillStyle = night ? 'rgba(26,31,22,.18)' : 'rgba(65,45,24,.22)';
      ctx.beginPath();
      ctx.ellipse(x + h * .12, y, Math.max(scale, h * .21), 2.1 * scale, -.12, 0, Math.PI * 2);
      ctx.fill();
      const stems = corn ? 1 : 3;
      for (let stem = 0; stem < stems; stem++) {
        const stalk = h * (corn ? 1 : .73 + stem * .14);
        const bend = sway + (corn ? 5 : (stem - 1) * 15) * scale * height;
        const tipX = x + bend;
        const tipY = y - stalk;
        ctx.strokeStyle = `hsl(${hue},45%,${shade}%)`;
        ctx.lineWidth = Math.max(.65, scale * (corn ? 3.8 : 1.3));
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + bend * .23, y - stalk * .52, tipX, tipY);
        ctx.stroke();
        for (let leaf = 0; leaf < (corn ? 5 : 2); leaf++) {
          const side = (column + stem + leaf) % 2 ? 1 : -1;
          const startY = y - stalk * (.24 + leaf * (corn ? .115 : .29));
          const reach = stalk * (corn ? .39 - leaf * .032 : .3);
          const leafX = x + side * reach + bend * .35;
          const leafY = startY - reach * .27;
          ctx.fillStyle = `hsl(${hue + leaf * 2},${corn ? 43 : 37}%,${shade + (side > 0 ? 5 : -1) + leaf * 1.5}%)`;
          ctx.beginPath();
          ctx.moveTo(x + bend * .27, startY);
          ctx.quadraticCurveTo(x + side * reach * .55, startY - reach * .71, leafX, leafY);
          ctx.quadraticCurveTo(x + side * reach * .55, startY - reach * (corn ? .27 : .53), x + bend * .27, startY);
          ctx.fill();
          if (corn && (close || (scale >= .95 && leaf === 2))) {
            ctx.strokeStyle = `hsla(${hue + 12}, 51%, ${shade + 25}%, .65)`;
            ctx.lineWidth = Math.max(.55, scale * .55);
            ctx.beginPath();
            ctx.moveTo(x + bend * .27, startY);
            ctx.quadraticCurveTo(x + side * reach * .55, startY - reach * .49, leafX, leafY);
            ctx.stroke();
          }
        }
        if (grain < .07) continue;
        if (corn) {
          const earY = y - h * .55;
          const earX = x + 7 * scale;
          const earWidth = (3 + grain * 4) * scale;
          const earHeight = (7 + grain * 6) * scale;
          ctx.fillStyle = `hsl(${lerp(76, 43, ripeness)},62%,${shade + 18}%)`;
          ctx.beginPath();
          ctx.ellipse(earX, earY, earWidth, earHeight, .57, 0, Math.PI * 2);
          ctx.fill();
          if (close && grain > .35) {
            ctx.save();
            ctx.clip();
            ctx.translate(earX, earY);
            ctx.rotate(.57);
            for (let row = -4; row <= 4; row++) {
              for (let col = -1; col <= 1; col++) {
                ctx.fillStyle = `hsl(${lerp(73, 42, ripeness)}, 70%, ${57 + noise(row * 3 + col) * 17}%)`;
                ctx.beginPath();
                ctx.ellipse(col * earWidth * .61, row * earHeight * .22, earWidth * .28, earHeight * .104, 0, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            ctx.restore();
            ctx.fillStyle = `hsl(${hue + 8}, 43%, ${shade + 11}%)`;
            ctx.beginPath();
            ctx.moveTo(earX - earWidth * .8, earY + earHeight);
            ctx.quadraticCurveTo(earX - earWidth * 1.5, earY, earX - earWidth * .75, earY - earHeight * .68);
            ctx.quadraticCurveTo(earX - earWidth * .3, earY + earHeight * .36, earX - earWidth * .8, earY + earHeight);
            ctx.fill();
          }
          ctx.strokeStyle = `hsl(43,45%,${shade + 19}%)`;
          ctx.lineWidth = Math.max(.6, scale * .85);
          for (let branch = -1; branch <= 1; branch++) {
            ctx.beginPath();
            ctx.moveTo(tipX, tipY + 5 * scale);
            ctx.lineTo(tipX + branch * 7 * scale, tipY - (4 + grain * 9) * scale);
            ctx.stroke();
          }
        } else {
          const spike = (8 + 12 * grain) * scale;
          const spikeHue = lerp(76, 40, ripeness);
          ctx.fillStyle = `hsl(${spikeHue},57%,${shade + 17}%)`;
          ctx.beginPath();
          ctx.ellipse(tipX, tipY - spike * .35, (1.6 + grain * 1.7) * scale, spike * .57, .1, 0, Math.PI * 2);
          ctx.fill();
          if (grain > .35 && (close || (scale > 1.04 && stem === 2))) {
            for (let kernel = 0; kernel < 6; kernel++) {
              const side = kernel % 2 ? 1 : -1;
              ctx.fillStyle = `hsl(${spikeHue + side * 3},64%,${shade + 13 + noise(seed + kernel) * 23}%)`;
              ctx.beginPath();
              ctx.ellipse(tipX + side * 1.65 * scale, tipY - spike * (.08 + kernel * .13),
                spike * .091, spike * .177, side * .54, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.strokeStyle = `hsl(${spikeHue},56%,${shade + 24}%)`;
          ctx.lineWidth = Math.max(.5, scale * .8);
          for (let awn = 0; awn < 3; awn++) {
            const py = tipY - awn * spike * .24;
            ctx.beginPath();
            ctx.moveTo(tipX - 4 * scale, py - spike * .4);
            ctx.lineTo(tipX, py);
            ctx.lineTo(tipX + 4 * scale, py - spike * .45);
            ctx.stroke();
          }
        }
      }
    }

    function drawSnowCover(ctx, plot, strength, night) {
      if (strength <= .04) return;
      const white = night ? '171,200,204' : '243,248,245';
      const shade = night ? '88,120,129' : '156,181,190';
      ctx.save();
      ctx.lineCap = 'round';
      for (let row = 0; row < plot.rows; row++) {
        const v = (row + .77) / plot.rows;
        const width = plot.scale * (3 + v * 8) * (.58 + strength * .68);
        for (let patch = 0; patch < 7; patch++) {
          const seed = row * 17 + patch + plot.columns * 50;
          const cover = .31 + noise(seed + 5) * .69;
          const u = (patch + noise(seed + 7) * .32) / 7;
          const end = Math.min(1, u + cover * (.6 + strength * .48) / 7);
          const [x, y] = point(plot, u, v);
          const [mx, my] = point(plot, (u + end) / 2, v - noise(seed + 2) * .024);
          const [ex, ey] = point(plot, end, v);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(mx, my, ex, ey);
          ctx.lineWidth = width * 1.28;
          ctx.strokeStyle = `rgba(${shade},${strength * .34})`;
          ctx.stroke();
          ctx.lineWidth = width;
          ctx.strokeStyle = `rgba(${white},${strength * cover * .96})`;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawNightSky(ctx, width, height, pixelRatio, position, state, time, still) {
      const sky = window.FarmModel.getSkyState(position);
      // Deep atmospheric night gradient across sky, hills and water
      const nightGrad = ctx.createLinearGradient(0, 0, 0, 800);
      nightGrad.addColorStop(0, 'rgba(18, 42, 43, 0.88)');
      nightGrad.addColorStop(0.28, 'rgba(24, 52, 49, 0.72)');
      nightGrad.addColorStop(0.62, 'rgba(26, 53, 47, 0.52)');
      nightGrad.addColorStop(1, 'rgba(19, 40, 38, 0.62)');
      ctx.fillStyle = nightGrad;
      ctx.fillRect(0, 0, 1600, 800);

      // Subtle background stars
      for (let i = 0; i < 42; i++) {
        const sx = 430 + noise(i + 201) * 1100;
        const sy = 16 + noise(i + 301) * 170;
        const twinkle = still ? 0.6 : 0.45 + 0.45 * Math.sin(time * 1.4 + i * 2.1);
        ctx.fillStyle = `rgba(240, 236, 206, ${twinkle * 0.75})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 0.8 + noise(i + 401) * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm lantern light inside farmhouse windows
      (northern ? [[286, 355, 17], [333, 359, 11]] : [[1464, 232, 34], [1524, 212, 26]]).forEach(([lx, ly, r]) => {
        const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
        glow.addColorStop(0, 'rgba(255, 218, 132, 0.72)');
        glow.addColorStop(0.5, 'rgba(235, 174, 82, 0.24)');
        glow.addColorStop(1, 'rgba(235, 174, 82, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, ly, r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Summer night fireflies over the paddies
      if (sky.fireflies > 0.05) {
        const count = Math.round(22 * sky.fireflies);
        for (let i = 0; i < count; i++) {
          const fx = 520 + noise(i + 510) * 900 + (still ? 0 : Math.sin(time * 0.7 + i) * 18);
          const fy = 360 + noise(i + 610) * 320 + (still ? 0 : Math.cos(time * 0.9 + i * 1.3) * 12);
          const pulse = still ? 0.7 : 0.3 + 0.7 * Math.max(0, Math.sin(time * 2.4 + i * 1.9));
          ctx.fillStyle = `rgba(227, 245, 146, ${pulse * 0.8 * sky.fireflies})`;
          ctx.beginPath();
          ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Soft star reflections in water
      if (state.water > 0.18) {
        for (let i = 0; i < 16; i++) {
          const rx = 460 + noise(i + 710) * 880;
          const ry = 320 + noise(i + 810) * 380;
          const flicker = still ? 0.5 : 0.35 + 0.45 * Math.sin(time * 1.8 + i * 2.7);
          ctx.fillStyle = `rgba(239, 232, 184, ${flicker * state.water * 0.42})`;
          ctx.beginPath();
          ctx.ellipse(rx, ry, 3.2, 1.1, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Rotating Big Dipper (北斗七星) placed cleanly in screen space to avoid HUD overlap
      const narrow = width < 520;
      const cx = narrow ? width - 72 : Math.min(width - 210, Math.max(410, width * 0.56));
      const cy = narrow ? 176 : Math.min(185, height * 0.33);
      const scaleDial = narrow ? 0.56 : 0.82;
      const rad = (sky.dipperAngle * Math.PI) / 180;

      ctx.save();
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.strokeStyle = 'rgba(195, 217, 188, 0.22)';
      ctx.setLineDash([2, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 74 * scaleDial, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Cardinal direction labels around dial (东·春 / 南·夏 / 西·秋 / 北·冬)
      ctx.font = `${narrow ? 9 : 10}px "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cardinals = [
        ['东·春', 1, 0, 0],
        ['南·夏', 0, 1, 1],
        ['西·秋', -1, 0, 2],
        ['北·冬', 0, -1, 3]
      ];
      cardinals.forEach(([label, dx, dy, sIdx]) => {
        ctx.fillStyle = sIdx === sky.seasonIndex ? 'rgba(242, 207, 135, 0.96)' : 'rgba(180, 202, 186, 0.52)';
        ctx.fillText(label, cx + dx * 92 * scaleDial, cy + dy * 88 * scaleDial);
      });

      // Polaris center
      ctx.fillStyle = 'rgba(242, 207, 135, 0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy, 8 * scaleDial, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5dea4';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.8 * scaleDial, 0, Math.PI * 2);
      ctx.fill();

      // Rotate Big Dipper stars around Polaris
      const starPts = dipperOffsets.map(([ox, oy]) => {
        const rx = (ox * Math.cos(rad) - oy * Math.sin(rad)) * scaleDial;
        const ry = (ox * Math.sin(rad) + oy * Math.cos(rad)) * scaleDial;
        return [cx + rx, cy + ry];
      });
      ctx.strokeStyle = 'rgba(240, 214, 151, 0.62)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      starPts.forEach(([px, py], idx) => (idx ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(starPts[3][0], starPts[3][1]);
      ctx.lineTo(starPts[0][0], starPts[0][1]);
      ctx.stroke();

      starPts.forEach(([px, py], idx) => {
        ctx.fillStyle = idx === 6 ? 'rgba(245, 222, 164, 0.36)' : 'rgba(245, 222, 164, 0.22)';
        ctx.beginPath();
        ctx.arc(px, py, (idx === 6 ? 6 : 4.5) * scaleDial, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff8df';
        ctx.beginPath();
        ctx.arc(px, py, (idx === 6 ? 2.6 : 2.0) * scaleDial, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    function drawWildlife(ctx, position, weather, time, still) {
      if (weather.rain > 0.32 || weather.snow > 0.25) return;
      // Spring swallows (惊蛰 - 谷雨)
      if (position >= 2 && position <= 6.5) {
        for (let i = 0; i < 2; i++) {
          const progress = still ? 0.35 + i * 0.2 : (time * 0.045 + i * 0.38) % 1;
          const bx = 560 + progress * 680;
          const by = 148 + i * 28 + Math.sin(progress * Math.PI * 4 + i) * 10;
          const wing = still ? 5 : 4 + Math.sin(time * 6 + i * 2) * 4;
          ctx.strokeStyle = 'rgba(54, 78, 62, 0.58)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(bx - 10, by - wing);
          ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
          ctx.quadraticCurveTo(bx + 4, by - 4, bx + 10, by - wing);
          ctx.stroke();
        }
      }
      // Summer dragonflies (芒种 - 大暑)
      if (position >= 8 && position <= 13.5) {
        for (let i = 0; i < 3; i++) {
          const dx = 680 + i * 240 + (still ? 0 : Math.sin(time * 0.9 + i * 2) * 26);
          const dy = 390 + i * 55 + (still ? 0 : Math.cos(time * 1.4 + i) * 9);
          ctx.strokeStyle = 'rgba(72, 108, 92, 0.65)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(dx - 6, dy);
          ctx.lineTo(dx + 6, dy);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(244, 250, 238, 0.72)';
          ctx.lineWidth = 1;
          const flutter = still ? 4 : 3 + Math.sin(time * 18 + i) * 2;
          ctx.beginPath();
          ctx.ellipse(dx - 1, dy - flutter, 4.5, 1.5, -0.4, 0, Math.PI * 2);
          ctx.ellipse(dx + 1, dy - flutter, 4.5, 1.5, 0.4, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // Autumn golden pollen / chaff motes (白露 - 霜降)
      if (position >= 14.5 && position <= 17.5) {
        for (let i = 0; i < 18; i++) {
          const mx = (420 + noise(i + 910) * 1050 + (still ? 0 : time * (16 + noise(i) * 14))) % 1560;
          const my = 320 + noise(i + 940) * 380 + (still ? 0 : Math.sin(time + i) * 14);
          ctx.fillStyle = 'rgba(232, 196, 106, 0.45)';
          ctx.beginPath();
          ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function drawPulseEffect(ctx, pulse, state) {
      if (!pulse || pulse.alpha <= 0.01) return;
      const p = pulse.progress;
      ctx.save();
      if (pulse.phase === 0 || pulse.phase === 3) {
        // Water & soil ripple across middle paddy
        for (let i = 0; i < 4; i++) {
          const rp = (p + i * 0.16) % 1;
          ctx.strokeStyle = `rgba(235, 250, 232, ${(1 - rp) * pulse.alpha * 0.65})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(860 + i * 110, 440 + (i % 2) * 80, 18 + rp * 95, 7 + rp * 32, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (pulse.phase === 1) {
        // Golden seed glow in nursery bed
        const nursery = { corners: [[1080, 610], [1370, 580], [1505, 670], [1180, 715]] };
        for (let i = 0; i < 18; i++) {
          const [sx, sy] = point(nursery, noise(i + 11), noise(i + 37));
          const dropY = sy - (1 - p) * 24;
          ctx.fillStyle = `rgba(246, 224, 144, ${pulse.alpha * 0.85})`;
          ctx.beginPath();
          ctx.arc(sx, dropY, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Sweeping sunlight / harvest shimmer across foreground paddy
        const sweepX = 280 + p * 1240;
        const grad = ctx.createLinearGradient(sweepX - 110, 0, sweepX + 110, 0);
        const tint = pulse.phase >= 4 ? '248, 214, 120' : '212, 242, 184';
        grad.addColorStop(0, `rgba(${tint}, 0)`);
        grad.addColorStop(0.5, `rgba(${tint}, ${pulse.alpha * 0.36})`);
        grad.addColorStop(1, `rgba(${tint}, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(220, 290, 1380, 560);
      }
      ctx.restore();
    }

    function render(ctx, width, height, pixelRatio, position, options = {}) {
      const {
        weatherMode = 'auto',
        timeOfDay = 'day',
        time = 0,
        still = true,
        eco = false,
        pulse = null
      } = options;
      const { state, crop, harvest } = window.FarmModel.getFarmView(position, region);
      const solar = window.FarmModel.getSolarState(position, northern ? 36.5 : 31.3);
      const weather = window.FarmModel.getWeatherProfile(position, weatherMode, region);
      const night = timeOfDay === 'night';

      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const zoom = Math.max(width / 1600, height / 800);
      const offsetX = (width - 1600 * zoom) * 0.62;
      const offsetY = (height - 800 * zoom) * 0.35;
      ctx.translate(offsetX, offsetY);
      ctx.scale(zoom, zoom);

      drawBackdrop(ctx, 1600, 800, position);

      // Continuous seasonal solar light & frost mood
      if (!night) {
        const sunWarmth = Math.max(0, (solar.noonAltitude - 35) / 48) * 0.08;
        if (sunWarmth > 0.005) {
          const sunWash = ctx.createLinearGradient(0, 0, 1600, 700);
          sunWash.addColorStop(0, `rgba(255, 245, 206, ${sunWarmth})`);
          sunWash.addColorStop(1, 'rgba(255, 245, 206, 0)');
          ctx.fillStyle = sunWash;
          ctx.fillRect(0, 0, 1600, 800);
        }
        if (state.frost) {
          ctx.fillStyle = `rgba(210, 226, 225, ${state.frost * 0.10})`;
          ctx.fillRect(0, 0, 1600, 800);
        }
      } else {
        drawNightSky(ctx, width, height, pixelRatio, position, state, time, still);
      }

      plants ??= buildPlants(fieldPlots);
      const cut = { ...state, height: 0, density: 0, stubble: .92 };
      const snowCover = Math.max(state.frost * .37, weather.snow);
      fieldPlots.forEach((plot, i) => {
        if (northern) {
          if (state.height > .08) {
            const remaining = 1 - (harvest?.progress ?? 0);
            polygon(ctx, [point(plot, 0, 0), point(plot, remaining, 0), point(plot, remaining, 1), point(plot, 0, 1)]);
            ctx.fillStyle = `hsla(${lerp(94, 43, state.ripeness)}, 51%, ${night ? 32 : 49}%, ${state.height * (1 - state.frost * .65) * .24})`;
            ctx.fill();
          }
          drawSnowCover(ctx, plot, snowCover, night);
        } else {
          drawWater(ctx, plot, state, weather.rain, time, still, night, eco);
        }
        const list = plants[i];
        for (let k = 0; k < list.length; k++) {
          const plant = list[k];
          if (eco && i < 2 && (plant.column + plant.row) % 2 && crop !== 'corn') continue;
          const planted = harvest && plant.u > 1 - harvest.progress ? cut : state;
          if (northern) drawDryCrop(ctx, plant, crop, planted, time, still, night);
          else drawRice(ctx, plant, planted, time, still, night, eco);
        }
      });

      if (state.nursery > 0.005) {
        const nursery = { corners: [[1080, 610], [1370, 580], [1505, 670], [1180, 715]] };
        polygon(ctx, nursery.corners);
        ctx.fillStyle = `rgba(${night ? '78,96,68' : '142,158,100'},${0.44 * state.nursery})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(${night ? '94,106,76' : '116,102,68'},${0.42 * state.nursery})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        const nRowStep = eco ? 2 : 1;
        for (let row = 0; row < 6; row += nRowStep) {
          for (let column = 0; column < 17; column += nRowStep) {
            const [x, y] = point(nursery, (column + 0.5) / 17, (row + 0.5) / 6);
            drawRice(ctx, { x, y, seed: row * 20 + column, scale: 0.44, variation: 0.9 }, state, time, still, night, eco, true);
          }
        }
      }

      if (!night) {
        if (!northern) drawWildlife(ctx, position, weather, time, still);
        ctx.fillStyle = '#fff7d30e';
        ctx.fillRect(0, 0, 1600, 800);
      }

      drawPulseEffect(ctx, northern && pulse?.phase === 0 ? { ...pulse, phase: 5 } : pulse, state);

      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      window.FarmWeather.drawAtmosphere(ctx, width, height, time, weather, still, {
        densityScale: eco ? 0.55 : 1,
        night
      });
      return weather;
    }

    function renderPlant(ctx, width, height, position, crop, view, time, still, weatherMode) {
      const { state, variant } = view;
      const water = state.water > .22;
      const weather = window.FarmModel.getWeatherProfile(position, weatherMode, region);
      const snow = Math.max(weather.snow, state.frost * .56);
      drawBackdrop(ctx, width, height, position);
      const shade = ctx.createLinearGradient(0, 0, 0, height);
      shade.addColorStop(0, 'rgba(251,247,221,.52)');
      shade.addColorStop(.57, 'rgba(237,242,215,.62)');
      shade.addColorStop(.79, water ? '#9bb7a7' : '#aa8e64');
      shade.addColorStop(1, water ? '#789e88' : '#826545');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, width, height);
      const ground = height * .84;
      if (snow > .05) {
        const blanket = ctx.createLinearGradient(0, ground - 34, 0, height);
        blanket.addColorStop(0, 'rgba(228,238,233,0)');
        blanket.addColorStop(1, `rgba(229,239,237,${snow})`);
        ctx.fillStyle = blanket;
        ctx.fillRect(0, ground - 34, width, height - ground + 34);
      }
      for (let i = 0; i < 40; i++) {
        const x = noise(i + 173) * width;
        const y = ground - 9 + noise(i + 416) * (height - ground + 9);
        ctx.strokeStyle = water ? '#eaf5d940' : '#f2d7a242';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (water ? 16 : 4) * noise(i + 52), y);
        ctx.stroke();
      }
      const matureHeight = { rice: 127, wheat: 113, corn: 184 }[crop];
      const scale = Math.min(width / 150, height * .73 / matureHeight);
      const plant = { x: width * .5, y: ground, seed: 301, variation: 1, scale, row: 0, column: 0 };
      if (variant !== 'empty') {
        // A single focal plant should remain visible even when the field density is low.
        const one = { ...state, density: 1, stubble: variant === 'stubble' ? 1 : 0 };
        if (crop === 'rice') {
          drawRice(ctx, plant, one, time, still, false, false, variant === 'seedbed', true);
        } else {
          drawDryCrop(ctx, plant, crop, one, time, still, false, true);
        }
      }
      window.FarmWeather.drawAtmosphere(ctx, width, height, time, weather, still, { densityScale: .52, surfaceWater: water });
    }

    return { render, renderPlant };
  }

  const scenery = Object.fromEntries(['south', 'north'].map(region => [
    region,
    Object.fromEntries(['spring', 'summer', 'autumn', 'winter'].map(season => {
      const image = new Image();
      const name = season === 'summer' ? (region === 'south' ? 'base' : 'north') : `${region}-${season}`;
      image.src = `assets/field-${name}.webp`;
      return [season, image];
    }))
  ]));

  const inspectionPhotos = {};

  function drawInspectionPhoto(ctx, photo, frame, width, height) {
    const tileWidth = photo.naturalWidth / 2;
    const tileHeight = photo.naturalHeight / 2;
    const scale = Math.max(width / tileWidth, height / tileHeight);
    const w = width / scale;
    const h = height / scale;
    const x = (frame % 2) * tileWidth + (tileWidth - w) / 2;
    const y = Math.floor(frame / 2) * tileHeight + (tileHeight - h) * .6;
    ctx.drawImage(photo, x, y, w, h, 0, 0, width, height);
  }

  window.FarmField = {
    createInspection(canvas, source, { crop, pointer, weatherMode }) {
      const region = crop === 'rice' ? 'south' : 'north';
      const renderer = createRenderer(scenery[region], region);
      const ctx = canvas.getContext('2d');
      const photo = inspectionPhotos[crop] ??= new Image();
      if (!photo.src) photo.src = `assets/inspection-${crop}.webp`;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)');
      const started = performance.now();
      let width = 1, height = 1, ratio = 1, raf, last = -Infinity;
      let position, view;

      function draw(now) {
        if (!view) return;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        const photoStage = photo.naturalWidth ? view.photoStage : null;
        if (photoStage !== null) {
          const frame = Math.floor(photoStage);
          const mix = photoStage - frame;
          drawInspectionPhoto(ctx, photo, frame, width, height);
          if (mix > 0) {
            ctx.globalAlpha = mix;
            drawInspectionPhoto(ctx, photo, frame + 1, width, height);
            ctx.globalAlpha = 1;
          }
          const weather = window.FarmModel.getWeatherProfile(position, weatherMode, region);
          window.FarmWeather.drawAtmosphere(ctx, width, height, now / 1000, weather, reduced.matches, { densityScale: .35 });
          canvas.dataset.photoStage = photoStage.toFixed(2);
        } else {
          renderer.renderPlant(ctx, width, height, position, crop, view, now / 1000, reduced.matches, weatherMode);
          delete canvas.dataset.photoStage;
        }
        const progress = reduced.matches ? 1 : Math.min(1, (now - started) / 680);
        canvas.dataset.zooming = String(progress < 1);
        if (progress >= 1 || !source.width || !source.height) return;
        const ease = 1 - (1 - progress) ** 2;
        const fullWidth = Math.min(source.width, source.height * width / height);
        const span = lerp(fullWidth, fullWidth * .24, ease);
        const spanHeight = span * height / width;
        const centerX = lerp(.5, pointer.x, ease) * source.width;
        const centerY = lerp(.5, pointer.y, ease) * source.height;
        const left = Math.max(0, Math.min(source.width - span, centerX - span / 2));
        const top = Math.max(0, Math.min(source.height - spanHeight, centerY - spanHeight / 2));
        ctx.globalAlpha = 1 - Math.max(0, (progress - .32) / .68);
        ctx.drawImage(source, left, top, span, spanHeight, 0, 0, width, height);
        ctx.globalAlpha = 1;
      }

      function resize() {
        const rect = canvas.getBoundingClientRect();
        width = Math.max(1, rect.width);
        height = Math.max(1, rect.height);
        ratio = Math.min(devicePixelRatio || 1, 1.75);
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        draw(performance.now());
      }
      const observer = new ResizeObserver(resize);
      observer.observe(canvas);
      const redrawPhoto = () => draw(performance.now());
      photo.addEventListener('load', redrawPhoto, { once: true });
      resize();
      function frame(now) {
        if (!reduced.matches && now - last >= 32) {
          draw(now);
          last = now;
        }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      return {
        update(value, nextView) {
          position = value;
          view = nextView;
          canvas.dataset.crop = crop;
          canvas.dataset.position = position.toFixed(2);
          canvas.dataset.variant = view.variant;
          canvas.dataset.cropHeight = view.state.height.toFixed(3);
          draw(performance.now());
        },
        destroy() {
          cancelAnimationFrame(raf);
          observer.disconnect();
          photo.removeEventListener('load', redrawPhoto);
        }
      };
    },

    create(canvas) {
      const ctx = canvas.getContext('2d');
      const renderers = { south: createRenderer(scenery.south, 'south'), north: createRenderer(scenery.north, 'north') };
      let region = 'south';
      let position = 8;
      let weatherMode = 'auto';
      let timeOfDay = 'day';
      let qualityMode = 'auto';
      let autoEco = false;
      let slowFrames = 0;
      let width = 1, height = 1, pixelRatio = 1, lastFrame = 0, raf;
      let visible = true, dirty = true;
      let pulse = null;
      const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

      function isEco() {
        return qualityMode === 'eco' || (qualityMode === 'auto' && autoEco);
      }

      function draw(nowSec) {
        const start = performance.now();
        let activePulse = null;
        if (pulse) {
          const elapsed = (start - pulse.start) / 1600;
          if (elapsed >= 1) {
            pulse = null;
          } else {
            activePulse = {
              phase: pulse.phase,
              progress: elapsed,
              alpha: Math.sin(elapsed * Math.PI)
            };
          }
        }
        const weather = renderers[region].render(ctx, width, height, pixelRatio, position, {
          weatherMode,
          timeOfDay,
          time: nowSec,
          still: reduceMotion.matches,
          eco: isEco(),
          pulse: activePulse
        });
        canvas.dataset.weather = weather.snow > 0.05 ? 'snow' : weather.rain > 0.05 ? 'rain' : 'clear';
        canvas.dataset.timeOfDay = timeOfDay;
        canvas.dataset.quality = isEco() ? 'eco' : 'high';
        const cost = performance.now() - start;
        if (qualityMode === 'auto' && !autoEco) {
          if (cost > 26) slowFrames += 1;
          else slowFrames = 0;
          if (slowFrames >= 4) autoEco = true;
        }
      }

      function frame(now) {
        if (visible && (dirty || pulse || (!reduceMotion.matches && now - lastFrame > 50))) {
          draw(now / 1000);
          lastFrame = now;
          dirty = false;
        }
        raf = requestAnimationFrame(frame);
      }

      function resize() {
        const rect = canvas.getBoundingClientRect();
        width = rect.width;
        height = rect.height;
        pixelRatio = Math.min(window.devicePixelRatio || 1, isEco() ? 1.25 : 1.75);
        canvas.width = Math.max(1, Math.round(width * pixelRatio));
        canvas.height = Math.max(1, Math.round(height * pixelRatio));
        dirty = true;
      }

      new ResizeObserver(resize).observe(canvas);
      new IntersectionObserver(entries => { visible = entries[0].isIntersecting; dirty = true; }).observe(canvas);
      for (const backdrop of Object.values(scenery).flatMap(Object.values)) {
        backdrop.addEventListener('load', () => { dirty = true; });
        backdrop.addEventListener('error', () => { canvas.dataset.assetError = 'true'; dirty = true; });
      }
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) cancelAnimationFrame(raf);
        else { lastFrame = 0; raf = requestAnimationFrame(frame); }
      });
      resize();
      raf = requestAnimationFrame(frame);

      return {
        setTime(value) {
          position = Math.max(0, Math.min(23, value));
          const { state, crop, harvest } = window.FarmModel.getFarmView(position, region);
          canvas.dataset.position = position.toFixed(2);
          canvas.dataset.cropHeight = state.height.toFixed(3);
          canvas.dataset.crop = crop;
          canvas.dataset.harvest = harvest?.progress.toFixed(3) ?? '';
          const { from, to, mix } = window.FarmModel.getLandscapeBlend(position);
          canvas.dataset.landscape = `${from}:${to}`;
          canvas.dataset.landscapeMix = mix.toFixed(3);
          dirty = true;
        },
        setRegion(value) {
          region = value === 'north' ? 'north' : 'south';
          canvas.dataset.region = region;
          pulse = null;
          dirty = true;
        },
        setWeather(mode) {
          weatherMode = mode;
          dirty = true;
        },
        setTimeOfDay(mode) {
          timeOfDay = mode === 'night' ? 'night' : 'day';
          dirty = true;
        },
        setQuality(mode) {
          qualityMode = mode === 'eco' || mode === 'high' ? mode : 'auto';
          if (qualityMode !== 'auto') autoEco = false;
          resize();
        },
        triggerFarmPulse(phase) {
          pulse = { phase, start: performance.now() };
          dirty = true;
        }
      };
    },

    renderSnapshot(targetCanvas, pos, opts = {}) {
      const rect = targetCanvas.getBoundingClientRect();
      const w = rect.width || targetCanvas.width || 320;
      const h = rect.height || targetCanvas.height || 180;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      targetCanvas.width = Math.max(1, Math.round(w * ratio));
      targetCanvas.height = Math.max(1, Math.round(h * ratio));
      const ctx = targetCanvas.getContext('2d');
      const region = opts.region === 'north' ? 'north' : 'south';
      const snapRenderer = createRenderer(scenery[region], region);
      const drawOnce = () => snapRenderer.render(ctx, w, h, ratio, pos, {
        weatherMode: opts.weatherMode || 'auto',
        timeOfDay: opts.timeOfDay || 'day',
        time: 1.2,
        still: true,
        eco: true
      });
      drawOnce();
      for (const backdrop of Object.values(scenery[region])) {
        if (!backdrop.complete) backdrop.addEventListener('load', drawOnce, { once: true });
      }
    }
  };
})();
