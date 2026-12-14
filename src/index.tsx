import React, { useEffect, useState, useRef } from 'react';
import QRCode from 'qrcode';
import { hostFrameStyle } from './host-style';

const StickyNoteIcon = ({ size = 12, style = {} }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ flexShrink: 0, ...style }}
  >
    <path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z" />
    <path d="M15 3v4a2 2 0 0 0 2 2h4" />
  </svg>
);

const SquareIcon = ({ size = 16, style = {} }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...style }}>
    <rect width="18" height="18" x="3" y="3" rx="2" />
  </svg>
);

const SquareCheckBigIcon = ({ size = 16, style = {} }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...style }}>
    <path d="M21 10.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12.5" />
    <path d="m9 11 3 3L22 4" />
  </svg>
);

const SquareOffIcon = ({ size = 16, style = {} }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...style }}>
    <path d="M20.4 20.4a2 2 0 01-1.4.6H5a2 2 0 01-2-2V5a2 2 0 01.59-1.41" />
    <path d="M21 15.3V5a2 2 0 00-2-2H8.7" />
    <path d="M22 22 2 2" />
  </svg>
);

const RefreshCwIcon = ({ size = 12, style = {} }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...style }}>
    <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
    <path d="M21 3v5h-5" />
    <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
    <path d="M8 16H3v5" />
  </svg>
);

const { pluginFetch } = window.__HS_SDK__ || {};
const VERSION = '1.0.58';

function colorFromNote(text) {
  const m = String(text || '').match(/COLOR:\\?\[\\?\[([^\]]+)\\?\]\\?\]|COLOR:\[([^\]]+)\]/i);
  if (!m) return null;
  const raw = (m[1] || m[2] || '').trim();
  if (!raw) return null;
  if (raw.startsWith('#')) return raw;
  const named = { blue: '#93c5fd', red: '#fca5a5', green: '#86efac', yellow: '#fde047', orange: '#fdba74', purple: '#c4b5fd', pink: '#f9a8d4', teal: '#5eead4', gray: '#d1d5db' };
  return named[raw.toLowerCase()] || raw;
}

function formatRelative(iso, now) {
  if (!iso || !now) return null;
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return null;
  const startOf = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const dayDiff = Math.round((startOf(target) - startOf(now)) / 86400000);
  if (dayDiff === 0) return 'Today';
  if (dayDiff < 0) {
    const past = Math.abs(dayDiff);
    if (past < 7) return past === 1 ? '1 day ago' : `${past} days ago`;
    if (past < 30) { const w = Math.floor(past / 7); const d = past % 7; return d ? `${w}w, ${d}d ago` : `${w}w ago`; }
    if (past < 365) { const m = Math.floor(past / 30); const d = past % 30; return d ? `${m}m, ${d}d ago` : `${m}m ago`; }
    const y = Math.floor(past / 365); const rem = past % 365; const m = Math.floor(rem / 30); const d = rem % 30;
    return [y && `${y}y`, m && `${m}m`, d && `${d}d`].filter(Boolean).join(', ') + ' ago';
  }
  if (dayDiff < 7) return dayDiff === 1 ? 'In 1 day' : `In ${dayDiff} days`;
  if (dayDiff < 30) { const w = Math.floor(dayDiff / 7); const d = dayDiff % 7; return d ? `${w}w, ${d}d` : `${w}w`; }
  if (dayDiff < 365) { const m = Math.floor(dayDiff / 30); const d = dayDiff % 30; return d ? `${m}m, ${d}d` : `${m}m`; }
  const y = Math.floor(dayDiff / 365); const rem = dayDiff % 365; const m = Math.floor(rem / 30); const d = rem % 30;
  return [y && `${y}y`, m && `${m}m`, d && `${d}d`].filter(Boolean).join(', ');
}

function formatLiveCountdown(iso, now) {
  if (!iso || !now) return null;
  const target = new Date(iso);
  const diff = target.getTime() - now.getTime();
  if (diff <= 0) return null;
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatModified(isoOrMs) {
  if (!isoOrMs) return null;
  try {
    const d = typeof isoOrMs === 'number' || /^\d+$/.test(String(isoOrMs))
      ? new Date(Number(isoOrMs))
      : new Date(isoOrMs);
    if (Number.isNaN(d.getTime())) return null;
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const mo = d.getMonth() + 1;
    const da = d.getDate();
    return `${hh}:${mm}, ${mo}/${da}`;
  } catch {
    return null;
  }
}

const PencilLineIcon = ({ size = 12, style = {} }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{ flexShrink: 0, ...style }}
  >
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

function formatDate(iso) {
  if (!iso) return null;
  try {
    const d = new Date(iso);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  } catch {
    return null;
  }
}

function formatTimeOnly(iso) {
  if (!iso) return null;
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return null;
  }
}

function priorityColor(p) {
  if (p >= 5) return '#ef4444';
  if (p >= 3) return '#f59e0b';
  if (p >= 1) return '#3b82f6';
  return 'transparent';
}

const CACHE_PREFIX = 'hs-ticktick-v1:';

function cacheKey(parts) {
  return CACHE_PREFIX + JSON.stringify(parts);
}

function readCache(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCache(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function readImage(key) {
  try { return localStorage.getItem(CACHE_PREFIX + 'img:' + key) || null; } catch { return null; }
}

function writeImage(key, dataUrl) {
  try {
    if (!dataUrl || dataUrl.length > 1800000) return;
    localStorage.setItem(CACHE_PREFIX + 'img:' + key, dataUrl);
  } catch {}
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

const stickyLookupCache = { at: 0, tasks: {} };
const ROTATING_PALETTE = [
  '#60a5fa', // blue
  '#2dd4bf', // teal
  '#fde047', // yellow
  '#9ca3af', // gray
  '#fdba74', // peach
  '#7dd3fc', // light blue
  '#fb923c', // orange
];


function paletteIndexFor(id) {
  const s = String(id || '');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0;
  return ROTATING_PALETTE.length ? h % ROTATING_PALETTE.length : 0;
}

function stablePaletteIndexes(tasks) {
  const out = {};
  let prev = -1;
  tasks.forEach((t) => {
    let idx = paletteIndexFor(t.id);
    if (idx === prev) idx = (idx + 1) % ROTATING_PALETTE.length;
    out[t.id] = idx;
    prev = idx;
  });
  return out;
}


function isJunkStickyText(raw) {
  const t = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!t) return true;
  if (/^[0oO]$/.test(t)) return true;
  if (/^\d+$/.test(t)) return true;          // pure digits
  if (t.length === 1) return true;           // any single character
  return false;
}

function parseNoteBlocks(raw) {
  const text = String(raw || '');
  const re = /!\[([^\]]*)\]\(([^)]+)\)|<img[^>]*src=["']([^"']+)["'][^>]*>|QR:\\?\[\\?\[([\s\S]*?)\\?\]\\?\]/gi;
  const blocks = [];
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) blocks.push({ type: 'text', text: text.slice(last, m.index) });
    if (m[4] != null) blocks.push({ type: 'qr', data: m[4].replace(/\\([\[\]])/g, '$1').trim() });
    else blocks.push({ type: 'image', alt: m[1] || '', src: String(m[2] || m[3] || '').trim() });
    last = re.lastIndex;
  }
  if (last < text.length) blocks.push({ type: 'text', text: text.slice(last) });
  return blocks;
}

function QrSvg({ data, color }) {
  let cells = [];
  let size = 0;
  try {
    const qr = QRCode.create(String(data || ''), { errorCorrectionLevel: 'M' });
    size = qr.modules.size;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (qr.modules.get(x, y)) cells.push([x, y]);
      }
    }
  } catch {
    return null;
  }
  if (!size) return null;
  const pad = 2;
  return (
    <svg
      viewBox={`${-pad} ${-pad} ${size + pad * 2} ${size + pad * 2}`}
      preserveAspectRatio="xMidYMid meet"
      shapeRendering="crispEdges"
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        maxWidth: '100%',
        maxHeight: '100%',
        flex: '1 1 auto',
        minHeight: 0,
      }}
      aria-label={data}
    >
      <g fill={color || '#1c1917'}>
        {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />)}
      </g>
    </svg>
  );
}

function imageCandidates(src, projectId, taskId) {
  const raw = String(src || '').trim();
  if (!raw) return [];
  if (/^https?:\/\//i.test(raw)) return [raw];
  if (raw.startsWith('//')) return ['https:' + raw];
  const attachmentId = raw.split('/')[0];
  const urls = [];
  if (projectId && taskId && attachmentId) {
    urls.push(`https://api.ticktick.com/api/v1/attachment/${encodeURIComponent(projectId)}/${encodeURIComponent(taskId)}/${encodeURIComponent(attachmentId)}?action=download`);
    urls.push(`https://api.ticktick.com/open/v1/attachment/${encodeURIComponent(projectId)}/${encodeURIComponent(taskId)}/${encodeURIComponent(attachmentId)}`);
  }
  return urls;
}

function formatCountdown(iso, now) {
  if (!iso || !now) return null;
  try {
    const target = new Date(iso);
    const diffMs = target.getTime() - now.getTime();
    if (diffMs <= 0) return null;

    const diffMin = Math.max(0, Math.round(diffMs / 60000));
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    const sameDay = target.toDateString() === now.toDateString();

    if (diffMin < 60) return `${diffMin}m`;
    if (sameDay) return `${diffHours}h`;
    if (diffMs < 24 * 3600000) {
      const remHours = diffHours % 24;
      return remHours > 0 ? `${diffDays}d ${remHours}h` : `${Math.max(1, diffDays)}d`;
    }
    return `${diffDays}d`;
  } catch {
    return null;
  }
}


function getAgendaLabel(iso) {
  if (!iso) return 'No date';
  const d = new Date(iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dateOnly = new Date(d);
  dateOnly.setHours(0, 0, 0, 0);

  if (dateOnly.getTime() === today.getTime()) return 'Today';
  if (dateOnly.getTime() === tomorrow.getTime()) return 'Tomorrow';

  const weekday = d.toLocaleDateString(undefined, { weekday: 'short' });
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${weekday}, ${mm}/${dd}`;
}

function formatTime(d) {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function parseTagFilter(raw) {
  if (!raw) return { or: [], and: [], not: [] };
  const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
  const or = [];
  const and = [];
  const not = [];

  parts.forEach((part) => {
    if (part.startsWith('-') || part.startsWith('!')) {
      not.push(part.slice(1).toLowerCase());
    } else if (part.includes('+') || part.includes('&')) {
      const andTags = part.split(/[+&]/).map((t) => t.trim().toLowerCase()).filter(Boolean);
      if (andTags.length) and.push(andTags);
    } else {
      or.push(part.toLowerCase());
    }
  });

  return { or, and, not };
}

function taskMatchesFilter(task, filter) {
  const taskTags = (task.tags || []).map((t) => String(t).toLowerCase());
  if (filter.not.some((n) => taskTags.includes(n))) return false;
  if (filter.or.length > 0 && !filter.or.some((t) => taskTags.includes(t))) return false;
  for (const group of filter.and) {
    if (!group.every((t) => taskTags.includes(t))) return false;
  }
  return true;
}


function parseStickyDurations(raw) {
  const map = {};
  String(raw || '').split(',').map((s) => s.trim()).filter(Boolean).forEach((part) => {
    const idx = part.lastIndexOf(':');
    if (idx <= 0) return;
    const key = part.slice(0, idx).trim().toLowerCase();
    const secs = Number(part.slice(idx + 1));
    if (key && secs > 0) map[key] = secs;
  });
  return map;
}

function noteMatches(task, filter) {
  const id = String(task.id || '').toLowerCase();
  const title = String(task.title || '').toLowerCase();
  const content = String(task.content || task.desc || '').toLowerCase();
  const hit = (term) => {
    const t = String(term || '').toLowerCase().trim();
    if (!t) return false;
    const bare = t.includes('/') ? t.split('/').pop() : t;
    return id === bare || id === t || title.includes(t) || content.includes(t);
  };
  if (filter.not.some(hit)) return false;
  if (filter.or.length > 0 && !filter.or.some(hit)) return false;
  for (const group of filter.and) {
    if (!group.every(hit)) return false;
  }
  return true;
}

function stickyDurationFor(task, durations, fallback) {
  const id = String(task.id || '').toLowerCase();
  if (durations[id]) return durations[id];
  const title = String(task.title || '').toLowerCase();
  let best = 0;
  Object.entries(durations).forEach(([key, secs]) => {
    if (key && key !== id && title.includes(key) && key.length > best) {
      best = key.length;
    }
  });
  if (best) {
    const key = Object.keys(durations).find((k) => title.includes(k) && k.length === best);
    if (key) return durations[key];
  }
  return fallback;
}

function getMinutesSinceMidnight(d) {
  return d.getHours() * 60 + d.getMinutes();
}

function isOverdue(task) {
  const due = task.dueDate || task.startDate;
  if (!due) return false;
  try {
    return new Date(due).getTime() < Date.now();
  } catch {
    return false;
  }
}

function isCompleted(task) {
  const s = Number(task && task.status);
  return s === 2 || s === 1;
}

function isAbandoned(task) {
  return Number(task && task.status) === -1;
}

function sortTasks(list, mode) {
  const arr = [...list];
  const m = String(mode || 'none').toLowerCase();
  if (m === 'alpha' || m === 'alphabetical') arr.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  else if (m === 'created') arr.sort((a, b) => String(b.createdTime || b.created || '').localeCompare(String(a.createdTime || a.created || '')));
  else if (m === 'priority') arr.sort((a, b) => (b.priority || 0) - (a.priority || 0));
  else if (m === 'due') arr.sort((a, b) => String(a.dueDate || a.startDate || '9999').localeCompare(String(b.dueDate || b.startDate || '9999')));
  return arr;
}

function parseColumnMap(raw) {
  const map = {};
  String(raw || '').split('\n').map((s) => s.trim()).filter(Boolean).forEach((line) => {
    const idx = line.indexOf(':');
    if (idx <= 0) return;
    map[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
  });
  return map;
}

function buildQrUrl(projectId, tagFilter, idList) {
  if (projectId && projectId.trim().toLowerCase() !== 'all' && idList.length === 0) {
    return `https://ticktick.com/#p/${encodeURIComponent(projectId.trim())}/tasks`;
  }
  if (tagFilter && tagFilter.trim()) {
    return `https://ticktick.com/#q/${encodeURIComponent(tagFilter.trim())}`;
  }
  return null;
}

export default function TickTickList({ config = {}, style = {} }) {
  const {
    projectId = '',
    title = 'Tasks',
    maxItems = 30,
    showDue = true,
    showCompleted = false,
    hideOverdue = false,
    greyOutOverdueAgenda = false,
    viewMode = 'list',
    tagFilter = '',
    showPriority = true,
    showTimes = false,
    timelineHoursVisible = 8,
    projectIds = '',
    projectColors = '',
    showQrCode = false,
    qrSize = 72,
    titleFontSize = 0,
    hourLabelFontSize = 11,
    currentTimeBadgeFontSize = 10,
    timelineGutterWidth = 0,
    useRotatingPalette = false,
    showTimelineCheckboxes = false,
    stickyDefaultDuration = 8,
    stickyDurations = '',
    stickyTaskIds = '',
    stickyColor = '#fef08a',
    stickyTextColor = '#1c1917',
    stickyFontSize = 1.1,
    stickyShowTitle = true,
    stickyAlign = 'middle',
    stickyJustify = 'center',
    stickyRotatingPalette = false,
    kanbanSort = 'none',
    kanbanSorts = '',
    kanbanScrollSpeed = 0,
    kanbanScrollSpeeds = '',
  } = config;

  const dataKey = cacheKey({ viewMode, projectId, tagFilter, projectIds, stickyTaskIds, showCompleted, hideOverdue });
  const boot = readCache(dataKey) || {};
  const [tasks, setTasks] = useState(boot.tasks || []);
  const [columns, setColumns] = useState(boot.columns || []);
  const [projectName, setProjectName] = useState(boot.name || '');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastSynced, setLastSynced] = useState(boot.synced ? new Date(boot.synced) : null);
  const [now, setNow] = useState(() => new Date());
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // ... rest of the component is long; the VERSION is already updated at the top
  // Full file content is the local bumped version
