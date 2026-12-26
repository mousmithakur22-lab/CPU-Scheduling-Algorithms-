/* Pure vanilla JavaScript client for the Python Flask CPU Scheduling Simulator.
 * All scheduling logic, Queue, Min-Heap Priority Queue, PCB Linked List,
 * comparison calculations, and CSV exports run server-side in Python.
 */

const state = {
  tab: "simulator",
  presets: [],
  algorithms: {},
  colors: [],
  processes: [],
  algorithm: "FCFS",
  preemptive: false,
  quantum: 2,
  activePresetId: "balanced",
  simulation: null,
  compareEntries: [],
  currentTick: 0,
  speed: 1,
  isPlaying: false,
  playTimer: null,
  showAllOverlay: true,
  sortKey: "name",
  sortAsc: true,
  hoveredSeg: null,
};

const ALGO_ORDER = ["FCFS", "SJF", "RR", "PRIORITY"];
const SPEED_OPTIONS = [0.5, 1, 2, 4];

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function activeLabel() {
  const meta = state.algorithms[state.algorithm];
  if (!meta) return state.algorithm;
  if (state.preemptive && meta.preemptiveLabel) return meta.preemptiveLabel;
  if (state.algorithm === "RR") return `Round Robin (q=${state.quantum})`;
  return meta.fullName;
}

function currentSnapshot() {
  const snaps = state.simulation?.snapshots || [];
  if (!snaps.length) return null;
  const idx = Math.min(state.currentTick, snaps.length - 1);
  return snaps[idx];
}

function stopPlayback() {
  state.isPlaying = false;
  if (state.playTimer) {
    clearInterval(state.playTimer);
    state.playTimer = null;
  }
  updatePlayButtons();
}

function startPlayback() {
  const total = state.simulation?.metrics?.totalTime || 0;
  if (total === 0) return;
  if (state.currentTick >= total) {
    state.currentTick = 0;
  }
  state.isPlaying = true;
  if (state.playTimer) clearInterval(state.playTimer);
  const ms = Math.max(120, Math.round(650 / state.speed));
  state.playTimer = setInterval(() => {
    const t = state.simulation?.metrics?.totalTime || 0;
    if (state.currentTick >= t) {
      stopPlayback();
      renderTickViews();
      return;
    }
    state.currentTick += 1;
    renderTickViews();
  }, ms);
  updatePlayButtons();
}

function togglePlay() {
  if (state.isPlaying) {
    stopPlayback();
  } else {
    startPlayback();
  }
}

function updatePlayButtons() {
  const total = state.simulation?.metrics?.totalTime || 0;
  const finished = total > 0 && state.currentTick >= total;
  const label = state.isPlaying ? "Pause" : finished ? "Replay" : state.currentTick > 0 ? "Resume" : "Start";
  const headerBtn = document.getElementById("header-play-btn");
  const playBtn = document.getElementById("play-btn");
  const dsPlayBtn = document.getElementById("ds-play-btn");
  if (headerBtn) headerBtn.textContent = state.isPlaying && state.tab === "simulator" ? "Pause" : finished && state.tab === "simulator" ? "Replay" : "Run";
  if (playBtn) playBtn.textContent = label;
  if (dsPlayBtn) dsPlayBtn.textContent = state.isPlaying ? "Pause" : finished ? "Replay" : "Play";
}

async function fetchSimulation(jumpToEnd = true) {
  stopPlayback();
  const res = await fetch("/api/simulate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      processes: state.processes,
      algorithm: state.algorithm,
      preemptive: state.preemptive,
      quantum: state.quantum,
    }),
  });
  state.simulation = await res.json();
  const total = state.simulation.metrics.totalTime;
  state.currentTick = jumpToEnd ? total : Math.min(state.currentTick, total);
  renderAll();
  if (state.tab === "compare") {
    await fetchCompare();
  }
}

async function fetchCompare() {
  const res = await fetch("/api/compare", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      processes: state.processes,
      quantum: state.quantum,
    }),
  });
  const data = await res.json();
  state.compareEntries = data.entries || [];
  renderCompare();
}

async function downloadCsv() {
  const res = await fetch("/api/export-csv", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      processes: state.processes,
      algorithm: state.algorithm,
      preemptive: state.preemptive,
      quantum: state.quantum,
    }),
  });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cpu-schedule-${state.algorithm.toLowerCase()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function renderAlgoTabs(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = ALGO_ORDER.map((algo) => {
    const label = state.algorithms[algo]?.shortLabel || algo;
    return `<button type="button" class="algo-tab ${state.algorithm === algo ? "active" : ""}" data-algo="${algo}">${esc(label)}</button>`;
  }).join("");
  el.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.algo;
      state.algorithm = next;
      if (!state.algorithms[next]?.supportsPreemption) {
        state.preemptive = false;
      }
      fetchSimulation(true);
    });
  });
}

function renderAlgoOptions() {
  const el = document.getElementById("algo-options");
  const meta = state.algorithms[state.algorithm];
  if (!el || !meta) return;
  let html = "";
  if (meta.supportsPreemption) {
    html += `<label class="checkbox-label"><input type="checkbox" id="preemptive-toggle" ${state.preemptive ? "checked" : ""} /> <span>Preemptive${state.algorithm === "SJF" ? " (SRTF)" : ""}</span></label>`;
  }
  if (meta.supportsQuantum) {
    html += `<label class="field-label"><span>Time Quantum</span><input type="number" class="num-input" id="quantum-input" min="1" max="12" value="${state.quantum}" /></label>`;
  }
  if (state.algorithm === "PRIORITY") {
    html += `<span style="color:#64748b;font-size:12px;">1 = highest priority</span>`;
  }
  el.innerHTML = html;

  const toggle = document.getElementById("preemptive-toggle");
  if (toggle) {
    toggle.addEventListener("change", (e) => {
      state.preemptive = e.target.checked;
      fetchSimulation(true);
    });
  }
  const qInput = document.getElementById("quantum-input");
  if (qInput) {
    qInput.addEventListener("change", (e) => {
      const v = parseInt(e.target.value, 10);
      state.quantum = Number.isNaN(v) ? 2 : Math.max(1, Math.min(12, v));
      document.getElementById("compare-quantum-input").value = state.quantum;
      fetchSimulation(true);
    });
  }
}

function renderPresets() {
  const el = document.getElementById("preset-list");
  if (!el) return;
  el.innerHTML =
    `<span style="color:#64748b;font-weight:500;">Workloads:</span>` +
    state.presets
      .map(
        (p) =>
          `<button type="button" class="preset-btn ${state.activePresetId === p.id ? "active" : ""}" data-preset="${esc(p.id)}">${esc(p.label)}</button>`
      )
      .join("");
  el.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = state.presets.find((p) => p.id === btn.dataset.preset);
      if (!preset) return;
      state.activePresetId = preset.id;
      state.processes = preset.processes.map((x) => ({ ...x }));
      if (preset.recommendedAlgorithm) state.algorithm = preset.recommendedAlgorithm;
      if (preset.recommendedQuantum) state.quantum = preset.recommendedQuantum;
      document.getElementById("compare-quantum-input").value = state.quantum;
      fetchSimulation(true);
    });
  });
}

function renderSpeedButtons() {
  const el = document.getElementById("speed-group");
  if (!el) return;
  el.innerHTML = SPEED_OPTIONS.map(
    (s) =>
      `<button type="button" class="speed-btn ${state.speed === s ? "active" : ""}" data-speed="${s}">${s}x</button>`
  ).join("");
  el.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.speed = parseFloat(btn.dataset.speed);
      renderSpeedButtons();
      if (state.isPlaying) startPlayback();
    });
  });
}

function renderProcessList() {
  const el = document.getElementById("process-list");
  if (!el) return;
  const snap = currentSnapshot();
  const maxBurst = Math.max(1, ...state.processes.map((p) => p.burstTime));
  const isPriority = state.algorithm === "PRIORITY";

  el.innerHTML = state.processes
    .map((p) => {
      const executed = snap?.executedById?.[p.id] ?? 0;
      const pState = snap?.stateById?.[p.id] ?? "Waiting";
      const fillRatio = Math.min(1, executed / Math.max(1, p.burstTime));
      const spanPct = Math.max(24, (p.burstTime / maxBurst) * 100);
      return `
        <div class="process-row ${pState === "Running" ? "running" : ""}">
          <div class="proc-inputs">
            <div class="pid-badge">
              <span class="swatch" style="background:${esc(p.color)}"></span>
              <span>${esc(p.name)}</span>
            </div>
            <label class="field-label"><span>Arrival</span>
              <input class="num-input" type="number" min="0" max="40" value="${p.arrivalTime}" data-id="${esc(p.id)}" data-field="arrivalTime" />
            </label>
            <label class="field-label"><span>Burst</span>
              <input class="num-input" type="number" min="1" max="25" value="${p.burstTime}" data-id="${esc(p.id)}" data-field="burstTime" />
            </label>
            <label class="field-label"><span>Priority</span>
              <input class="num-input ${isPriority ? "highlight" : ""}" type="number" min="1" max="10" value="${p.priority}" data-id="${esc(p.id)}" data-field="priority" />
            </label>
          </div>
          <div class="proc-progress-wrap">
            <div class="proc-track-outer">
              <div class="proc-track" style="width:${spanPct}%">
                <div class="proc-fill" style="width:100%;transform:scaleX(${fillRatio});background:${esc(p.color)}"></div>
              </div>
            </div>
            <div class="proc-meta">
              <span class="mono">${executed}/${p.burstTime}</span>
              <span class="state-${esc(pState)}" style="width:54px;text-align:right;">${esc(pState)}</span>
              <button type="button" class="delete-btn" data-delete="${esc(p.id)}" ${state.processes.length <= 1 ? "disabled" : ""} title="Remove ${esc(p.name)}">&times;</button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  el.querySelectorAll("input[data-field]").forEach((inp) => {
    inp.addEventListener("change", (e) => {
      const id = e.target.dataset.id;
      const field = e.target.dataset.field;
      const raw = parseInt(e.target.value, 10);
      const min = field === "arrivalTime" ? 0 : 1;
      const max = field === "arrivalTime" ? 40 : field === "burstTime" ? 25 : 10;
      const val = Number.isNaN(raw) ? min : Math.max(min, Math.min(max, raw));
      state.activePresetId = null;
      state.processes = state.processes.map((proc) =>
        proc.id === id ? { ...proc, [field]: val } : proc
      );
      fetchSimulation(true);
    });
  });

  el.querySelectorAll("button[data-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.processes.length <= 1) return;
      state.activePresetId = null;
      state.processes = state.processes.filter((p) => p.id !== btn.dataset.delete);
      fetchSimulation(true);
    });
  });
}

function renderGantt(containerId) {
  const el = document.getElementById(containerId);
  if (!el || !state.simulation) return;
  const { segments, metrics } = state.simulation;
  const total = metrics.totalTime;
  if (!total || !segments.length) {
    el.innerHTML = `<p class="subtitle">Add at least one process to view the Gantt chart.</p>`;
    return;
  }

  const pct = (state.currentTick / total) * 100;
  const step = total <= 18 ? 1 : total <= 36 ? 2 : total <= 60 ? 5 : 10;
  const ticks = [];
  for (let t = 0; t <= total; t += step) ticks.push(t);
  if (ticks[ticks.length - 1] !== total) ticks.push(total);

  const infoText = state.hoveredSeg
    ? `${state.hoveredSeg.name}: t=${state.hoveredSeg.start} to ${state.hoveredSeg.end} (${state.hoveredSeg.end - state.hoveredSeg.start}u)${state.hoveredSeg.reason ? " · " + state.hoveredSeg.reason : ""}`
    : `Playhead: t=${state.currentTick} of ${total}`;

  el.innerHTML = `
    <div class="gantt-head">
      <div>
        <h2>Gantt Chart Timeline</h2>
        <p>Click anywhere on the timeline to jump to that unit of time.</p>
      </div>
      <div class="btn-group" style="font-size:12px;">
        <span class="mono" style="color:#475569;">${esc(infoText)}</span>
        <button type="button" class="link-btn" data-toggle-overlay>${state.showAllOverlay ? "Reveal progressively" : "Preview full schedule"}</button>
      </div>
    </div>
    <div class="gantt-track-wrap">
      <div class="gantt-track" data-scrubber>
        ${segments
          .map((seg, i) => {
            const w = ((seg.end - seg.start) / total) * 100;
            const future = seg.start >= state.currentTick;
            const opacity = !state.showAllOverlay && future ? 0 : state.showAllOverlay && future ? 0.28 : 1;
            const idle = seg.pid === null;
            return `<div class="gantt-seg ${idle ? "idle" : ""}" data-seg-idx="${i}" style="width:${w}%;${idle ? "" : `background:${esc(seg.color)};`}opacity:${opacity};">${w >= 4.5 ? esc(seg.name) : ""}</div>`;
          })
          .join("")}
        ${!state.showAllOverlay && state.currentTick < total ? `<div style="position:absolute;top:0;bottom:0;right:0;left:${pct}%;background:#f1f5f9;pointer-events:none;"></div>` : ""}
      </div>
      <div class="playhead" style="left:${pct}%">
        <div class="playhead-line"></div>
        <div class="playhead-diamond"></div>
      </div>
    </div>
    <div class="gantt-axis">
      ${ticks
        .map((t) => {
          const left = (t / total) * 100;
          const transform = t === 0 ? "translateX(0)" : t === total ? "translateX(-100%)" : "translateX(-50%)";
          return `<button type="button" class="axis-tick" data-tick="${t}" style="left:${left}%;transform:${transform}">${t}</button>`;
        })
        .join("")}
    </div>
    <div class="gantt-legend">
      ${segments
        .slice(0, 12)
        .map(
          (seg) =>
            `<button type="button" class="legend-item" data-tick="${seg.start}"><span class="swatch" style="${seg.pid ? `background:${esc(seg.color)}` : "background:#cbd5e1"}"></span><strong>${esc(seg.name)}</strong><span style="color:#94a3b8">[${seg.start}–${seg.end}]</span></button>`
        )
        .join("")}
    </div>
  `;

  el.querySelector("[data-toggle-overlay]")?.addEventListener("click", () => {
    state.showAllOverlay = !state.showAllOverlay;
    renderGantt("gantt-simulator");
    renderGantt("gantt-structures");
  });

  el.querySelector("[data-scrubber]")?.addEventListener("click", (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    stopPlayback();
    state.currentTick = Math.round(ratio * total);
    renderTickViews();
  });

  el.querySelectorAll("[data-tick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      stopPlayback();
      state.currentTick = parseInt(btn.dataset.tick, 10);
      renderTickViews();
    });
  });

  el.querySelectorAll("[data-seg-idx]").forEach((segEl) => {
    segEl.addEventListener("mouseenter", () => {
      state.hoveredSeg = segments[parseInt(segEl.dataset.segIdx, 10)];
      const info = el.querySelector(".gantt-head .mono");
      if (info && state.hoveredSeg) {
        info.textContent = `${state.hoveredSeg.name}: t=${state.hoveredSeg.start} to ${state.hoveredSeg.end} (${state.hoveredSeg.end - state.hoveredSeg.start}u)${state.hoveredSeg.reason ? " · " + state.hoveredSeg.reason : ""}`;
      }
    });
    segEl.addEventListener("mouseleave", () => {
      state.hoveredSeg = null;
      const info = el.querySelector(".gantt-head .mono");
      if (info) info.textContent = `Playhead: t=${state.currentTick} of ${total}`;
    });
  });
}

function buildHeapSvg(items) {
  if (!items.length) return `<p class="mono" style="text-align:center;font-size:12px;color:#94a3b8;">Heap is empty</p>`;
  const visible = items.slice(0, 15);
  const width = 440;
  const levelH = 58;
  const maxDepth = Math.floor(Math.log2(visible.length));
  const height = (maxDepth + 1) * levelH + 16;
  const coords = visible.map((_, i) => {
    const depth = Math.floor(Math.log2(i + 1));
    const count = Math.pow(2, depth);
    const pos = i - (count - 1);
    return { x: ((pos + 0.5) / count) * width, y: depth * levelH + 28 };
  });
  const edges = visible
    .map((_, i) => {
      if (i === 0) return "";
      const p = coords[Math.floor((i - 1) / 2)];
      const c = coords[i];
      return `<line x1="${p.x}" y1="${p.y}" x2="${c.x}" y2="${c.y}" stroke="#cbd5e1" stroke-width="1.5" />`;
    })
    .join("");
  const nodes = visible
    .map((item, i) => {
      const { x, y } = coords[i];
      const r = i === 0 ? 21 : 18;
      return `
        <g transform="translate(${x},${y})">
          <circle r="${r}" fill="#fff" stroke="${esc(item.color)}" stroke-width="${i === 0 ? 2.5 : 2}" />
          <text y="-2" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="11" font-weight="600" fill="#0f172a">${esc(item.name)}</text>
          <text y="10" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="9" fill="#64748b">${item.keyValue}</text>
        </g>`;
    })
    .join("");
  return `<svg viewBox="0 0 ${width} ${height}" style="width:100%;max-width:440px;display:block;margin:0 auto;">${edges}${nodes}</svg>`;
}

function renderDsaPanel(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const meta = state.algorithms[state.algorithm];
  const snap = currentSnapshot();
  if (!meta) return;

  const isHeap = meta.dataStructure === "Priority Queue (Min-Heap)";
  const ready = snap?.readyStructure || [];
  const pcbList = snap?.pcbList || [];

  el.innerHTML = `
    <div class="dsa-section">
      <div class="dsa-title-row">
        <h2>Active CPU &amp; Event</h2>
        <span class="mono" style="font-size:12px;color:#64748b;">t = ${snap?.time ?? 0}</span>
      </div>
      <div class="cpu-box">
        <div class="cpu-chip" style="background:${snap?.runningPid ? esc(snap.runningColor) : "#94a3b8"}">${esc(snap?.runningName ?? "Idle")}</div>
        <div>
          <div style="font-size:14px;font-weight:500;">${snap?.runningPid ? `Executing ${esc(snap.runningName)}` : "Processor is idle"}</div>
          <div style="font-size:12px;color:#64748b;">${esc(snap?.eventNote || "Ready")}</div>
        </div>
      </div>
      ${state.algorithm === "RR" && snap?.runningPid ? `<div style="margin-top:10px;padding-top:10px;border-top:1px solid #f1f5f9;display:flex;justify-content:space-between;font-size:12px;"><span>Quantum slice used</span><strong class="mono">${snap.quantumUsed} / ${state.quantum}</strong></div>` : ""}
    </div>

    <div class="dsa-section" style="flex:1;">
      <div class="dsa-title-row">
        <h3>${esc(isHeap ? "Priority Queue (Min-Heap)" : state.algorithm === "RR" ? "Circular Ready Queue" : "FIFO Ready Queue")}</h3>
        <span class="mono" style="font-size:11px;color:#64748b;">size: ${ready.length}</span>
      </div>
      <p class="dsa-desc">${isHeap ? (state.algorithm === "SJF" ? `Ordered by smallest ${state.preemptive ? "remaining" : "burst"} time at index 0.` : "Ordered by lowest priority integer at index 0.") : state.algorithm === "RR" ? "Front dispatches next; expired jobs re-enter at rear." : "Strict first-in, first-out arrival order."}</p>
      ${
        ready.length === 0
          ? `<div style="padding:18px;border:1px dashed #e2e8f0;border-radius:8px;text-align:center;font-size:12px;color:#94a3b8;">No ready processes waiting at t = ${snap?.time ?? 0}</div>`
          : `<div class="queue-grid">${ready
              .map(
                (item, idx) => `
                  <div class="queue-cell">
                    <div class="queue-idx">${isHeap ? `[${idx}]` : idx === 0 ? "FRONT" : idx === ready.length - 1 ? "REAR" : idx}</div>
                    <div class="queue-name"><span class="swatch" style="background:${esc(item.color)}"></span>${esc(item.name)}</div>
                    <div class="queue-key">${esc(item.keyLabel)}: ${item.keyValue}</div>
                  </div>
                  ${!isHeap && idx < ready.length - 1 ? `<span class="arrow">&rarr;</span>` : ""}
                `
              )
              .join("")}</div>`
      }
      ${isHeap ? `<div class="heap-svg-wrap">${buildHeapSvg(ready)}</div>` : ""}
    </div>

    <div class="dsa-section">
      <div class="dsa-title-row">
        <h3>PCB Linked List</h3>
        <span class="mono" style="font-size:11px;color:#64748b;">${pcbList.length} nodes</span>
      </div>
      <p class="dsa-desc">Singly-linked Process Control Blocks built in Python tracking remaining burst, priority, and next pointer.</p>
      <div class="pcb-scroll">
        <div class="pcb-row">
          <span class="mono" style="font-size:11px;color:#64748b;font-weight:600;">HEAD</span>
          <span class="arrow">&rarr;</span>
          ${pcbList
            .map(
              (n) => `
                <div class="pcb-node ${n.state === "Running" ? "running" : n.state === "Done" ? "done" : ""}">
                  <div class="pcb-node-head">
                    <span><span class="swatch" style="background:${esc(n.color)};width:8px;height:8px;margin-right:4px;"></span><strong>${esc(n.name)}</strong></span>
                    <span style="color:#94a3b8;font-size:10px;">${esc(n.address)}</span>
                  </div>
                  <div class="mono" style="font-size:10px;color:#475569;">rem: ${n.remaining} · pri: ${n.priority}</div>
                  <div style="font-size:11px;font-weight:500;color:#475569;margin-top:2px;">${esc(n.state)}</div>
                  <div class="pcb-next">next &rarr; ${esc(n.nextAddress || "NULL")}</div>
                </div>
                <span class="arrow">&rarr;</span>
              `
            )
            .join("")}
          <span class="null-box">NULL</span>
        </div>
      </div>
    </div>
  `;
}

function renderMetrics() {
  const el = document.getElementById("metrics-container");
  if (!el || !state.simulation) return;
  const { metrics, results } = state.simulation;
  const sorted = [...results].sort((a, b) => {
    const va = a[state.sortKey];
    const vb = b[state.sortKey];
    const cmp = typeof va === "string" ? va.localeCompare(vb, undefined, { numeric: true }) : va - vb;
    return state.sortAsc ? cmp : -cmp;
  });

  const kpis = [
    ["Avg Waiting Time", `${metrics.avgWaitingTime.toFixed(2)}`, "Time spent in ready queue"],
    ["Avg Turnaround", `${metrics.avgTurnaroundTime.toFixed(2)}`, "Completion minus arrival"],
    ["Avg Response", `${metrics.avgResponseTime.toFixed(2)}`, "First start minus arrival"],
    ["CPU Utilization", `${metrics.cpuUtilization.toFixed(1)}%`, `${metrics.busyTime}u busy · ${metrics.idleTime}u idle`],
    ["Context Switches", `${metrics.contextSwitches}`, `Throughput ${metrics.throughput.toFixed(2)} proc/u`],
  ];

  const cols = [
    ["name", "Process"],
    ["arrivalTime", "Arrival"],
    ["burstTime", "Burst"],
    ["priority", "Priority"],
    ["completionTime", "Completion"],
    ["turnaroundTime", "Turnaround"],
    ["waitingTime", "Waiting"],
    ["responseTime", "Response"],
  ];

  el.innerHTML = `
    <div class="kpi-strip">
      ${kpis.map(([lbl, val, hint]) => `<div class="kpi-cell"><p class="kpi-label">${lbl}</p><p class="kpi-value">${val}</p><p class="kpi-hint">${hint}</p></div>`).join("")}
    </div>
    <div class="card">
      <div class="table-head-bar">
        <div>
          <h2>Process Metrics Table</h2>
          <p class="subtitle">${esc(activeLabel())} · Calculated by Python backend</p>
        </div>
        <button type="button" class="btn btn-outline" id="csv-btn">Download CSV</button>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>${cols.map(([k, l]) => `<th><button type="button" class="sort-btn" data-sort="${k}">${l} &#8693;</button></th>`).join("")}</tr>
          </thead>
          <tbody class="mono">
            ${sorted
              .map(
                (r) => `
                  <tr>
                    <td><span class="swatch" style="background:${esc(r.color)};margin-right:8px;"></span><strong>${esc(r.name)}</strong></td>
                    <td>${r.arrivalTime}</td>
                    <td>${r.burstTime}</td>
                    <td>${r.priority}</td>
                    <td><strong>${r.completionTime}</strong></td>
                    <td>${r.turnaroundTime}</td>
                    <td>${r.waitingTime}</td>
                    <td>${r.responseTime}</td>
                  </tr>
                `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById("csv-btn")?.addEventListener("click", downloadCsv);
  el.querySelectorAll("[data-sort]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.sort;
      if (state.sortKey === key) state.sortAsc = !state.sortAsc;
      else {
        state.sortKey = key;
        state.sortAsc = true;
      }
      renderMetrics();
    });
  });
}

function renderCompare() {
  const el = document.getElementById("compare-content");
  if (!el || !state.compareEntries.length) return;
  const maxW = Math.max(0.1, ...state.compareEntries.map((e) => e.result.metrics.avgWaitingTime));
  const minW = Math.min(...state.compareEntries.map((e) => e.result.metrics.avgWaitingTime));
  const maxT = Math.max(0.1, ...state.compareEntries.map((e) => e.result.metrics.avgTurnaroundTime));
  const minT = Math.min(...state.compareEntries.map((e) => e.result.metrics.avgTurnaroundTime));

  document.getElementById("compare-subtitle").textContent =
    `All 6 scheduling configurations compared side-by-side on your ${state.processes.length}-process workload.`;

  el.innerHTML = `
    <div class="compare-bars-grid">
      <div class="card" style="padding:20px;">
        <h3 style="margin:0 0 4px;font-size:14px;">Average Waiting Time (lower is better)</h3>
        <p class="subtitle" style="margin-bottom:14px;">Time spent waiting in the ready queue.</p>
        ${state.compareEntries
          .map((e) => {
            const v = e.result.metrics.avgWaitingTime;
            const best = Math.abs(v - minW) < 0.001;
            return `<div class="bar-row"><div class="bar-meta"><span><strong>${esc(e.label)}</strong></span><span class="mono">${v.toFixed(2)}u${best ? " · Lowest" : ""}</span></div><div class="bar-track"><div class="bar-fill ${best ? "best" : ""}" style="width:${Math.max(4, (v / maxW) * 100)}%"></div></div></div>`;
          })
          .join("")}
      </div>
      <div class="card" style="padding:20px;">
        <h3 style="margin:0 0 4px;font-size:14px;">Average Turnaround Time (lower is better)</h3>
        <p class="subtitle" style="margin-bottom:14px;">Total elapsed time from arrival to completion.</p>
        ${state.compareEntries
          .map((e) => {
            const v = e.result.metrics.avgTurnaroundTime;
            const best = Math.abs(v - minT) < 0.001;
            return `<div class="bar-row"><div class="bar-meta"><span><strong>${esc(e.label)}</strong></span><span class="mono">${v.toFixed(2)}u${best ? " · Lowest" : ""}</span></div><div class="bar-track"><div class="bar-fill ${best ? "best" : ""}" style="width:${Math.max(4, (v / maxT) * 100)}%"></div></div></div>`;
          })
          .join("")}
      </div>
    </div>
    <div class="card">
      <div class="table-scroll">
        <table>
          <thead><tr><th>Algorithm</th><th>Schedule Preview</th><th>Avg Wait</th><th>Avg TAT</th><th>Avg Resp</th><th>Switches</th><th>Action</th></tr></thead>
          <tbody>
            ${state.compareEntries
              .map(
                (e) => `
                  <tr>
                    <td><strong>${esc(e.label)}</strong><div style="font-size:11px;color:#64748b;">${esc(e.result.dataStructureUsed)}</div></td>
                    <td><div class="mini-gantt">${e.result.segments
                      .map((s) => {
                        const w = ((s.end - s.start) / Math.max(1, e.result.metrics.totalTime)) * 100;
                        return `<div class="gantt-seg ${s.pid ? "" : "idle"}" style="width:${w}%;font-size:10px;${s.pid ? `background:${esc(s.color)};` : ""}" title="${esc(s.name)}: ${s.start}-${s.end}">${w >= 11 ? esc(s.name) : ""}</div>`;
                      })
                      .join("")}</div></td>
                    <td class="mono">${e.result.metrics.avgWaitingTime.toFixed(2)}</td>
                    <td class="mono">${e.result.metrics.avgTurnaroundTime.toFixed(2)}</td>
                    <td class="mono">${e.result.metrics.avgResponseTime.toFixed(2)}</td>
                    <td class="mono">${e.result.metrics.contextSwitches}</td>
                    <td><button type="button" class="link-btn" data-load-algo="${e.algorithm}" data-load-preemp="${e.preemptive}">Load</button></td>
                  </tr>
                `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;

  el.querySelectorAll("[data-load-algo]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.algorithm = btn.dataset.loadAlgo;
      state.preemptive = btn.dataset.loadPreemp === "true";
      switchTab("simulator");
      fetchSimulation(true);
    });
  });
}

function renderGuide() {
  const el = document.getElementById("guide-content");
  if (!el) return;
  el.innerHTML = `
    <div class="guide-grid">
      ${ALGO_ORDER.map((algo) => {
        const m = state.algorithms[algo];
        return `
          <div class="card" style="padding:20px;display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
            <div>
              <h3 style="margin:0;font-size:16px;">${esc(m.fullName)}</h3>
              <p class="subtitle" style="font-size:12px;">${esc(m.dataStructure)} · ${esc(m.complexity)}</p>
              <p style="font-size:13px;color:#334155;margin:10px 0 0;">${esc(m.summary)}</p>
            </div>
            <div><button type="button" class="link-btn" data-guide-algo="${algo}">Open in simulator</button></div>
          </div>
        `;
      }).join("")}
    </div>
    <div class="card" style="padding:20px;">
      <h3 style="margin:0 0 10px;font-size:16px;">Python Implementation Modules</h3>
      <ul style="margin:0;padding-left:18px;font-size:13px;color:#334155;line-height:1.8;">
        <li><strong class="mono">data_structures.py</strong> — Pure Python <code>Queue</code> (FIFO), <code>PriorityQueue</code> (Binary Min-Heap), and <code>LinkedList</code> (PCB table).</li>
        <li><strong class="mono">scheduler.py</strong> — Tick-by-tick simulation engine, preset scenarios, algorithm comparison, and CSV exporter.</li>
        <li><strong class="mono">app.py</strong> — Flask server exposing REST endpoints for the web interface.</li>
        <li><strong class="mono">cli.py</strong> — Standalone terminal runner (no browser required).</li>
      </ul>
    </div>
  `;
  el.querySelectorAll("[data-guide-algo]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.algorithm = btn.dataset.guideAlgo;
      switchTab("simulator");
      fetchSimulation(true);
    });
  });
}

function renderTickViews() {
  const total = state.simulation?.metrics?.totalTime || 0;
  document.getElementById("tick-counter").textContent = `t = ${state.currentTick} / ${total}`;
  document.getElementById("ds-tick-label").textContent = `t=${state.currentTick}/${total}`;
  renderProcessList();
  renderGantt("gantt-simulator");
  renderGantt("gantt-structures");
  renderDsaPanel("dsa-compact");
  renderDsaPanel("dsa-expanded");
  updatePlayButtons();
}

function renderAll() {
  const dsUsed = state.simulation?.dataStructureUsed || "";
  document.getElementById("simulator-subtitle").textContent = `${activeLabel()} · ${dsUsed} · ${state.processes.length} processes`;
  document.getElementById("structures-subtitle").textContent = `${activeLabel()} · Step through every tick to inspect the ready queue, min-heap tree, and linked PCB list.`;
  renderAlgoTabs("algo-tabs");
  renderAlgoTabs("ds-algo-tabs");
  renderAlgoOptions();
  renderPresets();
  renderSpeedButtons();
  renderTickViews();
  renderMetrics();
  renderGuide();
}

function switchTab(tab) {
  state.tab = tab;
  document.querySelectorAll(".nav-link").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
  });
  ["simulator", "structures", "compare", "guide"].forEach((name) => {
    document.getElementById(`view-${name}`).classList.toggle("hidden", name !== tab);
  });
  updatePlayButtons();
  if (tab === "compare") fetchCompare();
}

async function init() {
  const res = await fetch("/api/bootstrap");
  const data = await res.json();
  state.presets = data.presets;
  state.algorithms = data.algorithms;
  state.colors = data.colors;
  state.processes = data.presets[0].processes.map((p) => ({ ...p }));

  document.getElementById("brand-btn").addEventListener("click", () => switchTab("simulator"));
  document.querySelectorAll(".nav-link").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("header-play-btn").addEventListener("click", () => {
    if (state.tab !== "simulator") {
      switchTab("simulator");
      if (!state.isPlaying) startPlayback();
    } else {
      togglePlay();
    }
  });
  document.getElementById("play-btn").addEventListener("click", togglePlay);
  document.getElementById("ds-play-btn").addEventListener("click", togglePlay);

  const resetFn = () => {
    stopPlayback();
    state.currentTick = 0;
    renderTickViews();
  };
  document.getElementById("reset-btn").addEventListener("click", resetFn);
  document.getElementById("ds-reset-btn").addEventListener("click", resetFn);

  const stepBackFn = () => {
    stopPlayback();
    state.currentTick = Math.max(0, state.currentTick - 1);
    renderTickViews();
  };
  const stepFwdFn = () => {
    stopPlayback();
    const total = state.simulation?.metrics?.totalTime || 0;
    state.currentTick = Math.min(total, state.currentTick + 1);
    renderTickViews();
  };
  document.getElementById("step-back-btn").addEventListener("click", stepBackFn);
  document.getElementById("ds-step-back-btn").addEventListener("click", stepBackFn);
  document.getElementById("step-fwd-btn").addEventListener("click", stepFwdFn);
  document.getElementById("ds-step-fwd-btn").addEventListener("click", stepFwdFn);

  document.getElementById("add-process-btn").addEventListener("click", () => {
    if (state.processes.length >= 10) return;
    state.activePresetId = null;
    const nums = state.processes.map((p) => {
      const m = p.name.match(/\d+/);
      return m ? parseInt(m[0], 10) : 0;
    });
    const nextNum = (nums.length ? Math.max(...nums) : 0) + 1;
    state.processes.push({
      id: `P${nextNum}`,
      name: `P${nextNum}`,
      arrivalTime: Math.min(8, Math.floor(state.processes.length * 1.2)),
      burstTime: ((nextNum * 3) % 6) + 2,
      priority: ((nextNum - 1) % 4) + 1,
      color: state.colors[(nextNum - 1) % state.colors.length],
    });
    fetchSimulation(true);
  });

  document.getElementById("compare-quantum-input").addEventListener("change", (e) => {
    const v = parseInt(e.target.value, 10);
    state.quantum = Number.isNaN(v) ? 2 : Math.max(1, Math.min(12, v));
    fetchSimulation(true);
  });

  window.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName)) return;
    if (state.tab !== "simulator" && state.tab !== "structures") return;
    if (e.code === "Space") {
      e.preventDefault();
      togglePlay();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      stepFwdFn();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepBackFn();
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      resetFn();
    }
  });

  await fetchSimulation(true);
}

init();
