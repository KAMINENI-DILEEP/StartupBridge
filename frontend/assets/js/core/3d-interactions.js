/* Full-viewport 3D node-network background. Foreground content is never
   transformed, blurred or dimmed by this script. */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var canvas;
  var context;
  var width = 0;
  var height = 0;
  var dpr = 1;
  var frame = 0;
  var lastFrame = 0;
  var nodes = [];
  var pointerX = -9999;
  var pointerY = -9999;
  var pointerActive = false;
  var parallaxX = 0;
  var parallaxY = 0;
  var targetParallaxX = 0;
  var targetParallaxY = 0;

  function isLightTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light';
  }

  /* Nodes live in normalized 3D space (x, y, depth). Depth drives their
     perspective scale, brightness, parallax and connection reach. */
  function buildNodes() {
    nodes = [];
    // Fuller network: more nodes and paths while staying lightweight.
    var count = Math.max(72, Math.min(220, Math.round((width * height) / 8000)));
    for (var i = 0; i < count; i += 1) {
      var depth = 0.25 + Math.random() * 0.75;
      nodes.push({
        bx: 0.02 + Math.random() * 0.96,
        by: 0.02 + Math.random() * 0.96,
        z: depth,
        phase: Math.random() * Math.PI * 2,
        speed: 0.05 + Math.random() * 0.11,
        ampX: 0.005 + Math.random() * 0.014,
        ampY: 0.005 + Math.random() * 0.014,
        size: 0.9 + depth * 1.8,
        ox: 0,
        oy: 0,
        accent: Math.random() < 0.14
      });
    }
  }

  function project(node, time, withOffset) {
    var scale = 0.55 + node.z * 0.85;
    var nx = node.bx + Math.sin(time * node.speed + node.phase) * node.ampX;
    var ny = node.by + Math.cos(time * node.speed * 0.8 + node.phase * 1.3) * node.ampY;
    return {
      x: width / 2 + (nx - 0.5) * width * scale + parallaxX * node.z + (withOffset ? node.ox : 0),
      y: height / 2 + (ny - 0.5) * height * scale + parallaxY * node.z + (withOffset ? node.oy : 0),
      z: node.z,
      scale: scale,
      accent: node.accent,
      size: node.size
    };
  }

  /* Soft radial repulsion around the pointer. The offset eases back to zero,
     so nodes drift home after the cursor moves away. */
  function updateOffsets(time) {
    var radius = 170;
    for (var i = 0; i < nodes.length; i += 1) {
      var node = nodes[i];
      var base = project(node, time, false);
      var targetX = 0;
      var targetY = 0;
      if (pointerActive && !reduceMotion) {
        var dx = base.x - pointerX;
        var dy = base.y - pointerY;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 0.001 && dist < radius) {
          var force = 1 - dist / radius;
          force = force * force * (14 + node.z * 16);
          targetX = (dx / dist) * force;
          targetY = (dy / dist) * force;
        }
      }
      node.ox += (targetX - node.ox) * 0.08;
      node.oy += (targetY - node.oy) * 0.08;
    }
  }

  function drawMesh(time) {
    if (!context) return;
    context.clearRect(0, 0, width, height);

    var light = isLightTheme();
    updateOffsets(time);
    var projected = nodes.map(function (node) { return project(node, time, true); });

    // Larger connection reach gives more visible paths across the viewport.
    var maxDist = Math.min(230, Math.max(140, Math.min(width, height) * 0.24));
    var maxDist2 = maxDist * maxDist;
    // Theme-adapted contrast: soft blue/teal on light, luminous blue-white on dark.
    var lineRgb = light ? "159,119,42" : "224,185,106";
    var nodeRgb = lineRgb;
    var accentRgb = "197,158,88";

    context.lineWidth = light ? 0.9 : 1;
    for (var i = 0; i < projected.length; i += 1) {
      var a = projected[i];
      for (var j = i + 1; j < projected.length; j += 1) {
        var b = projected[j];
        var dx = a.x - b.x;
        var dy = a.y - b.y;
        var d2 = dx * dx + dy * dy;
        if (d2 > maxDist2) continue;
        var d = Math.sqrt(d2);
        var fade = 1 - d / maxDist;
        var depth = (a.z + b.z) * 0.5;
        var alpha = fade * fade * (light ? 0.18 : 0.26) * (0.5 + depth * 0.75);
        context.strokeStyle = 'rgba(' + lineRgb + ',' + alpha.toFixed(3) + ')';
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.stroke();
      }
    }

    for (var k = 0; k < projected.length; k += 1) {
      var p = projected[k];
      var rgb = p.accent ? accentRgb : nodeRgb;
      var core = Math.max(0.7, p.size * p.scale * 0.56);
      context.beginPath();
      context.arc(p.x, p.y, core * 2.8, 0, Math.PI * 2);
      context.fillStyle = 'rgba(' + rgb + ',' + (light ? 0.06 : 0.09) + ')';
      context.fill();
      context.beginPath();
      context.arc(p.x, p.y, core, 0, Math.PI * 2);
      context.fillStyle = 'rgba(' + rgb + ',' + (light ? 0.48 : 0.72) + ')';
      context.fill();
    }

    /* Temporary threads from the cursor to nearby nodes. */
    if (pointerActive && !reduceMotion) {
      var cursorRgb = accentRgb;
      var cursorRadius = 220;
      for (var n = 0; n < projected.length; n += 1) {
        var q = projected[n];
        var cdx = q.x - pointerX;
        var cdy = q.y - pointerY;
        var cd = Math.sqrt(cdx * cdx + cdy * cdy);
        if (cd > cursorRadius) continue;
        var ca = (1 - cd / cursorRadius) * (light ? 0.18 : 0.28);
        context.strokeStyle = 'rgba(' + cursorRgb + ',' + ca.toFixed(3) + ')';
        context.beginPath();
        context.moveTo(pointerX, pointerY);
        context.lineTo(q.x, q.y);
        context.stroke();
      }
      context.beginPath();
      context.arc(pointerX, pointerY, 2.4, 0, Math.PI * 2);
      context.fillStyle = 'rgba(' + cursorRgb + ',' + (light ? 0.5 : 0.75) + ')';
      context.fill();
    }
  }

  function resizeCanvas() {
    if (!canvas) return;
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildNodes();
    if (reduceMotion || !frame) drawMesh(0);
  }

  function render(now) {
    if (!context || document.hidden) {
      frame = 0;
      return;
    }
    if (now - lastFrame < 15) {
      frame = window.requestAnimationFrame(render);
      return;
    }
    lastFrame = now;
    targetParallaxX = pointerActive ? ((pointerX / Math.max(1, width)) - 0.5) * -38 : 0;
    targetParallaxY = pointerActive ? ((pointerY / Math.max(1, height)) - 0.5) * -26 : 0;
    parallaxX += (targetParallaxX - parallaxX) * 0.05;
    parallaxY += (targetParallaxY - parallaxY) * 0.05;
    drawMesh(now / 1000);
    frame = window.requestAnimationFrame(render);
  }

  function startCanvas() {
    if (canvas || !document.body) return;
    canvas = document.createElement('canvas');
    canvas.id = 'bg-3d-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.setAttribute('role', 'presentation');
    context = canvas.getContext('2d', { alpha: true });
    // Without canvas support the existing CSS background stays as fallback.
    if (!context) return;
    var appRoot = document.getElementById('app');
    if (appRoot) document.body.insertBefore(canvas, appRoot);
    else document.body.appendChild(canvas);

    resizeCanvas();
    var resizeFrame = 0;
    window.addEventListener('resize', function () {
      if (resizeFrame) return;
      resizeFrame = window.requestAnimationFrame(function () {
        resizeFrame = 0;
        resizeCanvas();
      });
    }, { passive: true });

    if (finePointer) {
      window.addEventListener('pointermove', function (event) {
        if (event.pointerType === 'touch') return;
        pointerActive = true;
        pointerX = event.clientX;
        pointerY = event.clientY;
      }, { passive: true });
      document.addEventListener('pointerleave', function () {
        pointerActive = false;
        pointerX = -9999;
        pointerY = -9999;
      });
      window.addEventListener('blur', function () { pointerActive = false; });
    }

    if (window.MutationObserver) {
      var themeObserver = new MutationObserver(function () {
        if (reduceMotion) drawMesh(0);
      });
      themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    }

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !frame && !reduceMotion) frame = window.requestAnimationFrame(render);
    });

    if (reduceMotion) {
      // One calm static frame: no loop, no cursor motion.
      drawMesh(0);
    } else {
      frame = window.requestAnimationFrame(render);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startCanvas, { once: true });
  } else {
    startCanvas();
  }
})();
