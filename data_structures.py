"""Textbook Data Structure implementations powering the CPU Scheduling Simulator.

1. Queue         - FIFO Queue used for FCFS and Round Robin scheduling.
2. PriorityQueue - Binary Min-Heap used for SJF, SRTF, and Priority scheduling.
3. LinkedList    - Singly-linked list representing the OS Process Control Block (PCB) table.
"""

from typing import Callable, Generic, List, Optional, Tuple, TypeVar

T = TypeVar("T")


class Queue(Generic[T]):
    """Standard First-In, First-Out (FIFO) Queue."""

    def __init__(self) -> None:
        self._items: List[T] = []

    def enqueue(self, item: T) -> None:
        self._items.append(item)

    def dequeue(self) -> Optional[T]:
        if not self._items:
            return None
        return self._items.pop(0)

    def peek(self) -> Optional[T]:
        if not self._items:
            return None
        return self._items[0]

    def is_empty(self) -> bool:
        return len(self._items) == 0

    @property
    def size(self) -> int:
        return len(self._items)

    def to_list(self) -> List[T]:
        return list(self._items)


class PriorityQueue(Generic[T]):
    """Binary Min-Heap Priority Queue with a custom key function."""

    def __init__(self, key_fn: Callable[[T], Tuple]) -> None:
        self._heap: List[T] = []
        self._key_fn = key_fn

    def push(self, item: T) -> None:
        self._heap.append(item)
        self._sift_up(len(self._heap) - 1)

    def pop(self) -> Optional[T]:
        if not self._heap:
            return None
        minimum = self._heap[0]
        last = self._heap.pop()
        if self._heap:
            self._heap[0] = last
            self._sift_down(0)
        return minimum

    def peek(self) -> Optional[T]:
        if not self._heap:
            return None
        return self._heap[0]

    def is_empty(self) -> bool:
        return len(self._heap) == 0

    @property
    def size(self) -> int:
        return len(self._heap)

    def to_heap_list(self) -> List[T]:
        """Returns the underlying binary min-heap array (index 0 is always minimum)."""
        return list(self._heap)

    def _sift_up(self, index: int) -> None:
        i = index
        while i > 0:
            parent = (i - 1) // 2
            if self._key_fn(self._heap[i]) < self._key_fn(self._heap[parent]):
                self._heap[i], self._heap[parent] = self._heap[parent], self._heap[i]
                i = parent
            else:
                break

    def _sift_down(self, index: int) -> None:
        i = index
        n = len(self._heap)
        while True:
            left = 2 * i + 1
            right = 2 * i + 2
            smallest = i

            if left < n and self._key_fn(self._heap[left]) < self._key_fn(self._heap[smallest]):
                smallest = left
            if right < n and self._key_fn(self._heap[right]) < self._key_fn(self._heap[smallest]):
                smallest = right

            if smallest != i:
                self._heap[i], self._heap[smallest] = self._heap[smallest], self._heap[i]
                i = smallest
            else:
                break


class ListNode(Generic[T]):
    """Single node in the PCB linked list."""

    def __init__(self, value: T, address: str) -> None:
        self.value: T = value
        self.address: str = address
        self.next: Optional["ListNode[T]"] = None


class LinkedList(Generic[T]):
    """Singly-linked list representing the OS Process Control Block table."""

    def __init__(self) -> None:
        self.head: Optional[ListNode[T]] = None
        self.tail: Optional[ListNode[T]] = None
        self._count: int = 0

    def append(self, value: T, base_address: int = 0x1040, stride: int = 0x40) -> ListNode[T]:
        addr_num = base_address + self._count * stride
        address = f"0x{addr_num:X}"
        node = ListNode(value, address)
        if self.head is None:
            self.head = node
            self.tail = node
        else:
            assert self.tail is not None
            self.tail.next = node
            self.tail = node
        self._count += 1
        return node

    def to_list(self) -> List[ListNode[T]]:
        nodes: List[ListNode[T]] = []
        current = self.head
        while current is not None:
            nodes.append(current)
            current = current.next
        return nodes

    @property
    def size(self) -> int:
        return self._count
