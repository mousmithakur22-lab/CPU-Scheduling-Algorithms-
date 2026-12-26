import { useState } from 'react';
import { GanttSegment } from '../types/scheduler';

interface GanttTimelineProps {
  segments: GanttSegment[];
  totalTime: number;
  currentTick: number;
  onSeekTick: (tick: number) => void;
  showAllOverlay?: boolean;
  onToggleShowAll?: () => void;
}

export function GanttTimeline({
  segments,
  totalTime,
  currentTick,
  onSeekTick,
  showAllOverlay = true,
  onToggleShowAll,
}: GanttTimelineProps) {
  const [hovered, setHovered] = useState<GanttSegment | null>(null);

  if (totalTime === 0 || segments.length === 0) {
    return null;
  }

  // Build tick marks scaled cleanly so labels never overlap
  const step = totalTime <= 18 ? 1 : totalTime <= 36 ? 2 : totalTime <= 60 ? 5 : 10;
  const ticks: number[] = [];
  for (let t = 0; t <= totalTime; t += step) {
    ticks.push(t);
  }
  if (ticks[ticks.length - 1] !== totalTime) {
    ticks.push(totalTime);
  }

  const handleTrackClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const targetTick = Math.round(ratio * totalTime);
    onSeekTick(targetTick);
  };

  const progressPct = (currentTick / totalTime) * 100;

  return (
    <section className="surface-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Gantt Chart Timeline
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click anywhere on the timeline to jump to that unit of time.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          {hovered ? (
            <span className="font-mono tabular-nums text-slate-700">
              {hovered.name}: t={hovered.start} to {hovered.end} ({hovered.end - hovered.start}u)
              {hovered.reason ? ` · ${hovered.reason}` : ''}
            </span>
          ) : (
            <span className="font-mono tabular-nums text-slate-500">
              Playhead: t={currentTick} of {totalTime}
            </span>
          )}

          {onToggleShowAll && (
            <button
              type="button"
              onClick={onToggleShowAll}
              className="text-blue-600 hover:text-blue-800 font-medium whitespace-nowrap shrink-0"
            >
              {showAllOverlay ? 'Reveal progressively' : 'Preview full schedule'}
            </button>
          )}
        </div>
      </div>

      {/* Main Timeline Track */}
      <div className="relative pt-2 pb-1">
        <div
          role="slider"
          aria-label="Simulation timeline scrubber"
          aria-valuemin={0}
          aria-valuemax={totalTime}
          aria-valuenow={currentTick}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              onSeekTick(Math.min(totalTime, currentTick + 1));
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onSeekTick(Math.max(0, currentTick - 1));
            }
          }}
          onClick={handleTrackClick}
          className="relative h-14 w-full bg-slate-100 rounded-xl overflow-hidden flex cursor-pointer select-none border border-slate-300/80 shadow-[inset_0_1px_3px_rgba(15,23,42,0.08)]"
        >
          {segments.map((seg, idx) => {
            const widthPct = ((seg.end - seg.start) / totalTime) * 100;
            const isIdle = seg.pid === null;
            const isFuture = seg.start >= currentTick;
            const isActive = currentTick >= seg.start && currentTick < seg.end;

            // Partial fill for currently executing segment
            let segOpacity = 1;
            if (!showAllOverlay && isFuture) {
              segOpacity = 0;
            } else if (showAllOverlay && isFuture) {
              segOpacity = 0.28;
            }

            return (
              <div
                key={`${seg.pid ?? 'idle'}-${seg.start}-${idx}`}
                onMouseEnter={() => setHovered(seg)}
                onMouseLeave={() => setHovered(null)}
                style={{
                  width: `${widthPct}%`,
                  backgroundColor: isIdle ? undefined : seg.color,
                  opacity: segOpacity,
                }}
                className={`relative h-full flex items-center justify-center border-r border-white/60 last:border-r-0 transition-opacity duration-150 ${
                  isIdle ? 'gantt-idle-pattern text-slate-600' : 'progress-fill-gloss text-white hover:brightness-105'
                } ${isActive ? 'ring-2 ring-inset ring-white/80' : ''}`}
              >
                {widthPct >= 4.5 && (
                  <span className="font-mono text-xs font-semibold tracking-tight px-1 truncate">
                    {seg.name}
                  </span>
                )}
              </div>
            );
          })}

          {/* Unfilled portion mask when progressively revealing inside a running segment */}
          {!showAllOverlay && currentTick < totalTime && (
            <div
              className="absolute inset-y-0 right-0 bg-slate-100 pointer-events-none"
              style={{ left: `${progressPct}%` }}
            />
          )}
        </div>

        {/* Crisp Playhead Cursor */}
        <div
          className="absolute top-0 bottom-0 pointer-events-none"
          style={{ left: `${progressPct}%` }}
        >
          <div className="absolute top-0 bottom-0 -left-px w-0.5 bg-slate-900 shadow-[0_0_0_1px_rgba(255,255,255,0.65)]" />
          <div className="absolute -top-0.5 -left-[5px] w-2.5 h-2.5 bg-slate-900 rotate-45 shadow-[0_0_0_2px_#fff]" />
        </div>
      </div>

      {/* Numeric Time Axis */}
      <div className="relative h-6 mt-1.5 select-none">
        {ticks.map((t) => {
          const leftPct = (t / totalTime) * 100;
          const isLast = t === totalTime;
          const isFirst = t === 0;
          return (
            <button
              key={t}
              type="button"
              onClick={() => onSeekTick(t)}
              style={{ left: `${leftPct}%` }}
              className={`absolute top-0 text-[11px] font-mono tabular-nums text-slate-500 hover:text-blue-600 transition-colors ${
                isFirst ? 'translate-x-0' : isLast ? '-translate-x-full' : '-translate-x-1/2'
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>

      {/* Segment Boundary Legend */}
      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        {segments.slice(0, 12).map((seg, idx) => (
          <button
            key={`legend-${seg.start}-${idx}`}
            type="button"
            onClick={() => onSeekTick(seg.start)}
            className="inline-flex items-center gap-1.5 hover:text-slate-900 transition-colors font-mono tabular-nums"
          >
            <span
              className={`w-2.5 h-2.5 rounded-sm shrink-0 ${seg.pid === null ? 'gantt-idle-pattern border border-slate-300' : ''}`}
              style={{ backgroundColor: seg.pid === null ? undefined : seg.color }}
              aria-hidden="true"
            />
            <span className="font-medium text-slate-800">{seg.name}</span>
            <span className="text-slate-400">
              [{seg.start}–{seg.end}]
            </span>
          </button>
        ))}
        {segments.length > 12 && (
          <span className="text-slate-400">+{segments.length - 12} more slices</span>
        )}
      </div>
    </section>
  );
}
