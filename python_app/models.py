"""Data models, types, and metadata for the Python CPU Scheduling Simulator."""

from dataclasses import asdict, dataclass
from typing import Any, Dict, List, Optional

PROCESS_COLORS: List[str] = [
    "#2563EB",  # Cobalt Blue
    "#059669",  # Emerald
    "#D97706",  # Amber
    "#0D9488",  # Teal
    "#DC2626",  # Coral Red
    "#4F46E5",  # Indigo
    "#BE185D",  # Rose
    "#475569",  # Slate
]

VALID_ALGORITHMS = ("FCFS", "SJF", "RR", "PRIORITY")

ALGORITHM_META: Dict[str, Dict[str, Any]] = {
    "FCFS": {
        "shortLabel": "FCFS",
        "fullName": "First Come First Served",
        "preemptiveLabel": None,
        "dataStructure": "FIFO Queue",
        "supportsPreemption": False,
        "supportsQuantum": False,
        "complexity": "O(n log n) sort · O(1) enqueue/dequeue",
        "summary": (
            "Dispatches processes strictly in arrival order using a standard FIFO queue. "
            "Simple and starvation-free, but vulnerable to the convoy effect when a long job arrives first."
        ),
    },
    "SJF": {
        "shortLabel": "SJF",
        "fullName": "Shortest Job First",
        "preemptiveLabel": "SRTF (Shortest Remaining Time First)",
        "dataStructure": "Priority Queue (Min-Heap)",
        "supportsPreemption": True,
        "supportsQuantum": False,
        "complexity": "O(n log n) heap extract · O(log n) push",
        "summary": (
            "Selects the ready process with the smallest burst (or remaining) time from a min-heap priority queue. "
            "Minimizes average waiting time, though long jobs risk starvation."
        ),
    },
    "RR": {
        "shortLabel": "Round Robin",
        "fullName": "Round Robin",
        "preemptiveLabel": None,
        "dataStructure": "Circular Queue",
        "supportsPreemption": False,
        "supportsQuantum": True,
        "complexity": "O(1) queue rotation per quantum",
        "summary": (
            "Gives each ready process a fixed CPU time slice (quantum) in FIFO rotation. "
            "Balances responsiveness and fairness, ideal for interactive time-sharing systems."
        ),
    },
    "PRIORITY": {
        "shortLabel": "Priority",
        "fullName": "Priority Scheduling",
        "preemptiveLabel": "Preemptive Priority",
        "dataStructure": "Priority Queue (Min-Heap)",
        "supportsPreemption": True,
        "supportsQuantum": False,
        "complexity": "O(n log n) heap extract · O(log n) push",
        "summary": (
            "Runs the highest-priority ready job first (lower integer = higher priority) using a min-heap priority queue. "
            "Critical tasks complete quickly, though low-priority tasks may starve without aging."
        ),
    },
}


@dataclass
class ProcessInput:
    """User-supplied process definition."""

    id: str
    name: str
    arrivalTime: int
    burstTime: int
    priority: int  # Lower integer = higher priority (1 is highest)
    color: str

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class RuntimePCB:
    """Internal Process Control Block used during simulation."""

    id: str
    name: str
    color: str
    arrival_time: int
    burst_time: int
    remaining: int
    priority: int
    order_index: int
    first_start_time: Optional[int] = None
    completion_time: Optional[int] = None
    state: str = "Waiting"  # Waiting | Ready | Running | Done
