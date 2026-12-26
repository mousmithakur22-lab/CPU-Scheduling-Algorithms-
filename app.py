"""Flask web server for the Python CPU Scheduling Simulator.

Run locally:
    pip install -r requirements.txt
    python app.py

Run in production (Render):
    gunicorn app:app
"""

import os
from typing import Any, Dict

from flask import Flask, Response, jsonify, render_template, request

from models import ALGORITHM_META, PROCESS_COLORS
from scheduler import (
    PRESETS,
    compare_all_algorithms,
    export_results_csv,
    hydrate_preset,
    normalize_processes,
    run_simulation,
)

app = Flask(__name__)


def _parse_payload() -> Dict[str, Any]:
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


@app.route("/")
def index() -> str:
    return render_template("index.html")


@app.route("/api/bootstrap", methods=["GET"])
def api_bootstrap() -> Response:
    """Return initial presets, algorithm metadata, and default palette."""
    hydrated_presets = []
    for preset in PRESETS:
        hydrated_presets.append(
            {
                **preset,
                "processes": [p.to_dict() for p in hydrate_preset(preset)],
            }
        )
    return jsonify(
        {
            "presets": hydrated_presets,
            "algorithms": ALGORITHM_META,
            "colors": PROCESS_COLORS,
        }
    )


@app.route("/api/simulate", methods=["POST"])
def api_simulate() -> Response:
    """Run the requested scheduling algorithm entirely in Python."""
    data = _parse_payload()
    raw_processes = data.get("processes", [])
    if not isinstance(raw_processes, list):
        return jsonify({"error": "processes must be a list"}), 400

    processes = normalize_processes(raw_processes)
    algorithm = str(data.get("algorithm", "FCFS")).upper()
    preemptive = bool(data.get("preemptive", False))
    try:
        quantum = int(data.get("quantum", 2))
    except (TypeError, ValueError):
        quantum = 2

    result = run_simulation(
        processes,
        algorithm=algorithm,
        preemptive=preemptive,
        quantum=quantum,
    )
    return jsonify(result)


@app.route("/api/compare", methods=["POST"])
def api_compare() -> Response:
    """Run all 6 scheduling configurations side-by-side in Python."""
    data = _parse_payload()
    raw_processes = data.get("processes", [])
    if not isinstance(raw_processes, list):
        return jsonify({"error": "processes must be a list"}), 400

    processes = normalize_processes(raw_processes)
    try:
        quantum = int(data.get("quantum", 2))
    except (TypeError, ValueError):
        quantum = 2

    entries = compare_all_algorithms(processes, quantum=quantum)
    return jsonify({"entries": entries})


@app.route("/api/export-csv", methods=["POST"])
def api_export_csv() -> Response:
    """Generate and download simulation metrics as CSV."""
    data = _parse_payload()
    raw_processes = data.get("processes", [])
    if not isinstance(raw_processes, list):
        return jsonify({"error": "processes must be a list"}), 400

    processes = normalize_processes(raw_processes)
    algorithm = str(data.get("algorithm", "FCFS")).upper()
    preemptive = bool(data.get("preemptive", False))
    try:
        quantum = int(data.get("quantum", 2))
    except (TypeError, ValueError):
        quantum = 2

    result = run_simulation(
        processes,
        algorithm=algorithm,
        preemptive=preemptive,
        quantum=quantum,
    )
    csv_text = export_results_csv(result["results"])
    safe_name = algorithm.lower()
    if preemptive and algorithm in ("SJF", "PRIORITY"):
        safe_name += "-preemptive"
    elif algorithm == "RR":
        safe_name += f"-q{result['quantum']}"

    return Response(
        csv_text,
        mimetype="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="cpu-schedule-{safe_name}.csv"'
        },
    )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=False)
