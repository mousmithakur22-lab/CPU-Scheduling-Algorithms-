import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  ALGORITHM_META,
  AlgorithmType,
  PresetScenario,
  ProcessInput,
  ProcessLifecycleState,
  TickSnapshot,
} from '../types/scheduler';
import { PRESETS } from '../engine/scheduler';

interface ProcessBoardProps {
  algorithm: AlgorithmType;
  onChangeAlgorithm: (algo: AlgorithmType) => void;
  preemptive: boolean;
  onChangePreemptive: (preemptive: boolean) => void;
  quantum: number;
  onChangeQuantum: (q: number) => void;
  processes: ProcessInput[];
  onUpdateProcess: (id: string, patch: Partial<Pick<ProcessInput, 'arrivalTime' | 'burstTime' | 'priority'>>) => void;
  onAddProcess: () => void;
  onDeleteProcess: (id: string) => void;
  onLoadPreset: (preset: PresetScenario) => void;
  snapshot: TickSnapshot | undefined;
  isPlaying: boolean;
  isFinished: boolean;
  currentTick: number;
  totalTime: number;
  speed: number;
  onChangeSpeed: (speed: number) => void;
  onTogglePlay: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onReset: () => void;
  activePresetId: string | null;
}

const ALGORITHMS: AlgorithmType[] = ['FCFS', 'SJF', 'RR', 'PRIORITY'];
const SPEED_OPTIONS = [0.5, 1, 2, 4];

const STATE_STYLES: Record<ProcessLifecycleState, string> = {
  Running: 'text-blue-700 font-semibold',
  Ready: 'text-amber-700 font-medium',
  Done: 'text-emerald-700 font-medium',
  Waiting: 'text-slate-500',
};

export function ProcessBoard({
  algorithm,
  onChangeAlgorithm,
  preemptive,
  onChangePreemptive,
  quantum,
  onChangeQuantum,
  processes,
  onUpdateProcess,
  onAddProcess,
  onDeleteProcess,
  onLoadPreset,
  snapshot,
  isPlaying,
  isFinished,
  currentTick,
  totalTime,
  speed,
  onChangeSpeed,
  onTogglePlay,
  onStepBack,
  onStepForward,
  onReset,
  activePresetId,
}: ProcessBoardProps) {
  const meta = ALGORITHM_META[algorithm];
  const maxBurst = Math.max(1, ...processes.map((p) => p.burstTime));
  const showPriority = algorithm === 'PRIORITY';

  return (
    <section className="surface-card overflow-hidden">
      {/* Top Algorithm Switcher Bar */}
      <div className="p-5 sm:px-6 border-b border-slate-200/80 bg-gradient-to-b from-white to-slate-50/70 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div
            role="tablist"
            aria-label="Scheduling algorithm"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100/90 border border-slate-200/70 rounded-xl self-start"
          >
            {ALGORITHMS.map((algo) => {
              const active = algorithm === algo;
              return (
                <button
                  key={algo}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeAlgorithm(algo)}
                  className={`px-3.5 py-2 text-xs sm:text-sm rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'btn-elevated-blue text-white font-semibold'
                      : 'text-slate-700 font-medium hover:text-slate-900 hover:bg-white/75'
                  }`}
                >
                  {ALGORITHM_META[algo].fullName === 'Round Robin'
                    ? 'Round Robin'
                    : ALGORITHM_META[algo].shortLabel === 'PRIORITY'
                    ? 'Priority'
                    : ALGORITHM_META[algo].shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
            {meta.supportsPreemption && (
              <label className="inline-flex items-center gap-2 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={preemptive}
                  onChange={(e) => onChangePreemptive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="font-medium text-slate-700">
                  Preemptive{algorithm === 'SJF' ? ' (SRTF)' : ''}
                </span>
              </label>
            )}

            {meta.supportsQuantum && (
              <div className="inline-flex items-center gap-2 whitespace-nowrap">
                <label htmlFor="quantum-input" className="font-medium text-slate-700">
                  Time Quantum
                </label>
                <input
                  id="quantum-input"
                  type="number"
                  min={1}
                  max={12}
                  value={quantum}
                  onChange={(e) => {
                    const next = parseInt(e.target.value, 10);
                    if (!Number.isNaN(next)) {
                      onChangeQuantum(Math.min(12, Math.max(1, next)));
                    }
                  }}
                  className="w-16 px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md bg-white text-slate-900 text-center"
                />
              </div>
            )}

            {showPriority && (
              <span className="text-slate-500 whitespace-nowrap">
                1 = highest priority
              </span>
            )}
          </div>
        </div>

        {/* Preset Workloads */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="text-slate-500 font-medium">Workloads:</span>
            {PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onLoadPreset(preset)}
                  className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b ${
                    isSelected
                      ? 'text-blue-700 font-semibold border-blue-600'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <span className="text-slate-500 font-mono tabular-nums">
            t = {currentTick} / {totalTime}
          </span>
        </div>
      </div>

      {/* Process Execution Rows */}
      <div className="divide-y divide-slate-100">
        {processes.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            No processes in the queue. Click <strong className="text-slate-700">Add Process</strong> to create one.
          </div>
        ) : (
          processes.map((proc) => {
            const executed = snapshot?.executedById[proc.id] ?? 0;
            const remaining = snapshot?.remainingById[proc.id] ?? proc.burstTime;
            const state: ProcessLifecycleState = snapshot?.stateById[proc.id] ?? 'Waiting';
            const fillPct = Math.min(100, (executed / Math.max(1, proc.burstTime)) * 100);
            const barSpanPct = Math.max(24, (proc.burstTime / maxBurst) * 100);
            const isRunning = state === 'Running';

            return (
              <div
                key={proc.id}
                className={`px-5 py-3.5 flex flex-col xl:flex-row xl:items-center gap-3 xl:gap-5 transition-colors ${
                  isRunning ? 'bg-blue-50/50' : 'hover:bg-slate-50/60'
                }`}
              >
                {/* PID + Inputs */}
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <div className="w-10 flex items-center gap-1.5 shrink-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: proc.color }}
                      aria-hidden="true"
                    />
                    <span className="font-mono font-semibold text-sm text-slate-900 tabular-nums">
                      {proc.name}
                    </span>
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <span className="w-11 text-slate-500">Arrival</span>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      value={proc.arrivalTime}
                      aria-label={`${proc.name} arrival time`}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        onUpdateProcess(proc.id, {
                          arrivalTime: Number.isNaN(val) ? 0 : Math.min(40, Math.max(0, val)),
                        });
                      }}
                      className="w-14 px-2 py-1 text-sm font-mono tabular-nums border border-slate-200 rounded-md bg-white text-slate-900 text-center"
                    />
                  </label>

                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <span className="w-9 text-slate-500">Burst</span>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={proc.burstTime}
                      aria-label={`${proc.name} burst time`}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        onUpdateProcess(proc.id, {
                          burstTime: Number.isNaN(val) ? 1 : Math.min(25, Math.max(1, val)),
                        });
                      }}
                      className="w-14 px-2 py-1 text-sm font-mono tabular-nums border border-slate-200 rounded-md bg-white text-slate-900 text-center"
                    />
                  </label>

                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                    <span className="w-11 text-slate-500">Priority</span>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={proc.priority}
                      aria-label={`${proc.name} priority`}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        onUpdateProcess(proc.id, {
                          priority: Number.isNaN(val) ? 1 : Math.min(10, Math.max(1, val)),
                        });
                      }}
                      className={`w-14 px-2 py-1 text-sm font-mono tabular-nums border rounded-md bg-white text-slate-900 text-center ${
                        showPriority ? 'border-blue-300 ring-1 ring-blue-100' : 'border-slate-200'
                      }`}
                    />
                  </label>
                </div>

                {/* Progress Track (relative to max burst so bars reflect relative job lengths) */}
                <div className="flex-1 flex items-center gap-3 min-w-0">
                  <div className="flex-1 min-w-0">
                    <div
                      className="h-3.5 bg-slate-100 rounded-full overflow-hidden shadow-[inset_0_1px_2px_rgba(15,23,42,0.08)]"
                      style={{ width: `${barSpanPct}%` }}
                      aria-label={`${proc.name} execution progress: ${executed} of ${proc.burstTime}`}
                    >
                      <div
                        className="h-full rounded-full progress-fill-gloss transition-transform duration-150 origin-left"
                        style={{
                          width: '100%',
                          transform: `scaleX(${fillPct / 100})`,
                          backgroundColor: proc.color,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 text-xs">
                    <span className="font-mono tabular-nums text-slate-600 w-12 text-right">
                      {executed}/{proc.burstTime}
                    </span>
                    <span
                      className={`w-16 text-right whitespace-nowrap ${STATE_STYLES[state]}`}
                      title={`Remaining: ${remaining}`}
                    >
                      {state}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteProcess(proc.id)}
                      disabled={processes.length <= 1}
                      aria-label={`Remove ${proc.name}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 disabled:hover:text-slate-400 transition-colors rounded"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Playback & Actions Bar */}
      <div className="px-5 sm:px-6 py-4 bg-slate-50/80 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onAddProcess}
            disabled={processes.length >= 10}
            className="btn-elevated-emerald inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Process</span>
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={processes.length === 0}
            className="btn-elevated-blue inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" aria-hidden="true" />
                <span>{isFinished ? 'Replay' : currentTick > 0 ? 'Resume' : 'Start'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300/90 rounded-lg shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-slate-50 hover:border-slate-400 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center border border-slate-200 bg-white rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={onStepBack}
              disabled={currentTick <= 0}
              aria-label="Step back one tick"
              className="px-2.5 py-2 text-slate-700 hover:bg-slate-100 disabled:opacity-35 transition-colors border-r border-slate-200"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onStepForward}
              disabled={currentTick >= totalTime}
              aria-label="Step forward one tick"
              className="px-2.5 py-2 text-slate-700 hover:bg-slate-100 disabled:opacity-35 transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div
            role="group"
            aria-label="Playback speed"
            className="inline-flex items-center gap-0.5 p-0.5 bg-slate-200/70 rounded-lg text-xs font-mono"
          >
            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => onChangeSpeed(opt)}
                className={`px-2 py-1.5 rounded-md transition-colors tabular-nums ${
                  speed === opt
                    ? 'bg-white text-slate-900 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
