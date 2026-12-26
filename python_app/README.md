# CPU Scheduling Simulator (Python Edition)

Complete pure-Python version (**zero TypeScript / zero Node.js required**) of the interactive CPU Scheduling Simulator.

## Features
- **Algorithms:** FCFS, SJF (Non-preemptive & Preemptive SRTF), Round Robin (custom time quantum), Priority Scheduling (Non-preemptive & Preemptive).
- **Real Data Structures (`data_structures.py`):**
  - `Queue` (FIFO Queue)
  - `PriorityQueue` (Binary Min-Heap)
  - `LinkedList` (Process Control Block table)
- **Web Interface (`app.py` + `templates/` + `static/`):** Flask backend running every simulation, comparison, and CSV export in Python.
- **Terminal CLI (`cli.py`):** Run interactively in the terminal without a browser.
- **Unit Tests (`test_scheduler.py`):** Automated test suite using Python's built-in `unittest`.

## Run Locally

```bash
pip install -r requirements.txt
python app.py
```

Open `http://127.0.0.1:5000` in your browser.

To run the terminal CLI instead:

```bash
python cli.py
```

To run tests:

```bash
python -m unittest test_scheduler.py -v
```

## Deploy on Render (Python Web Service — Zero npm errors)

1. Push the contents of this folder to a GitHub repository.
2. In [Render](https://render.com), click **New + → Web Service** and connect your repository.
3. Render automatically reads `render.yaml`, or enter these settings manually:
   - **Runtime:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `gunicorn app:app`
   - **Environment Variable:** `PYTHON_VERSION` = `3.11.9`
4. Click **Create Web Service**.
