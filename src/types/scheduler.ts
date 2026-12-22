export type AlgorithmType = 'FCFS' | 'SJF' | 'RR' | 'PRIORITY';

export type ViewTab = 'simulator' | 'structures' | 'compare' | 'guide';

export type ProcessLifecycleState = 'Waiting' | 'Ready' | 'Running' | 'Done';

export interface ProcessInput {
  id: string;
  name: string;
  arrivalTime: number;
  burstTime: number;
  priority: number; // Lower integer = higher priority (1 is highest)
  color: string;
}

export interface GanttSegment {
  pid: string | null; // null represents CPU Idle
  name: string;
  color: string;
  start: number;
  end: number;
  reason?: string;
}

export interface ProcessResult {
  id: string;
  name: string;
  color: string;
  arrivalTime: number;
  burstTime: number;
  priority: number;
  firstStartTime: number;
  completionTime: number;
  turnaroundTime: number;
  waitingTime: number;
  responseTime: number;
}

export interface QueueSnapshotItem {
  id: string;
  name: string;
  color: string;
  remaining: number;
  priority: number;
  arrivalTime: number;
  keyLabel: string;
  keyValue: number;
}

export interface LinkedListNodeSnapshot {
  id: string;
  name: string;
  color: string;
  address: string;
  nextAddress: string | null;
  arrivalTime: number;
  burstTime: number;
  remaining: number;
  executed: number;
  priority: number;
  state: ProcessLifecycleState;
}

export interface TickSnapshot {
  time: number;
  runningPid: string | null;
  runningName: string;
  runningColor: string;
  eventNote: string;
  quantumUsed: number;
  readyStructure: QueueSnapshotItem[]; // FIFO order for Queue, Min-Heap array order for PriorityQueue
  pcbList: LinkedListNodeSnapshot[];
  remainingById: Record<string, number>;
  executedById: Record<string, number>;
  stateById: Record<string, ProcessLifecycleState>;
}

export interface SimulationMetrics {
  avgWaitingTime: number;
  avgTurnaroundTime: number;
  avgResponseTime: number;
  cpuUtilization: number;
  throughput: number;
  totalTime: number;
  busyTime: number;
  idleTime: number;
  contextSwitches: number;
}

export interface SimulationResult {
  algorithm: AlgorithmType;
  preemptive: boolean;
  quantum: number;
  dataStructureUsed: 'FIFO Queue' | 'Circular Queue' | 'Priority Queue (Min-Heap)';
  segments: GanttSegment[];
  results: ProcessResult[];
  metrics: SimulationMetrics;
  snapshots: TickSnapshot[];
  timeline: Array<string | null>; // PID running during [t, t+1)
}

export interface PresetScenario {
  id: string;
  label: string;
  summary: string;
  processes: Omit<ProcessInput, 'color'>[];
  recommendedAlgorithm?: AlgorithmType;
  recommendedQuantum?: number;
}

export const PROCESS_COLORS = [
  '#2563EB', // Cobalt Blue
  '#059669', // Emerald
  '#D97706', // Amber
  '#0D9488', // Teal
  '#DC2626', // Coral Red
  '#4F46E5', // Indigo
  '#BE185D', // Rose
  '#475569', // Slate
];

export const ALGORITHM_META: Record<
  AlgorithmType,
  {
    shortLabel: string;
    fullName: string;
    preemptiveLabel?: string;
    dataStructure: 'FIFO Queue' | 'Circular Queue' | 'Priority Queue (Min-Heap)';
    supportsPreemption: boolean;
    supportsQuantum: boolean;
    complexity: string;
    summary: string;
  }
> = {
  FCFS: {
    shortLabel: 'FCFS',
    fullName: 'First Come First Served',
    dataStructure: 'FIFO Queue',
    supportsPreemption: false,
    supportsQuantum: false,
    complexity: 'O(n log n) sort · O(1) enqueue/dequeue',
    summary:
      'Dispatches processes strictly in arrival order using a standard FIFO queue. Simple and starvation-free, but vulnerable to the convoy effect when a long job arrives first.',
  },
  SJF: {
    shortLabel: 'SJF',
    fullName: 'Shortest Job First',
    preemptiveLabel: 'SRTF (Shortest Remaining Time First)',
    dataStructure: 'Priority Queue (Min-Heap)',
    supportsPreemption: true,
    supportsQuantum: false,
    complexity: 'O(n log n) heap extract · O(log n) push',
    summary:
      'Selects the ready process with the smallest burst (or remaining) time from a min-heap priority queue. Minimizes average waiting time, though long jobs risk starvation.',
  },
  RR: {
    shortLabel: 'Round Robin',
    fullName: 'Round Robin',
    dataStructure: 'Circular Queue',
    supportsPreemption: false,
    supportsQuantum: true,
    complexity: 'O(1) queue rotation per quantum',
    summary:
      'Gives each ready process a fixed CPU time slice (quantum) in FIFO rotation. Balances responsiveness and fairness, ideal for interactive time-sharing systems.',
  },
  PRIORITY: {
    shortLabel: 'Priority',
    fullName: 'Priority Scheduling',
    preemptiveLabel: 'Preemptive Priority',
    dataStructure: 'Priority Queue (Min-Heap)',
    supportsPreemption: true,
    supportsQuantum: false,
    complexity: 'O(n log n) heap extract · O(log n) push',
    summary:
      'Runs the highest-priority ready job first (lower integer = higher priority) using a min-heap priority queue. Critical tasks complete quickly, though low-priority tasks may starve without aging.',
  },
};
