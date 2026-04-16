import './styles/main.css';
import { loadSettings, saveSettings, type Settings } from './settings';
import { loadPdf, renderAllPages, renderPage, getPageCount } from './pdf-renderer';
import { jump, jumpToExtreme, getScrollProgress, getCurrentPageInView, scrollToPage } from './navigation';

// --- State ---
let settings: Settings;
let currentPage = 1;

// --- DOM Elements ---
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const dropZone = $('drop-zone');
const viewer = $('viewer');
const pageViewer = $('page-viewer');
const pageCanvas = $<HTMLCanvasElement>('page-canvas');
const jumpNav = $('jump-nav');
const pageNav = $('page-nav');
const keyboardHints = $('keyboard-hints');
const progressFill = $('progress-fill');
const pageIndicator = $('page-indicator');
const fileInput = $<HTMLInputElement>('file-input');
const modeToggle = $('mode-toggle');
const themeToggle = $('theme-toggle');
const settingsToggle = $('settings-toggle');
const settingsPanel = $('settings-panel');
const jumpSmallSlider = $<HTMLInputElement>('jump-small');
const jumpMediumSlider = $<HTMLInputElement>('jump-medium');
const jumpLargeSlider = $<HTMLInputElement>('jump-large');
const overlapSlider = $<HTMLInputElement>('overlap-lines');
const jumpSmallVal = $('jump-small-val');
const jumpMediumVal = $('jump-medium-val');
const jumpLargeVal = $('jump-large-val');
const overlapVal = $('overlap-lines-val');
const prevPageBtn = $('prev-page');
const nextPageBtn = $('next-page');

// --- Initialize ---
function init() {
  settings = loadSettings();
  applyTheme();
  syncSettingsUI();
  setupEventListeners();
}

// --- Theme ---
function applyTheme() {
  document.documentElement.setAttribute('data-theme', settings.theme);
}

const THEMES: Settings['theme'][] = ['light', 'dark', 'sepia'];

function cycleTheme() {
  const idx = THEMES.indexOf(settings.theme);
  settings.theme = THEMES[(idx + 1) % THEMES.length];
  applyTheme();
  saveSettings(settings);
}

// --- Settings UI ---
function syncSettingsUI() {
  jumpSmallSlider.value = String(settings.jumpSmall);
  jumpMediumSlider.value = String(settings.jumpMedium);
  jumpLargeSlider.value = String(settings.jumpLarge);
  overlapSlider.value = String(settings.overlapLines);
  jumpSmallVal.textContent = `${settings.jumpSmall}%`;
  jumpMediumVal.textContent = `${settings.jumpMedium}%`;
  jumpLargeVal.textContent = `${settings.jumpLarge}%`;
  overlapVal.textContent = `${settings.overlapLines}`;
}

// --- Mode ---
async function applyMode() {
  const isPage = settings.mode === 'page';
  modeToggle.textContent = isPage ? 'Scroll Mode' : 'Page Mode';

  if (getPageCount() === 0) return;

  viewer.classList.toggle('hidden', isPage);
  pageViewer.classList.toggle('hidden', !isPage);
  jumpNav.classList.toggle('hidden', isPage);
  pageNav.classList.toggle('hidden', !isPage);
  keyboardHints.classList.toggle('hidden', isPage);

  if (isPage) {
    renderPage(pageCanvas, currentPage);
  } else {
    // Ensure scroll-mode canvases exist (may not if PDF was loaded in page mode)
    if (viewer.querySelectorAll('canvas').length === 0) {
      await renderAllPages(viewer);
    }
    scrollToPage(viewer, currentPage);
  }
  updateIndicator();
}

function toggleMode() {
  // When switching to page mode, remember which page was visible
  if (settings.mode === 'jump') {
    currentPage = getCurrentPageInView(viewer);
  }
  settings.mode = settings.mode === 'jump' ? 'page' : 'jump';
  applyMode();
  saveSettings(settings);
}

// --- Progress & Page Indicator ---
function updateProgress() {
  if (settings.mode === 'jump') {
    progressFill.style.width = `${getScrollProgress(viewer)}%`;
  } else {
    const total = getPageCount();
    progressFill.style.width = total > 0 ? `${(currentPage / total) * 100}%` : '0%';
  }
}

function updateIndicator() {
  const total = getPageCount();
  if (total === 0) {
    pageIndicator.textContent = '';
    return;
  }
  if (settings.mode === 'page') {
    pageIndicator.textContent = `Page ${currentPage} of ${total}`;
  } else {
    const p = getCurrentPageInView(viewer);
    pageIndicator.textContent = `Page ${p} of ${total}`;
  }
}

// --- File Loading ---
async function handleFile(file: File) {
  if (file.type !== 'application/pdf') return;

  const buffer = await file.arrayBuffer();
  await loadPdf(buffer);

  // Hide drop zone, show viewer
  dropZone.classList.add('hidden');
  currentPage = 1;

  if (settings.mode === 'jump') {
    viewer.classList.remove('hidden');
    jumpNav.classList.remove('hidden');
    keyboardHints.classList.remove('hidden');
    pageViewer.classList.add('hidden');
    pageNav.classList.add('hidden');
    await renderAllPages(viewer);
    viewer.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  } else {
    pageViewer.classList.remove('hidden');
    pageNav.classList.remove('hidden');
    viewer.classList.add('hidden');
    jumpNav.classList.add('hidden');
    keyboardHints.classList.add('hidden');
    await renderPage(pageCanvas, 1);
  }

  updateProgress();
  updateIndicator();
}

// --- Pagination ---
function goToPage(pageNum: number) {
  const total = getPageCount();
  if (pageNum < 1 || pageNum > total) return;
  currentPage = pageNum;
  renderPage(pageCanvas, currentPage);
  updateProgress();
  updateIndicator();
}

// --- Event Listeners ---
function setupEventListeners() {
  // File input
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (file) handleFile(file);
  });

  // Drag and drop — single handler on document covers both drop zone and viewer
  document.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (!dropZone.classList.contains('hidden')) {
      dropZone.classList.add('drag-over');
    }
  });
  document.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget || !(e.relatedTarget as Node).ownerDocument) {
      dropZone.classList.remove('drag-over');
    }
  });
  document.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const file = e.dataTransfer?.files[0];
    if (file) handleFile(file);
  });

  // Jump buttons
  jumpNav.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest('.jump-btn') as HTMLElement | null;
    if (!btn) return;
    const dir = btn.dataset.dir as 'up' | 'down';
    const size = btn.dataset.size as 'small' | 'medium' | 'large';
    jump(viewer, dir, size, settings);
  });

  // Pagination buttons
  prevPageBtn.addEventListener('click', () => goToPage(currentPage - 1));
  nextPageBtn.addEventListener('click', () => goToPage(currentPage + 1));

  // Scroll tracking — throttled to one update per frame
  let scrollRAF = 0;
  viewer.addEventListener('scroll', () => {
    if (scrollRAF) return;
    scrollRAF = requestAnimationFrame(() => {
      scrollRAF = 0;
      updateProgress();
      updateIndicator();
    });
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    // Don't capture when typing in inputs
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (getPageCount() === 0) return;

    if (settings.mode === 'jump') {
      handleJumpKeys(e);
    } else {
      handlePageKeys(e);
    }
  });

  // Toolbar buttons
  modeToggle.addEventListener('click', toggleMode);
  themeToggle.addEventListener('click', cycleTheme);
  settingsToggle.addEventListener('click', () => {
    settingsPanel.classList.toggle('hidden');
  });

  // Settings sliders
  jumpSmallSlider.addEventListener('input', () => {
    settings.jumpSmall = parseInt(jumpSmallSlider.value, 10);
    jumpSmallVal.textContent = `${settings.jumpSmall}%`;
    saveSettings(settings);
  });
  jumpMediumSlider.addEventListener('input', () => {
    settings.jumpMedium = parseInt(jumpMediumSlider.value, 10);
    jumpMediumVal.textContent = `${settings.jumpMedium}%`;
    saveSettings(settings);
  });
  jumpLargeSlider.addEventListener('input', () => {
    settings.jumpLarge = parseInt(jumpLargeSlider.value, 10);
    jumpLargeVal.textContent = `${settings.jumpLarge}%`;
    saveSettings(settings);
  });
  overlapSlider.addEventListener('input', () => {
    settings.overlapLines = parseInt(overlapSlider.value, 10);
    overlapVal.textContent = `${settings.overlapLines}`;
    saveSettings(settings);
  });

  // Prevent mouse wheel smooth scrolling — accumulate delta then jump discretely
  let wheelDelta = 0;
  let wheelTimer = 0;
  const WHEEL_THRESHOLD = 80; // pixels of accumulated delta before triggering a jump
  viewer.addEventListener('wheel', (e) => {
    e.preventDefault();
    wheelDelta += e.deltaY;
    if (wheelTimer) return;
    wheelTimer = requestAnimationFrame(() => {
      wheelTimer = 0;
      if (Math.abs(wheelDelta) >= WHEEL_THRESHOLD) {
        const dir = wheelDelta > 0 ? 'down' : 'up';
        jump(viewer, dir, 'small', settings);
        wheelDelta = 0;
      }
    });
  }, { passive: false });
}

function handleJumpKeys(e: KeyboardEvent) {
  const dir = e.shiftKey ? 'up' : 'down';

  switch (e.key) {
    case '1':
    case '!': // Shift+1
      e.preventDefault();
      jump(viewer, dir, 'small', settings);
      break;
    case '2':
    case '@': // Shift+2
      e.preventDefault();
      jump(viewer, dir, 'medium', settings);
      break;
    case '3':
    case '#': // Shift+3
    case ' ': // Space / Shift+Space
      e.preventDefault();
      jump(viewer, dir, 'large', settings);
      break;
    case 'Home':
      e.preventDefault();
      jumpToExtreme(viewer, 'start');
      break;
    case 'End':
      e.preventDefault();
      jumpToExtreme(viewer, 'end');
      break;
  }
}

function handlePageKeys(e: KeyboardEvent) {
  switch (e.key) {
    case 'ArrowLeft':
    case 'ArrowUp':
      e.preventDefault();
      goToPage(currentPage - 1);
      break;
    case 'ArrowRight':
    case 'ArrowDown':
    case ' ':
      e.preventDefault();
      goToPage(currentPage + 1);
      break;
    case 'Home':
      e.preventDefault();
      goToPage(1);
      break;
    case 'End':
      e.preventDefault();
      goToPage(getPageCount());
      break;
  }
}

// --- Start ---
init();
