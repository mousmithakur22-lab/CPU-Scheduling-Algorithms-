"""Deterministic CPU scheduling engine implemented in pure Python.

Supports:
- FCFS (First Come First Served) via FIFO Queue
- SJF / SRTF (Shortest Job First, non-preemptive & preemptive) via Min-Heap Priority Queue
- Round Robin (configurable time quantum) via Circular/FIFO Queue
- Priority Scheduling (non-preemptive & preemptive) via Min-Heap Priority Queue
"""

import csv
import io
from typing import Any, Dict, List, Optional, Tuple

from data_structures import LinkedList, PriorityQueue, Queue
from models import (
    ALGORITHM_META,
    PROCESS_COLORS,
    VALID_ALGORITHMS,
    ProcessInput,
    RuntimePCB,
)

PRESETS: List[Dict[str, Any]] = [
    {
        "id": "balanced",
        "label": "Default",
        "summary": "Matches the classic 4-process workload with staggered arrivals.",
        "recommendedAlgorithm": "FCFS",
        "recommendedQuantum": 2,
        "processes": [
            {"id": "P1", "name": "P1", "arrivalTime": 0, "burstTime": 4, "priority": 2},
            {"id": "P2", "name": "P2", "arrivalTime": 1, "burstTime": 2, "priority": 1},
            {"id": "P3", "name": "P3", "arrivalTime": 3, "burstTime": 6, "priority": 3},
            {"id": "P4", "name": "P4", "arrivalTime": 0, "burstTime": 5, "priority": 2},
        ],
    },
    {
        "id": "convoy",
        "label": "Convoy Effect",
        "summary": "One long process arrives first and blocks three short processes under FCFS.",
        "recommendedAlgorithm": "SJF",
        "recommendedQuantum": 2,
        "processes": [
            {"id": "P1", "name": "P1", "arrivalTime": 0, "burstTime": 12, "priority": 3},
            {"id": "P2", "name": "P2", "arrivalTime": 1, "burstTime": 2, "priority": 1},
            {"id": "P3", "name": "P3", "arrivalTime": 2, "burstTime": 1, "priority": 2},
            {"id": "P4", "name": "P4", "arrivalTime": 3, "burstTime": 2, "priority": 1},
        ],
    },
    {
        "id": "preemption",
        "label": "Preemption Clash",
        "summary": "High-priority and short jobs arrive mid-execution to trigger preemption.",
        "recommendedAlgorithm": "PRIORITY",
        "recommendedQuantum": 2,
        "processes": [
            {"id": "P1", "name": "P1", "arrivalTime": 0, "burstTime": 7, "priority": 3},
            {"id": "P2", "name": "P2", "arrivalTime": 2, "burstTime": 3, "priority": 2},
            {"id": "P3", "name": "P3", "arrivalTime": 4, "burstTime": 1, "priority": 1},
            {"id": "P4", "name": "P4", "arrivalTime": 5, "burstTime": 4, "priority": 2},
            {"id": "P5", "name": "P5", "arrivalTime": 7, "burstTime": 2, "priority": 1},
        ],
    },
    {
        "id": "timeshare",
        "label": "Time-Sharing",
        "summary": "Evenly matched workloads ideal for comparing Round Robin quantum sizes.",
        "recommendedAlgorithm": "RR",
        "recommendedQuantum": 3,
        "processes": [
            {"id": "P1", "name": "P1", "arrivalTime": 0, "burstTime": 5, "priority": 2},
            {"id": "P2", "name": "P2", "arrivalTime": 0, "burstTime": 4, "priority": 3},
            {"id": "P3", "name": "P3", "arrivalTime": 1, "burstTime": 6, "priority": 1},
            {"id": "P4", "name": "P4", "arrivalTime": 2, "burstTime": 3, "priority": 2},
            {"id": "P5", "name": "P5", "arrivalTime": 3, "burstTime": 4, "priority": 4},
        ],
    },
]


def hydrate_preset(preset: Dict[str, Any]) -> List[ProcessInput]:
    """Attach stable display colors to a preset's process list."""
    result: List[ProcessInput] = []
    for idx, p in enumerate(preset["processes"]):
        result.append(
            ProcessInput(
                id=str(p["id"]),
                name=str(p["name"]),
                arrivalTime=int(p["arrivalTime"]),
                burstTime=int(p["burstTime"]),
                priority=int(p["priority"]),
                color=PROCESS_COLORS[idx % len(PROCESS_COLORS)],
            )
        )
    return result


def normalize_processes(raw_list: List[Dict[str, Any]]) -> List[ProcessInput]:
    """Sanitize untrusted JSON payloads into validated ProcessInput objects."""
    normalized: List[ProcessInput] = []
    for idx, raw in enumerate(raw_list[:10]):
        pid = str(raw.get("id") or f"P{idx + 1}").strip()[:12]
        name = str(raw.get("name") or pid).strip()[:12]
        try:
            arrival = int(raw.get("arrivalTime", 0))
        except (TypeError, ValueError):
            arrival = 0
        try:
            burst = int(raw.get("burstTime", 1))
        except (TypeError, ValueError):
            burst = 1
        try:
            priority = int(raw.get("priority", 1))
        except (TypeError, ValueError):
            priority = 1
        color = str(raw.get("color") or PROCESS_COLORS[idx % len(PROCESS_COLORS)])
        if not color.startswith("#") or len(color) not in (4, 7):
            color = PROCESS_COLORS[idx % len(PROCESS_COLORS)]

        normalized.append(
            ProcessInput(
                id=pid,
                name=name,
                arrivalTime=max(0, min(40, arrival)),
                burstTime=max(1, min(25, burst)),
                priority=max(1, min(10, priority)),
                color=color,
            )
        )
    return normalized


def _build_queue_snapshot(
    items: List[RuntimePCB],
    algorithm: str,
    preemptive: bool,
) -> List[Dict[str, Any]]:
    snapshot: List[Dict[str, Any]] = []
    for pcb in items:
        key_label = "Arrival"
        key_value = pcb.arrival_time
        if algorithm == "SJF":
            key_label = "Remaining" if preemptive else "Burst"
            key_value = pcb.remaining if preemptive else pcb.burst_time
        elif algorithm == "PRIORITY":
            key_label = "Priority"
            key_value = pcb.priority
        elif algorithm == "RR":
            key_label = "Rem"
            key_value = pcb.remaining

        snapshot.append(
            {
                "id": pcb.id,
                "name": pcb.name,
                "color": pcb.color,
                "remaining": pcb.remaining,
                "priority": pcb.priority,
                "arrivalTime": pcb.arrival_time,
                "keyLabel": key_label,
                "keyValue": key_value,
            }
        )
    return snapshot


def _snapshot_pcb_list(pcb_list: LinkedList[RuntimePCB]) -> List[Dict[str, Any]]:
    nodes: List[Dict[str, Any]] = []
    for node in pcb_list.to_list():
        pcb = node.value
        nodes.append(
            {
                "id": pcb.id,
                "name": pcb.name,
                "color": pcb.color,
                "address": node.address,
                "nextAddress": node.next.address if node.next is not None else None,
                "arrivalTime": pcb.arrival_time,
                "burstTime": pcb.burst_time,
                "remaining": pcb.remaining,
                "executed": pcb.burst_time - pcb.remaining,
                "priority": pcb.priority,
                "state": pcb.state,
            }
        )
    return nodes


def run_simulation(
    input_processes: List[ProcessInput],
    algorithm: str,
    preemptive: bool = False,
    quantum: int = 2,
) -> Dict[str, Any]:
    """Execute a full tick-by-tick CPU scheduling simulation."""
    algo = algorithm.upper() if algorithm else "FCFS"
    if algo not in VALID_ALGORITHMS:
        algo = "FCFS"

    meta = ALGORITHM_META[algo]
    is_preemptive = bool(meta["supportsPreemption"] and preemptive)
    q = max(1, min(12, int(quantum)))
    data_structure_used = meta["dataStructure"]

    if not input_processes:
        return {
            "algorithm": algo,
            "preemptive": is_preemptive,
            "quantum": q,
            "dataStructureUsed": data_structure_used,
            "segments": [],
            "results": [],
            "metrics": {
                "avgWaitingTime": 0,
                "avgTurnaroundTime": 0,
                "avgResponseTime": 0,
                "cpuUtilization": 0,
                "throughput": 0,
                "totalTime": 0,
                "busyTime": 0,
                "idleTime": 0,
                "contextSwitches": 0,
            },
            "snapshots": [],
            "timeline": [],
        }

    # Build PCB singly-linked list preserving input order
    pcb_linked_list: LinkedList[RuntimePCB] = LinkedList()
    pcbs: List[RuntimePCB] = []
    for idx, p in enumerate(input_processes):
        pcb = RuntimePCB(
            id=p.id,
            name=p.name,
            color=p.color,
            arrival_time=max(0, int(p.arrivalTime)),
            burst_time=max(1, int(p.burstTime)),
            remaining=max(1, int(p.burstTime)),
            priority=max(1, int(p.priority)),
            order_index=idx,
            state="Waiting",
        )
        pcb_linked_list.append(pcb)
        pcbs.append(pcb)

    arrivals = sorted(pcbs, key=lambda x: (x.arrival_time, x.order_index))

    # Ready Queue / Priority Queue Min-Heap
    fifo_queue: Queue[RuntimePCB] = Queue()

    def heap_key(pcb: RuntimePCB) -> Tuple[int, int, int]:
        if algo == "SJF":
            primary = pcb.remaining if is_preemptive else pcb.burst_time
            return (primary, pcb.arrival_time, pcb.order_index)
        if algo == "PRIORITY":
            return (pcb.priority, pcb.arrival_time, pcb.order_index)
        return (pcb.arrival_time, pcb.order_index, 0)

    priority_queue: PriorityQueue[RuntimePCB] = PriorityQueue(heap_key)

    def enqueue_ready(pcb: RuntimePCB) -> None:
        pcb.state = "Ready"
        if algo in ("FCFS", "RR"):
            fifo_queue.enqueue(pcb)
        else:
            priority_queue.push(pcb)

    def dequeue_ready() -> Optional[RuntimePCB]:
        if algo in ("FCFS", "RR"):
            return fifo_queue.dequeue()
        return priority_queue.pop()

    def peek_ready() -> Optional[RuntimePCB]:
        if algo in ("FCFS", "RR"):
            return fifo_queue.peek()
        return priority_queue.peek()

    def ready_items() -> List[RuntimePCB]:
        if algo in ("FCFS", "RR"):
            return fifo_queue.to_list()
        return priority_queue.to_heap_list()

    def record_snapshot(
        t: int,
        running: Optional[RuntimePCB],
        event_note: str,
        q_used: int,
    ) -> Dict[str, Any]:
        return {
            "time": t,
            "runningPid": running.id if running else None,
            "runningName": running.name if running else "Idle",
            "runningColor": running.color if running else "#94A3B8",
            "eventNote": event_note,
            "quantumUsed": q_used,
            "readyStructure": _build_queue_snapshot(ready_items(), algo, is_preemptive),
            "pcbList": _snapshot_pcb_list(pcb_linked_list),
            "remainingById": {p.id: p.remaining for p in pcbs},
            "executedById": {p.id: p.burst_time - p.remaining for p in pcbs},
            "stateById": {p.id: p.state for p in pcbs},
        }

    total_burst_sum = sum(p.burst_time for p in pcbs)
    last_arrival = arrivals[-1].arrival_time
    safety_cap = last_arrival + total_burst_sum + 50

    time_tick = 0
    arrival_cursor = 0
    completed_count = 0
    current: Optional[RuntimePCB] = None
    quantum_used = 0
    context_switches = 0
    last_non_idle_pid: Optional[str] = None

    timeline: List[Optional[str]] = []
    segments: List[Dict[str, Any]] = []
    snapshots: List[Dict[str, Any]] = []

    def push_timeline_tick(pcb: Optional[RuntimePCB], tick_start: int) -> None:
        pid = pcb.id if pcb else None
        timeline.append(pid)
        if segments and segments[-1]["pid"] == pid:
            segments[-1]["end"] = tick_start + 1
        else:
            segments.append(
                {
                    "pid": pid,
                    "name": pcb.name if pcb else "Idle",
                    "color": pcb.color if pcb else "#94A3B8",
                    "start": tick_start,
                    "end": tick_start + 1,
                }
            )

    while completed_count < len(pcbs) and time_tick < safety_cap:
        events: List[str] = []

        # 1. Admit all processes arriving at current time t
        newly_arrived: List[str] = []
        while arrival_cursor < len(arrivals) and arrivals[arrival_cursor].arrival_time <= time_tick:
            proc = arrivals[arrival_cursor]
            enqueue_ready(proc)
            newly_arrived.append(proc.name)
            arrival_cursor += 1
        if newly_arrived:
            events.append(f"{', '.join(newly_arrived)} arrived")

        # 2. Round Robin quantum expiration (new arrivals already enqueued first)
        if current is not None and algo == "RR" and quantum_used >= q:
            expired_name = current.name
            if peek_ready() is not None:
                enqueue_ready(current)
                current = None
                quantum_used = 0
                if segments:
                    segments[-1]["reason"] = "Quantum expired"
                events.append(f"{expired_name} quantum expired")
            else:
                quantum_used = 0
                events.append(f"{expired_name} continued (queue empty)")

        # 3. Preemptive SJF (SRTF) or Preemptive Priority check
        if current is not None and is_preemptive:
            candidate = peek_ready()
            if candidate is not None and heap_key(candidate) < heap_key(current):
                preempted_name = current.name
                enqueue_ready(current)
                current = None
                quantum_used = 0
                if segments:
                    segments[-1]["reason"] = f"Preempted by {candidate.name}"
                events.append(f"{candidate.name} preempted {preempted_name}")

        # 4. Dispatch next ready process if CPU is idle
        if current is None:
            next_pcb = dequeue_ready()
            if next_pcb is not None:
                if last_non_idle_pid is not None and last_non_idle_pid != next_pcb.id:
                    context_switches += 1
                last_non_idle_pid = next_pcb.id
                current = next_pcb
                current.state = "Running"
                quantum_used = 0
                if current.first_start_time is None:
                    current.first_start_time = time_tick
                events.append(f"Dispatched {current.name}")
            else:
                events.append("CPU idle")

        snapshots.append(
            record_snapshot(time_tick, current, " · ".join(events), quantum_used)
        )

        # 5. Execute 1 tick [t, t+1)
        push_timeline_tick(current, time_tick)
        if current is not None:
            current.remaining -= 1
            quantum_used += 1
            if current.remaining == 0:
                current.completion_time = time_tick + 1
                current.state = "Done"
                if segments:
                    segments[-1]["reason"] = "Completed"
                completed_count += 1
                current = None
                quantum_used = 0

        time_tick += 1

    # Final completed snapshot
    snapshots.append(record_snapshot(time_tick, None, "Simulation complete", 0))

    # Per-process metrics
    results: List[Dict[str, Any]] = []
    for pcb in pcbs:
        ct = pcb.completion_time if pcb.completion_time is not None else time_tick
        fst = pcb.first_start_time if pcb.first_start_time is not None else pcb.arrival_time
        tat = ct - pcb.arrival_time
        wt = max(0, tat - pcb.burst_time)
        rt = max(0, fst - pcb.arrival_time)
        results.append(
            {
                "id": pcb.id,
                "name": pcb.name,
                "color": pcb.color,
                "arrivalTime": pcb.arrival_time,
                "burstTime": pcb.burst_time,
                "priority": pcb.priority,
                "firstStartTime": fst,
                "completionTime": ct,
                "turnaroundTime": tat,
                "waitingTime": wt,
                "responseTime": rt,
            }
        )

    n = len(results)
    busy_time = sum(1 for pid in timeline if pid is not None)
    idle_time = time_tick - busy_time

    return {
        "algorithm": algo,
        "preemptive": is_preemptive,
        "quantum": q,
        "dataStructureUsed": data_structure_used,
        "segments": segments,
        "results": results,
        "metrics": {
            "avgWaitingTime": sum(r["waitingTime"] for r in results) / n if n else 0,
            "avgTurnaroundTime": sum(r["turnaroundTime"] for r in results) / n if n else 0,
            "avgResponseTime": sum(r["responseTime"] for r in results) / n if n else 0,
            "cpuUtilization": (busy_time / time_tick) * 100 if time_tick else 0,
            "throughput": n / time_tick if time_tick else 0,
            "totalTime": time_tick,
            "busyTime": busy_time,
            "idleTime": idle_time,
            "contextSwitches": context_switches,
        },
        "snapshots": snapshots,
        "timeline": timeline,
    }


def compare_all_algorithms(
    processes: List[ProcessInput],
    quantum: int = 2,
) -> List[Dict[str, Any]]:
    """Run all 6 scheduling configurations side-by-side against the same workload."""
    q = max(1, min(12, int(quantum)))
    configs = [
        ("FCFS", "FCFS", "FCFS", False),
        ("SJF", "SJF (Non-preemptive)", "SJF", False),
        ("SRTF", "SJF (SRTF Preemptive)", "SJF", True),
        ("RR", f"Round Robin (q={q})", "RR", False),
        ("PRIORITY", "Priority (Non-preemptive)", "PRIORITY", False),
        ("PRIORITY_P", "Priority (Preemptive)", "PRIORITY", True),
    ]
    entries: List[Dict[str, Any]] = []
    for key, label, algo, is_preemp in configs:
        entries.append(
            {
                "key": key,
                "label": label,
                "algorithm": algo,
                "preemptive": is_preemp,
                "result": run_simulation(processes, algo, preemptive=is_preemp, quantum=q),
            }
        )
    return entries


def export_results_csv(results: List[Dict[str, Any]]) -> str:
    """Serialize per-process simulation metrics as a CSV string."""
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "PID",
            "Arrival Time",
            "Burst Time",
            "Priority",
            "First Start",
            "Completion Time",
            "Turnaround Time",
            "Waiting Time",
            "Response Time",
        ]
    )
    for r in results:
        writer.writerow(
            [
                r["name"],
                r["arrivalTime"],
                r["burstTime"],
                r["priority"],
                r["firstStartTime"],
                r["completionTime"],
                r["turnaroundTime"],
                r["waitingTime"],
                r["responseTime"],
            ]
        )
    return output.getvalue()
