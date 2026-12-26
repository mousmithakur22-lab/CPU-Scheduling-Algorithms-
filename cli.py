"""Standalone terminal CLI for the Python CPU Scheduling Simulator.

Usage:
    python cli.py
"""

from typing import List

from models import ALGORITHM_META, PROCESS_COLORS, ProcessInput
from scheduler import PRESETS, compare_all_algorithms, hydrate_preset, run_simulation


def print_result(result: dict) -> None:
    print("\n" + "=" * 72)
    title = ALGORITHM_META[result["algorithm"]]["fullName"]
    if result["preemptive"]:
        title += " (Preemptive)"
    if result["algorithm"] == "RR":
        title += f" (q={result['quantum']})"
    print(f"Algorithm      : {title}")
    print(f"Data Structure : {result['dataStructureUsed']}")
    print("=" * 72)

    # Text Gantt chart
    print("\nGantt Chart:")
    line = " | ".join(
        f"{seg['name']} [{seg['start']}-{seg['end']}]" for seg in result["segments"]
    )
    print(f"  {line}")

    # Process table
    print("\nProcess Metrics:")
    print(f"  {'PID':<5} {'AT':>4} {'BT':>4} {'PRI':>4} {'CT':>4} {'TAT':>5} {'WT':>4} {'RT':>4}")
    print("  " + "-" * 42)
    for r in result["results"]:
        print(
            f"  {r['name']:<5} {r['arrivalTime']:>4} {r['burstTime']:>4} "
            f"{r['priority']:>4} {r['completionTime']:>4} {r['turnaroundTime']:>5} "
            f"{r['waitingTime']:>4} {r['responseTime']:>4}"
        )

    m = result["metrics"]
    print("\nSummary:")
    print(f"  Avg Waiting Time    : {m['avgWaitingTime']:.2f}")
    print(f"  Avg Turnaround Time : {m['avgTurnaroundTime']:.2f}")
    print(f"  Avg Response Time   : {m['avgResponseTime']:.2f}")
    print(f"  CPU Utilization     : {m['cpuUtilization']:.1f}%")
    print(f"  Context Switches    : {m['contextSwitches']}")


def read_custom_processes() -> List[ProcessInput]:
    count = max(1, min(10, int(input("Number of processes (1-10): ").strip() or "4")))
    items: List[ProcessInput] = []
    for i in range(count):
        print(f"\nProcess P{i + 1}:")
        at = int(input("  Arrival Time (default 0): ").strip() or "0")
        bt = int(input("  Burst Time (default 3): ").strip() or "3")
        pri = int(input("  Priority (1 = highest, default 1): ").strip() or "1")
        items.append(
            ProcessInput(
                id=f"P{i + 1}",
                name=f"P{i + 1}",
                arrivalTime=max(0, at),
                burstTime=max(1, bt),
                priority=max(1, pri),
                color=PROCESS_COLORS[i % len(PROCESS_COLORS)],
            )
        )
    return items


def main() -> None:
    print("CPU Scheduling Simulator (Pure Python CLI)")
    print("1. Use Default Preset (P1..P4)")
    print("2. Enter Custom Processes")
    choice = input("Select (1/2) [1]: ").strip() or "1"

    processes = hydrate_preset(PRESETS[0]) if choice == "1" else read_custom_processes()

    print("\nChoose Algorithm:")
    print("1. FCFS (FIFO Queue)")
    print("2. SJF Non-Preemptive (Min-Heap)")
    print("3. SJF Preemptive / SRTF (Min-Heap)")
    print("4. Round Robin (Circular Queue)")
    print("5. Priority Non-Preemptive (Min-Heap)")
    print("6. Priority Preemptive (Min-Heap)")
    print("7. Compare All Algorithms")
    algo_choice = input("Select (1-7) [1]: ").strip() or "1"

    if algo_choice == "7":
        q = int(input("Round Robin quantum [2]: ").strip() or "2")
        print(f"\n{'Algorithm':<28} {'Avg WT':>8} {'Avg TAT':>8} {'Avg RT':>8} {'CS':>4}")
        print("-" * 60)
        for entry in compare_all_algorithms(processes, quantum=q):
            m = entry["result"]["metrics"]
            print(
                f"{entry['label']:<28} {m['avgWaitingTime']:>8.2f} "
                f"{m['avgTurnaroundTime']:>8.2f} {m['avgResponseTime']:>8.2f} "
                f"{m['contextSwitches']:>4}"
            )
        return

    mapping = {
        "1": ("FCFS", False),
        "2": ("SJF", False),
        "3": ("SJF", True),
        "4": ("RR", False),
        "5": ("PRIORITY", False),
        "6": ("PRIORITY", True),
    }
    algo, preemptive = mapping.get(algo_choice, ("FCFS", False))
    quantum = 2
    if algo == "RR":
        quantum = int(input("Time Quantum [2]: ").strip() or "2")

    result = run_simulation(processes, algorithm=algo, preemptive=preemptive, quantum=quantum)
    print_result(result)


if __name__ == "__main__":
    main()
