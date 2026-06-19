const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const toolbar = document.getElementById('toolbar');
const dragHandle = document.getElementById('drag-handle');

// State
let isDrawing = false;
let drawMode = false;
let currentTool = 'pen';
let currentColor = '#ff3b30';
let currentSize = 5;
let lastX = 0;
let lastY = 0;
let history = [];
let isMouseCaptured = false;
let isDragging = false;
let dragStartX, dragStartY, toolbarLeft, toolbarTop;

const MAX_HISTORY = 20;

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// --- Drawing ---

function saveHistory() {
  history.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
  if (history.length > MAX_HISTORY) history.shift();
}

function startDraw(e) {
  if (!drawMode) return;
  isDrawing = true;
  [lastX, lastY] = [e.clientX, e.clientY];
  saveHistory();

  // Draw a dot on click (single tap)
  ctx.save();
  if (currentTool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(e.clientX, e.clientY, currentSize * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,1)';
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.arc(e.clientX, e.clientY, currentSize / 2, 0, Math.PI * 2);
    ctx.fillStyle = currentColor;
  }
  ctx.fill();
  ctx.restore();
}

function draw(e) {
  if (!isDrawing || !drawMode) return;

  ctx.beginPath();
  ctx.moveTo(lastX, lastY);
  ctx.lineTo(e.clientX, e.clientY);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (currentTool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = currentSize * 3;
    ctx.strokeStyle = 'rgba(0,0,0,1)';
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineWidth = currentSize;
    ctx.strokeStyle = currentColor;
  }

  ctx.stroke();
  [lastX, lastY] = [e.clientX, e.clientY];
}

function stopDraw() {
  isDrawing = false;
  ctx.globalCompositeOperation = 'source-over';
}

canvas.addEventListener('mousedown', startDraw);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', stopDraw);
canvas.addEventListener('mouseleave', stopDraw);

// --- Toolbar hover: switch between capture and pass-through ---

function setCapture(capture) {
  if (capture === isMouseCaptured) return;
  isMouseCaptured = capture;
  if (capture) {
    window.api.captureMouse();
  } else {
    window.api.ignoreMouse();
  }
}

document.addEventListener('mousemove', (e) => {
  if (drawMode || isDragging) return;

  const rect = toolbar.getBoundingClientRect();
  const over =
    e.clientX >= rect.left - 6 &&
    e.clientX <= rect.right + 6 &&
    e.clientY >= rect.top - 6 &&
    e.clientY <= rect.bottom + 6;

  setCapture(over);
});

// --- Draw mode toggle ---

function setDrawMode(enabled) {
  drawMode = enabled;
  const btn = document.getElementById('btn-mode');
  const label = document.getElementById('mode-label');

  if (enabled) {
    btn.classList.add('active');
    label.textContent = 'Drawing';
    document.body.className = currentTool === 'eraser' ? 'erase-mode' : 'draw-mode';
    setCapture(true);
    window.api.captureMouse();
    isMouseCaptured = true;
  } else {
    btn.classList.remove('active');
    label.textContent = 'View';
    document.body.className = '';
    isMouseCaptured = false;
    window.api.ignoreMouse();
  }
}

// --- Tool selection ---

function setTool(tool) {
  currentTool = tool;
  document.getElementById('btn-pen').classList.toggle('active', tool === 'pen');
  document.getElementById('btn-eraser').classList.toggle('active', tool === 'eraser');
  if (drawMode) {
    document.body.className = tool === 'eraser' ? 'erase-mode' : 'draw-mode';
  }
}

// --- Color selection ---

function setColor(color) {
  currentColor = color;
  document.querySelectorAll('.swatch').forEach((s) => {
    s.classList.toggle('active', s.dataset.color === color);
  });
}

// --- Button handlers ---

document.getElementById('btn-pen').addEventListener('click', () => setTool('pen'));
document.getElementById('btn-eraser').addEventListener('click', () => setTool('eraser'));

document.getElementById('btn-undo').addEventListener('click', () => {
  if (history.length > 0) ctx.putImageData(history.pop(), 0, 0);
});

document.getElementById('btn-clear').addEventListener('click', () => {
  saveHistory();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
});

document.getElementById('btn-mode').addEventListener('click', () => setDrawMode(!drawMode));
document.getElementById('btn-quit').addEventListener('click', () => window.api.quit());

document.getElementById('color-picker').addEventListener('input', (e) => {
  currentColor = e.target.value;
  document.querySelectorAll('.swatch').forEach((s) => s.classList.remove('active'));
});

document.querySelectorAll('.swatch').forEach((swatch) => {
  swatch.addEventListener('click', () => {
    setColor(swatch.dataset.color);
    document.getElementById('color-picker').value = swatch.dataset.color;
  });
});

const sizeSlider = document.getElementById('size-slider');
const sizeLabel = document.getElementById('size-label');
sizeSlider.addEventListener('input', () => {
  currentSize = parseInt(sizeSlider.value, 10);
  sizeLabel.textContent = `${currentSize}px`;
});

// --- Keyboard shortcuts ---

document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;

  if (e.code === 'Space') {
    e.preventDefault();
    setDrawMode(!drawMode);
  } else if (e.code === 'KeyP') {
    setTool('pen');
  } else if (e.code === 'KeyE') {
    setTool('eraser');
  } else if (e.code === 'Escape') {
    setDrawMode(false);
  } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
    if (history.length > 0) ctx.putImageData(history.pop(), 0, 0);
  } else if (e.code === 'KeyC' && !e.ctrlKey && !e.metaKey) {
    saveHistory();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
});

// --- Draggable toolbar ---

dragHandle.addEventListener('mousedown', (e) => {
  isDragging = true;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  const rect = toolbar.getBoundingClientRect();
  toolbarLeft = rect.left;
  toolbarTop = rect.top;
  toolbar.style.transform = 'none';
  toolbar.style.left = `${toolbarLeft}px`;
  toolbar.style.top = `${toolbarTop}px`;
  window.api.captureMouse();
  e.preventDefault();
});

document.addEventListener('mousemove', (e) => {
  if (!isDragging) return;
  toolbar.style.left = `${toolbarLeft + e.clientX - dragStartX}px`;
  toolbar.style.top = `${toolbarTop + e.clientY - dragStartY}px`;
});

document.addEventListener('mouseup', () => {
  if (!isDragging) return;
  isDragging = false;
  if (!drawMode) {
    isMouseCaptured = false;
    window.api.ignoreMouse();
  }
});
