import { useMemo, useState } from 'react';
import { ArrowUpDown, Download } from 'lucide-react';
import { ProcessResult, SimulationMetrics } from '../types/scheduler';

interface MetricsSectionProps {
  metrics: SimulationMetrics;
  results: ProcessResult[];
  algorithmLabel: string;
}

type SortKey =
  | 'name'
  | 'arrivalTime'
  | 'burstTime'
  | 'priority'
  | 'completionTime'
  | 'turnaroundTime'
  | 'waitingTime'
  | 'responseTime';

export function MetricsSection({ metrics, results, algorithmLabel }: MetricsSectionProps) {
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortAsc, setSortAsc] = useState(true);

  const sortedResults = useMemo(() => {
    const copy = [...results];
    copy.sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      let cmp = 0;
      if (typeof valA === 'string' && typeof valB === 'string') {
        cmp = valA.localeCompare(valB, undefined, { numeric: true });
      } else {
        cmp = Number(valA) - Number(valB);
      }
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [results, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'PID',
      'Arrival Time',
      'Burst Time',
      'Priority',
      'First Start',
      'Completion Time',
      'Turnaround Time',
      'Waiting Time',
      'Response Time',
    ];
    const rows = results.map((r) => [
      r.name,
      r.arrivalTime,
      r.burstTime,
      r.priority,
      r.firstStartTime,
      r.completionTime,
      r.turnaroundTime,
      r.waitingTime,
      r.responseTime,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cpu-schedule-${algorithmLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const kpis = [
    {
      label: 'Avg Waiting Time',
      value: `${metrics.avgWaitingTime.toFixed(2)}`,
      unit: 'units',
      hint: 'Time spent ready in queue',
    },
    {
      label: 'Avg Turnaround',
      value: `${metrics.avgTurnaroundTime.toFixed(2)}`,
      unit: 'units',
      hint: 'Completion minus arrival',
    },
    {
      label: 'Avg Response',
      value: `${metrics.avgResponseTime.toFixed(2)}`,
      unit: 'units',
      hint: 'First run minus arrival',
    },
    {
      label: 'CPU Utilization',
      value: `${metrics.cpuUtilization.toFixed(1)}%`,
      unit: '',
      hint: `${metrics.busyTime}u busy · ${metrics.idleTime}u idle`,
    },
    {
      label: 'Context Switches',
      value: `${metrics.contextSwitches}`,
      unit: '',
      hint: `Throughput ${metrics.throughput.toFixed(2)} proc/u`,
    },
  ];

  const columns: { key: SortKey; label: string; title: string }[] = [
    { key: 'name', label: 'Process', title: 'Process identifier' },
    { key: 'arrivalTime', label: 'Arrival', title: 'Arrival time (AT)' },
    { key: 'burstTime', label: 'Burst', title: 'CPU burst time (BT)' },
    { key: 'priority', label: 'Priority', title: 'Lower number = higher priority' },
    { key: 'completionTime', label: 'Completion', title: 'Completion time (CT)' },
    { key: 'turnaroundTime', label: 'Turnaround', title: 'CT - AT' },
    { key: 'waitingTime', label: 'Waiting', title: 'TAT - BT' },
    { key: 'responseTime', label: 'Response', title: 'First Start - AT' },
  ];

  return (
    <section className="space-y-5">
      {/* Full-width 5-column KPI Summary Strip */}
      <div className="surface-card grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 overflow-hidden">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors">
            <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold tracking-tight text-slate-950 font-mono tabular-nums">
                {kpi.value}
              </span>
              {kpi.unit && (
                <span className="text-xs text-slate-400">{kpi.unit}</span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500 truncate">{kpi.hint}</p>
          </div>
        ))}
      </div>

      {/* Per-Process Metrics Table */}
      <div className="surface-card overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200/80 bg-gradient-to-b from-white to-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Process Metrics Table
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {algorithmLabel} · Turnaround = Completion − Arrival · Waiting = Turnaround − Burst
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={results.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download CSV</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-xs font-medium text-slate-600">
                {columns.map((col) => (
                  <th key={col.key} className="px-4 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      title={col.title}
                      className="inline-flex items-center gap-1 hover:text-slate-900 transition-colors"
                    >
                      <span>{col.label}</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" aria-hidden="true" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-xs sm:text-sm">
              {sortedResults.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: row.color }}
                        aria-hidden="true"
                      />
                      {row.name}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{row.arrivalTime}</td>
                  <td className="px-4 py-3 text-slate-700">{row.burstTime}</td>
                  <td className="px-4 py-3 text-slate-700">{row.priority}</td>
                  <td className="px-4 py-3 text-slate-900 font-medium">{row.completionTime}</td>
                  <td className="px-4 py-3 text-slate-700">{row.turnaroundTime}</td>
                  <td className="px-4 py-3 text-slate-700">{row.waitingTime}</td>
                  <td className="px-4 py-3 text-slate-700">{row.responseTime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
