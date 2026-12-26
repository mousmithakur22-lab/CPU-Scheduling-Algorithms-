import { ArrowRight } from 'lucide-react';
import {
  ALGORITHM_META,
  AlgorithmType,
  LinkedListNodeSnapshot,
  QueueSnapshotItem,
  TickSnapshot,
} from '../types/scheduler';

interface DataStructuresPanelProps {
  algorithm: AlgorithmType;
  preemptive: boolean;
  quantum: number;
  snapshot: TickSnapshot | undefined;
  expanded?: boolean;
}

function MinHeapTree({ items }: { items: QueueSnapshotItem[] }) {
  if (items.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-slate-400 font-mono">
        Heap is empty
      </div>
    );
  }

  // Compute clean SVG positions for up to 15 nodes (4 tree levels)
  const visible = items.slice(0, 15);
  const width = 460;
  const levelHeight = 58;
  const maxDepth = Math.floor(Math.log2(visible.length));
  const height = (maxDepth + 1) * levelHeight + 16;

  const coords = visible.map((_, idx) => {
    const depth = Math.floor(Math.log2(idx + 1));
    const levelCount = Math.pow(2, depth);
    const posInLevel = idx - (levelCount - 1);
    const x = ((posInLevel + 0.5) / levelCount) * width;
    const y = depth * levelHeight + 28;
    return { x, y };
  });

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-w-[460px] mx-auto block"
        role="img"
        aria-label="Binary min-heap tree representation of ready priority queue"
      >
        {/* Edges */}
        {visible.map((_, idx) => {
          if (idx === 0) return null;
          const parentIdx = Math.floor((idx - 1) / 2);
          const parent = coords[parentIdx];
          const child = coords[idx];
          return (
            <line
              key={`edge-${idx}`}
              x1={parent.x}
              y1={parent.y}
              x2={child.x}
              y2={child.y}
              stroke="#CBD5E1"
              strokeWidth={1.5}
            />
          );
        })}

        {/* Nodes */}
        {visible.map((item, idx) => {
          const { x, y } = coords[idx];
          const isRoot = idx === 0;
          return (
            <g key={`node-${item.id}-${idx}`} transform={`translate(${x}, ${y})`}>
              <circle
                r={isRoot ? 21 : 18}
                fill="#FFFFFF"
                stroke={item.color}
                strokeWidth={isRoot ? 2.5 : 2}
              />
              <text
                y={-2}
                textAnchor="middle"
                className="font-mono text-[11px] font-semibold fill-slate-900"
              >
                {item.name}
              </text>
              <text
                y={10}
                textAnchor="middle"
                className="font-mono text-[9px] fill-slate-500"
              >
                {item.keyValue}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function LinkedListRow({ nodes, compact }: { nodes: LinkedListNodeSnapshot[]; compact?: boolean }) {
  if (nodes.length === 0) {
    return <p className="text-xs text-slate-400 font-mono">HEAD → NULL</p>;
  }

  return (
    <div className="overflow-x-auto pb-2 table-scroll-clean">
      <div className="inline-flex items-center gap-1.5 min-w-max">
        <span className="font-mono text-[11px] font-semibold text-slate-500 pr-1">
          HEAD
        </span>
        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
        {nodes.map((node) => {
          const isRunning = node.state === 'Running';
          return (
            <div key={node.id} className="inline-flex items-center gap-1.5">
              <div
                className={`border rounded-lg px-2.5 py-2 text-xs transition-colors ${
                  isRunning
                    ? 'border-blue-500 bg-blue-50/70'
                    : node.state === 'Done'
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-slate-200 bg-white'
                } ${compact ? 'min-w-[106px]' : 'min-w-[138px]'}`}
              >
                <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-slate-100">
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900">
                    <span
                      className="w-2 h-2 rounded-sm shrink-0"
                      style={{ backgroundColor: node.color }}
                      aria-hidden="true"
                    />
                    {node.name}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                    {node.address}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[10px] text-slate-600 tabular-nums">
                  <span>rem: {node.remaining}</span>
                  <span>pri: {node.priority}</span>
                  <span className="col-span-2 text-slate-500 font-sans text-[11px] font-medium pt-0.5">
                    {node.state}
                  </span>
                </div>
                <div className="mt-1 pt-1 border-t border-slate-100 font-mono text-[9px] text-slate-400">
                  next → {node.nextAddress ?? 'NULL'}
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            </div>
          );
        })}
        <span className="font-mono text-[11px] font-medium text-slate-400 px-1.5 py-1 border border-dashed border-slate-300 rounded">
          NULL
        </span>
      </div>
    </div>
  );
}

export function DataStructuresPanel({
  algorithm,
  preemptive,
  quantum,
  snapshot,
  expanded = false,
}: DataStructuresPanelProps) {
  const meta = ALGORITHM_META[algorithm];
  const isHeap = meta.dataStructure === 'Priority Queue (Min-Heap)';
  const ready = snapshot?.readyStructure ?? [];
  const pcbList = snapshot?.pcbList ?? [];

  return (
    <aside
      className={`surface-card divide-y divide-slate-200/80 overflow-hidden ${
        expanded ? 'w-full' : 'h-full flex flex-col'
      }`}
    >
      {/* Current CPU Execution State */}
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            Active CPU & Event
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            t = {snapshot?.time ?? 0}
          </span>
        </div>

        <div className="flex items-center gap-3.5 p-3 rounded-xl bg-slate-50/90 border border-slate-200/70">
          <div
            className="w-12 h-12 rounded-xl progress-fill-gloss flex items-center justify-center font-mono font-semibold text-sm text-white shrink-0 shadow-[0_4px_10px_-2px_rgba(15,23,42,0.24)]"
            style={{
              backgroundColor: snapshot?.runningPid ? snapshot.runningColor : '#94A3B8',
            }}
          >
            {snapshot?.runningName ?? 'Idle'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-900 truncate">
              {snapshot?.runningPid
                ? `Executing ${snapshot.runningName}`
                : 'Processor is idle'}
            </p>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {snapshot?.eventNote || 'Ready to start simulation'}
            </p>
          </div>
        </div>

        {algorithm === 'RR' && snapshot?.runningPid && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Quantum slice used</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {snapshot.quantumUsed} / {quantum}
            </span>
          </div>
        )}
      </div>

      {/* Ready Queue / Min-Heap Visualizer */}
      <div className="p-5 flex-1">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <h3 className="text-sm font-semibold text-slate-900">
            {isHeap ? 'Priority Queue (Min-Heap)' : algorithm === 'RR' ? 'Circular Ready Queue' : 'FIFO Ready Queue'}
          </h3>
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            size: {ready.length}
          </span>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          {isHeap
            ? algorithm === 'SJF'
              ? `Ordered by smallest ${preemptive ? 'remaining' : 'burst'} time at root index 0.`
              : 'Ordered by lowest priority integer (highest urgency) at root index 0.'
            : algorithm === 'RR'
            ? 'Front process dispatches next; expired jobs re-enter at rear.'
            : 'Strict first-in, first-out arrival order.'}
        </p>

        {/* Queue / Heap Array Cells */}
        {ready.length === 0 ? (
          <div className="py-5 px-3 border border-dashed border-slate-200 rounded-lg text-center text-xs text-slate-400">
            No ready processes waiting at t = {snapshot?.time ?? 0}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {ready.map((item, idx) => (
              <div key={`${item.id}-${idx}`} className="flex items-center gap-1.5">
                <div className="border border-slate-200 rounded-lg px-2.5 py-2 bg-slate-50/70 min-w-[66px]">
                  <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-slate-400 mb-0.5">
                    <span>{isHeap ? `[${idx}]` : idx === 0 ? 'FRONT' : idx === ready.length - 1 ? 'REAR' : `${idx}`}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-sm shrink-0"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="font-mono font-semibold text-xs text-slate-900">
                      {item.name}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 tabular-nums mt-0.5">
                    {item.keyLabel}: {item.keyValue}
                  </div>
                </div>
                {!isHeap && idx < ready.length - 1 && (
                  <ArrowRight className="w-3 h-3 text-slate-300 shrink-0" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Render Binary Heap Tree when using Priority Queue */}
        {isHeap && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
              <span className="font-medium text-slate-600">Binary Min-Heap Tree</span>
              <span>Node label: PID / key</span>
            </div>
            <MinHeapTree items={ready} />
          </div>
        )}
      </div>

      {/* PCB Linked List Visualizer */}
      <div className="p-5">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <h3 className="text-sm font-semibold text-slate-900">
            PCB Linked List
          </h3>
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            {pcbList.length} nodes
          </span>
        </div>
        <p className="text-xs text-slate-500 mb-3">
          Singly-linked Process Control Blocks tracking live remaining burst, priority, and next pointer.
        </p>
        <LinkedListRow nodes={pcbList} compact={!expanded} />
      </div>
    </aside>
  );
}
