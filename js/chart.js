function niceStep(yMax) {
  const candidates = [25.0, 50.0, 100.0, 200.0, 250.0, 500.0];
  return candidates.find((step) => yMax / step <= 6) || 500.0;
}

function renderBacChart(canvas, curve, thresholdMgL, nowMs) {
  if (!canvas || !curve || !curve.bacMgL || curve.bacMgL.length < 2) return;

  const dpr = window.devicePixelRatio || 1;
  const cssWidth = canvas.clientWidth || 360;
  const cssHeight = 240;

  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);

  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  const left = 44;
  const right = 12;
  const top = 16;
  const bottom = 24;
  const w = cssWidth - left - right;
  const h = cssHeight - top - bottom;
  const n = curve.bacMgL.length;
  if (w <= 0 || h <= 0) return;

  const lineColor = "#60a5fa";
  const gridColor = "rgba(156, 163, 175, 0.22)";
  const textColor = "#9ca3af";
  const thrColor = "#f87171";
  const nowColor = "#34d399";

  const peakPrudent = curve.prudentPeakMgL;
  let yMax = Math.max(peakPrudent, thresholdMgL > 0 ? thresholdMgL : 0.0) * 1.1;
  if (yMax < 100.0) yMax = 100.0;
  const yStep = niceStep(yMax);
  yMax = Math.ceil(yMax / yStep) * yStep;

  const startMs = curve.startMillis;
  const endMs = curve.millisAt(n - 1);
  const spanMs = Math.max(1, endMs - startMs);

  const xOf = (ms) => left + (((ms - startMs) / spanMs) * w);
  const yOf = (v) => top + h - ((v / yMax) * h);

  ctx.font = "10px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "middle";

  // Griglia orizzontale + etichette Y
  for (let v = 0; v <= yMax + 1e-6; v += yStep) {
    const y = yOf(v);
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(left + w, y);
    ctx.stroke();

    const label = Fmt.mg(v);
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = textColor;
    ctx.fillText(label, left - 6 - tw, y);
  }

  // Griglia verticale + etichette orarie
  const durationH = spanMs / 3600000.0;
  const stepH = durationH <= 6 ? 1 : durationH <= 12 ? 2 : durationH <= 24 ? 4 : 8;
  const d = new Date(startMs);
  d.setMinutes(0, 0, 0);
  if (d.getTime() < startMs) d.setHours(d.getHours() + 1);

  ctx.textBaseline = "top";
  while (d.getTime() <= endMs) {
    const ms = d.getTime();
    const x = xOf(ms);
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + h);
    ctx.stroke();

    const label = Fmt.time(ms);
    const tw = ctx.measureText(label).width;
    const lx = Math.max(0, Math.min(cssWidth - tw, x - tw / 2));
    ctx.fillStyle = textColor;
    ctx.fillText(label, lx, top + h + 4);

    d.setHours(d.getHours() + stepH);
  }

  // Soglia legale
  if (thresholdMgL > 0) {
    const yT = yOf(thresholdMgL);
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = thrColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(left, yT);
    ctx.lineTo(left + w, yT);
    ctx.stroke();
    ctx.restore();

    const tLabel = `soglia ${Fmt.mg(thresholdMgL)}`;
    const tw = ctx.measureText(tLabel).width;
    ctx.fillStyle = thrColor;
    ctx.textBaseline = "bottom";
    ctx.fillText(tLabel, left + w - tw - 4, yT - 2);
  }

  const stride = Math.max(1, Math.floor(n / 600));

  // Curva centrale + area sotto
  ctx.beginPath();
  for (let i = 0; i < n; i += stride) {
    const x = left + (w * i) / (n - 1);
    const y = yOf(curve.bacMgL[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineTo(left + w, yOf(curve.bacMgL[n - 1]));

  const areaPath = new Path2D();
  for (let i = 0; i < n; i += stride) {
    const x = left + (w * i) / (n - 1);
    const y = yOf(curve.bacMgL[i]);
    if (i === 0) {
      areaPath.moveTo(x, top + h);
      areaPath.lineTo(x, y);
    } else {
      areaPath.lineTo(x, y);
    }
  }
  areaPath.lineTo(left + w, yOf(curve.bacMgL[n - 1]));
  areaPath.lineTo(left + w, top + h);
  areaPath.closePath();

  ctx.fillStyle = "rgba(96, 165, 250, 0.15)";
  ctx.fill(areaPath);

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();

  // Curva prudenziale tratteggiata
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = "rgba(96, 165, 250, 0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let j = 0; j < n; j += stride) {
    const x = left + (w * j) / (n - 1);
    const y = yOf(curve.prudentBacMgL[j]);
    if (j === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineTo(left + w, yOf(curve.prudentBacMgL[n - 1]));
  ctx.stroke();
  ctx.restore();

  // Picco sulla curva prudenziale
  const peakX = left + (w * curve.prudentPeakIndex) / (n - 1);
  const peakY = yOf(peakPrudent);
  ctx.fillStyle = lineColor;
  ctx.beginPath();
  ctx.arc(peakX, peakY, 4, 0, Math.PI * 2);
  ctx.fill();

  const pLabel = Fmt.mg(peakPrudent);
  const pTw = ctx.measureText(pLabel).width;
  const px = Math.max(0, Math.min(cssWidth - pTw, peakX - pTw / 2));
  ctx.textBaseline = "bottom";
  ctx.fillText(pLabel, px, Math.max(10, peakY - 6));

  // Marcatore "ora"
  if (nowMs !== null && nowMs >= startMs && nowMs <= endMs) {
    const xNow = xOf(nowMs);
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = nowColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xNow, top);
    ctx.lineTo(xNow, top + h);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = nowColor;
    ctx.textBaseline = "top";
    const nLabel = "ora";
    const nTw = ctx.measureText(nLabel).width;
    ctx.fillText(nLabel, Math.min(cssWidth - nTw, xNow + 3), top);
  }
}