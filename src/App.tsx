import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { CompareView } from './components/CompareView';
import { DataStructuresPanel } from './components/DataStructuresPanel';
import { GanttTimeline } from './components/GanttTimeline';
import { GuideView } from './components/GuideView';
import { Header } from './components/Header';
import { MetricsSection } from './components/MetricsSection';
import { ProcessBoard } from './components/ProcessBoard';
import { hydratePreset, PRESETS, runSimulation } from './engine/scheduler';
import {
  ALGORITHM_META,
  AlgorithmType,
  PROCESS_COLORS,
  PresetScenario,
  ProcessInput,
  ViewTab,
} from './types/scheduler';

const STORAGE_KEY = 'cpu-scheduler-state-v1';

interface SavedState {
  processes: ProcessInput[];
  algorithm: AlgorithmType;
  preemptive: boolean;
  quantum: number;
  activePresetId: string | null;
}

function loadInitialState(): SavedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedState>;
      if (
        Array.isArray(parsed.processes) &&
        parsed.processes.length > 0 &&
        parsed.algorithm &&
        ['FCFS', 'SJF', 'RR', 'PRIORITY'].includes(parsed.algorithm)
      ) {
        return {
          processes: parsed.processes,
          algorithm: parsed.algorithm,
          preemptive: Boolean(parsed.preemptive),
          quantum: typeof parsed.quantum === 'number' ? Math.max(1, Math.min(12, parsed.quantum)) : 2,
          activePresetId: parsed.activePresetId ?? null,
        };
      }
    }
  } catch {
    // Ignore storage read errors and fall back to default preset
  }
  return {
    processes: hydratePreset(PRESETS[0]),
    algorithm: 'FCFS',
    preemptive: false,
    quantum: 2,
    activePresetId: PRESETS[0].id,
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [activeTab, setActiveTab] = useState<ViewTab>('simulator');
  const [processes, setProcesses] = useState<ProcessInput[]>(initial.processes);
  const [algorithm, setAlgorithm] = useState<AlgorithmType>(initial.algorithm);
  const [preemptive, setPreemptive] = useState<boolean>(initial.preemptive);
  const [quantum, setQuantum] = useState<number>(initial.quantum);
  const [activePresetId, setActivePresetId] = useState<string | null>(initial.activePresetId);
  const [speed, setSpeed] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showAllOverlay, setShowAllOverlay] = useState<boolean>(true);

  const simulation = useMemo(
    () => runSimulation(processes, algorithm, { preemptive, quantum }),
    [processes, algorithm, preemptive, quantum]
  );

  const totalTime = simulation.metrics.totalTime;
  const [currentTick, setCurrentTick] = useState<number>(() => {
    const sim = runSimulation(initial.processes, initial.algorithm, {
      preemptive: initial.preemptive,
      quantum: initial.quantum,
    });
    return sim.metrics.totalTime;
  });

  // Persist user configuration locally
  useEffect(() => {
    try {
      const payload: SavedState = {
        processes,
        algorithm,
        preemptive,
        quantum,
        activePresetId,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [processes, algorithm, preemptive, quantum, activePresetId]);

  // Keep currentTick inside valid simulation bounds when workload or algorithm changes
  useEffect(() => {
    setCurrentTick((prev) => {
      if (prev > totalTime) return totalTime;
      return prev;
    });
  }, [totalTime]);

  // Playback timer loop
  useEffect(() => {
    if (!isPlaying) return;
    if (totalTime === 0) {
      setIsPlaying(false);
      return;
    }

    const intervalMs = Math.max(120, Math.round(650 / speed));
    const timer = window.setInterval(() => {
      setCurrentTick((prev) => {
        if (prev >= totalTime) {
          setIsPlaying(false);
          return totalTime;
        }
        return prev + 1;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, speed, totalTime]);

  const handleTogglePlay = useCallback(() => {
    if (totalTime === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (currentTick >= totalTime) {
        setCurrentTick(0);
      }
      setIsPlaying(true);
    }
  }, [isPlaying, currentTick, totalTime]);

  const handleStepBack = useCallback(() => {
    setIsPlaying(false);
    setCurrentTick((prev) => Math.max(0, prev - 1));
  }, []);

  const handleStepForward = useCallback(() => {
    setIsPlaying(false);
    setCurrentTick((prev) => Math.min(totalTime, prev + 1));
  }, [totalTime]);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setCurrentTick(0);
  }, []);

  const handleSeekTick = useCallback(
    (tick: number) => {
      setIsPlaying(false);
      setCurrentTick(Math.max(0, Math.min(totalTime, tick)));
    },
    [totalTime]
  );

  // Keyboard shortcuts for fast classroom walkthroughs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (activeTab !== 'simulator' && activeTab !== 'structures') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepForward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepBack();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, handleTogglePlay, handleStepForward, handleStepBack, handleReset]);

  const handleChangeAlgorithm = (nextAlgo: AlgorithmType) => {
    setIsPlaying(false);
    setAlgorithm(nextAlgo);
    if (!ALGORITHM_META[nextAlgo].supportsPreemption) {
      setPreemptive(false);
    }
    const nextSim = runSimulation(processes, nextAlgo, {
      preemptive: ALGORITHM_META[nextAlgo].supportsPreemption ? preemptive : false,
      quantum,
    });
    setCurrentTick(nextSim.metrics.totalTime);
  };

  const handleChangePreemptive = (nextPreemptive: boolean) => {
    setIsPlaying(false);
    setPreemptive(nextPreemptive);
    const nextSim = runSimulation(processes, algorithm, {
      preemptive: nextPreemptive,
      quantum,
    });
    setCurrentTick(nextSim.metrics.totalTime);
  };

  const handleChangeQuantum = (nextQuantum: number) => {
    setIsPlaying(false);
    setQuantum(nextQuantum);
    if (algorithm === 'RR') {
      const nextSim = runSimulation(processes, algorithm, {
        preemptive,
        quantum: nextQuantum,
      });
      setCurrentTick(nextSim.metrics.totalTime);
    }
  };

  const handleUpdateProcess = (
    id: string,
    patch: Partial<Pick<ProcessInput, 'arrivalTime' | 'burstTime' | 'priority'>>
  ) => {
    setIsPlaying(false);
    setActivePresetId(null);
    setProcesses((prev) => {
      const updated = prev.map((p) => (p.id === id ? { ...p, ...patch } : p));
      const nextSim = runSimulation(updated, algorithm, { preemptive, quantum });
      setCurrentTick(nextSim.metrics.totalTime);
      return updated;
    });
  };

  const handleAddProcess = () => {
    if (processes.length >= 10) return;
    setIsPlaying(false);
    setActivePresetId(null);
    const existingNums = processes.map((p) => {
      const match = p.name.match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    });
    const nextNum = (existingNums.length ? Math.max(...existingNums) : 0) + 1;
    const newProc: ProcessInput = {
      id: `P${nextNum}`,
      name: `P${nextNum}`,
      arrivalTime: Math.min(8, Math.floor(processes.length * 1.2)),
      burstTime: ((nextNum * 3) % 6) + 2,
      priority: ((nextNum - 1) % 4) + 1,
      color: PROCESS_COLORS[(nextNum - 1) % PROCESS_COLORS.length],
    };
    const updated = [...processes, newProc];
    setProcesses(updated);
    const nextSim = runSimulation(updated, algorithm, { preemptive, quantum });
    setCurrentTick(nextSim.metrics.totalTime);
  };

  const handleDeleteProcess = (id: string) => {
    if (processes.length <= 1) return;
    setIsPlaying(false);
    setActivePresetId(null);
    const updated = processes.filter((p) => p.id !== id);
    setProcesses(updated);
    const nextSim = runSimulation(updated, algorithm, { preemptive, quantum });
    setCurrentTick(nextSim.metrics.totalTime);
  };

  const handleLoadPreset = (preset: PresetScenario) => {
    setIsPlaying(false);
    const hydrated = hydratePreset(preset);
    const nextAlgo = preset.recommendedAlgorithm ?? algorithm;
    const nextQuantum = preset.recommendedQuantum ?? quantum;
    setProcesses(hydrated);
    setAlgorithm(nextAlgo);
    setQuantum(nextQuantum);
    setActivePresetId(preset.id);
    const nextSim = runSimulation(hydrated, nextAlgo, {
      preemptive: ALGORITHM_META[nextAlgo].supportsPreemption ? preemptive : false,
      quantum: nextQuantum,
    });
    setCurrentTick(nextSim.metrics.totalTime);
  };

  const activeMeta = ALGORITHM_META[algorithm];
  const activeAlgorithmLabel =
    preemptive && activeMeta.preemptiveLabel
      ? activeMeta.preemptiveLabel
      : algorithm === 'RR'
      ? `Round Robin (q=${quantum})`
      : activeMeta.fullName;

  const currentSnapshot =
    simulation.snapshots[Math.min(currentTick, Math.max(0, simulation.snapshots.length - 1))];
  const isFinished = totalTime > 0 && currentTick >= totalTime;

  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        isFinished={isFinished}
      />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {activeTab === 'simulator' && (
          <>
            {/* Concise editorial intro line */}
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <div>
                <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
                  CPU Scheduling Visualization
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  {activeAlgorithmLabel} · {simulation.dataStructureUsed} · {processes.length} processes
                </p>
              </div>
              <p className="text-xs text-slate-500 hidden md:block">
                Shortcuts: Space play/pause · Arrow keys step · R reset
              </p>
            </div>

            {/* Two-Zone Sandbox Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-8 flex flex-col gap-6 min-w-0">
                <ProcessBoard
                  algorithm={algorithm}
                  onChangeAlgorithm={handleChangeAlgorithm}
                  preemptive={preemptive}
                  onChangePreemptive={handleChangePreemptive}
                  quantum={quantum}
                  onChangeQuantum={handleChangeQuantum}
                  processes={processes}
                  onUpdateProcess={handleUpdateProcess}
                  onAddProcess={handleAddProcess}
                  onDeleteProcess={handleDeleteProcess}
                  onLoadPreset={handleLoadPreset}
                  snapshot={currentSnapshot}
                  isPlaying={isPlaying}
                  isFinished={isFinished}
                  currentTick={currentTick}
                  totalTime={totalTime}
                  speed={speed}
                  onChangeSpeed={setSpeed}
                  onTogglePlay={handleTogglePlay}
                  onStepBack={handleStepBack}
                  onStepForward={handleStepForward}
                  onReset={handleReset}
                  activePresetId={activePresetId}
                />

                <GanttTimeline
                  segments={simulation.segments}
                  totalTime={totalTime}
                  currentTick={currentTick}
                  onSeekTick={handleSeekTick}
                  showAllOverlay={showAllOverlay}
                  onToggleShowAll={() => setShowAllOverlay((prev) => !prev)}
                />
              </div>

              <div className="lg:col-span-4 min-w-0">
                <DataStructuresPanel
                  algorithm={algorithm}
                  preemptive={preemptive}
                  quantum={quantum}
                  snapshot={currentSnapshot}
                />
              </div>
            </div>

            {/* Full-width Metrics & Table */}
            <MetricsSection
              metrics={simulation.metrics}
              results={simulation.results}
              algorithmLabel={activeAlgorithmLabel}
            />
          </>
        )}

        {activeTab === 'structures' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Live Data Structures Inspector
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  {activeAlgorithmLabel} · Step through every tick to inspect the ready queue, min-heap tree, and linked PCB list.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Pause' : isFinished ? 'Replay' : 'Play'}</span>
                </button>
                <div className="inline-flex items-center border border-slate-200 bg-white rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={handleStepBack}
                    disabled={currentTick <= 0}
                    aria-label="Step back"
                    className="px-2.5 py-2 text-slate-700 hover:bg-slate-100 disabled:opacity-35 border-r border-slate-200"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-3 py-2 font-mono text-xs tabular-nums text-slate-700">
                    t={currentTick}/{totalTime}
                  </span>
                  <button
                    type="button"
                    onClick={handleStepForward}
                    disabled={currentTick >= totalTime}
                    aria-label="Step forward"
                    className="px-2.5 py-2 text-slate-700 hover:bg-slate-100 disabled:opacity-35 border-l border-slate-200"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* Algorithm quick switcher */}
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/60 rounded-lg">
              {(['FCFS', 'SJF', 'RR', 'PRIORITY'] as AlgorithmType[]).map((algo) => (
                <button
                  key={algo}
                  type="button"
                  onClick={() => handleChangeAlgorithm(algo)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    algorithm === algo
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {ALGORITHM_META[algo].shortLabel}
                </button>
              ))}
            </div>

            <DataStructuresPanel
              algorithm={algorithm}
              preemptive={preemptive}
              quantum={quantum}
              snapshot={currentSnapshot}
              expanded
            />

            <GanttTimeline
              segments={simulation.segments}
              totalTime={totalTime}
              currentTick={currentTick}
              onSeekTick={handleSeekTick}
              showAllOverlay={showAllOverlay}
              onToggleShowAll={() => setShowAllOverlay((prev) => !prev)}
            />
          </div>
        )}

        {activeTab === 'compare' && (
          <CompareView
            processes={processes}
            quantum={quantum}
            onChangeQuantum={handleChangeQuantum}
            onApplyAlgorithm={(algo, isPreemp) => {
              setIsPlaying(false);
              setAlgorithm(algo);
              setPreemptive(isPreemp);
              const nextSim = runSimulation(processes, algo, {
                preemptive: isPreemp,
                quantum,
              });
              setCurrentTick(nextSim.metrics.totalTime);
              setActiveTab('simulator');
            }}
          />
        )}

        {activeTab === 'guide' && (
          <GuideView
            onSelectAlgorithm={(algo) => {
              handleChangeAlgorithm(algo);
              setActiveTab('simulator');
            }}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-10">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>CPU Scheduling Simulator · FCFS, SJF, Round Robin, Priority</span>
          <div className="flex flex-wrap items-center gap-4">
            <span>Queue · Min-Heap Priority Queue · Linked List PCB</span>
            <a
              href="/cpu-scheduling-simulator-python.zip"
              download="cpu-scheduling-simulator-python.zip"
              className="font-medium text-blue-600 hover:text-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              Download Python (.zip)
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
