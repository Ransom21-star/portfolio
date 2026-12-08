/* Cursor ripple over hero photo. Progressive enhancement: the <img> stays as fallback. */
(function () {
	'use strict';
	var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var coarse = window.matchMedia('(pointer: coarse)').matches;
	if (reduce || coarse) return;

	var MAX = 16;
	var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
	var FS = [
		'precision mediump float;',
		'uniform sampler2D t;uniform vec2 res;uniform vec2 img;uniform float time;',
		'uniform vec3 pts[' + MAX + '];',
		'vec2 cover(vec2 uv){float ra=res.x/res.y,ia=img.x/img.y;vec2 s=ra>ia?vec2(1.,ia/ra):vec2(ra/ia,1.);',
		'return (uv-.5)*s+vec2(.5,ra>ia?.42:.5);}',
		'void main(){vec2 uv=gl_FragCoord.xy/res;uv.y=1.-uv.y;float asp=res.x/res.y;vec2 d=vec2(0.);',
		'for(int i=0;i<' + MAX + ';i++){vec3 q=pts[i];if(q.z<=0.)continue;vec2 dv=(uv-q.xy)*vec2(asp,1.);float r=length(dv);',
		'float w=sin(r*38.-time*7.+q.z*3.)*exp(-r*9.)*q.z*q.z;d+=(r>0.?dv/r:vec2(0.))*w*.018;}',
		'float cr=.35;vec2 u=cover(uv+d);',
		'float R=texture2D(t,cover(uv+d*(1.+cr))).r;float G=texture2D(t,u).g;float B=texture2D(t,cover(uv+d*(1.-cr))).b;',
		'gl_FragColor=vec4(R,G,B,1.);}'
	].join('\n');

	function sh(gl, type, src) {
		var s = gl.createShader(type);
		gl.shaderSource(s, src);
		gl.compileShader(s);
		return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
	}

	function init(wrap) {
		var im = wrap.querySelector('img');
		if (!im) return;
		var cv = document.createElement('canvas');
		cv.className = 'ran-hero-media__gl';
		cv.setAttribute('aria-hidden', 'true');
		var gl = cv.getContext('webgl', { premultipliedAlpha: false, antialias: false });
		if (!gl) return;
		var vs = sh(gl, gl.VERTEX_SHADER, VS), fs = sh(gl, gl.FRAGMENT_SHADER, FS);
		if (!vs || !fs) return;
		var pr = gl.createProgram();
		gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
		if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
		gl.useProgram(pr);
		var buf = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, buf);
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
		var loc = gl.getAttribLocation(pr, 'p');
		gl.enableVertexAttribArray(loc);
		gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
		var U = {};
		['t', 'res', 'img', 'time', 'pts'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });

		var tex = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, tex);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		try {
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
		} catch (e) { return; }
		gl.uniform1i(U.t, 0);
		gl.uniform2f(U.img, im.naturalWidth, im.naturalHeight);

		var pts = [], data = new Float32Array(MAX * 3), last = null, running = false, t0 = performance.now(), prev = t0;

		function size() {
			var r = wrap.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
			cv.width = Math.max(1, Math.round(r.width * dpr));
			cv.height = Math.max(1, Math.round(r.height * dpr));
			gl.viewport(0, 0, cv.width, cv.height);
			gl.uniform2f(U.res, cv.width, cv.height);
			draw(performance.now());
		}
		function draw(now) {
			data.fill(0);
			for (var i = 0; i < pts.length && i < MAX; i++) {
				data[i * 3] = pts[i].x; data[i * 3 + 1] = pts[i].y; data[i * 3 + 2] = pts[i].life;
			}
			gl.uniform3fv(U.pts, data);
			gl.uniform1f(U.time, (now - t0) / 1000);
			gl.drawArrays(gl.TRIANGLES, 0, 6);
		}
		function loop(now) {
			var dt = Math.min((now - prev) / 1000, 0.05); prev = now;
			for (var i = pts.length - 1; i >= 0; i--) {
				pts[i].life -= dt * 0.8;
				if (pts[i].life <= 0) pts.splice(i, 1);
			}
			draw(now);
			if (pts.length) requestAnimationFrame(loop); else running = false;
		}
		wrap.addEventListener('pointermove', function (e) {
			var r = wrap.getBoundingClientRect();
			var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
			if (last && Math.hypot(x - last.x, y - last.y) < 0.025) return;
			last = { x: x, y: y };
			pts.push({ x: x, y: y, life: 1 });
			if (pts.length > MAX) pts.shift();
			if (!running) { running = true; prev = performance.now(); requestAnimationFrame(loop); }
		});
		wrap.appendChild(cv);
		wrap.classList.add('is-gl');
		if ('ResizeObserver' in window) new ResizeObserver(size).observe(wrap); else window.addEventListener('resize', size);
		size();
	}

	function boot() {
		document.querySelectorAll('.ran-hero-media').forEach(function (w) {
			var im = w.querySelector('img');
			if (!im) return;
			if (im.complete && im.naturalWidth) init(w); else im.addEventListener('load', function () { init(w); }, { once: true });
		});
	}
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
