// Only validated data crosses from QuickJS into the simulation.
export const validKey = (k) =>
  typeof k === "string" && /^[a-z0-9]$/.test(k) && !"wasde".includes(k);
const limits = {
  x: 1e6,
  z: 1e6,
  y: 4096,
  heading: 1e4,
  pitch: Math.PI,
  roll: Math.PI,
  speed: 55,
  slip: Math.PI,
};
function check(ok) {
  if (!ok) throw Error("Invalid rule output");
}
function perPlayer(entries, players, parse) {
  check(Array.isArray(entries) && entries.length <= players.length);
  const result = new Map();
  for (const entry of entries) {
    check(players.some((p) => p.id === entry.id) && !result.has(entry.id));
    result.set(entry.id, parse(entry));
  }
  return result;
}
export function validateRules(
  { controls = [], effects = [], messages = [] },
  players,
) {
  check(Array.isArray(controls) && controls.length <= 6);
  const keys = new Set();
  return {
    controls: controls.map(({ key, label }) => {
      check(
        validKey(key) &&
          !keys.has(key) &&
          typeof label === "string" &&
          label.trim() &&
          label.length <= 24,
      );
      keys.add(key);
      return { key, label };
    }),
    messages: perPlayer(messages, players, ({ hud }) => {
      check(typeof hud === "string" && hud.length <= 90);
      return hud;
    }),
    effects: perPlayer(
      effects,
      players,
      ({ id, manual = false, hidden = false, ...fields }) => {
        check(typeof manual === "boolean" && typeof hidden === "boolean");
        for (const [key, value] of Object.entries(fields))
          check(
            Object.hasOwn(limits, key) &&
              Number.isFinite(value) &&
              Math.abs(value) <= limits[key],
          );
        return { manual, fields: { ...fields, hidden } };
      },
    ),
  };
}
export function leaveRule(c) {
  if (!c.rule) return;
  delete c.rule;
  c.manual = false;
  c.key = "";
  c.action = false;
  delete c.player.y;
  delete c.player.hidden;
  c.player.speed =
    c.player.pitch =
    c.player.roll =
    c.player.rollRate =
    c.player.pitchRate =
    c.player.slip =
    c.player.steer =
      0;
}
export function applyRules(item, result, peers) {
  const { def, distances } = item;
  item.controls = result.controls;
  peers.forEach((c, i) => {
    const joined = c.rule === def.id;
    if (!joined && distances[i] > 120) return;
    const id = c.player.id;
    if (joined) {
      const effect = result.effects.get(id);
      c.manual = effect?.manual ?? false;
      c.player.hidden = false;
      if (effect) Object.assign(c.player, effect.fields);
    }
    c.frames.push({
      id: def.id,
      name: def.name,
      rule: true,
      joined,
      rev: def.rev,
      x: def.x,
      z: def.z,
      parts: result.parts,
      controls: joined ? result.controls : [],
      hud: joined
        ? result.messages.get(id) || result.hud || def.name
        : !c.rule && distances[i] <= 35
          ? result.hud || def.name
          : "",
    });
  });
}
