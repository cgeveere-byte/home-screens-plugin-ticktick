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
const VERSION = '1.0.48';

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
    stickyRotatingPalette = false,
    kanbanSort = 'none',
    kanbanSorts = '',
    kanbanScrollSpeed = 0,
    kanbanScrollSpeeds = '',
    timeJumpStart = '06:00',
    timeJumpEnd = '12:00',
    timeJumpAfter = '00:00',
  } = config;

  const dataKey = cacheKey({ viewMode, projectId, tagFilter, projectIds, stickyTaskIds, showCompleted, hideOverdue });
  const boot = readCache(dataKey) || {};
  const [tasks, setTasks] = useState(boot.tasks || []);
  const [columns, setColumns] = useState(boot.columns || []);
  const [projectName, setProjectName] = useState(boot.name || '');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastSynced, setLastSynced] = useState(boot.synced ? new Date(boot.synced) : null);
  const [completedDebug, setCompletedDebug] = useState('');
  const [now, setNow] = useState(new Date());
  const [timelineHeight, setTimelineHeight] = useState(0);
  const timelineRef = useRef(null);

  const tagFilterParsed = parseTagFilter(tagFilter);
  const stickyIdFilter = parseTagFilter(stickyTaskIds);
  const stickyDurationMap = parseStickyDurations(stickyDurations);
  const [stickyIndex, setStickyIndex] = useState(0);
  const [stickyStarted, setStickyStarted] = useState(Date.now());
  useEffect(() => { setStickyStarted(Date.now()); }, [stickyIndex]);
  const stickyPosRestored = useRef(false);
  const stickyPosKey = CACHE_PREFIX + 'sticky-pos:' + String(stickyTaskIds || '');
  const [stickyImages, setStickyImages] = useState(boot.images || {});
  const isAllProjects = projectId.trim().toLowerCase() === 'all';
  const idList = projectIds.split(',').map((s) => s.trim()).filter(Boolean);

  const qrTarget = showQrCode ? buildQrUrl(projectId, tagFilter, idList) : null;
  const qrImageSrc = qrTarget
    ? `https://api.qrserver.com/v1/create-qr-code/?size=${Math.max(48, Math.min(160, qrSize))}x${Math.max(48, Math.min(160, qrSize))}&margin=4&data=${encodeURIComponent(qrTarget)}`
    : null;

  useEffect(() => {
    if (viewMode !== 'timeline' || !timelineRef.current) return;
    const measure = () => {
      if (timelineRef.current) setTimelineHeight(timelineRef.current.clientHeight || 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(timelineRef.current);
    return () => ro.disconnect();
  }, [viewMode]);

  const fetchTasks = async () => {
    if (!pluginFetch) return;

    if (!projectId && !tagFilter && idList.length === 0 && !stickyTaskIds) {
      setTasks([]);
      setColumns([]);
      setProjectName('');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      let allTasks = [];
      let allColumns = [];
      let name = '';

      if (viewMode === 'timeline' && idList.length > 0) {
        const body = {
          status: [0, 2],
          projectIds: idList,
        };
        const res = await pluginFetch('ticktick', {
          url: 'https://api.ticktick.com/open/v1/task/filter',
          method: 'POST',
          payload: JSON.stringify(body),
          headers: { 'Content-Type': 'application/json' },
          secretInjections: { header: { Authorization: 'Bearer {{api_token}}' } },
          cacheTtlMs: 30000,
        });
        if (res.status === 429) throw new Error('Rate limited (429)');
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Filter ${res.status}: ${text.slice(0, 80)}`);
        }
        allTasks = await res.json();
        name = `${idList.length} lists`;
      } else if (tagFilterParsed.or.length > 0) {
        const body = {
          status: showCompleted ? [0, 2] : [0],
          tag: tagFilterParsed.or,
        };

        const res = await pluginFetch('ticktick', {
          url: 'https://api.ticktick.com/open/v1/task/filter',
          method: 'POST',
          payload: JSON.stringify(body),
          headers: { 'Content-Type': 'application/json' },
          secretInjections: { header: { Authorization: 'Bearer {{api_token}}' } },
          cacheTtlMs: 30000,
        });

        if (res.status === 429) throw new Error('Rate limited (429)');
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Filter ${res.status}: ${text.slice(0, 80)}`);
        }

        allTasks = await res.json();
        name = tagFilter;
      } else if (projectId && !isAllProjects) {
        const res = await pluginFetch('ticktick', {
          url: `https://api.ticktick.com/open/v1/project/${encodeURIComponent(projectId)}/data`,
          secretInjections: { header: { Authorization: 'Bearer {{api_token}}' } },
          cacheTtlMs: 30000,
        });
        if (res.status === 429) throw new Error('Rate limited (429)');
        if (!res.ok) throw new Error(`API ${res.status}`);
        const data = await res.json();
        allTasks = data.tasks || [];
        allColumns = data.columns || [];
        name = data.project?.name || '';
      } else if (viewMode === 'sticky' && stickyTaskIds) {
        name = 'Sticky notes';
      }

      if (viewMode === 'timeline') {
        try {
          const nowIso = new Date();
          const start = new Date(nowIso.getTime() - 24 * 3600000);
          const end = new Date(nowIso.getTime() + 48 * 3600000);
          const projIds = idList.length > 0
            ? idList
            : (projectId && !isAllProjects ? [projectId] : []);
          if (projIds.length > 0) {
            const cRes = await pluginFetch('ticktick', {
              url: 'https://api.ticktick.com/open/v1/task/completed',
              method: 'POST',
              payload: JSON.stringify({
                projectIds: projIds,
                startDate: start.toISOString(),
                endDate: end.toISOString(),
              }),
              headers: { 'Content-Type': 'application/json' },
              secretInjections: { header: { Authorization: 'Bearer {{api_token}}' } },
              cacheTtlMs: 30000,
            });
            if (cRes.ok) {
              const completedTasks = await cRes.json();
              const seen = new Set(allTasks.map((t) => t.id));
              (Array.isArray(completedTasks) ? completedTasks : []).forEach((ct) => {
                if (ct && ct.id && !seen.has(ct.id)) {
                  allTasks.push(ct);
                  seen.add(ct.id);
                }
              });
            }
          }
        } catch {
          // completed fetch is best-effort
        }
      }

      if (viewMode === 'sticky' && showCompleted) {
        try {
          const auth = { header: { Authorization: 'Bearer {{api_token}}' } };
          const fmt = (d) => d.toISOString().replace(/\.\d{3}Z$/, '+0000');
          const projIds = idList.length > 0
            ? idList
            : (projectId && !isAllProjects ? [projectId] : []);
          if (projIds.length === 0) {
            const projRes = await pluginFetch('ticktick', {
              url: 'https://api.ticktick.com/open/v1/project',
              secretInjections: auth,
              cacheTtlMs: 300000,
            });
            const projects = projRes.ok ? (await projRes.json()) || [] : [];
            (Array.isArray(projects) ? projects : []).forEach((p) => { if (p && p.id) projIds.push(p.id); });
            if (!projIds.includes('inbox')) projIds.push('inbox');
          }
          const start = fmt(new Date(Date.now() - 365 * 86400000));
          const end = fmt(new Date(Date.now() + 86400000));
          const res = await pluginFetch('ticktick', {
            url: 'https://api.ticktick.com/open/v1/task/completed',
            method: 'POST',
            payload: JSON.stringify({ projectIds: projIds, startDate: start, endDate: end }),
            headers: { 'Content-Type': 'application/json' },
            secretInjections: auth,
            cacheTtlMs: 0,
          });
          let rows = [];
          if (res.ok) {
            const done = await res.json();
            rows = Array.isArray(done) ? done : (done && done.tasks) || [];
          }
          if (rows.length === 0) {
            const fRes = await pluginFetch('ticktick', {
              url: 'https://api.ticktick.com/open/v1/task/filter',
              method: 'POST',
              payload: JSON.stringify({ projectIds: projIds, status: [-1, 2] }),
              headers: { 'Content-Type': 'application/json' },
              secretInjections: auth,
              cacheTtlMs: 0,
            });
            if (fRes.ok) {
              const filtered = await fRes.json();
              rows = Array.isArray(filtered) ? filtered : (filtered && filtered.tasks) || [];
            }
          }
          const seen = new Set(allTasks.map((t) => String(t.id || '').toLowerCase()));
          let added = 0;
          rows.forEach((t) => {
            if (!t || !t.id) return;
            const id = String(t.id).toLowerCase();
            if (seen.has(id)) return;
            allTasks.push({ ...t, status: t.status != null ? t.status : 2 });
            seen.add(id);
            added++;
          });
          // Always also pull abandoned (Won't do, status -1).
          try {
            const fRes = await pluginFetch('ticktick', {
              url: 'https://api.ticktick.com/open/v1/task/filter',
              method: 'POST',
              payload: JSON.stringify({ projectIds: projIds, status: [-1] }),
              headers: { 'Content-Type': 'application/json' },
              secretInjections: auth,
              cacheTtlMs: 0,
            });
            if (fRes.ok) {
              const filtered = await fRes.json();
              const abandoned = Array.isArray(filtered) ? filtered : (filtered && filtered.tasks) || [];
              abandoned.forEach((t) => {
                if (!t || !t.id) return;
                const id = String(t.id).toLowerCase();
                if (seen.has(id)) return;
                allTasks.push({ ...t, status: -1 });
                seen.add(id);
                added++;
              });
            }
          } catch {}
          setCompletedDebug((p) => `${p} +${added}/${rows.length} pids:${projIds.length}`);
        } catch (e) {
          setCompletedDebug((p) => `${p} x`);
        }
      }

      if (tagFilter && (tagFilterParsed.and.length > 0 || tagFilterParsed.not.length > 0)) {
        allTasks = allTasks.filter((t) => taskMatchesFilter(t, tagFilterParsed));
      }

      if (viewMode === 'sticky' && stickyTaskIds) {
        setCompletedDebug(showCompleted ? 'sc:1' : 'sc:0');
        const wantedIds = [];
        const pairs = [];
        const projectIdsFromFilter = [];
        const collect = (term) => {
          const raw = String(term || '').trim();
          if (!raw) return;
          if (raw.includes('/')) {
            const [pid, tid] = raw.split('/');
            if (pid && tid) pairs.push([pid.trim(), tid.trim()]);
            if (tid) wantedIds.push(tid.trim().toLowerCase());
          } else if (/^[a-f0-9]{16,}$/i.test(raw)) {
            projectIdsFromFilter.push(raw);
            wantedIds.push(raw.toLowerCase());
          }
        };
        [...stickyIdFilter.or, ...stickyIdFilter.and.flat()].forEach(collect);

        const have = new Set(allTasks.map((t) => String(t.id || '').toLowerCase()));
        const auth = { header: { Authorization: 'Bearer {{api_token}}' } };

        // Bare hex IDs are project IDs: load that project's tasks.
        for (const pid of projectIdsFromFilter) {
          try {
            const res = await pluginFetch('ticktick', {
              url: `https://api.ticktick.com/open/v1/project/${encodeURIComponent(pid)}/data`,
              secretInjections: auth,
              cacheTtlMs: 0,
            });
            if (res.ok) {
              const data = await res.json();
              const rows = (data && data.tasks) || [];
              rows.forEach((t) => {
                if (t && t.id) {
                  allTasks.push(t);
                  have.add(String(t.id).toLowerCase());
                }
              });
            }
          } catch {}
          if (showCompleted) {
            try {
              const res = await pluginFetch('ticktick', {
                url: 'https://api.ticktick.com/open/v1/task/completed',
                method: 'POST',
                payload: JSON.stringify({
                  projectIds: [pid],
                  startDate: new Date(Date.now() - 90 * 86400000).toISOString().replace(/\.\d{3}Z$/, '+0000'),
                  endDate: new Date(Date.now() + 86400000).toISOString().replace(/\.\d{3}Z$/, '+0000'),
                }),
                headers: { 'Content-Type': 'application/json' },
                secretInjections: auth,
                cacheTtlMs: 0,
              });
              if (res.ok) {
                const done = await res.json();
                const rows = Array.isArray(done) ? done : (done && done.tasks) || [];
                setCompletedDebug((p) => `${p} p1:${rows.length}`);
                rows.forEach((t) => {
                  if (!t || !t.id) return;
                  const id = String(t.id).toLowerCase();
                  if (have.has(id)) return;
                  allTasks.push({ ...t, status: 2 });
                  have.add(id);
                });
              }
            } catch {}
          }
        }

        const missing = wantedIds.filter((id) => !have.has(id) && !projectIdsFromFilter.includes(id));

        for (const [pid, tid] of pairs) {
          if (have.has(tid.toLowerCase())) continue;
          try {
            const res = await pluginFetch('ticktick', {
              url: `https://api.ticktick.com/open/v1/project/${encodeURIComponent(pid)}/task/${encodeURIComponent(tid)}`,
              secretInjections: { header: { Authorization: 'Bearer {{api_token}}' } },
              cacheTtlMs: 0,
            });
            if (res.ok) {
              const task = await res.json();
              if (task && task.id) {
                allTasks.push(task);
                have.add(String(task.id).toLowerCase());
              }
            }
          } catch {}
        }

        const stillMissing = wantedIds.filter((id) => !have.has(id));
        if (stillMissing.length) {
          const remaining = new Set(stillMissing);
          const fresh = !showCompleted && Date.now() - stickyLookupCache.at < 120000;
          stillMissing.forEach((id) => {
            const cached = stickyLookupCache.tasks[id];
            if (cached) {
              allTasks.push(cached);
              remaining.delete(id);
              have.add(id);
            }
          });

          if (remaining.size && !fresh) {
            const absorb = (rows) => {
              (Array.isArray(rows) ? rows : []).forEach((t) => {
                const id = String(t && t.id || '').toLowerCase();
                if (!id) return;
                stickyLookupCache.tasks[id] = t;
                if (remaining.has(id)) {
                  allTasks.push(t);
                  remaining.delete(id);
                  have.add(id);
                }
              });
            };
            const auth = { header: { Authorization: 'Bearer {{api_token}}' } };
            const post = async (url, body) => {
              const res = await pluginFetch('ticktick', {
                url,
                method: 'POST',
                payload: JSON.stringify(body),
                headers: { 'Content-Type': 'application/json' },
                secretInjections: auth,
                cacheTtlMs: 120000,
              });
              if (res.status === 429) throw new Error('Rate limited (429). Wait a minute.');
              if (!res.ok) return [];
              const data = await res.json();
              if (Array.isArray(data)) return data;
              if (data && Array.isArray(data.tasks)) return data.tasks;
              return [];
            };

            // One call for every open and completed task, including inbox.
            absorb(await post('https://api.ticktick.com/open/v1/task/filter', {
              status: [0, 2],
            }));

            if (remaining.size) {
              const projRes = await pluginFetch('ticktick', {
                url: 'https://api.ticktick.com/open/v1/project',
                secretInjections: auth,
                cacheTtlMs: 300000,
              });
              const projects = projRes.ok ? (await projRes.json()) || [] : [];
              const projectIds = (Array.isArray(projects) ? projects : []).map((p) => p.id).filter(Boolean);
              if (!projectIds.includes('inbox')) projectIds.push('inbox');
              absorb(await post('https://api.ticktick.com/open/v1/task/filter', {
                status: [0, 2],
                projectIds,
              }));
            }

            if (remaining.size) {
              for (const id of [...remaining]) {
                absorb(await post('https://api.ticktick.com/open/v1/task/search', {
                  keywords: id,
                  status: [0, 2],
                }));
              }
            }
            stickyLookupCache.at = Date.now();
          }
        }

        allTasks = allTasks.filter((t) => {
          if (projectIdsFromFilter.length && projectIdsFromFilter.some((pid) => String(t.projectId || '').toLowerCase() === pid.toLowerCase())) return true;
          return noteMatches(t, stickyIdFilter);
        });
        if (allTasks.length === 0 && wantedIds.length) {
          throw new Error(`Note not found: ${wantedIds[0]}`);
        }
      }

      // When Include completed is on for sticky, pull completed tasks that match the note filter.
      if (viewMode === 'sticky' && showCompleted && stickyTaskIds) {
        try {
          const auth = { header: { Authorization: 'Bearer {{api_token}}' } };
          const projRes = await pluginFetch('ticktick', {
            url: 'https://api.ticktick.com/open/v1/project',
            secretInjections: auth,
            cacheTtlMs: 300000,
          });
          const projects = projRes.ok ? (await projRes.json()) || [] : [];
          const projectIds = (Array.isArray(projects) ? projects : []).map((p) => p.id).filter(Boolean);
          if (!projectIds.includes('inbox')) projectIds.push('inbox');
          const fmt = (d) => d.toISOString().replace(/\.\d{3}Z$/, '+0000');
          const res = await pluginFetch('ticktick', {
            url: 'https://api.ticktick.com/open/v1/task/completed',
            method: 'POST',
            payload: JSON.stringify({
              projectIds,
              startDate: fmt(new Date(Date.now() - 90 * 86400000)),
              endDate: fmt(new Date(Date.now() + 86400000)),
            }),
            headers: { 'Content-Type': 'application/json' },
            secretInjections: auth,
            cacheTtlMs: 0,
          });
          if (res.ok) {
            const done = await res.json();
            const rows = Array.isArray(done) ? done : (done && Array.isArray(done.tasks) ? done.tasks : []);
            setCompletedDebug(`done:${rows.length}`);
            const seen = new Set(allTasks.map((t) => String(t.id || '').toLowerCase()));
            const filterPids = (stickyTaskIds || '').split(',').map((s) => s.trim().toLowerCase()).filter((s) => /^[a-f0-9]{16,}$/i.test(s));
            rows.forEach((t) => {
              if (!t || !t.id) return;
              const id = String(t.id).toLowerCase();
              if (seen.has(id)) return;
              const pid = String(t.projectId || '').toLowerCase();
              if (filterPids.length && !filterPids.includes(pid)) return;
              if (!filterPids.length && !noteMatches(t, stickyIdFilter)) return;
              allTasks.push({ ...t, status: 2 });
              seen.add(id);
            });
          } else {
            setCompletedDebug(`done-err:${res.status}`);
          }
        } catch {}
      }

      if (!showCompleted && viewMode !== 'timeline') {
        allTasks = allTasks.filter((t) => !isCompleted(t));
      }

      if (hideOverdue && viewMode === 'list') {
        allTasks = allTasks.filter((t) => !isOverdue(t));
      }

      allTasks.sort((a, b) => {
        const da = a.dueDate || a.startDate || '';
        const db = b.dueDate || b.startDate || '';
        if (!da && !db) return 0;
        if (!da) return 1;
        if (!db) return -1;
        return da.localeCompare(db);
      });

      const byId = {};
      allTasks.forEach((t) => { if (t && t.id) byId[t.id] = t; });
      const childrenByParent = {};
      allTasks.forEach((t) => {
        const pid = t.parentId || t.parent_id;
        if (pid && byId[pid]) {
          if (!childrenByParent[pid]) childrenByParent[pid] = [];
          childrenByParent[pid].push(t);
        }
      });
      const topLevel = allTasks.filter((t) => {
        const pid = t.parentId || t.parent_id;
        return !(pid && byId[pid]);
      });
      topLevel.forEach((t) => { t._children = childrenByParent[t.id] || []; });

      const shown = topLevel.slice(0, maxItems);
      const synced = new Date();
      setTasks(shown);
      setColumns(allColumns.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)));
      setProjectName(name);
      setLastSynced(synced);
      setError(null);
      writeCache(dataKey, {
        tasks: shown,
        columns: allColumns,
        name,
        synced: synced.toISOString(),
        images: stickyImages,
      });
    } catch (err) {
      const cached = readCache(dataKey);
      if (cached && Array.isArray(cached.tasks) && cached.tasks.length) {
        setTasks(cached.tasks);
        setColumns(cached.columns || []);
        setProjectName(cached.name || '');
        if (cached.synced) setLastSynced(new Date(cached.synced));
        setError(null);
      } else {
        setError(err.message || 'Failed to load');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const cached = readCache(dataKey);
    if (cached) {
      setTasks(cached.tasks || []);
      setColumns(cached.columns || []);
      setProjectName(cached.name || '');
      if (cached.synced) setLastSynced(new Date(cached.synced));
      if (cached.images) setStickyImages(cached.images);
    }
    fetchTasks();
    const interval = setInterval(fetchTasks, 60000);
    return () => clearInterval(interval);
  }, [dataKey, maxItems]);

  useEffect(() => {
    setCompletedDebug(`vm:${viewMode} ids:${String(stickyTaskIds || '').slice(0, 12)} sc:${showCompleted ? 1 : 0}`);
  }, [viewMode, stickyTaskIds, showCompleted]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const kanbanRefs = useRef({});
  useEffect(() => {
    if (viewMode !== 'kanban') return;
    const speeds = parseColumnMap(kanbanScrollSpeeds);
    const base = Number(kanbanScrollSpeed) || 0;
    if (base <= 0 && Object.keys(speeds).length === 0) return;
    const dirs = {};
    let raf = 0;
    let last = performance.now();
    const tick = (nowTs) => {
      const dt = Math.min(50, nowTs - last) / 1000; // cap to avoid jumps
      last = nowTs;
      Object.entries(kanbanRefs.current).forEach(([id, el]) => {
        if (!el) return;
        const name = (el.dataset.name || '').toLowerCase();
        const speed = Number(speeds[name] || base) || 0;
        if (speed <= 0) return;
        const max = el.scrollHeight - el.clientHeight;
        if (max <= 4) return;
        if (dirs[id] == null) dirs[id] = 1;
        el.scrollTop += dirs[id] * speed * dt;
        if (el.scrollTop >= max - 0.5) dirs[id] = -1;
        if (el.scrollTop <= 0.5) dirs[id] = 1;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [viewMode, kanbanScrollSpeed, kanbanScrollSpeeds, columns]);

  const stickyNotes = viewMode === 'sticky' ? tasks : [];
  const stickyRef = useRef(null);
  useEffect(() => {
    if (viewMode !== 'sticky' || !stickyRef.current) return;
    const root = stickyRef.current;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const toClear = [];
    let node;
    while ((node = walker.nextNode())) {
      if (/^[0oO]$/.test((node.textContent || '').trim())) toClear.push(node);
    }
    toClear.forEach((n) => { n.textContent = ''; });
  });
  useEffect(() => {
    if (stickyIndex >= stickyNotes.length) setStickyIndex(0);
  }, [stickyNotes.length]);

  useEffect(() => {
    if (viewMode !== 'sticky' || !stickyNotes.length) return;
    if (!stickyPosRestored.current) {
      stickyPosRestored.current = true;
      let saved = '';
      try { saved = localStorage.getItem(stickyPosKey) || ''; } catch {}
      const idx = stickyNotes.findIndex((n) => String(n.id) === saved);
      if (idx > 0) {
        setStickyIndex(idx);
        return;
      }
    }
    const note = stickyNotes[stickyIndex];
    if (note && note.id) {
      try { localStorage.setItem(stickyPosKey, String(note.id)); } catch {}
    }
  }, [viewMode, stickyIndex, stickyNotes, stickyPosKey]);

  useEffect(() => {
    if (viewMode !== 'sticky') return;
    const note = stickyNotes[stickyIndex] || stickyNotes[0];
    if (!note || !pluginFetch) return;
    const images = parseNoteBlocks(note.content || note.desc || '').filter((b) => b.type === 'image');
    if (!images.length) return;
    let cancelled = false;
    (async () => {
      const resolved = [];
      for (const img of images) {
        const storeKey = note.id + ':' + img.src;
        const cachedUrl = readImage(storeKey);
        if (cachedUrl) {
          resolved.push({ alt: img.alt, src: img.src, url: cachedUrl });
          continue;
        }
        const candidates = imageCandidates(img.src, note.projectId, note.id);
        let url = null;
        for (const candidate of candidates) {
          try {
            const res = await pluginFetch('ticktick', {
              url: candidate,
              secretInjections: {
                header: {
                  Authorization: 'Bearer {{api_token}}',
                  Cookie: 't={{session_cookie}}',
                },
              },
              cacheTtlMs: 86400000,
            });
            if (!res.ok) continue;
            const blob = await res.blob();
            if (blob && blob.size) {
              url = await blobToDataUrl(blob);
              writeImage(storeKey, url);
              break;
            }
          } catch {}
        }
        if (!url && /^https?:\/\//i.test(img.src)) url = img.src;
        if (url) resolved.push({ alt: img.alt, src: img.src, url });
      }
      if (!cancelled && resolved.length) {
        setStickyImages((prev) => {
          const next = { ...prev, [note.id]: resolved };
          const cached = readCache(dataKey) || {};
          writeCache(dataKey, { ...cached, images: next });
          return next;
        });
      }
    })();
    return () => { cancelled = true; };
  }, [viewMode, stickyIndex, stickyNotes]);

  useEffect(() => {
    if (viewMode !== 'sticky' || stickyNotes.length <= 1) return;
    const current = stickyNotes[stickyIndex] || stickyNotes[0];
    const durationMs = stickyDurationFor(current, stickyDurationMap, Number(stickyDefaultDuration) || 8) * 1000;
    const elapsed = now.getTime() - stickyStarted;
    if (elapsed >= durationMs) {
      setStickyIndex((i) => (i + 1) % stickyNotes.length);
    }
  }, [now, viewMode, stickyIndex, stickyNotes, stickyDurationMap, stickyDefaultDuration, stickyStarted]);

  const header = title || projectName || (isAllProjects ? 'All Tasks' : 'TickTick');

  const tasksByColumn = {};
  const unassigned = [];
  tasks.forEach((t) => {
    const cid = t.columnId || t.column_id;
    if (cid) {
      if (!tasksByColumn[cid]) tasksByColumn[cid] = [];
      tasksByColumn[cid].push(t);
    } else {
      unassigned.push(t);
    }
  });

  const agendaGroups = {};
  tasks.forEach((t) => {
    const key = getAgendaLabel(t.dueDate || t.startDate);
    if (!agendaGroups[key]) agendaGroups[key] = [];
    agendaGroups[key].push(t);
  });

  const renderTask = (t, index = 0) => {
    const hasNote = !!(String(t.content || t.desc || '').trim());
    const dueIso = t.dueDate || t.startDate;
    const due = showDue ? formatDate(dueIso) : null;
    const relative = showDue ? formatRelative(dueIso, now) : null;
    const sameDay = relative === 'Today';
    const live = sameDay ? formatLiveCountdown(t.startDate || t.dueDate, now) : null;
    const prio = t.priority || 0;
    const boxColor = priorityColor(prio);

    const startTime = formatTimeOnly(t.startDate);
    let timeLabel = null;

    if (viewMode === 'agenda' && showTimes) {
      const end = formatTimeOnly(t.dueDate);
      if (startTime && end && startTime !== end) timeLabel = `${startTime}–${end}`;
      else if (startTime) timeLabel = startTime;
      else if (end) timeLabel = end;
    } else if (startTime) {
      timeLabel = startTime;
    }

    const countdown = viewMode === 'agenda'
      ? formatCountdown(t.startDate || t.dueDate, now)
      : null;

    const overdue = viewMode === 'agenda' && greyOutOverdueAgenda && isOverdue(t);
    const completed = isCompleted(t);
    const paletteColor = useRotatingPalette ? ROTATING_PALETTE[index % ROTATING_PALETTE.length] : null;
    const greyTimeline = viewMode === 'timeline' && completed;

    return (
      <div
        key={t.id}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 8,
          fontSize: '0.9em',
          lineHeight: 1.3,
          padding: '7px 8px',
          marginBottom: 6,
          borderRadius: 6,
          background: paletteColor ? `${paletteColor}22` : 'rgba(255,255,255,0.05)',
          borderLeft: paletteColor ? `3px solid ${boxColor === 'transparent' ? paletteColor : boxColor}` : undefined,
          opacity: overdue || greyTimeline ? 0.45 : 1,
          color: overdue || greyTimeline ? '#9ca3af' : undefined,
          position: 'relative',
        }}
      >
        {viewMode === 'kanban' ? null : viewMode === 'timeline' && showTimelineCheckboxes ? (
          <span
            style={{
              width: 14,
              height: 14,
              marginTop: 1,
              border: '1.5px solid currentColor',
              borderRadius: 3,
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 10,
              opacity: 0.8,
            }}
          >
            {completed ? '✓' : ''}
          </span>
        ) : (
          <span
            style={{
              width: 15,
              height: 15,
              marginTop: viewMode === 'kanban' ? 0 : 1,
              marginBottom: viewMode === 'kanban' ? 1 : 0,
              border: `1.5px solid ${boxColor === 'transparent' ? 'currentColor' : boxColor}`,
              borderRadius: 3,
              opacity: overdue ? 0.5 : 0.85,
              flexShrink: 0,
              background: boxColor === 'transparent' ? 'transparent' : `${boxColor}22`,
            }}
          />
        )}
        <span style={{ 
          flex: 1, 
          minWidth: 0, 
          overflowWrap: viewMode === 'kanban' ? 'break-word' : 'anywhere',
          wordBreak: viewMode === 'kanban' ? 'normal' : undefined,
          display: viewMode === 'kanban' ? 'flex' : undefined,
          flexDirection: viewMode === 'kanban' ? 'column' : undefined,
          gap: viewMode === 'kanban' ? 2 : undefined,
        }}>
          <span style={{ display: 'inline-flex', alignItems: 'flex-end', gap: 6 }}>
            {viewMode === 'kanban' && (
              <span style={{ width: 15, height: 15, marginBottom: 1, border: `1.5px solid ${boxColor === 'transparent' ? 'currentColor' : boxColor}`, borderRadius: 3, opacity: overdue ? 0.5 : 0.85, flexShrink: 0, background: boxColor === 'transparent' ? 'transparent' : `${boxColor}22` }} />
            )}
            {t.title || '(untitled)'}
          </span>
          {viewMode === 'kanban' && due && (
            <span style={{ opacity: 0.55, fontSize: '0.75em' }}>
              {due}
              {relative && <span style={{ marginLeft: 4 }}>({relative})</span>}
            </span>
          )}
          {Array.isArray(t._children) && t._children.length > 0 && (
            <div style={{ marginTop: 4, paddingLeft: 14, borderLeft: '2px solid rgba(255,255,255,0.12)', fontSize: viewMode === 'kanban' ? '0.85em' : undefined }}>
              {t._children.map((child) => (
                <div key={child.id} style={{ display: 'flex', alignItems: viewMode === 'kanban' ? 'flex-end' : 'flex-start', gap: 6, opacity: isCompleted(child) ? 0.5 : 0.9, marginTop: 3 }}>
                  <span style={{ width: 11, height: 11, marginTop: viewMode === 'kanban' ? 0 : 2, marginBottom: viewMode === 'kanban' ? 1 : 0, border: '1.5px solid currentColor', borderRadius: 2, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 8 }}>
                    {isCompleted(child) ? '✓' : ''}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>{child.title || '(untitled)'}</span>
                </div>
              ))}
            </div>
          )}
          {Array.isArray(t.items) && t.items.length > 0 && (
            <div style={{ marginTop: 4, paddingLeft: 14, borderLeft: '2px solid rgba(255,255,255,0.12)' }}>
              {t.items.map((it, i) => (
                <div key={it.id || i} style={{ display: 'flex', alignItems: viewMode === 'kanban' ? 'flex-end' : 'flex-start', gap: 6, opacity: it.status === 1 || it.status === 2 ? 0.5 : 0.9, marginTop: 3 }}>
                  <span style={{ width: 11, height: 11, marginTop: viewMode === 'kanban' ? 0 : 2, marginBottom: viewMode === 'kanban' ? 1 : 0, border: '1.5px solid currentColor', borderRadius: 2, flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 8 }}>
                    {it.status === 1 || it.status === 2 ? '✓' : ''}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>{it.title || '(item)'}</span>
                </div>
              ))}
            </div>
          )}
        </span>
        {countdown && (
          <span style={{ opacity: overdue ? 0.4 : 0.75, fontSize: '0.8em', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{countdown}</span>
        )}
        {timeLabel && (
          <span style={{ opacity: overdue ? 0.4 : 0.65, fontSize: '0.8em', whiteSpace: 'nowrap' }}>{timeLabel}</span>
        )}
        {due && viewMode !== 'agenda' && viewMode !== 'kanban' && (
          <span style={{ opacity: 0.55, fontSize: '0.8em', whiteSpace: 'nowrap' }}>
            {due}
            {relative && <span style={{ marginLeft: 4 }}>({relative})</span>}
          </span>
        )}
        {live && (
          <span style={{ opacity: 0.8, fontSize: '0.8em', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{live}</span>
        )}
        {hasNote && viewMode !== 'sticky' && (
          <StickyNoteIcon
            size={12}
            style={{
              position: 'absolute',
              right: 6,
              bottom: 4,
              opacity: 0.45,
              pointerEvents: 'none',
            }}
          />
        )}
      </div>
    );
  };

  const baseFont = (style && style.fontSize) || 16;
  const timelineGutter = timelineGutterWidth > 0
    ? Math.max(40, Math.min(200, timelineGutterWidth))
    : Math.max(64, Math.round(baseFont * 3.6));

  const hoursVisible = timelineHoursVisible;
  const nowMin = getMinutesSinceMidnight(now);
  const totalMin = hoursVisible * 60;
  const pxPerMin = timelineHeight > 0 ? timelineHeight / totalMin : 1.8;
  const totalHeight = timelineHeight || totalMin * pxPerMin;
  const nowTop = totalHeight / 6;
  const windowStartMin = nowMin - nowTop / pxPerMin;

  const windowStart = new Date(now);
  windowStart.setHours(0, 0, 0, 0);
  windowStart.setMinutes(windowStartMin);

  const windowEnd = new Date(windowStart.getTime() + totalMin * 60000);

  const timedTasks = tasks.filter((t) => {
    if (!t.startDate) return false;
    const start = new Date(t.startDate);
    const end = t.dueDate ? new Date(t.dueDate) : new Date(start.getTime() + 45 * 60000);
    // Keep the block until its end has left the top of the frame.
    return end > windowStart && start < windowEnd;
  });

  const untimed = tasks.filter((t) => {
    if (t.startDate) return false;
    const d = t.dueDate;
    if (!d) return false;
    const taskDate = new Date(d);
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const taskDay = new Date(taskDate);
    taskDay.setHours(0, 0, 0, 0);
    return taskDay.getTime() === today.getTime();
  });

  const timeJump = (() => {
    if (viewMode !== 'timeline') return null;
    const parseHM = (s) => {
      const [h, m] = String(s || '').split(':').map(Number);
      return Number.isNaN(h) ? null : (h * 60 + (m || 0));
    };
    const afterMin = parseHM(timeJumpAfter);
    const startMin = parseHM(timeJumpStart);
    const endMin = parseHM(timeJumpEnd);
    if (afterMin == null || startMin == null || endMin == null) return null;
    if (startMin >= endMin) return null;

    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const after = new Date(today.getTime() + afterMin * 60000);
    const windowStartT = new Date(today.getTime() + startMin * 60000);
    const windowEndT = new Date(today.getTime() + endMin * 60000);

    const hasEarly = timedTasks.some((t) => {
      const s = new Date(t.startDate);
      return s >= after && s < windowStartT;
    });
    if (hasEarly) return null;

    const first = timedTasks
      .map((t) => ({ t, s: new Date(t.startDate) }))
      .filter(({ s }) => s >= windowStartT && s < windowEndT)
      .sort((a, b) => a.s - b.s)[0];
    if (!first) return null;

    return { firstStart: first.s, after, windowStartT };
  })();

  const colorList = projectColors.split(',').map((s) => s.trim()).filter(Boolean);
  const defaultPalette = ['#60a5fa', '#f59e0b', '#ef4444', '#10b981', '#a78bfa', '#ec4899'];
  const projectColorMap = {};
  idList.forEach((id, i) => {
    projectColorMap[id] = colorList[i] || defaultPalette[i % defaultPalette.length];
  });

  const titleStyle = titleFontSize > 0
    ? { fontWeight: 600, fontSize: `${titleFontSize}px`, opacity: 0.95, lineHeight: 1.2 }
    : { fontWeight: 600, fontSize: '1.15em', opacity: 0.95 };

  return (
    <div
      style={{
        ...hostFrameStyle(style),
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        position: 'relative',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={titleStyle}>{header}</div>
        {qrImageSrc && (
          <img
            src={qrImageSrc}
            alt="TickTick link"
            style={{
              width: Math.max(48, Math.min(160, qrSize)),
              height: Math.max(48, Math.min(160, qrSize)),
              borderRadius: 4,
              flexShrink: 0,
              background: '#fff',
              padding: 2,
            }}
          />
        )}
      </div>

      {!projectId && !tagFilter && idList.length === 0 && !stickyTaskIds && (
        <div style={{ opacity: 0.7, fontSize: '0.9em' }}>Set a Project ID, Tag filter, or Sticky note IDs.</div>
      )}
      {error && <div style={{ color: '#f87171', fontSize: '0.9em' }}>{error}</div>}
      {loading && tasks.length === 0 && (projectId || tagFilter || idList.length > 0) && (
        <div style={{ opacity: 0.6 }}>Loading…</div>
      )}

      {viewMode === 'sticky' ? (() => {
        const note = stickyNotes[stickyIndex] || stickyNotes[0];
        const body = note ? String(note.content || note.desc || '') : '';
        const paletteColor = stickyRotatingPalette && note
          ? ROTATING_PALETTE[stickyIndex % ROTATING_PALETTE.length]
          : null;
        const noteColor = colorFromNote(body) || paletteColor || stickyColor || '#fef08a';
        return (
        <div
          ref={stickyRef}
          style={{
            flex: 1,
            minHeight: 0,
            background: noteColor,
            color: stickyTextColor || '#1c1917',
            borderRadius: 8,
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            fontSize: `${Number(stickyFontSize) || 1.1}em`,
            fontWeight: 500,
            lineHeight: 1.35,
            overflow: 'hidden',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            position: 'relative',
          }}
        >
          {(() => {
            const note = stickyNotes[stickyIndex] || stickyNotes[0];
            if (!note) return <div style={{ opacity: 0.7 }}>No notes</div>;
            const body = String(note.content || note.desc || '').trim();
            const blocks = parseNoteBlocks(body).filter((b) => {
              if (b.type !== 'text') return true;
              return !isJunkStickyText(b.text);
            });
            const resolved = stickyImages[note.id] || [];
            const items = (Array.isArray(note.items) ? note.items : [])
              .map((it) => String(it.title || '').trim())
              .filter((t) => !isJunkStickyText(t));
            const hasBody = blocks.some((b) => (b.type === 'text' ? b.text.trim() : true)) || items.length;
            const isTask = note.kind !== 'NOTE' && (note.status != null || note.projectId);
            return (
              <>
                {stickyShowTitle && (
                  <div style={{ fontWeight: 700, fontSize: '1.15em', marginBottom: hasBody ? 8 : 0, display: 'inline-flex', alignItems: 'center', gap: 6, opacity: 0.75 }}>
                    {note.title || '(untitled)'}
                  </div>
                )}
                {hasBody && (
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, width: '100%', opacity: 0.75 }}>
                    <StickyNoteIcon size={14} style={{ opacity: 0.5, flexShrink: 0, marginTop: 2 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                {blocks.map((block, i) => {
                  if (block.type === 'text') {
                    if (isJunkStickyText(block.text)) return null;
                    return <div key={i} style={{ whiteSpace: 'pre-wrap' }}>{String(block.text).trim()}</div>;
                  }
                  if (block.type === 'qr') return <QrSvg key={i} data={block.data} color={stickyTextColor || '#1c1917'} />;
                  const hit = resolved.find((img) => img.src === block.src);
                  const url = (hit && hit.url) || (/^https?:\/\//i.test(block.src) ? block.src : null);
                  if (!url) return null;
                  return (
                    <img
                      key={i}
                      src={url}
                      alt={block.alt || ''}
                      style={{
                        maxWidth: '100%',
                        maxHeight: 220,
                        objectFit: 'contain',
                        borderRadius: 6,
                        margin: '6px auto',
                        display: 'block',
                      }}
                    />
                  );
                })}
                {items.length > 0 && (
                  <div style={{ marginTop: 8, opacity: 0.85 }}>
                    {items.map((it, i) => <div key={i}>• {it}</div>)}
                  </div>
                )}
                    </div>
                  </div>
                )}
                {isTask && (
                  <div style={{ position: 'absolute', top: 8, left: 8, opacity: 0.75, fontSize: `${Number(stickyFontSize) || 1.1}em` }}>
                    {isAbandoned(note) ? <SquareOffIcon size="1.15em" /> : isCompleted(note) ? <SquareCheckBigIcon size="1.15em" /> : <SquareIcon size="1.15em" />}
                  </div>
                )}
              </>
            );
          })()}
          <div
            style={{
              position: 'absolute',
              left: 10,
              right: 10,
              bottom: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              fontSize: 10,
              lineHeight: 1.2,
              opacity: 0.45,
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            <span>v{VERSION}</span>
            {stickyNotes.length > 1 && <span>{stickyIndex + 1}/{stickyNotes.length}</span>}
            {(() => {
              const note = stickyNotes[stickyIndex] || stickyNotes[0];
              const mod = note && formatModified(note.modifiedTime || note.modified || note.updatedTime);
              return mod ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <PencilLineIcon size={11} style={{ opacity: 0.8 }} />
                  {mod}
                </span>
              ) : null;
            })()}
            {lastSynced && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <RefreshCwIcon size={11} />
                {formatTime(lastSynced)}
              </span>
            )}
          </div>
          {stickyNotes.length > 1 && (() => {
            const note = stickyNotes[stickyIndex] || stickyNotes[0];
            const duration = stickyDurationFor(note, stickyDurationMap, Number(stickyDefaultDuration) || 8);
            return (
              <div style={{ position: 'absolute', left: '15%', right: '15%', bottom: 22, height: 3, background: 'rgba(0,0,0,0.15)', borderRadius: 2, overflow: 'hidden' }}>
                <div
                  key={stickyIndex}
                  style={{
                    width: '100%',
                    height: '100%',
                    background: 'rgba(0,0,0,0.45)',
                    transformOrigin: 'left center',
                    animation: `stickyBar ${duration}s linear forwards`,
                  }}
                />
                <style>{`@keyframes stickyBar { from { transform: scaleX(1); } to { transform: scaleX(0); } }`}</style>
              </div>
            );
          })()}
        </div>
        );
      })() : viewMode === 'timeline' ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0 }}>
          {untimed.length > 0 && (
            <div style={{ marginBottom: 8, paddingBottom: 6, borderBottom: '1px solid rgba(255,255,255,0.08)', flexShrink: 0 }}>
              <div style={{ fontSize: '0.75em', opacity: 0.6, marginBottom: 4 }}>Needs timeblocking today</div>
              {untimed.map(renderTask)}
            </div>
          )}
          <div
            ref={timelineRef}
            style={{
              flex: 1,
              overflow: 'hidden',
              position: 'relative',
              background: 'rgba(0,0,0,0.15)',
              borderRadius: 6,
              minHeight: 0,
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: '100%',
              }}
            >
              {(() => {
                const lines = [];
                const firstHour = Math.ceil(windowStartMin / 60);
                const lastHour = Math.floor((windowStartMin + totalMin) / 60);
                for (let h = firstHour; h <= lastHour; h++) {
                  const top = (h * 60 - windowStartMin) * pxPerMin;
                  const hour = ((h % 24) + 24) % 24;
                  const isMidnight = hour === 0;
                  lines.push(
                    <div
                      key={h}
                      style={{
                        position: 'absolute',
                        top,
                        left: 0,
                        width: timelineGutter - 4,
                        borderTop: isMidnight
                          ? '2px solid rgba(255,255,255,0.25)'
                          : '1px solid rgba(255,255,255,0.08)',
                        paddingLeft: 4,
                        fontSize: `${Math.max(8, Math.min(24, hourLabelFontSize))}px`,
                        opacity: 0.5,
                        pointerEvents: 'none',
                        lineHeight: 1,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                      }}
                    >
                      {String(hour).padStart(2, '0')}:00
                    </div>
                  );
                }
                return lines;
              })()}

              {timeJump && (() => {
                const foldTop = 8;
                const foldHeight = 48;
                return (
                  <div
                    style={{
                      position: 'absolute',
                      top: foldTop,
                      left: timelineGutter,
                      right: 8,
                      height: foldHeight,
                      background: 'rgba(255,255,255,0.06)',
                      borderRadius: 4,
                      overflow: 'hidden',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0 10px',
                      fontSize: '0.75em',
                      opacity: 0.8,
                    }}
                  >
                    <span>Time jump</span>
                    <svg width="28" height="36" viewBox="0 0 28 36" style={{ flexShrink: 0 }}>
                      <path
                        d="M2 2 L18 2 L18 8 L26 14 L18 20 L18 34 L2 34 Z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      />
                      <path d="M18 8 L26 14 L18 20" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                  </div>
                );
              })()}

              {(() => {
                const paletteIndexes = useRotatingPalette ? stablePaletteIndexes(timedTasks) : {};
                return timedTasks.map((t) => {
                const start = new Date(t.startDate);
                const end = t.dueDate ? new Date(t.dueDate) : new Date(start.getTime() + 45 * 60000);
                const sMin = (start - windowStart) / 60000;
                const eMin = (end - windowStart) / 60000;
                const top = sMin * pxPerMin + 1;
                const rawHeight = (eMin - sMin) * pxPerMin;
                const height = Math.max(20, rawHeight - 3);
                const prio = t.priority || 0;
                const priorityCol = priorityColor(prio);
                const projectColor = projectColorMap[t.projectId] || '#60a5fa';
                const paletteColor = useRotatingPalette
                  ? ROTATING_PALETTE[paletteIndexes[t.id] ?? 0]
                  : null;
                const bgColor = paletteColor || (priorityCol !== 'transparent' ? priorityCol : projectColor);
                const leftBarColor = priorityCol !== 'transparent' ? priorityCol : (paletteColor || projectColor);
                const completed = isCompleted(t);
                const titleText = t.title || '(untitled)';
                const timeStr = `${formatTimeOnly(t.startDate)}${t.dueDate && t.dueDate !== t.startDate ? `–${formatTimeOnly(t.dueDate)}` : ''}`;
                const shortBlock = height < 44;
                const longTitle = titleText.length > 22;
                const timeOnSameLine = shortBlock || !longTitle;
                // Pin the label to the top of the still-visible slice.
                // The block's overflow clips it once that slice is shorter than the text.
                const labelTop = Math.max(2, 2 - top);
                const clippedTop = top < 0;

                return (
                  <div
                    key={t.id}
                    style={{
                      position: 'absolute',
                      top,
                      left: timelineGutter,
                      right: 8,
                      height,
                      background: completed ? 'rgba(156,163,175,0.18)' : `${bgColor}40`,
                      borderLeft: `3px solid ${completed ? '#6b7280' : leftBarColor}`,
                      border: completed ? '1px solid rgba(156,163,175,0.35)' : `1px solid ${bgColor}55`,
                      borderLeftWidth: 3,
                      borderRadius: clippedTop ? '0 0 4px 4px' : 4,
                      fontSize: '0.8em',
                      overflow: 'hidden',
                      boxSizing: 'border-box',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.25)',
                      opacity: completed ? 0.55 : 1,
                      color: completed ? '#9ca3af' : undefined,
                      lineHeight: 1.2,
                    }}
                  >
                    {clippedTop && (
                      <div
                        style={{
                          position: 'absolute',
                          left: 6,
                          right: 6,
                          top: -top,
                          height: 2,
                          background: 'repeating-linear-gradient(to right, rgba(255,255,255,0.38) 0 16px, transparent 16px 24px)',
                          pointerEvents: 'none',
                          zIndex: 2,
                        }}
                      />
                    )}
                    <div
                      style={{
                        position: 'absolute',
                        left: 6,
                        right: 6,
                        top: labelTop,
                        display: 'flex',
                        flexDirection: 'column',
                        minWidth: 0,
                      }}
                    >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      {showTimelineCheckboxes && (
                        <span
                          style={{
                            width: 12,
                            height: 12,
                            border: '1.5px solid currentColor',
                            borderRadius: 2,
                            flexShrink: 0,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 9,
                            lineHeight: 1,
                          }}
                        >
                          {completed ? '✓' : ''}
                        </span>
                      )}
                      <div style={{ flex: 1, minWidth: 0, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textDecoration: completed ? 'line-through' : undefined }}>
                        {titleText}
                      </div>
                      {timeOnSameLine && (
                        <div style={{ marginLeft: 'auto', opacity: 0.75, fontSize: '0.85em', whiteSpace: 'nowrap', flexShrink: 0 }}>
                          {timeStr}
                        </div>
                      )}
                    </div>
                    {!timeOnSameLine && (
                      <div style={{ alignSelf: 'flex-end', opacity: 0.75, fontSize: '0.85em', whiteSpace: 'nowrap', marginTop: 1 }}>
                        {timeStr}
                      </div>
                    )}
                    </div>
                  </div>
                );
              });
              })()}

              <div
                style={{
                  position: 'absolute',
                  top: nowTop,
                  left: 0,
                  right: 0,
                  height: 0,
                  borderTop: '2px solid #ef4444',
                  zIndex: 10,
                  pointerEvents: 'none',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: 2,
                    top: -8,
                    background: '#ef4444',
                    color: 'white',
                    fontSize: `${Math.max(8, Math.min(20, currentTimeBadgeFontSize))}px`,
                    padding: '1px 4px',
                    borderRadius: 3,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {formatTime(now)}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : viewMode === 'kanban' && columns.length > 0 && !isAllProjects ? (
        <div style={{ flex: 1, display: 'flex', gap: 12, overflow: 'auto', paddingBottom: 4 }}>
          {columns.map((col) => {
            const colSorts = parseColumnMap(kanbanSorts);
            const mode = colSorts[String(col.name || '').toLowerCase()] || kanbanSort;
            const colTasks = sortTasks(tasksByColumn[col.id] || [], mode);
            return (
            <div
              key={col.id}
              ref={(el) => { kanbanRefs.current[col.id] = el; }}
              data-name={col.name}
              style={{
                minWidth: 180,
                maxWidth: 260,
                flex: '1 0 180px',
                background: 'rgba(255,255,255,0.04)',
                borderRadius: 8,
                padding: '8px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                maxHeight: '100%',
                overflow: 'auto',
              }}
            >
              <div style={{ fontWeight: 600, fontSize: '0.85em', opacity: 0.8, marginBottom: 4 }}>
                {col.name}
              </div>
              {colTasks.map(renderTask)}
              {colTasks.length === 0 && (
                <div style={{ opacity: 0.4, fontSize: '0.8em' }}>Empty</div>
              )}
            </div>
            );
          })}
          {unassigned.length > 0 && (
            <div
              style={{
                minWidth: 180,
                maxWidth: 260,
                flex: '1 0 180px',
                background: 'rgba(255,255,255,0.04)',
                borderRadius: 8,
                padding: '8px 10px',
              }}
            >
              <div style={{ fontWeight: 600, fontSize: '0.85em', opacity: 0.8, marginBottom: 4 }}>
                Unassigned
              </div>
              {unassigned.map(renderTask)}
            </div>
          )}
        </div>
      ) : viewMode === 'agenda' ? (
        <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {Object.keys(agendaGroups).map((label) => (
            <div key={label}>
              <div style={{ fontWeight: 600, fontSize: '0.85em', opacity: 0.75, margin: '6px 0 2px' }}>
                {label}
              </div>
              {agendaGroups[label].map(renderTask)}
            </div>
          ))}
          {tasks.length === 0 && !loading && <div style={{ opacity: 0.65 }}>No open tasks</div>}
        </div>
      ) : (
        <div style={{ flex: 1, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {tasks.map(renderTask)}
          {!loading && (projectId || tagFilter || idList.length > 0) && tasks.length === 0 && !error && (
            <div style={{ opacity: 0.65 }}>No open tasks</div>
          )}
        </div>
      )}

      {viewMode !== 'sticky' && (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginTop: 4,
          fontSize: '10px',
          lineHeight: 1.2,
          opacity: 0.4,
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      >
        <span>v{VERSION}</span>
        {lastSynced && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
            <RefreshCwIcon size={11} />
            {formatTime(lastSynced)}
          </span>
        )}
      </div>
      )}
    </div>
  );
}
