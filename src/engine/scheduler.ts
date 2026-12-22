import {
  ALGORITHM_META,
  AlgorithmType,
  GanttSegment,
  LinkedListNodeSnapshot,
  PROCESS_COLORS,
  PresetScenario,
  ProcessInput,
  ProcessLifecycleState,
  ProcessResult,
  QueueSnapshotItem,
  SimulationResult,
  TickSnapshot,
} from '../types/scheduler';
import { LinkedList, PriorityQueue, Queue } from './dataStructures';

interface RuntimePCB {
  id: string;
  name: string;
  color: string;
  arrivalTime: number;
  burstTime: number;
  remaining: number;
  priority: number;
  orderIndex: number;
  firstStartTime: number | null;
  completionTime: number | null;
  state: ProcessLifecycleState;
}

export const PRESETS: PresetScenario[] = [
  {
    id: 'balanced',
    label: 'Default',
    summary: 'Matches the classic 4-process workload with staggered arrivals.',
    recommendedAlgorithm: 'FCFS',
    recommendedQuantum: 2,
    processes: [
      { id: 'P1', name: 'P1', arrivalTime: 0, burstTime: 4, priority: 2 },
      { id: 'P2', name: 'P2', arrivalTime: 1, burstTime: 2, priority: 1 },
      { id: 'P3', name: 'P3', arrivalTime: 3, burstTime: 6, priority: 3 },
      { id: 'P4', name: 'P4', arrivalTime: 0, burstTime: 5, priority: 2 },
    ],
  },
  {
    id: 'convoy',
    label: 'Convoy Effect',
    summary: 'One long process arrives first and blocks three short processes under FCFS.',
    recommendedAlgorithm: 'SJF',
    recommendedQuantum: 2,
    processes: [
      { id: 'P1', name: 'P1', arrivalTime: 0, burstTime: 12, priority: 3 },
      { id: 'P2', name: 'P2', arrivalTime: 1, burstTime: 2, priority: 1 },
      { id: 'P3', name: 'P3', arrivalTime: 2, burstTime: 1, priority: 2 },
      { id: 'P4', name: 'P4', arrivalTime: 3, burstTime: 2, priority: 1 },
    ],
  },
  {
    id: 'preemption',
    label: 'Preemption Clash',
    summary: 'High-priority and short jobs arrive mid-execution to trigger preemption.',
    recommendedAlgorithm: 'PRIORITY',
    recommendedQuantum: 2,
    processes: [
      { id: 'P1', name: 'P1', arrivalTime: 0, burstTime: 7, priority: 3 },
      { id: 'P2', name: 'P2', arrivalTime: 2, burstTime: 3, priority: 2 },
      { id: 'P3', name: 'P3', arrivalTime: 4, burstTime: 1, priority: 1 },
      { id: 'P4', name: 'P4', arrivalTime: 5, burstTime: 4, priority: 2 },
      { id: 'P5', name: 'P5', arrivalTime: 7, burstTime: 2, priority: 1 },
    ],
  },
  {
    id: 'timeshare',
    label: 'Time-Sharing',
    summary: 'Evenly matched workloads ideal for comparing Round Robin quantum sizes.',
    recommendedAlgorithm: 'RR',
    recommendedQuantum: 3,
    processes: [
      { id: 'P1', name: 'P1', arrivalTime: 0, burstTime: 5, priority: 2 },
      { id: 'P2', name: 'P2', arrivalTime: 0, burstTime: 4, priority: 3 },
      { id: 'P3', name: 'P3', arrivalTime: 1, burstTime: 6, priority: 1 },
      { id: 'P4', name: 'P4', arrivalTime: 2, burstTime: 3, priority: 2 },
      { id: 'P5', name: 'P5', arrivalTime: 3, burstTime: 4, priority: 4 },
    ],
  },
];

export function hydratePreset(preset: PresetScenario): ProcessInput[] {
  return preset.processes.map((p, idx) => ({
    ...p,
    color: PROCESS_COLORS[idx % PROCESS_COLORS.length],
  }));
}

function buildQueueSnapshot(
  items: RuntimePCB[],
  algorithm: AlgorithmType,
  preemptive: boolean
): QueueSnapshotItem[] {
  return items.map((pcb) => {
    let keyLabel = 'Arrival';
    let keyValue = pcb.arrivalTime;
    if (algorithm === 'SJF') {
      keyLabel = preemptive ? 'Remaining' : 'Burst';
      keyValue = preemptive ? pcb.remaining : pcb.burstTime;
    } else if (algorithm === 'PRIORITY') {
      keyLabel = 'Priority';
      keyValue = pcb.priority;
    } else if (algorithm === 'RR') {
      keyLabel = 'Rem';
      keyValue = pcb.remaining;
    }
    return {
      id: pcb.id,
      name: pcb.name,
      color: pcb.color,
      remaining: pcb.remaining,
      priority: pcb.priority,
      arrivalTime: pcb.arrivalTime,
      keyLabel,
      keyValue,
    };
  });
}

function snapshotPCBList(list: LinkedList<RuntimePCB>): LinkedListNodeSnapshot[] {
  return list.toArray().map((node) => {
    const pcb = node.value;
    return {
      id: pcb.id,
      name: pcb.name,
      color: pcb.color,
      address: node.address,
      nextAddress: node.next ? node.next.address : null,
      arrivalTime: pcb.arrivalTime,
      burstTime: pcb.burstTime,
      remaining: pcb.remaining,
      executed: pcb.burstTime - pcb.remaining,
      priority: pcb.priority,
      state: pcb.state,
    };
  });
}

export function runSimulation(
  inputProcesses: ProcessInput[],
  algorithm: AlgorithmType,
  options?: { preemptive?: boolean; quantum?: number }
): SimulationResult {
  const preemptive =
    ALGORITHM_META[algorithm].supportsPreemption && Boolean(options?.preemptive);
  const quantum = Math.max(1, Math.floor(options?.quantum ?? 2));
  const dataStructureUsed = ALGORITHM_META[algorithm].dataStructure;

  if (inputProcesses.length === 0) {
    return {
      algorithm,
      preemptive,
      quantum,
      dataStructureUsed,
      segments: [],
      results: [],
      metrics: {
        avgWaitingTime: 0,
        avgTurnaroundTime: 0,
        avgResponseTime: 0,
        cpuUtilization: 0,
        throughput: 0,
        totalTime: 0,
        busyTime: 0,
        idleTime: 0,
        contextSwitches: 0,
      },
      snapshots: [],
      timeline: [],
    };
  }

  // Build PCB Linked List preserving user order
  const pcbLinkedList = new LinkedList<RuntimePCB>();
  const pcbs: RuntimePCB[] = [];
  inputProcesses.forEach((p, idx) => {
    const pcb: RuntimePCB = {
      id: p.id,
      name: p.name,
      color: p.color,
      arrivalTime: Math.max(0, Math.floor(p.arrivalTime)),
      burstTime: Math.max(1, Math.floor(p.burstTime)),
      remaining: Math.max(1, Math.floor(p.burstTime)),
      priority: Math.max(1, Math.floor(p.priority)),
      orderIndex: idx,
      firstStartTime: null,
      completionTime: null,
      state: 'Waiting',
    };
    pcbLinkedList.append(pcb);
    pcbs.push(pcb);
  });

  // Sort arrivals stably by arrivalTime, then original list order
  const arrivals = [...pcbs].sort((a, b) =>
    a.arrivalTime !== b.arrivalTime ? a.arrivalTime - b.arrivalTime : a.orderIndex - b.orderIndex
  );

  // Ready data structures (actual textbook implementations)
  const fifoQueue = new Queue<RuntimePCB>();
  const heapCompare = (a: RuntimePCB, b: RuntimePCB): number => {
    if (algorithm === 'SJF') {
      const valA = preemptive ? a.remaining : a.burstTime;
      const valB = preemptive ? b.remaining : b.burstTime;
      if (valA !== valB) return valA - valB;
    } else if (algorithm === 'PRIORITY') {
      if (a.priority !== b.priority) return a.priority - b.priority;
    }
    if (a.arrivalTime !== b.arrivalTime) return a.arrivalTime - b.arrivalTime;
    return a.orderIndex - b.orderIndex;
  };
  const priorityQueue = new PriorityQueue<RuntimePCB>(heapCompare);

  const enqueueReady = (pcb: RuntimePCB) => {
    pcb.state = 'Ready';
    if (algorithm === 'FCFS' || algorithm === 'RR') {
      fifoQueue.enqueue(pcb);
    } else {
      priorityQueue.push(pcb);
    }
  };

  const dequeueReady = (): RuntimePCB | undefined => {
    if (algorithm === 'FCFS' || algorithm === 'RR') {
      return fifoQueue.dequeue();
    }
    return priorityQueue.pop();
  };

  const peekReady = (): RuntimePCB | undefined => {
    if (algorithm === 'FCFS' || algorithm === 'RR') {
      return fifoQueue.peek();
    }
    return priorityQueue.peek();
  };

  const readySnapshotItems = (): RuntimePCB[] => {
    if (algorithm === 'FCFS' || algorithm === 'RR') {
      return fifoQueue.toArray();
    }
    return priorityQueue.toHeapArray();
  };

  const recordSnapshot = (
    time: number,
    running: RuntimePCB | null,
    eventNote: string,
    quantumUsed: number
  ): TickSnapshot => {
    const remainingById: Record<string, number> = {};
    const executedById: Record<string, number> = {};
    const stateById: Record<string, ProcessLifecycleState> = {};
    for (const pcb of pcbs) {
      remainingById[pcb.id] = pcb.remaining;
      executedById[pcb.id] = pcb.burstTime - pcb.remaining;
      stateById[pcb.id] = pcb.state;
    }
    return {
      time,
      runningPid: running ? running.id : null,
      runningName: running ? running.name : 'Idle',
      runningColor: running ? running.color : '#94A3B8',
      eventNote,
      quantumUsed,
      readyStructure: buildQueueSnapshot(readySnapshotItems(), algorithm, preemptive),
      pcbList: snapshotPCBList(pcbLinkedList),
      remainingById,
      executedById,
      stateById,
    };
  };

  const totalBurstSum = pcbs.reduce((sum, p) => sum + p.burstTime, 0);
  const lastArrival = arrivals[arrivals.length - 1].arrivalTime;
  const safetyCap = lastArrival + totalBurstSum + 50;

  let time = 0;
  let arrivalCursor = 0;
  let completedCount = 0;
  let current: RuntimePCB | null = null;
  let quantumUsed = 0;
  let contextSwitches = 0;
  let lastNonIdlePid: string | null = null;

  const timeline: Array<string | null> = [];
  const segments: GanttSegment[] = [];
  const snapshots: TickSnapshot[] = [];

  const pushTimelineTick = (pcb: RuntimePCB | null, tickStart: number) => {
    timeline.push(pcb ? pcb.id : null);
    const pid = pcb ? pcb.id : null;
    const prev = segments[segments.length - 1];
    if (prev && prev.pid === pid) {
      prev.end = tickStart + 1;
    } else {
      segments.push({
        pid,
        name: pcb ? pcb.name : 'Idle',
        color: pcb ? pcb.color : '#94A3B8',
        start: tickStart,
        end: tickStart + 1,
      });
    }
  };

  while (completedCount < pcbs.length && time < safetyCap) {
    const events: string[] = [];

    // 1. Admit all processes arriving at current time t
    const newlyArrived: string[] = [];
    while (arrivalCursor < arrivals.length && arrivals[arrivalCursor].arrivalTime <= time) {
      const p = arrivals[arrivalCursor];
      enqueueReady(p);
      newlyArrived.push(p.name);
      arrivalCursor++;
    }
    if (newlyArrived.length > 0) {
      events.push(`${newlyArrived.join(', ')} arrived`);
    }

    // 2. If Round Robin quantum expired, re-enqueue after admitting new arrivals (standard textbook order)
    if (current && algorithm === 'RR' && quantumUsed >= quantum) {
      const expiredName = current.name;
      if (peekReady()) {
        enqueueReady(current);
        current = null;
        quantumUsed = 0;
        if (segments.length > 0) segments[segments.length - 1].reason = 'Quantum expired';
        events.push(`${expiredName} quantum expired`);
      } else {
        // Sole process keeps CPU for another quantum without unnecessary context switch
        quantumUsed = 0;
        events.push(`${expiredName} continued (queue empty)`);
      }
    }

    // 3. If preemptive SJF (SRTF) or Priority, check if top of min-heap beats current running process
    if (current && preemptive) {
      const candidate = peekReady();
      if (candidate && heapCompare(candidate, current) < 0) {
        const preemptedName = current.name;
        enqueueReady(current);
        current = null;
        quantumUsed = 0;
        if (segments.length > 0) segments[segments.length - 1].reason = `Preempted by ${candidate.name}`;
        events.push(`${candidate.name} preempted ${preemptedName}`);
      }
    }

    // 4. Dispatch next process if CPU is idle
    if (!current) {
      const next = dequeueReady();
      if (next) {
        if (lastNonIdlePid !== null && lastNonIdlePid !== next.id) {
          contextSwitches++;
        }
        lastNonIdlePid = next.id;
        current = next;
        current.state = 'Running';
        quantumUsed = 0;
        if (current.firstStartTime === null) {
          current.firstStartTime = time;
        }
        events.push(`Dispatched ${current.name}`);
      } else {
        events.push('CPU idle');
      }
    }

    // Capture snapshot at start of tick [t, t+1) after dispatch decisions
    snapshots.push(
      recordSnapshot(time, current, events.join(' · '), quantumUsed)
    );

    // 5. Execute 1 tick [t, t+1)
    pushTimelineTick(current, time);
    if (current) {
      current.remaining -= 1;
      quantumUsed += 1;

      if (current.remaining === 0) {
        current.completionTime = time + 1;
        current.state = 'Done';
        if (segments.length > 0) segments[segments.length - 1].reason = 'Completed';
        completedCount++;
        current = null;
        quantumUsed = 0;
      }
    }

    time += 1;
  }

  // Final completed snapshot at t = totalTime
  snapshots.push(recordSnapshot(time, null, 'Simulation complete', 0));

  // Calculate per-process results
  const results: ProcessResult[] = pcbs.map((pcb) => {
    const completionTime = pcb.completionTime ?? time;
    const firstStartTime = pcb.firstStartTime ?? pcb.arrivalTime;
    const turnaroundTime = completionTime - pcb.arrivalTime;
    const waitingTime = Math.max(0, turnaroundTime - pcb.burstTime);
    const responseTime = Math.max(0, firstStartTime - pcb.arrivalTime);
    return {
      id: pcb.id,
      name: pcb.name,
      color: pcb.color,
      arrivalTime: pcb.arrivalTime,
      burstTime: pcb.burstTime,
      priority: pcb.priority,
      firstStartTime,
      completionTime,
      turnaroundTime,
      waitingTime,
      responseTime,
    };
  });

  const n = results.length;
  const totalWaiting = results.reduce((s, r) => s + r.waitingTime, 0);
  const totalTurnaround = results.reduce((s, r) => s + r.turnaroundTime, 0);
  const totalResponse = results.reduce((s, r) => s + r.responseTime, 0);
  const busyTime = timeline.filter((pid) => pid !== null).length;
  const idleTime = time - busyTime;

  return {
    algorithm,
    preemptive,
    quantum,
    dataStructureUsed,
    segments,
    results,
    metrics: {
      avgWaitingTime: n > 0 ? totalWaiting / n : 0,
      avgTurnaroundTime: n > 0 ? totalTurnaround / n : 0,
      avgResponseTime: n > 0 ? totalResponse / n : 0,
      cpuUtilization: time > 0 ? (busyTime / time) * 100 : 0,
      throughput: time > 0 ? n / time : 0,
      totalTime: time,
      busyTime,
      idleTime,
      contextSwitches,
    },
    snapshots,
    timeline,
  };
}

export interface ComparisonEntry {
  key: string;
  label: string;
  algorithm: AlgorithmType;
  preemptive: boolean;
  result: SimulationResult;
}

export function compareAllAlgorithms(
  processes: ProcessInput[],
  quantum: number
): ComparisonEntry[] {
  return [
    {
      key: 'FCFS',
      label: 'FCFS',
      algorithm: 'FCFS',
      preemptive: false,
      result: runSimulation(processes, 'FCFS'),
    },
    {
      key: 'SJF',
      label: 'SJF (Non-preemptive)',
      algorithm: 'SJF',
      preemptive: false,
      result: runSimulation(processes, 'SJF', { preemptive: false }),
    },
    {
      key: 'SRTF',
      label: 'SJF (SRTF Preemptive)',
      algorithm: 'SJF',
      preemptive: true,
      result: runSimulation(processes, 'SJF', { preemptive: true }),
    },
    {
      key: 'RR',
      label: `Round Robin (q=${quantum})`,
      algorithm: 'RR',
      preemptive: false,
      result: runSimulation(processes, 'RR', { quantum }),
    },
    {
      key: 'PRIORITY',
      label: 'Priority (Non-preemptive)',
      algorithm: 'PRIORITY',
      preemptive: false,
      result: runSimulation(processes, 'PRIORITY', { preemptive: false }),
    },
    {
      key: 'PRIORITY_P',
      label: 'Priority (Preemptive)',
      algorithm: 'PRIORITY',
      preemptive: true,
      result: runSimulation(processes, 'PRIORITY', { preemptive: true }),
    },
  ];
}
