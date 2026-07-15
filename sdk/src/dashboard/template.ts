/**
 * The dashboard is one self-contained HTML page: no build step, no CDN, no
 * framework at runtime. All data comes from the JSON API mounted next to it,
 * and every dynamic value is inserted with textContent (log data is untrusted).
 */
/** Default icon so browsers requesting /favicon.ico don't get a 404. */
const DEFAULT_FAVICON =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#0d0d0d"/><circle cx="16" cy="16" r="7" fill="#3987e5"/></svg>',
  );

export function dashboardHtml(
  basePath: string,
  options: { favicon?: string | undefined; title?: string | undefined } = {},
): string {
  const config = JSON.stringify({ basePath });
  const favicon = options.favicon ?? DEFAULT_FAVICON;
  const title = options.title ?? 'Observability';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${title}</title>
<link rel="icon" href="${favicon}" />
<style>
  :root {
    --surface-1: #1a1a19;
    --page: #0d0d0d;
    --text-primary: #ffffff;
    --text-secondary: #c3c2b7;
    --text-muted: #898781;
    --grid: #2c2c2a;
    --baseline: #383835;
    --border: rgba(255,255,255,0.10);
    --series-ok: #3987e5;
    --series-ok-soft: rgba(57,135,229,0.16);
    --status-good: #0ca30c;
    --status-warning: #fab219;
    --status-serious: #ec835a;
    --status-critical: #d03b3b;
    --status-critical-soft: rgba(208,59,59,0.16);
    --chip: rgba(255,255,255,0.06);
  }
  @media (prefers-color-scheme: light) {
    :root {
      --surface-1: #fcfcfb;
      --page: #f9f9f7;
      --text-primary: #0b0b0b;
      --text-secondary: #52514e;
      --text-muted: #898781;
      --grid: #e1e0d9;
      --baseline: #c3c2b7;
      --border: rgba(11,11,11,0.10);
      --series-ok: #2a78d6;
      --series-ok-soft: rgba(42,120,214,0.12);
      --status-critical-soft: rgba(208,59,59,0.10);
      --chip: rgba(11,11,11,0.05);
    }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--page); color: var(--text-primary);
    font: 14px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  .wrap { max-width: 1200px; margin: 0 auto; padding: 24px 20px 60px; }
  header { display: flex; align-items: baseline; gap: 12px; margin-bottom: 16px; }
  header h1 { font-size: 18px; font-weight: 600; margin: 0; }
  header .sub { color: var(--text-muted); font-size: 13px; }
  header .spacer { flex: 1; }

  .filters { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 16px; }
  .filters select, .filters input, .filters button {
    background: var(--surface-1); color: var(--text-primary);
    border: 1px solid var(--border); border-radius: 8px;
    padding: 7px 10px; font: inherit; font-size: 13px;
  }
  .filters input[type="search"] { min-width: 200px; }
  .filters button { cursor: pointer; }
  #live.on { border-color: var(--status-good); color: var(--status-good); }
  #live.on::before { content: "●"; margin-right: 6px; }

  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-bottom: 12px; }
  .tile { background: var(--surface-1); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; }
  .tile .label { color: var(--text-secondary); font-size: 12px; }
  .tile .value { font-size: 26px; font-weight: 600; margin-top: 2px; }
  .tile .value.bad { color: var(--status-critical); }

  .card { background: var(--surface-1); border: 1px solid var(--border); border-radius: 12px; padding: 16px; margin-bottom: 12px; }
  .card h2 { font-size: 13px; font-weight: 600; color: var(--text-secondary); margin: 0 0 10px; }
  .legend { display: flex; gap: 16px; font-size: 12px; color: var(--text-secondary); margin-bottom: 6px; }
  .legend .key { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
  #chart { width: 100%; height: 140px; display: block; }

  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { text-align: left; color: var(--text-muted); font-weight: 500; font-size: 12px; padding: 6px 10px; border-bottom: 1px solid var(--grid); }
  td { padding: 8px 10px; border-bottom: 1px solid var(--grid); vertical-align: top; }
  tbody tr { cursor: pointer; }
  tbody tr:hover { background: var(--chip); }
  td.url { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; max-width: 380px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  td.num { font-variant-numeric: tabular-nums; text-align: right; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; background: var(--chip); color: var(--text-secondary); }
  .badge.s2 { background: rgba(12,163,12,0.15); color: var(--status-good); }
  .badge.s4 { background: rgba(236,131,90,0.15); color: var(--status-serious); }
  .badge.s5, .badge.err { background: var(--status-critical-soft); color: var(--status-critical); }
  .badge.method { background: var(--series-ok-soft); color: var(--series-ok); }
  .time { color: var(--text-muted); white-space: nowrap; }
  .empty { color: var(--text-muted); text-align: center; padding: 30px 0; }

  .pager { display: flex; align-items: center; gap: 10px; margin-top: 12px; color: var(--text-muted); font-size: 13px; }
  .pager button { background: var(--surface-1); color: var(--text-primary); border: 1px solid var(--border); border-radius: 8px; padding: 6px 12px; cursor: pointer; font: inherit; font-size: 13px; }
  .pager button:disabled { opacity: 0.4; cursor: default; }

  #tooltip {
    position: fixed; pointer-events: none; z-index: 30; display: none;
    background: var(--surface-1); border: 1px solid var(--border); border-radius: 8px;
    padding: 8px 10px; font-size: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.35);
  }
  #tooltip .t { color: var(--text-muted); margin-bottom: 4px; }
  #tooltip .row { display: flex; align-items: center; gap: 6px; }
  #tooltip .k { display: inline-block; width: 10px; height: 3px; border-radius: 2px; }
  #tooltip .v { font-weight: 600; }
  #tooltip .n { color: var(--text-secondary); }

  #detail {
    position: fixed; top: 0; right: 0; bottom: 0; width: min(560px, 100vw);
    background: var(--surface-1); border-left: 1px solid var(--border);
    transform: translateX(100%); transition: transform 0.18s ease; z-index: 20;
    overflow-y: auto; padding: 20px;
  }
  #detail.open { transform: translateX(0); }
  #detail .close { float: right; background: none; border: none; color: var(--text-muted); font-size: 20px; cursor: pointer; }
  #detail h2 { margin: 0 0 12px; font-size: 15px; }
  #detail dl { display: grid; grid-template-columns: 110px 1fr; gap: 4px 12px; font-size: 13px; margin: 0 0 16px; }
  #detail dt { color: var(--text-muted); }
  #detail dd { margin: 0; word-break: break-all; }
  #detail details { border: 1px solid var(--grid); border-radius: 8px; margin-bottom: 8px; }
  #detail summary { cursor: pointer; padding: 8px 12px; font-size: 13px; color: var(--text-secondary); }
  #detail pre {
    margin: 0; padding: 10px 12px; overflow-x: auto; font-size: 12px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    border-top: 1px solid var(--grid); white-space: pre-wrap; word-break: break-word;
  }
  #overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); z-index: 10; display: none; }
  #overlay.open { display: block; }

  #login {
    min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px;
    background: radial-gradient(640px circle at 50% 0%, var(--series-ok-soft), transparent 60%), var(--page);
  }
  #login[hidden], #dashboard[hidden] { display: none; }
  #login .box {
    width: 100%; max-width: 368px; background: var(--surface-1); border: 1px solid var(--border);
    border-radius: 16px; padding: 32px 28px;
    box-shadow: 0 24px 60px -12px rgba(0,0,0,0.35), 0 1px 0 rgba(255,255,255,0.03) inset;
  }
  #login .brand { display: flex; align-items: center; gap: 10px; margin-bottom: 18px; }
  #login .brand .mark {
    width: 32px; height: 32px; border-radius: 10px; flex-shrink: 0;
    background: var(--series-ok); box-shadow: 0 6px 16px -4px var(--series-ok-soft);
    display: flex; align-items: center; justify-content: center;
  }
  #login .brand .mark svg { width: 16px; height: 16px; }
  #login h1 { font-size: 18px; font-weight: 600; letter-spacing: -0.01em; margin: 0; }
  #login p.hint { color: var(--text-muted); font-size: 13px; line-height: 1.5; margin: 0 0 22px; }

  #login .tabs {
    display: flex; gap: 2px; margin-bottom: 20px; background: var(--page);
    border: 1px solid var(--border); border-radius: 10px; padding: 3px;
  }
  #login .tabs button {
    flex: 1; background: transparent; color: var(--text-muted); border: none; border-radius: 8px;
    padding: 7px 0; font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  }
  #login .tabs button.active { background: var(--surface-1); color: var(--text-primary); box-shadow: 0 1px 4px rgba(0,0,0,0.25); }
  #login .tabs button:not(.active):hover { color: var(--text-secondary); }

  #login label { display: block; font-size: 12px; font-weight: 500; color: var(--text-secondary); margin: 14px 0 6px; }
  #login label:first-of-type { margin-top: 0; }
  #login input {
    width: 100%; background: var(--page); color: var(--text-primary);
    border: 1px solid var(--border); border-radius: 9px; padding: 10px 12px;
    font: inherit; font-size: 13.5px; transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }
  #login input::placeholder { color: var(--text-muted); }
  #login input:focus { outline: none; border-color: var(--series-ok); box-shadow: 0 0 0 3px var(--series-ok-soft); }

  #login button[type="submit"] {
    width: 100%; margin-top: 22px; background: var(--series-ok); color: #fff; border: none;
    border-radius: 9px; padding: 11px 0; font: inherit; font-size: 13.5px; font-weight: 600; cursor: pointer;
    transition: filter 0.15s ease, transform 0.05s ease;
  }
  #login button[type="submit"]:hover { filter: brightness(1.08); }
  #login button[type="submit"]:active { transform: translateY(1px); }

  #login .error {
    color: var(--status-critical); background: var(--status-critical-soft);
    font-size: 12px; font-weight: 500; border-radius: 8px; margin-top: 0; max-height: 0;
    overflow: hidden; transition: max-height 0.15s ease, margin-top 0.15s ease;
  }
  #login .error:not(:empty) { max-height: 40px; margin-top: 14px; padding: 8px 10px; }

  #logout { background: none; border: 1px solid var(--border); border-radius: 6px; color: var(--text-muted); font-size: 11px; padding: 3px 8px; cursor: pointer; margin-left: 6px; }
</style>
</head>
<body>
<div id="login" hidden>
  <div class="box">
    <div class="brand">
      <span class="mark">
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M6 10V8a6 6 0 1 1 12 0v2M5 10h14a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9a1 1 0 0 1 1-1Z" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
      <h1>${title}</h1>
    </div>
    <p class="hint">Sign in to view captured requests, errors and queries.</p>
    <div class="tabs">
      <button type="button" id="tab-pw" class="active">Username &amp; password</button>
      <button type="button" id="tab-key">Access key</button>
    </div>
    <form id="login-form">
      <div id="fields-pw">
        <label for="f-username">Username</label>
        <input id="f-username" name="username" autocomplete="username" placeholder="Username" />
        <label for="f-password">Password</label>
        <input id="f-password" name="password" type="password" autocomplete="current-password" placeholder="Password" />
      </div>
      <div id="fields-key" hidden>
        <label for="f-key">Access key</label>
        <input id="f-key" name="key" type="password" autocomplete="off" placeholder="Enter your access key" />
      </div>
      <button type="submit">Sign in</button>
      <div class="error" id="login-error"></div>
    </form>
  </div>
</div>

<div class="wrap" id="dashboard" hidden>
  <header>
    <h1>Observability</h1>
    <span class="sub" id="scope"></span>
    <span class="spacer"></span>
    <span class="sub" id="who"></span>
    <span class="sub" id="updated"></span>
  </header>

  <div class="filters">
    <select id="range">
      <option value="15">Last 15 min</option>
      <option value="60" selected>Last hour</option>
      <option value="360">Last 6 hours</option>
      <option value="1440">Last 24 hours</option>
      <option value="10080">Last 7 days</option>
      <option value="">All time</option>
    </select>
    <select id="app"><option value="">All apps</option></select>
    <select id="type">
      <option value="">All types</option>
      <option value="request">Requests</option>
      <option value="error">Errors</option>
      <option value="query">Queries</option>
      <option value="job">Jobs</option>
      <option value="schedule">Schedules</option>
      <option value="log">Logs</option>
    </select>
    <select id="method">
      <option value="">Any method</option>
      <option>GET</option><option>POST</option><option>PUT</option>
      <option>PATCH</option><option>DELETE</option>
    </select>
    <select id="statusClass">
      <option value="">Any status</option>
      <option value="2">2xx</option><option value="3">3xx</option>
      <option value="4">4xx</option><option value="5">5xx</option>
    </select>
    <input type="search" id="search" placeholder="Search url, name, message…" />
    <button id="live" type="button">Live</button>
  </div>

  <div class="tiles">
    <div class="tile"><div class="label">Requests</div><div class="value" id="t-req">–</div></div>
    <div class="tile"><div class="label">Requests / min</div><div class="value" id="t-rpm">–</div></div>
    <div class="tile"><div class="label">Error rate</div><div class="value" id="t-err">–</div></div>
    <div class="tile"><div class="label">p95 latency</div><div class="value" id="t-p95">–</div></div>
  </div>

  <div class="card">
    <h2>Traffic over time</h2>
    <div class="legend">
      <span><span class="key" style="background: var(--series-ok)"></span>OK</span>
      <span><span class="key" style="background: var(--status-critical)"></span>Errors</span>
    </div>
    <svg id="chart" preserveAspectRatio="none"></svg>
  </div>

  <div class="card">
    <table>
      <thead>
        <tr><th>Time</th><th>App</th><th>Type</th><th>Event</th><th style="text-align:right">Status</th><th style="text-align:right">Duration</th></tr>
      </thead>
      <tbody id="rows"></tbody>
    </table>
    <div class="empty" id="empty" hidden>No events match these filters.</div>
    <div class="pager">
      <button id="prev" type="button">Prev</button>
      <button id="next" type="button">Next</button>
      <span id="count"></span>
    </div>
  </div>
</div>

<div id="tooltip"></div>
<div id="overlay"></div>
<aside id="detail" aria-label="Event details"></aside>

<script>
window.__OBS_CONFIG__ = ${config};
(function () {
  'use strict';
  var base = window.__OBS_CONFIG__.basePath;
  var state = { page: 1, pageSize: 25, live: false };
  var liveTimer = null;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- auth (stateless — token lives in localStorage, never a cookie) ---------- */
  var TOKEN_KEY = 'obs_token_' + base;
  function getToken() { try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } }
  function setToken(t) { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch (e) {} }

  function filterValues() {
    var minutes = $('range').value;
    return {
      from: minutes ? new Date(Date.now() - Number(minutes) * 60000).toISOString() : '',
      appName: $('app').value,
      type: $('type').value,
      method: $('method').value,
      statusClass: $('statusClass').value,
      search: $('search').value.trim()
    };
  }

  function qs(params) {
    var out = [];
    for (var k in params) if (params[k]) out.push(k + '=' + encodeURIComponent(params[k]));
    return out.join('&');
  }

  function getJSON(path) {
    var headers = { Accept: 'application/json' };
    var token = getToken();
    if (token) headers.Authorization = 'Bearer ' + token;
    return fetch(base + path, { headers: headers }).then(function (r) {
      if (r.status === 401) { showLogin(); throw new Error('unauthorized'); }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  /* ---------- formatting ---------- */
  function relTime(iso) {
    if (!iso) return '–';
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 5) return 'just now';
    if (s < 60) return Math.floor(s) + 's ago';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    return Math.floor(s / 86400) + 'd ago';
  }
  function compact(n) {
    if (n == null) return '–';
    if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
    return String(Math.round(n * 10) / 10);
  }
  function ms(n) { return n == null ? '–' : (n >= 1000 ? (n / 1000).toFixed(2) + ' s' : Math.round(n) + ' ms'); }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  /* ---------- stats + chart ---------- */
  function renderStats(stats) {
    $('t-req').textContent = compact(stats.requestCount);
    $('t-rpm').textContent = compact(stats.requestsPerMinute);
    $('t-err').textContent = (stats.errorRate * 100).toFixed(1) + '%';
    $('t-err').classList.toggle('bad', stats.errorRate >= 0.05);
    $('t-p95').textContent = ms(stats.p95);
    renderChart(stats.buckets || []);
  }

  function renderChart(buckets) {
    var svg = $('chart');
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var W = svg.clientWidth || 900, H = 140, PAD_B = 18, PAD_T = 6;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    if (!buckets.length) return;

    var max = 1;
    buckets.forEach(function (b) { max = Math.max(max, b.ok + b.error); });
    var slot = W / buckets.length;
    var barW = Math.min(24, Math.max(3, slot - 4));
    var plotH = H - PAD_B - PAD_T;
    var NS = 'http://www.w3.org/2000/svg';

    // baseline
    var baseline = document.createElementNS(NS, 'line');
    baseline.setAttribute('x1', '0'); baseline.setAttribute('x2', String(W));
    baseline.setAttribute('y1', String(H - PAD_B)); baseline.setAttribute('y2', String(H - PAD_B));
    baseline.setAttribute('stroke', 'var(--baseline)'); baseline.setAttribute('stroke-width', '1');
    svg.appendChild(baseline);

    var okColor = getComputedStyle(document.documentElement).getPropertyValue('--series-ok').trim();
    var errColor = getComputedStyle(document.documentElement).getPropertyValue('--status-critical').trim();

    buckets.forEach(function (b, i) {
      var x = i * slot + (slot - barW) / 2;
      var total = b.ok + b.error;
      var y = H - PAD_B;

      // error segment sits on the baseline, ok stacks above with a 2px surface gap
      if (b.error > 0) {
        var eh = Math.max(2, (b.error / max) * plotH);
        y -= eh;
        svg.appendChild(rect(x, y, barW, eh, errColor, b.ok === 0));
      }
      if (b.ok > 0) {
        if (b.error > 0) y -= 2;
        var oh = Math.max(2, (b.ok / max) * plotH);
        y -= oh;
        svg.appendChild(rect(x, y, barW, oh, okColor, true));
      }

      // transparent hit target covering the whole slot
      var hit = document.createElementNS(NS, 'rect');
      hit.setAttribute('x', String(i * slot)); hit.setAttribute('y', '0');
      hit.setAttribute('width', String(slot)); hit.setAttribute('height', String(H - PAD_B));
      hit.setAttribute('fill', 'transparent');
      hit.addEventListener('pointermove', function (e) { showTooltip(e, b, total); });
      hit.addEventListener('pointerleave', hideTooltip);
      svg.appendChild(hit);
    });

    function rect(x, y, w, h, fill, roundedTop) {
      var r = document.createElementNS(NS, 'path');
      var rad = roundedTop ? Math.min(4, w / 2, h) : 0;
      r.setAttribute('d',
        'M' + x + ' ' + (y + h) +
        ' V' + (y + rad) +
        (rad ? ' Q' + x + ' ' + y + ' ' + (x + rad) + ' ' + y + ' H' + (x + w - rad) + ' Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + rad) : ' H' + (x + w)) +
        ' V' + (y + h) + ' Z');
      r.setAttribute('fill', fill);
      return r;
    }
  }

  function showTooltip(e, bucket, total) {
    var tip = $('tooltip');
    while (tip.firstChild) tip.removeChild(tip.firstChild);
    tip.appendChild(el('div', 't', new Date(bucket.t).toLocaleString()));
    [['OK', bucket.ok, 'var(--series-ok)'], ['Errors', bucket.error, 'var(--status-critical)']].forEach(function (r) {
      var row = el('div', 'row');
      var key = el('span', 'k'); key.style.background = r[2];
      row.appendChild(key);
      row.appendChild(el('span', 'v', String(r[1])));
      row.appendChild(el('span', 'n', r[0]));
      tip.appendChild(row);
    });
    tip.style.display = 'block';
    var x = Math.min(e.clientX + 12, window.innerWidth - tip.offsetWidth - 8);
    tip.style.left = x + 'px';
    tip.style.top = (e.clientY - tip.offsetHeight - 10) + 'px';
  }
  function hideTooltip() { $('tooltip').style.display = 'none'; }

  /* ---------- table ---------- */
  function statusBadge(log) {
    if (log.type === 'request' && log.statusCode != null) {
      var cls = Math.floor(log.statusCode / 100);
      return el('span', 'badge s' + cls, String(log.statusCode));
    }
    if (log.status === 'error') return el('span', 'badge err', 'failed');
    return el('span', 'badge', log.status || 'ok');
  }

  function renderRows(result) {
    var tbody = $('rows');
    while (tbody.firstChild) tbody.removeChild(tbody.firstChild);
    $('empty').hidden = result.data.length > 0;

    result.data.forEach(function (log) {
      var tr = document.createElement('tr');
      var timeCell = el('td', 'time', relTime(log.timestamp));
      timeCell.title = log.timestamp ? new Date(log.timestamp).toLocaleString() : '';
      tr.appendChild(timeCell);
      tr.appendChild(el('td', null, log.appName || '–'));

      var typeCell = el('td');
      typeCell.appendChild(el('span', 'badge', log.type || '–'));
      tr.appendChild(typeCell);

      var eventCell = el('td', 'url');
      if (log.method) {
        eventCell.appendChild(el('span', 'badge method', log.method));
        eventCell.appendChild(document.createTextNode(' '));
      }
      var label = log.url || log.name || log.message || '–';
      eventCell.appendChild(document.createTextNode(label));
      eventCell.title = label;
      tr.appendChild(eventCell);

      var st = el('td', 'num'); st.appendChild(statusBadge(log)); tr.appendChild(st);
      tr.appendChild(el('td', 'num', log.duration != null ? ms(log.duration) : '–'));

      if (log.id != null) tr.addEventListener('click', function () { openDetail(log.id); });
      tbody.appendChild(tr);
    });

    var totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
    $('prev').disabled = result.page <= 1;
    $('next').disabled = result.page >= totalPages;
    $('count').textContent = result.total + ' events · page ' + result.page + ' of ' + totalPages;

    // keep the app filter options in sync with what's been seen
    var appSel = $('app'), seen = {};
    for (var i = 0; i < appSel.options.length; i++) seen[appSel.options[i].value] = true;
    result.data.forEach(function (log) {
      if (log.appName && !seen[log.appName]) {
        seen[log.appName] = true;
        var opt = document.createElement('option');
        opt.value = log.appName; opt.textContent = log.appName;
        appSel.appendChild(opt);
      }
    });
  }

  /* ---------- detail panel ---------- */
  function jsonSection(title, value, open) {
    var d = document.createElement('details');
    if (open) d.open = true;
    d.appendChild(el('summary', null, title));
    var pre = document.createElement('pre');
    pre.textContent = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
    d.appendChild(pre);
    return d;
  }

  function openDetail(id) {
    getJSON('/api/logs/' + encodeURIComponent(id)).then(function (log) {
      if (!log) return;
      var panel = $('detail');
      while (panel.firstChild) panel.removeChild(panel.firstChild);

      var close = el('button', 'close', '×');
      close.addEventListener('click', closeDetail);
      panel.appendChild(close);
      panel.appendChild(el('h2', null, (log.method ? log.method + ' ' : '') + (log.url || log.name || log.type || 'Event')));

      var dl = document.createElement('dl');
      [['Type', log.type], ['App', log.appName], ['Status', log.statusCode != null ? String(log.statusCode) : log.status],
       ['Duration', log.duration != null ? ms(log.duration) : null], ['Trace', log.traceId],
       ['Time', log.timestamp ? new Date(log.timestamp).toLocaleString() : null], ['Message', log.message]
      ].forEach(function (pair) {
        if (pair[1] == null || pair[1] === '') return;
        dl.appendChild(el('dt', null, pair[0]));
        dl.appendChild(el('dd', null, String(pair[1])));
      });
      panel.appendChild(dl);

      if (log.stack) panel.appendChild(jsonSection('Stack trace', log.stack, true));
      if (log.request) panel.appendChild(jsonSection('Request', log.request, !log.stack));
      if (log.response) panel.appendChild(jsonSection('Response', log.response, false));
      if (log.attributes) panel.appendChild(jsonSection('Attributes', log.attributes, false));

      $('overlay').classList.add('open');
      panel.classList.add('open');
    }).catch(function () {});
  }
  function closeDetail() {
    $('detail').classList.remove('open');
    $('overlay').classList.remove('open');
  }
  $('overlay').addEventListener('click', closeDetail);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDetail(); });

  /* ---------- refresh loop ---------- */
  function refresh() {
    var f = filterValues();
    var logParams = qs({ page: state.page, pageSize: state.pageSize, from: f.from, appName: f.appName, type: f.type, method: f.method, statusClass: f.statusClass, search: f.search });
    var statParams = qs({ from: f.from, appName: f.appName });
    Promise.all([
      getJSON('/api/logs?' + logParams),
      getJSON('/api/stats?' + statParams)
    ]).then(function (res) {
      renderRows(res[0]);
      renderStats(res[1]);
      $('updated').textContent = 'updated ' + new Date().toLocaleTimeString();
      $('scope').textContent = f.appName || 'all apps';
    }).catch(function (err) {
      $('updated').textContent = 'failed to load: ' + err.message;
    });
  }

  ['range', 'app', 'type', 'method', 'statusClass'].forEach(function (id) {
    $(id).addEventListener('change', function () { state.page = 1; refresh(); });
  });
  var searchTimer;
  $('search').addEventListener('input', function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () { state.page = 1; refresh(); }, 300);
  });
  $('prev').addEventListener('click', function () { state.page = Math.max(1, state.page - 1); refresh(); });
  $('next').addEventListener('click', function () { state.page += 1; refresh(); });
  $('live').addEventListener('click', function () {
    state.live = !state.live;
    $('live').classList.toggle('on', state.live);
    if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
    if (state.live) liveTimer = setInterval(refresh, 5000);
  });
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(refresh, 250);
  });

  /* ---------- login screen ---------- */
  function showLogin(message) {
    if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
    $('dashboard').hidden = true;
    $('login').hidden = false;
    $('login-error').textContent = message || '';
    $('f-username').focus();
  }

  function renderWho(me) {
    var who = $('who');
    while (who.firstChild) who.removeChild(who.firstChild);
    who.appendChild(document.createTextNode(me.username ? me.username + ' · ' + me.role : me.role));
    if (me.authConfigured !== false) {
      var out = el('button', null, 'Sign out');
      out.id = 'logout';
      out.type = 'button';
      out.addEventListener('click', function () { setToken(null); showLogin(); });
      who.appendChild(out);
    }
  }

  function showApp(me) {
    $('login').hidden = true;
    $('dashboard').hidden = false;
    renderWho(me);
    refresh();
  }

  var tabPw = $('tab-pw'), tabKey = $('tab-key'), fieldsPw = $('fields-pw'), fieldsKey = $('fields-key');
  tabPw.addEventListener('click', function () {
    tabPw.classList.add('active'); tabKey.classList.remove('active');
    fieldsPw.hidden = false; fieldsKey.hidden = true;
  });
  tabKey.addEventListener('click', function () {
    tabKey.classList.add('active'); tabPw.classList.remove('active');
    fieldsKey.hidden = false; fieldsPw.hidden = true;
  });

  $('login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    $('login-error').textContent = '';
    var body = fieldsKey.hidden
      ? { username: $('f-username').value, password: $('f-password').value }
      : { key: $('f-key').value };
    fetch(base + '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().then(function (data) { return { ok: r.ok, data: data }; });
    }).then(function (res) {
      if (!res.ok) { $('login-error').textContent = res.data.error || 'sign in failed'; return; }
      setToken(res.data.token);
      showApp(res.data);
    }).catch(function () {
      $('login-error').textContent = 'sign in failed';
    });
  });

  /* ---------- bootstrap ---------- */
  (function checkAuth() {
    var headers = { Accept: 'application/json' };
    var token = getToken();
    if (token) headers.Authorization = 'Bearer ' + token;
    fetch(base + '/api/me', { headers: headers }).then(function (r) {
      if (r.status === 401) { setToken(null); showLogin(); return null; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (me) {
      if (me) showApp(me);
    }).catch(function () {
      showLogin('could not reach the dashboard API');
    });
  })();
})();
</script>
</body>
</html>`;
}
