"""Offline source/fixture smoke test, independent of UnrealBuildTool."""
from pathlib import Path
import json
import math

root = Path(__file__).resolve().parent
project = json.loads((root / "OpenSociety.uproject").read_text())
assert project["Modules"][0]["Name"] == "OpenSociety"
for kind in ("Game", "Editor", "Server"):
    target = "OpenSociety" + (kind if kind != "Game" else "")
    source = (root / "Source" / (target + ".Target.cs")).read_text()
    assert f"class {target}Target" in source and f"TargetType.{kind}" in source

module = root / "Source/OpenSociety"
cpp = (module / "WorldGameMode.cpp").read_text() + (module / "WorldGeometry.cpp").read_text()
for name in ("self", "players", "modules", "module", "frames", "snapshot", "edit", "parts", "/play", "/city.json"):
    assert f'TEXT("{name}")' in cpp
city = json.loads((root.parents[1] / "public/city.json").read_text())
assert any(lot["id"] == 507159 for lot in city["lots"])
assert all(len(lot["p"]) >= 3 and all(math.isfinite(n) for p in lot["p"] for n in p) for lot in city["lots"])
assert all(len(road[1]) >= 2 for road in city["roads"])
print(f"3 targets, {len(city['lots'])} lots, {len(city['roads'])} roads, protocol keys verified")
