import { useMemo } from 'react';
import { compareAllAlgorithms } from '../engine/scheduler';
import { AlgorithmType, ProcessInput } from '../types/scheduler';

interface CompareViewProps {
  processes: ProcessInput[];
  quantum: number;
  onChangeQuantum: (q: number) => void;
  onApplyAlgorithm: (algorithm: AlgorithmType, preemptive: boolean) => void;
}

export function CompareView({
  processes,
  quantum,
  onChangeQuantum,
  onApplyAlgorithm,
}: CompareViewProps) {
  const entries = useMemo(
    () => compareAllAlgorithms(processes, quantum),
    [processes, quantum]
  );

  const maxWait = Math.max(
    0.1,
    ...entries.map((e) => e.result.metrics.avgWaitingTime)
  );
  const maxTurnaround = Math.max(
    0.1,
    ...entries.map((e) => e.result.metrics.avgTurnaroundTime)
  );
  const bestWait = Math.min(...entries.map((e) => e.result.metrics.avgWaitingTime));
  const bestTurn = Math.min(...entries.map((e) => e.result.metrics.avgTurnaroundTime));
  const bestResponse = Math.min(...entries.map((e) => e.result.metrics.avgResponseTime));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Algorithm Comparison
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Every scheduling algorithm evaluated side-by-side against your current {processes.length}-process workload. Select any row to inspect it interactively in the Simulator.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2 self-start">
          <span>Round Robin Quantum</span>
          <input
            type="number"
            min={1}
            max={12}
            value={quantum}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!Number.isNaN(val)) {
                onChangeQuantum(Math.min(12, Math.max(1, val)));
              }
            }}
            className="w-12 px-1.5 py-0.5 font-mono tabular-nums text-sm border border-slate-300 rounded text-center"
          />
        </label>
      </div>

      {/* Visual Metric Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-1">
            Average Waiting Time (lower is better)
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Time processes spend sitting idle in the ready queue.
          </p>
          <div className="space-y-3.5">
            {entries.map((entry) => {
              const val = entry.result.metrics.avgWaitingTime;
              const pct = Math.max(4, (val / maxWait) * 100);
              const isBest = Math.abs(val - bestWait) < 0.001;
              return (
                <div key={entry.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{entry.label}</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {val.toFixed(2)}u{isBest ? ' · Lowest' : ''}
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isBest ? 'bg-emerald-600' : 'bg-blue-600/80'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-1">
            Average Turnaround Time (lower is better)
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Total elapsed time from arrival to completion.
          </p>
          <div className="space-y-3.5">
            {entries.map((entry) => {
              const val = entry.result.metrics.avgTurnaroundTime;
              const pct = Math.max(4, (val / maxTurnaround) * 100);
              const isBest = Math.abs(val - bestTurn) < 0.001;
              return (
                <div key={entry.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{entry.label}</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {val.toFixed(2)}u{isBest ? ' · Lowest' : ''}
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isBest ? 'bg-emerald-600' : 'bg-slate-700/80'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mini Gantt Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="px-5 py-3 whitespace-nowrap">Algorithm</th>
                <th className="px-4 py-3 whitespace-nowrap">Schedule Preview</th>
                <th className="px-4 py-3 whitespace-nowrap text-right">Avg Wait</th>
                <th className="px-4 py-3 whitespace-nowrap text-right">Avg TAT</th>
                <th className="px-4 py-3 whitespace-nowrap text-right">Avg Resp</th>
                <th className="px-4 py-3 whitespace-nowrap text-right">Switches</th>
                <th className="px-5 py-3 whitespace-nowrap text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((entry) => {
                const { metrics, segments } = entry.result;
                const isBestResp = Math.abs(metrics.avgResponseTime - bestResponse) < 0.001;
                return (
                  <tr key={entry.key} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                      <p className="font-semibold text-slate-900 text-sm">
                        {entry.label}
                      </p>
                      <p className="text-xs text-slate-500">
                        {entry.result.dataStructureUsed}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 min-w-[240px]">
                      <div className="h-7 flex rounded overflow-hidden border border-slate-200 bg-slate-100">
                        {segments.map((seg, i) => (
                          <div
                            key={`${entry.key}-${i}`}
                            title={`${seg.name}: ${seg.start}–${seg.end}`}
                            style={{
                              width: `${((seg.end - seg.start) / Math.max(1, metrics.totalTime)) * 100}%`,
                              backgroundColor: seg.pid ? seg.color : undefined,
                            }}
                            className={`h-full flex items-center justify-center text-[10px] font-mono font-semibold border-r border-white/50 last:border-r-0 ${
                              seg.pid ? 'text-white' : 'gantt-idle-pattern text-slate-600'
                            }`}
                          >
                            {((seg.end - seg.start) / Math.max(1, metrics.totalTime)) * 100 >= 10
                              ? seg.name
                              : ''}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-xs sm:text-sm text-right text-slate-900">
                      {metrics.avgWaitingTime.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-xs sm:text-sm text-right text-slate-900">
                      {metrics.avgTurnaroundTime.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-xs sm:text-sm text-right text-slate-900">
                      {metrics.avgResponseTime.toFixed(2)}
                      {isBestResp && (
                        <span className="block text-[10px] font-sans text-emerald-700 font-medium">
                          Best response
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-xs sm:text-sm text-right text-slate-700">
                      {metrics.contextSwitches}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onApplyAlgorithm(entry.algorithm, entry.preemptive)}
                        className="text-xs font-medium text-blue-600 hover:text-blue-800 transition-colors"
                      >
                        Load
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
