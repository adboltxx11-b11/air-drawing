const video = document.getElementById("video");
const processCanvas = document.getElementById("processCanvas");
const cameraCanvas = document.getElementById("cameraCanvas");
const drawCanvas = document.getElementById("drawCanvas");
const overlayCanvas = document.getElementById("overlayCanvas");

const procCtx = processCanvas.getContext("2d", { willReadFrequently: true });
const camCtx = cameraCanvas.getContext("2d");
const drawCtx = drawCanvas.getContext("2d");
const overlayCtx = overlayCanvas.getContext("2d");

const openWheelBtn = document.getElementById("openWheelBtn");
const closeWheelBtn = document.getElementById("closeWheelBtn");
const confirmColorBtn = document.getElementById("confirmColorBtn");
const wheelModal = document.getElementById("wheelModal");
const wheelCursor = document.getElementById("wheelCursor");
const pickedPreview = document.getElementById("pickedPreview");
const pickedHex = document.getElementById("pickedHex");

const colorWheel = document.getElementById("colorWheel");
const wheelCtx = colorWheel.getContext("2d");
const bigColorWheel = document.getElementById("bigColorWheel");
const bigWheelCtx = bigColorWheel.getContext("2d");
const colorPicker = document.getElementById("colorPicker");
const brandDot = document.getElementById("brandDot");

const startBtn = document.getElementById("startBtn");
const startOverlay = document.getElementById("startOverlay");
const statusBadge = document.getElementById("statusBadge");
const lightBadge = document.getElementById("lightBadge");

const sizeRange = document.getElementById("sizeRange");
const smoothRange = document.getElementById("smoothRange");
const glareRange = document.getElementById("glareRange");

const autoDimBtn = document.getElementById("autoDimBtn");
const eraserBtn = document.getElementById("eraserBtn");
const clearBtn = document.getElementById("clearBtn");
const saveBtn = document.getElementById("saveBtn");
const colorButtons = document.querySelectorAll(".color-btn");

let currentColor = "#a855f7";
let pendingColor = "#a855f7";
let isEraser = false;
let autoGlare = true;
let smoothPoint = null;
let prevDrawPoint = null;
let started = false;
let autoBrightnessFactor = 1.0;
let isDraggingWheel = false;

function hsvToRgb(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r1 = 0, g1 = 0, b1 = 0;
  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  return [Math.round((r1 + m) * 255), Math.round((g1 + m) * 255), Math.round((b1 + m) * 255)];
}

function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

function renderWheelToCanvas(canvas, ctx) {
  const size = canvas.width;
  const radius = size / 2;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - radius;
      const dy = y - radius;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const idx = (y * size + x) * 4;

      if (dist <= radius) {
        let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (angle < 0) angle += 360;
        const sat = dist / radius;
        const [r, g, b] = hsvToRgb(angle, sat, 1);
        img.data[idx] = r;
        img.data[idx + 1] = g;
        img.data[idx + 2] = b;
        img.data[idx + 3] = 255;
      } else {
        img.data[idx + 3] = 0;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

renderWheelToCanvas(colorWheel, wheelCtx);
renderWheelToCanvas(bigColorWheel, bigWheelCtx);

function setPendingColor(hex, cursorX = null, cursorY = null) {
  pendingColor = hex;
  pickedPreview.style.background = hex;
  pickedHex.textContent = hex.toUpperCase();
  colorPicker.value = hex;
  if (cursorX !== null && cursorY !== null) {
    wheelCursor.style.left = `${cursorX}px`;
    wheelCursor.style.top = `${cursorY}px`;
  }
}

function setActiveColor(hex) {
  currentColor = hex;
  pendingColor = hex;
  colorPicker.value = hex;
  pickedPreview.style.background = hex;
  pickedHex.textContent = hex.toUpperCase();
  brandDot.style.background = hex;
  brandDot.style.boxShadow = `0 0 12px ${hex}`;
  isEraser = false;
  eraserBtn.classList.remove("active-tool");
  colorButtons.forEach((b) => b.classList.toggle("active", b.dataset.color.toLowerCase() === hex.toLowerCase()));
}

function pickColorFromBigWheel(clientX, clientY) {
  const rect = bigColorWheel.getBoundingClientRect();
  const radius = rect.width / 2;
  let dx = clientX - (rect.left + radius);
  let dy = clientY - (rect.top + radius);
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist > radius) {
    dx = (dx / dist) * radius;
    dy = (dy / dist) * radius;
  }

  const x = Math.min(bigColorWheel.width - 1, Math.max(0, Math.round(((dx + radius) / rect.width) * bigColorWheel.width)));
  const y = Math.min(bigColorWheel.height - 1, Math.max(0, Math.round(((dy + radius) / rect.height) * bigColorWheel.height)));
  const px = bigWheelCtx.getImageData(x, y, 1, 1).data;

  const cursorX = dx + radius;
  const cursorY = dy + radius;

  if (px[3] > 20) {
    setPendingColor(rgbToHex(px[0], px[1], px[2]), cursorX, cursorY);
  }
}

openWheelBtn.addEventListener("click", () => {
  setPendingColor(currentColor);
  wheelModal.classList.remove("hidden");
  wheelModal.setAttribute("aria-hidden", "false");
});

function closeWheelModal() {
  wheelModal.classList.add("hidden");
  wheelModal.setAttribute("aria-hidden", "true");
  isDraggingWheel = false;
}

closeWheelBtn.addEventListener("click", closeWheelModal);

wheelModal.addEventListener("click", (e) => {
  if (e.target === wheelModal) {
    closeWheelModal();
  }
});

confirmColorBtn.addEventListener("click", () => {
  setActiveColor(pendingColor);
  closeWheelModal();
});

bigColorWheel.addEventListener("pointerdown", (e) => {
  isDraggingWheel = true;
  bigColorWheel.setPointerCapture(e.pointerId);
  pickColorFromBigWheel(e.clientX, e.clientY);
});

bigColorWheel.addEventListener("pointermove", (e) => {
  if (!isDraggingWheel) return;
  pickColorFromBigWheel(e.clientX, e.clientY);
});

bigColorWheel.addEventListener("pointerup", () => {
  isDraggingWheel = false;
});

colorPicker.addEventListener("input", (e) => {
  setPendingColor(e.target.value);
});

function resizeCanvases() {
  const rect = video.parentElement.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));

  if (drawCanvas.width !== w || drawCanvas.height !== h) {
    const temp = document.createElement("canvas");
    temp.width = drawCanvas.width;
    temp.height = drawCanvas.height;
    temp.getContext("2d").drawImage(drawCanvas, 0, 0);

    cameraCanvas.width = w;
    cameraCanvas.height = h;
    drawCanvas.width = w;
    drawCanvas.height = h;
    overlayCanvas.width = w;
    overlayCanvas.height = h;
    drawCtx.drawImage(temp, 0, 0);
  }
}

window.addEventListener("resize", resizeCanvases);

colorButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    setActiveColor(btn.dataset.color);
  });
});

autoDimBtn.addEventListener("click", () => {
  autoGlare = !autoGlare;
  autoDimBtn.classList.toggle("active-tool", autoGlare);
});

eraserBtn.addEventListener("click", () => {
  isEraser = !isEraser;
  eraserBtn.classList.toggle("active-tool", isEraser);
});

clearBtn.addEventListener("click", () => {
  drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
});

saveBtn.addEventListener("click", () => {
  const out = document.createElement("canvas");
  out.width = drawCanvas.width;
  out.height = drawCanvas.height;
  const ctx = out.getContext("2d");
  ctx.drawImage(cameraCanvas, 0, 0, out.width, out.height);
  ctx.drawImage(drawCanvas, 0, 0);

  const link = document.createElement("a");
  link.download = "my-air-drawing.png";
  link.href = out.toDataURL("image/png");
  link.click();
});

function setStatus(text, cls) {
  statusBadge.textContent = text;
  statusBadge.className = `status ${cls}`;
}

function isFingerUp(lm, tipIdx, pipIdx) {
  return lm[tipIdx].y < lm[pipIdx].y;
}

function measureLumaAndDimFrame(w, h) {
  processCanvas.width = 160;
  processCanvas.height = 90;
  procCtx.drawImage(video, 0, 0, 160, 90);
  const data = procCtx.getImageData(0, 0, 160, 90).data;

  let sum = 0;
  for (let i = 0; i < data.length; i += 16) {
    sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  const avgLuma = sum / (data.length / 16);

  if (autoGlare) {
    const target = avgLuma > 165 ? Math.max(0.45, 165 / avgLuma) : 1.0;
    autoBrightnessFactor += (target - autoBrightnessFactor) * 0.12;
  } else {
    autoBrightnessFactor += (1.0 - autoBrightnessFactor) * 0.2;
  }

  const manualDim = 1 - Number(glareRange.value) / 100;
  const finalFactor = Math.max(0.2, Math.min(1.0, autoBrightnessFactor * manualDim));

  camCtx.save();
  camCtx.clearRect(0, 0, w, h);
  camCtx.filter = `brightness(${finalFactor.toFixed(2)}) contrast(1.08)`;
  camCtx.drawImage(video, 0, 0, w, h);
  camCtx.restore();

  lightBadge.textContent = `الإضاءة: ${Math.round(avgLuma)} | النور: ${Math.round(finalFactor * 100)}%`;
}

function onResults(results) {
  resizeCanvases();
  const w = overlayCanvas.width;
  const h = overlayCanvas.height;

  measureLumaAndDimFrame(w, h);
  overlayCtx.clearRect(0, 0, w, h);

  const landmarks = results.multiHandLandmarks && results.multiHandLandmarks[0];
  if (!landmarks) {
    smoothPoint = null;
    prevDrawPoint = null;
    setStatus("متوقف (لا توجد يد)", "paused");
    return;
  }

  const rawX = landmarks[8].x * w;
  const rawY = landmarks[8].y * h;

  const sliderVal = Number(smoothRange.value) / 100;
  const alpha = 0.08 + (1 - sliderVal) * 0.55;

  if (!smoothPoint) {
    smoothPoint = { x: rawX, y: rawY };
  } else {
    const dist = Math.hypot(rawX - smoothPoint.x, rawY - smoothPoint.y);
    const adaptiveAlpha = dist > 90 ? Math.min(0.85, alpha * 1.6) : alpha;
    smoothPoint = {
      x: smoothPoint.x + (rawX - smoothPoint.x) * adaptiveAlpha,
      y: smoothPoint.y + (rawY - smoothPoint.y) * adaptiveAlpha,
    };
  }

  const x = smoothPoint.x;
  const y = smoothPoint.y;

  const indexUp = isFingerUp(landmarks, 8, 6);
  const middleUp = isFingerUp(landmarks, 12, 10);
  const ringUp = isFingerUp(landmarks, 16, 14);
  const pinkyUp = isFingerUp(landmarks, 20, 18);

  if (indexUp && !middleUp && !ringUp && !pinkyUp) {
    if (isEraser) {
      const r = Number(sizeRange.value) * 3;
      drawCtx.save();
      drawCtx.globalCompositeOperation = "destination-out";
      drawCtx.beginPath();
      if (prevDrawPoint) {
        drawCtx.moveTo(prevDrawPoint.x, prevDrawPoint.y);
        drawCtx.lineTo(x, y);
        drawCtx.lineWidth = r * 2;
        drawCtx.lineCap = "round";
        drawCtx.stroke();
      }
      drawCtx.beginPath();
      drawCtx.arc(x, y, r, 0, Math.PI * 2);
      drawCtx.fill();
      drawCtx.restore();

      overlayCtx.beginPath();
      overlayCtx.arc(x, y, r, 0, Math.PI * 2);
      overlayCtx.strokeStyle = "#ffffff";
      overlayCtx.lineWidth = 2;
      overlayCtx.stroke();

      prevDrawPoint = { x, y };
      setStatus("وضع المسح (أستيكة)", "eraser");
    } else {
      drawCtx.save();
      drawCtx.globalCompositeOperation = "source-over";
      drawCtx.strokeStyle = currentColor;
      drawCtx.lineWidth = Number(sizeRange.value);
      drawCtx.lineCap = "round";
      drawCtx.lineJoin = "round";
      drawCtx.beginPath();
      if (prevDrawPoint) {
        drawCtx.moveTo(prevDrawPoint.x, prevDrawPoint.y);
        drawCtx.lineTo(x, y);
        drawCtx.stroke();
      }
      drawCtx.restore();

      overlayCtx.beginPath();
      overlayCtx.arc(x, y, 8, 0, Math.PI * 2);
      overlayCtx.fillStyle = currentColor;
      overlayCtx.fill();

      prevDrawPoint = { x, y };
      setStatus("يرسم الآن (سلس)", "drawing");
    }
  } else if (indexUp && middleUp && !ringUp && !pinkyUp) {
    const r = Number(sizeRange.value) * 3;
    drawCtx.save();
    drawCtx.globalCompositeOperation = "destination-out";
    drawCtx.beginPath();
    drawCtx.arc(x, y, r, 0, Math.PI * 2);
    drawCtx.fill();
    drawCtx.restore();

    overlayCtx.beginPath();
    overlayCtx.arc(x, y, r, 0, Math.PI * 2);
    overlayCtx.strokeStyle = "#e2e8f0";
    overlayCtx.lineWidth = 2;
    overlayCtx.stroke();

    prevDrawPoint = null;
    setStatus("وضع المسح (إصبعان)", "eraser");
  } else {
    prevDrawPoint = null;
    setStatus("متوقف (القبضة مقفولة)", "paused");
  }
}

startBtn.addEventListener("click", async () => {
  if (started) return;
  started = true;
  startOverlay.classList.add("hidden");
  resizeCanvases();

  const hands = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
  });

  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.65,
    minTrackingConfidence: 0.65,
  });

  hands.onResults(onResults);

  const camera = new Camera(video, {
    onFrame: async () => {
      await hands.send({ image: video });
    },
    width: 1280,
    height: 720,
  });

  try {
    await camera.start();
  } catch (err) {
    startOverlay.classList.remove("hidden");
    started = false;
    alert("تعذر فتح الكاميرا. تأكد من السماح بالوصول للكاميرا وتشغيل الموقع عبر localhost أو HTTPS.");
  }
});
