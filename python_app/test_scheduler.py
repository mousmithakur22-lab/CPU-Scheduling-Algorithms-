"""Unit tests verifying Queue, PriorityQueue, LinkedList, and all scheduling algorithms."""

import unittest

from data_structures import LinkedList, PriorityQueue, Queue
from models import ProcessInput
from scheduler import (
    PRESETS,
    compare_all_algorithms,
    export_results_csv,
    hydrate_preset,
    run_simulation,
)


class TestDataStructures(unittest.TestCase):
    def test_fifo_queue(self) -> None:
        q: Queue[str] = Queue()
        self.assertTrue(q.is_empty())
        q.enqueue("P1")
        q.enqueue("P2")
        q.enqueue("P3")
        self.assertEqual(q.size, 3)
        self.assertEqual(q.peek(), "P1")
        self.assertEqual(q.dequeue(), "P1")
        self.assertEqual(q.to_list(), ["P2", "P3"])
        self.assertEqual(q.dequeue(), "P2")
        self.assertEqual(q.dequeue(), "P3")
        self.assertIsNone(q.dequeue())

    def test_min_heap_priority_queue(self) -> None:
        pq: PriorityQueue[tuple] = PriorityQueue(key_fn=lambda x: (x[1], x[0]))
        pq.push(("P1", 5))
        pq.push(("P2", 2))
        pq.push(("P3", 8))
        pq.push(("P4", 2))
        self.assertEqual(pq.peek(), ("P2", 2))
        ordered = [pq.pop() for _ in range(4)]
        self.assertEqual(ordered, [("P2", 2), ("P4", 2), ("P1", 5), ("P3", 8)])
        self.assertTrue(pq.is_empty())

    def test_pcb_linked_list(self) -> None:
        ll: LinkedList[str] = LinkedList()
        n1 = ll.append("P1")
        n2 = ll.append("P2")
        self.assertEqual(ll.size, 2)
        self.assertEqual(n1.address, "0x1040")
        self.assertEqual(n2.address, "0x1080")
        self.assertIs(n1.next, n2)
        self.assertIsNone(n2.next)


class TestScheduler(unittest.TestCase):
    def test_fcfs_default_preset(self) -> None:
        procs = hydrate_preset(PRESETS[0])
        res = run_simulation(procs, "FCFS")
        # Order: P1 (0-4), P4 (4-9), P2 (9-11), P3 (11-17)
        self.assertEqual(res["metrics"]["totalTime"], 17)
        self.assertEqual([s["name"] for s in res["segments"]], ["P1", "P4", "P2", "P3"])
        by_name = {r["name"]: r for r in res["results"]}
        self.assertEqual(by_name["P1"]["completionTime"], 4)
        self.assertEqual(by_name["P4"]["completionTime"], 9)
        self.assertEqual(by_name["P2"]["completionTime"], 11)
        self.assertEqual(by_name["P3"]["completionTime"], 17)
        self.assertEqual(res["metrics"]["contextSwitches"], 3)

    def test_sjf_beats_fcfs_on_convoy(self) -> None:
        convoy = hydrate_preset(PRESETS[1])
        fcfs = run_simulation(convoy, "FCFS")
        sjf = run_simulation(convoy, "SJF", preemptive=False)
        srtf = run_simulation(convoy, "SJF", preemptive=True)
        self.assertLess(srtf["metrics"]["avgWaitingTime"], fcfs["metrics"]["avgWaitingTime"])
        self.assertLessEqual(sjf["metrics"]["avgWaitingTime"], fcfs["metrics"]["avgWaitingTime"])

    def test_round_robin_quantum_rotation(self) -> None:
        procs = [
            ProcessInput("P1", "P1", 0, 5, 1, "#2563EB"),
            ProcessInput("P2", "P2", 0, 4, 1, "#059669"),
        ]
        res = run_simulation(procs, "RR", quantum=2)
        self.assertEqual([s["name"] for s in res["segments"]], ["P1", "P2", "P1", "P2", "P1"])
        self.assertEqual(res["metrics"]["totalTime"], 9)
        self.assertEqual(res["metrics"]["contextSwitches"], 4)

    def test_priority_preemptive(self) -> None:
        procs = [
            ProcessInput("P1", "P1", 0, 6, 3, "#2563EB"),
            ProcessInput("P2", "P2", 2, 2, 1, "#059669"),
        ]
        res = run_simulation(procs, "PRIORITY", preemptive=True)
        self.assertEqual([s["name"] for s in res["segments"]], ["P1", "P2", "P1"])
        by_name = {r["name"]: r for r in res["results"]}
        self.assertEqual(by_name["P2"]["completionTime"], 4)
        self.assertEqual(by_name["P2"]["waitingTime"], 0)

    def test_idle_gap_handling(self) -> None:
        procs = [ProcessInput("P1", "P1", 3, 2, 1, "#2563EB")]
        res = run_simulation(procs, "FCFS")
        self.assertEqual(res["segments"][0]["name"], "Idle")
        self.assertEqual(res["metrics"]["idleTime"], 3)
        self.assertEqual(res["metrics"]["busyTime"], 2)
        self.assertAlmostEqual(res["metrics"]["cpuUtilization"], 40.0)

    def test_compare_and_csv(self) -> None:
        procs = hydrate_preset(PRESETS[0])
        compared = compare_all_algorithms(procs, quantum=2)
        self.assertEqual(len(compared), 6)
        csv_text = export_results_csv(compared[0]["result"]["results"])
        self.assertIn("PID,Arrival Time,Burst Time", csv_text)
        self.assertIn("P1,0,4", csv_text)


if __name__ == "__main__":
    unittest.main()
