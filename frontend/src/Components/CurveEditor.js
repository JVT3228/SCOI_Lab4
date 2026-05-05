import React, { useRef, useEffect, useState, useCallback } from 'react';

const WIDTH = 256;
const HEIGHT = 256;

const CurveEditor = ({ onLUTChange }) => {
  const canvasRef = useRef(null);

  const [points, setPoints] = useState([
    { x: 0,   y: 0 },
    { x: 64,  y: 40 },
    { x: 128, y: 128 },
    { x: 192, y: 190 },
    { x: 255, y: 255 },
  ]);

  const cubicSpline = useRef([]);

  const buildSpline = useCallback((pts) => {
    const n = pts.length;
    if (n < 2) return;

    const x = pts.map(p => p.x);
    const y = pts.map(p => p.y);

    const splines = pts.map((p, i) => ({ a: y[i], b: 0, c: 0, d: 0, x: x[i] }));
    splines[0].c = splines[n - 1].c = 0;

    const alpha = new Array(n - 1).fill(0);
    const beta = new Array(n - 1).fill(0);

    for (let i = 1; i < n - 1; i++) {
      const hi = x[i] - x[i - 1];
      const hi1 = x[i + 1] - x[i];
      const A = hi;
      const C = 2 * (hi + hi1);
      const B = hi1;
      const F = 6 * ((y[i + 1] - y[i]) / hi1 - (y[i] - y[i - 1]) / hi);

      const z = A * alpha[i - 1] + C;
      alpha[i] = -B / z;
      beta[i] = (F - A * beta[i - 1]) / z;
    }

    for (let i = n - 2; i > 0; i--) {
      splines[i].c = alpha[i] * splines[i + 1].c + beta[i];
    }

    for (let i = n - 1; i > 0; i--) {
      const hi = x[i] - x[i - 1];
      splines[i].d = (splines[i].c - splines[i - 1].c) / hi;
      splines[i].b = hi * (2 * splines[i].c + splines[i - 1].c) / 6 + (y[i] - y[i - 1]) / hi;
    }
    cubicSpline.current = splines;
  }, []);

  const getValue = useCallback((x) => {
    const splines = cubicSpline.current;
    if (!splines.length) return 0;
    if (x <= splines[0].x) return splines[0].a;
    if (x >= splines[splines.length - 1].x) return splines[splines.length - 1].a;

    let i = 0, j = splines.length - 1;
    while (i + 1 < j) {
      const k = Math.floor((i + j) / 2);
      if (x <= splines[k].x) j = k; else i = k;
    }
    const s = splines[j];
    const dx = x - s.x;
    return Math.max(0, Math.min(255, Math.round(s.a + (s.b + (s.c / 2 + s.d * dx / 6) * dx) * dx)));
  }, []);

  const updateLUT = useCallback(() => {
    buildSpline(points);
    const lut = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      lut[i] = getValue(i);        
    }
    onLUTChange(Array.from(lut));
  }, [points, buildSpline, getValue, onLUTChange]);

  const draw = useCallback(() => {
    const ctx = canvasRef.current.getContext('2d');
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    ctx.strokeStyle = '#444';
    for (let i = 0; i <= 8; i++) {
      const s = WIDTH / 8;
      ctx.beginPath();
      ctx.moveTo(i * s, 0); ctx.lineTo(i * s, HEIGHT);
      ctx.moveTo(0, i * s); ctx.lineTo(WIDTH, i * s);
      ctx.stroke();
    }

    ctx.strokeStyle = '#ff0044';
    ctx.lineWidth = 4;
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#ff0044';
    ctx.beginPath();
    ctx.moveTo(points[0].x, HEIGHT - points[0].y);
    points.forEach(p => ctx.lineTo(p.x, HEIGHT - p.y));
    ctx.stroke();

    ctx.shadowBlur = 0;
    points.forEach((p, i) => {
      const isEdge = i === 0 || i === points.length - 1;
      ctx.fillStyle = isEdge ? '#00ff88' : '#4488ff';
      ctx.beginPath();
      ctx.arc(p.x, HEIGHT - p.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });
  }, [points]);

  useEffect(() => {
    draw();
    updateLUT();
  }, [points, draw, updateLUT]);

  const handleMouseDown = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const mx = Math.max(0, Math.min(WIDTH, e.clientX - rect.left));
    const my = Math.max(0, Math.min(HEIGHT, e.clientY - rect.top));

    for (let i = 0; i < points.length; i++) {
      const dx = points[i].x - mx;
      const dy = (HEIGHT - points[i].y) - my;
      if (dx * dx + dy * dy < 300) {
        const moveHandler = (moveE) => {
          const newX = Math.max(0, Math.min(WIDTH, moveE.clientX - rect.left));
          const newY = Math.max(0, Math.min(HEIGHT, moveE.clientY - rect.top));
          setPoints(prev => {
            const copy = [...prev];
            copy[i] = { x: newX, y: HEIGHT - newY };
            copy.sort((a, b) => a.x - b.x);
            return copy;
          });
        };
        const upHandler = () => {
          document.removeEventListener('mousemove', moveHandler);
          document.removeEventListener('mouseup', upHandler);
        };
        document.addEventListener('mousemove', moveHandler);
        document.addEventListener('mouseup', upHandler);
        return;
      }
    }

    setPoints(prev => {
      const copy = [...prev, { x: mx, y: HEIGHT - my }];
      copy.sort((a, b) => a.x - b.x);
      return copy;
    });
  };

  const handleContextMenu = (e) => {
    e.preventDefault();

    const rect = canvasRef.current.getBoundingClientRect();
    const mx = Math.max(0, Math.min(WIDTH, e.clientX - rect.left));
    const my = Math.max(0, Math.min(HEIGHT, e.clientY - rect.top));

    for (let i = 0; i < points.length; i++) {
      const dx = points[i].x - mx;
      const dy = (HEIGHT - points[i].y) - my;
      if (dx * dx + dy * dy < 300) {
        if (i === 0 || i === points.length - 1) {
          alert("Крайние точки нельзя удалить!");
          return;
        }
        setPoints(prev => {
          const copy = [...prev];
          copy.splice(i, 1);
          return copy;
        });
        return;
      }
    }
  };

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        onMouseDown={handleMouseDown}
        onContextMenu={handleContextMenu}
        style={{
          border: '3px solid #222',
          background: '#111',
          cursor: 'crosshair',
          display: 'block',
          margin: '0 auto'
        }}
      />
      <div style={{ marginTop: 10, textAlign: 'center', fontSize: '13px', color: '#aaa' }}>
        ЛКМ — перетащить / добавить  ПКМ по точке — удалить
      </div>

      <div style={{ marginTop: 10, textAlign: 'center', display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button onClick={() => setPoints([{ x: 0, y: 0 }, { x: 255, y: 255 }])}>Линейная</button>
        <button onClick={() => {
          const pts = [];
          for (let i = 0; i <= 255; i += 25) {
            pts.push({ x: i, y: Math.round(Math.pow(i / 255, 0.5) * 255) });
          }
          setPoints(pts);
        }}>Гамма 0.5</button>
        <button onClick={() => {
          const pts = [];
          for (let i = 0; i <= 255; i += 25) {
            pts.push({ x: i, y: Math.round(Math.pow(i / 255, 2) * 255) });
          }
          setPoints(pts);
        }}>Гамма 2</button>
        <button onClick={() => setPoints([{ x: 0, y: 255 }, { x: 255, y: 0 }])}>Инверсия</button>
      </div>
    </div>
  );
};

export default CurveEditor;