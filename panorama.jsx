/* ============================================================================
 * panorama.jsx — 자연순환 파노라마 캔버스, 24절기 커스텀 배경, 자연음, 디바이스 훅
 * ============================================================================ */

function lerp(a, b, t) {
  return a + (b - a) * t;
}

const SEASON_PALETTES = {
  winter: {
    skyTop: [8, 16, 36], skyMid: [22, 42, 76], skyBot: [68, 102, 142],
    mtFar: [30, 48, 78], mtMid: [45, 68, 102],
    groundTop: [208, 226, 244], groundBot: [148, 178, 210],
    treeColor: [44, 68, 92], foliage: [215, 232, 248],
  },
  spring: {
    skyTop: [46, 118, 198], skyMid: [118, 184, 232], skyBot: [252, 222, 206],
    mtFar: [86, 128, 164], mtMid: [62, 118, 108],
    groundTop: [82, 162, 102], groundBot: [42, 102, 68],
    treeColor: [78, 54, 44], foliage: [252, 188, 208],
  },
  summer: {
    skyTop: [14, 96, 196], skyMid: [54, 158, 236], skyBot: [188, 232, 248],
    mtFar: [48, 118, 128], mtMid: [32, 116, 84],
    groundTop: [54, 148, 74], groundBot: [24, 86, 48],
    treeColor: [64, 46, 32], foliage: [42, 158, 76],
  },
  autumn: {
    skyTop: [58, 42, 86], skyMid: [168, 86, 74], skyBot: [244, 176, 102],
    mtFar: [104, 66, 74], mtMid: [132, 68, 52],
    groundTop: [176, 108, 52], groundBot: [96, 52, 30],
    treeColor: [68, 42, 30], foliage: [226, 108, 46],
  },
};

const TERM_24_NAMES = [
  '입춘', '우수', '경칩', '춘분', '청명', '곡우',
  '입하', '소만', '망종', '하지', '소서', '대서',
  '입추', '처서', '백로', '추분', '한로', '상강',
  '입동', '소설', '대설', '동지', '소한', '대한',
];
const TERM_BG_EXTENSIONS = ['webp', 'png', 'jpg', 'jpeg'];
const termBgResolveCache = new Map();

function probeImageUrl(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

function resolveTermBackgroundUrl(termIdx, preferMobile = false) {
  if (!Number.isInteger(termIdx) || termIdx < 0 || termIdx > 23) {
    return Promise.resolve(null);
  }
  const cacheKey = `${preferMobile ? 'm' : 'd'}_${termIdx}`;
  if (termBgResolveCache.has(cacheKey)) return termBgResolveCache.get(cacheKey);

  const numStr = String(termIdx + 1).padStart(2, '0');
  const termName = TERM_24_NAMES[termIdx] || '';
  const named = termName ? `${numStr}_${termName}` : numStr;
  const prefixes = preferMobile
    ? [`mobile_${named}`, `mobile_${numStr}`, named, numStr]
    : [named, numStr];

  const promise = (async () => {
    for (const prefix of prefixes) {
      const encoded = encodeURIComponent(prefix);
      for (const ext of TERM_BG_EXTENSIONS) {
        const url = `./backgrounds/${encoded}.${ext}`;
        const ok = await probeImageUrl(url);
        if (ok) return url;
      }
    }
    return null;
  })();
  termBgResolveCache.set(cacheKey, promise);
  return promise;
}

function useTermBackgroundUrl(termIdx, enabled, preferMobile = false) {
  const [bgUrl, setBgUrl] = React.useState(null);

  React.useEffect(() => {
    if (!enabled || !Number.isInteger(termIdx) || termIdx < 0 || termIdx > 23) {
      setBgUrl(null);
      return;
    }
    let cancelled = false;
    resolveTermBackgroundUrl(termIdx, preferMobile).then((url) => {
      if (!cancelled) setBgUrl(url);
    });
    return () => { cancelled = true; };
  }, [termIdx, enabled, preferMobile]);

  return bgUrl;
}

function TermBackgroundLayer({ bgUrl }) {
  const [slots, setSlots] = React.useState({ a: null, b: null, active: 'a' });

  React.useEffect(() => {
    if (!bgUrl) return;
    setSlots((prev) => {
      const currentUrl = prev.active === 'a' ? prev.a : prev.b;
      if (currentUrl === bgUrl) return prev;
      return prev.active === 'a'
        ? { a: prev.a, b: bgUrl, active: 'b' }
        : { a: bgUrl, b: prev.b, active: 'a' };
    });
  }, [bgUrl]);

  const showA = Boolean(bgUrl && slots.active === 'a' && slots.a);
  const showB = Boolean(bgUrl && slots.active === 'b' && slots.b);

  return (
    <div className="fixed inset-0 z-0 w-full h-full pointer-events-none overflow-hidden bg-[#070b14]">
      {slots.a && (
        <img
          src={slots.a}
          alt=""
          draggable={false}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-in-out ${
            showA ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
      {slots.b && (
        <img
          src={slots.b}
          alt=""
          draggable={false}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-in-out ${
            showB ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${bgUrl ? 'opacity-100' : 'opacity-0'}`}
        style={{
          background:
            'linear-gradient(180deg, rgba(7,11,20,0.34) 0%, rgba(7,11,20,0.04) 28%, rgba(7,11,20,0.06) 70%, rgba(7,11,20,0.42) 100%)',
        }}
      />
    </div>
  );
}

function useDeviceProfile() {
  const getProfile = () => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    const isTouch =
      typeof window !== 'undefined' &&
      ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
        'ontouchstart' in window ||
        (navigator && navigator.maxTouchPoints > 0));
    return {
      isMobile: w < 768,
      isPortrait: h > w,
      isTouch: Boolean(isTouch),
      isCompactHeight: h < 740,
    };
  };

  const [profile, setProfile] = React.useState(getProfile);

  React.useEffect(() => {
    const onResize = () => setProfile(getProfile());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return profile;
}

function PanoramaCanvas({ climate, age, termIdx = null, hasCustomBg = false, enableDrag = true, onScrubAge }) {
  const canvasRef = React.useRef(null);
  const stateRef = React.useRef({
    target: climate,
    curr: { temp: 15, wind: 10, winter: 0, spring: 1, summer: 0, autumn: 0, bgAlpha: hasCustomBg ? 1 : 0 },
    age: age,
    termIdx: termIdx,
    hasCustomBg: hasCustomBg,
    scrollX: age * 38,
    particles: [],
    stars: [],
    birds: [],
    isDragging: false,
    lastX: 0,
  });

  React.useEffect(() => { stateRef.current.target = climate; }, [climate]);
  React.useEffect(() => { stateRef.current.age = age; }, [age]);
  React.useEffect(() => {
    stateRef.current.termIdx = termIdx;
    stateRef.current.hasCustomBg = hasCustomBg;
  }, [termIdx, hasCustomBg]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;

    const initEntities = (w, h) => {
      const s = stateRef.current;
      s.stars = Array.from({ length: 110 }, () => ({
        x: Math.random() * w, y: Math.random() * h * 0.55,
        r: Math.random() * 1.6 + 0.4, phase: Math.random() * Math.PI * 2,
      }));
      s.particles = Array.from({ length: 140 }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 1.5, vy: Math.random() * 1.8 + 0.6,
        size: Math.random() * 4 + 2, rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.08,
      }));
      s.birds = Array.from({ length: 7 }, (_, i) => ({
        x: Math.random() * w, y: h * (0.16 + Math.random() * 0.18),
        speed: 0.7 + Math.random() * 0.6, wing: i * 0.8,
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initEntities(window.innerWidth, window.innerHeight);
    };
    resize();
    window.addEventListener('resize', resize);

    const blendRGB = (key, weights) => {
      const seasons = ['winter', 'spring', 'summer', 'autumn'];
      let r = 0, g = 0, b = 0;
      for (const sn of seasons) {
        const w = weights[sn];
        const col = SEASON_PALETTES[sn][key];
        r += col[0] * w; g += col[1] * w; b += col[2] * w;
      }
      return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
    };

    let t = 0;
    const render = () => {
      t += 0.016;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const s = stateRef.current;
      const tgt = s.target;

      s.curr.winter = lerp(s.curr.winter, tgt.season === 'winter' ? 1 : 0, 0.04);
      s.curr.spring = lerp(s.curr.spring, tgt.season === 'spring' ? 1 : 0, 0.04);
      s.curr.summer = lerp(s.curr.summer, tgt.season === 'summer' ? 1 : 0, 0.04);
      s.curr.autumn = lerp(s.curr.autumn, tgt.season === 'autumn' ? 1 : 0, 0.04);
      s.curr.temp = lerp(s.curr.temp, tgt.temp, 0.05);
      s.curr.wind = lerp(s.curr.wind, tgt.wind, 0.05);
      s.curr.bgAlpha = lerp(s.curr.bgAlpha, s.hasCustomBg ? 1 : 0, 0.08);
      s.scrollX = lerp(s.scrollX, s.age * 42, 0.08);

      ctx.clearRect(0, 0, w, h);

      const weights = { winter: s.curr.winter, spring: s.curr.spring, summer: s.curr.summer, autumn: s.curr.autumn };
      const sumW = weights.winter + weights.spring + weights.summer + weights.autumn || 1;
      Object.keys(weights).forEach((k) => (weights[k] /= sumW));

      const windForce = s.curr.wind * 0.035;
      const proceduralAlpha = Math.max(0, 1 - s.curr.bgAlpha);

      if (proceduralAlpha > 0.015) {
        ctx.save();
        ctx.globalAlpha = proceduralAlpha;

        const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.78);
        skyGrad.addColorStop(0, blendRGB('skyTop', weights));
        skyGrad.addColorStop(0.55, blendRGB('skyMid', weights));
        skyGrad.addColorStop(1, blendRGB('skyBot', weights));
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, h);

        if (weights.winter > 0.15) {
          ctx.save();
          for (const st of s.stars) {
            const alpha = weights.winter * (0.4 + 0.6 * Math.sin(t * 2 + st.phase));
            ctx.fillStyle = `rgba(235, 248, 255, ${alpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
            ctx.fill();
          }
          for (let band = 0; band < 2; band++) {
            ctx.beginPath();
            const baseY = h * (0.18 + band * 0.08);
            for (let x = 0; x <= w; x += 24) {
              const y = baseY + Math.sin(x * 0.005 + t * 0.7 + band * 2) * 28 + Math.cos(x * 0.012 - t * 0.5) * 14;
              if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.lineTo(w, baseY + 110); ctx.lineTo(0, baseY + 110); ctx.closePath();
            const aurGrad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 110);
            aurGrad.addColorStop(0, `rgba(56, 232, 188, ${(0.24 * weights.winter).toFixed(3)})`);
            aurGrad.addColorStop(0.5, `rgba(96, 165, 250, ${(0.16 * weights.winter).toFixed(3)})`);
            aurGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = aurGrad;
            ctx.fill();
          }
          ctx.restore();
        }

        const sunX = w * 0.76 - (s.scrollX % 200) * 0.1;
        const sunY = h * (0.2 + weights.winter * 0.06 + weights.autumn * 0.14);
        if (weights.summer > 0.15 || weights.spring > 0.15 || weights.autumn > 0.15) {
          const sunPower = Math.max(weights.summer, weights.spring * 0.8, weights.autumn * 0.85);
          const sunRadius = 36 + weights.summer * 22;
          const glow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, sunRadius * 5.2);
          glow.addColorStop(0, `rgba(255, 250, 224, ${(0.95 * sunPower).toFixed(2)})`);
          glow.addColorStop(0.25, `rgba(255, 210, 128, ${(0.45 * sunPower).toFixed(2)})`);
          glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(sunX, sunY, sunRadius * 5.2, 0, Math.PI * 2);
          ctx.fill();
        }

        const drawMountains = (speed, baseH, amp, freq, color, snowCap) => {
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 14) {
            const wx = x + s.scrollX * speed;
            const y = h * baseH - Math.sin(wx * freq) * amp - Math.cos(wx * freq * 2.1) * (amp * 0.42) - Math.sin(wx * freq * 0.45) * (amp * 0.55);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h); ctx.closePath();
          ctx.fillStyle = color; ctx.fill();
          if (snowCap > 0.25) {
            ctx.strokeStyle = `rgba(236, 246, 255, ${(0.55 * snowCap).toFixed(2)})`;
            ctx.lineWidth = 3; ctx.stroke();
          }
        };

        drawMountains(0.18, 0.62, 68, 0.0032, blendRGB('mtFar', weights), weights.winter);
        drawMountains(0.38, 0.7, 52, 0.0048, blendRGB('mtMid', weights), weights.winter * 0.7);

        const groundGrad = ctx.createLinearGradient(0, h * 0.74, 0, h);
        groundGrad.addColorStop(0, blendRGB('groundTop', weights));
        groundGrad.addColorStop(1, blendRGB('groundBot', weights));
        const groundYAt = (x) => {
          const wx = x + s.scrollX * 0.85;
          return h * 0.79 + Math.sin(wx * 0.0055) * 18 + Math.cos(wx * 0.011) * 8;
        };
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 12) ctx.lineTo(x, groundYAt(x));
        ctx.lineTo(w, h); ctx.closePath();
        ctx.fillStyle = groundGrad; ctx.fill();

        const treeSpacing = 210;
        const startTree = Math.floor((s.scrollX * 0.85 - 200) / treeSpacing);
        const endTree = startTree + Math.ceil(w / treeSpacing) + 3;
        const trunkColor = blendRGB('treeColor', weights);
        const leafColor = blendRGB('foliage', weights);

        for (let i = startTree; i <= endTree; i++) {
          const sx = i * treeSpacing - s.scrollX * 0.85;
          if (sx < -80 || sx > w + 80) continue;
          const sy = groundYAt(sx) + 4;
          const seed = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
          const treeH = 54 + seed * 42;
          const sway = Math.sin(t * (1.8 + windForce * 0.8) + i) * (4 + windForce * 16);

          ctx.strokeStyle = trunkColor; ctx.lineWidth = 4 + seed * 3; ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(sx + sway * 0.4, sy - treeH * 0.5, sx + sway, sy - treeH);
          ctx.stroke();

          ctx.fillStyle = leafColor;
          ctx.beginPath();
          ctx.arc(sx + sway, sy - treeH, 20 + seed * 14, 0, Math.PI * 2);
          ctx.arc(sx + sway - 14, sy - treeH + 8, 14 + seed * 8, 0, Math.PI * 2);
          ctx.arc(sx + sway + 14, sy - treeH + 6, 15 + seed * 8, 0, Math.PI * 2);
          ctx.fill();
        }

        if (weights.spring > 0.3) {
          ctx.strokeStyle = `rgba(30, 41, 59, ${(0.65 * weights.spring).toFixed(2)})`;
          ctx.lineWidth = 1.6;
          for (const b of s.birds) {
            b.x += b.speed;
            if (b.x > w + 20) b.x = -20;
            const flap = Math.sin(t * 7 + b.wing) * 5;
            ctx.beginPath();
            ctx.moveTo(b.x - 7, b.y + flap);
            ctx.quadraticCurveTo(b.x - 3, b.y - 4, b.x, b.y);
            ctx.quadraticCurveTo(b.x + 3, b.y - 4, b.x + 7, b.y + flap);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      const isRainTerm = s.hasCustomBg && (s.termIdx === 1 || s.termIdx === 5 || s.termIdx === 10);
      const isIpchunCold = s.hasCustomBg && s.termIdx === 0;
      const particleOpacityScale = s.hasCustomBg ? 0.68 : 1.0;

      for (const p of s.particles) {
        if (isRainTerm) {
          p.x += -1.2 - windForce * 2.2; p.y += p.vy * 4.2 + 5.5;
        } else {
          p.x += p.vx - windForce * 3.8; p.y += p.vy + (weights.winter > 0.4 || isIpchunCold ? 0.45 : 0.2);
        }
        p.rot += p.vrot;
        if (p.x < -20) p.x = w + 20;
        if (p.x > w + 20) p.x = -20;
        if (p.y > h + 20) { p.y = -20; p.x = Math.random() * w; }

        ctx.save();
        ctx.translate(p.x, p.y);
        if (isRainTerm) {
          ctx.strokeStyle = `rgba(220, 236, 248, ${(0.42 * particleOpacityScale).toFixed(2)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-2.5 - windForce * 1.5, 11 + p.size * 1.8); ctx.stroke();
        } else if (isIpchunCold) {
          ctx.fillStyle = `rgba(232, 244, 255, ${(0.62 * particleOpacityScale).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(0, 0, p.size * 0.42, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.rotate(p.rot);
          if (weights.winter >= 0.35) {
            ctx.fillStyle = `rgba(240, 248, 255, ${(0.85 * weights.winter * particleOpacityScale).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2); ctx.fill();
          } else if (weights.spring >= 0.35) {
            ctx.fillStyle = `rgba(255, 200, 220, ${(0.85 * weights.spring * particleOpacityScale).toFixed(2)})`;
            ctx.beginPath(); ctx.ellipse(0, 0, p.size * 0.9, p.size * 0.45, 0, 0, Math.PI * 2); ctx.fill();
          } else if (weights.autumn >= 0.35) {
            ctx.fillStyle = `rgba(234, 118, 42, ${(0.85 * weights.autumn * particleOpacityScale).toFixed(2)})`;
            ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = `rgba(255, 248, 190, ${(0.45 * weights.summer * particleOpacityScale).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(0, 0, p.size * 0.4, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
      }

      if (weights.winter > 0.35) {
        const frost = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.72);
        frost.addColorStop(0, 'rgba(200, 230, 255, 0)');
        frost.addColorStop(1, `rgba(186, 224, 255, ${(0.28 * weights.winter).toFixed(2)})`);
        ctx.fillStyle = frost;
        ctx.fillRect(0, 0, w, h);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handlePointerDown = (e) => {
    if (!enableDrag) return;
    stateRef.current.isDragging = true;
    stateRef.current.lastX = e.clientX;
  };
  const handlePointerMove = (e) => {
    if (!enableDrag || !stateRef.current.isDragging) return;
    const dx = e.clientX - stateRef.current.lastX;
    stateRef.current.lastX = e.clientX;
    onScrubAge(-dx * 0.06);
  };
  const handlePointerUp = () => { stateRef.current.isDragging = false; };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className={`fixed inset-0 z-10 w-full h-full ${
        enableDrag ? 'cursor-grab active:cursor-grabbing touch-none' : 'pointer-events-none'
      }`}
    />
  );
}

function useAmbientSound(enabled, windSpeed) {
  const ctxRef = React.useRef(null);
  const filterRef = React.useRef(null);
  const gainRef = React.useRef(null);

  React.useEffect(() => {
    if (enabled) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const audioCtx = new AudioCtx();
        const bufferSize = audioCtx.sampleRate * 2;
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

        const noise = audioCtx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 320;
        filter.Q.value = 1.4;

        const gain = audioCtx.createGain();
        gain.gain.value = 0.06;

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(audioCtx.destination);
        noise.start();

        ctxRef.current = audioCtx;
        filterRef.current = filter;
        gainRef.current = gain;
      } catch (e) {
        console.warn('Web Audio 미지원:', e);
      }
    } else if (ctxRef.current) {
      ctxRef.current.close();
      ctxRef.current = null;
    }
    return () => {
      if (ctxRef.current) {
        ctxRef.current.close();
        ctxRef.current = null;
      }
    };
  }, [enabled]);

  React.useEffect(() => {
    if (filterRef.current && gainRef.current) {
      filterRef.current.frequency.value = 220 + windSpeed * 12;
      gainRef.current.gain.value = Math.min(0.16, 0.03 + windSpeed * 0.0025);
    }
  }, [windSpeed]);
}
