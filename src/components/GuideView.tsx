import { ALGORITHM_META, AlgorithmType } from '../types/scheduler';

interface GuideViewProps {
  onSelectAlgorithm: (algorithm: AlgorithmType) => void;
}

const DATA_STRUCTURES_GUIDE = [
  {
    name: 'Queue (FIFO)',
    usedBy: 'FCFS · Round Robin',
    operations: 'enqueue O(1) · dequeue O(1) · peek O(1)',
    description:
      'A linear first-in, first-out buffer where newly arrived or quantum-expired processes enter at the rear and the CPU always dispatches from the front pointer.',
  },
  {
    name: 'Priority Queue (Binary Min-Heap)',
    usedBy: 'SJF · SRTF · Priority Scheduling',
    operations: 'push O(log n) · pop O(log n) · peek O(1)',
    description:
      'A complete binary tree stored in an array where every parent key is smaller than or equal to its children. Extracting the shortest remaining burst or highest-priority task always reads index 0.',
  },
  {
    name: 'Linked List (Process Control Block)',
    usedBy: 'All scheduling algorithms',
    operations: 'append O(1) · traverse O(n)',
    description:
      'Represents the kernel PCB table where each node stores a process identifier, memory address, arrival/burst metadata, remaining CPU time, execution state, and a pointer to the next node.',
  },
];

const FORMULAS = [
  {
    term: 'Turnaround Time (TAT)',
    formula: 'Completion Time − Arrival Time',
    note: 'Total wall-clock time a process spends in the system.',
  },
  {
    term: 'Waiting Time (WT)',
    formula: 'Turnaround Time − Burst Time',
    note: 'Cumulative time spent sitting in the ready queue.',
  },
  {
    term: 'Response Time (RT)',
    formula: 'First CPU Start − Arrival Time',
    note: 'Latency between arrival and the very first execution tick.',
  },
  {
    term: 'CPU Utilization',
    formula: '(Busy Ticks ÷ Total Time) × 100%',
    note: 'Percentage of elapsed time the processor executed real work.',
  },
];

export function GuideView({ onSelectAlgorithm }: GuideViewProps) {
  const algos: AlgorithmType[] = ['FCFS', 'SJF', 'RR', 'PRIORITY'];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Scheduling & DSA Reference
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl">
          How classic operating system schedulers pair algorithmic policies with underlying data structures to balance throughput, fairness, and response time.
        </p>
      </div>

      {/* Algorithms Grid */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          01. Scheduling Algorithms
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {algos.map((algo) => {
            const meta = ALGORITHM_META[algo];
            return (
              <div
                key={algo}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900">
                      {meta.fullName}
                    </h3>
                    <span className="text-xs font-mono text-slate-500">
                      {meta.shortLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {meta.dataStructure} · {meta.complexity}
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed mt-3">
                    {meta.summary}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    {meta.supportsPreemption
                      ? 'Non-preemptive & preemptive'
                      : meta.supportsQuantum
                      ? 'Preemptive by time quantum'
                      : 'Non-preemptive'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectAlgorithm(algo)}
                    className="font-medium text-blue-600 hover:text-blue-800 transition-colors"
                  >
                    Open in simulator
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Data Structures */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          02. Core Data Structures
        </h2>
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {DATA_STRUCTURES_GUIDE.map((item) => (
            <div
              key={item.name}
              className="p-5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6"
            >
              <div className="md:col-span-4">
                <h3 className="text-sm font-semibold text-slate-900">{item.name}</h3>
                <p className="text-xs text-slate-500 mt-1">{item.usedBy}</p>
                <p className="text-xs font-mono text-slate-600 mt-1.5">
                  {item.operations}
                </p>
              </div>
              <p className="md:col-span-8 text-sm text-slate-700 leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Formulas */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          03. Performance Equations
        </h2>
        <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          <div className="divide-y divide-slate-200">
            {FORMULAS.slice(0, 2).map((f) => (
              <div key={f.term} className="p-5">
                <p className="text-xs font-medium text-slate-500">{f.term}</p>
                <p className="font-mono text-sm font-semibold text-slate-900 mt-1">
                  {f.formula}
                </p>
                <p className="text-xs text-slate-600 mt-1">{f.note}</p>
              </div>
            ))}
          </div>
          <div className="divide-y divide-slate-200">
            {FORMULAS.slice(2, 4).map((f) => (
              <div key={f.term} className="p-5">
                <p className="text-xs font-medium text-slate-500">{f.term}</p>
                <p className="font-mono text-sm font-semibold text-slate-900 mt-1">
                  {f.formula}
                </p>
                <p className="text-xs text-slate-600 mt-1">{f.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
