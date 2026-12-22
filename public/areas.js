import areas from "./area-data.js";

// Ray crossing with even/odd parity across exterior rings and holes.
function contains(rings, x, z) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1], b = ring[i];
      if ((a[1] > z) !== (b[1] > z) &&
          x < a[0] + (z - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) inside = !inside;
    }
  }
  return inside;
}

// DCP combines several neighborhoods in a single statistical area.
// Within those polygons use approximate local names, aligned to the street
// grid. Fifth Ave is across=0, West 26th is uptown=313, West 42nd is 1586.
function localName(id, name, x, z) {
  const across = .875 * x + .484 * z, uptown = .484 * x - .875 * z;
  switch (id) {
    case "MN0401":
      return across < -1133 && uptown > 545 ? "HUDSON YARDS" : "CHELSEA";
    case "MN0501":
      if (uptown < -315 && across > -100) return "UNION SQUARE";
      if (uptown < 313) return "FLATIRON DISTRICT";
      if (uptown < 705 && across > -310) return "NOMAD";
      return "MIDTOWN SOUTH";
    case "MN0502":
      if (uptown >= 1500 && uptown <= 2070 && across > -735 && across < -435)
        return "TIMES SQUARE";
      return "MIDTOWN";
    case "MN0601":
      return uptown < -70 ? "STUYVESANT TOWN" : "PETER COOPER VILLAGE";
    case "MN0603":
      return uptown < 945 ? "KIPS BAY" : "MURRAY HILL";
    case "MN0604":
      return uptown >= 1585 && across > 600 ? "TURTLE BAY" : "EAST MIDTOWN";
    default:
      return name;
  }
}

export function districtName(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return "MANHATTAN";
  for (const [id, name, bounds, rings] of areas) {
    if (x < bounds[0] || z < bounds[1] || x > bounds[2] || z > bounds[3]) continue;
    if (contains(rings, x, z)) return localName(id, name, x, z);
  }
  return "MANHATTAN";
}
