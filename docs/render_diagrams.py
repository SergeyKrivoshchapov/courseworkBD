"""Render versioned Graphviz sources used in the course report."""
from pathlib import Path
from subprocess import run

ROOT = Path(__file__).resolve().parents[1] / "assets" / "report-diagrams"
for source in sorted(ROOT.glob("*.dot")):
    run(["dot", "-Tpng", "-Gdpi=165", str(source), "-o", str(source.with_suffix(".png"))], check=True)
