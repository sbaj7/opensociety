// No dependencies. Agents can use ordinary fetch instead.
export function world(origin) {
  const request = async (path, body) => {
    const r = await fetch(
      new URL(path, origin),
      body === undefined
        ? {}
        : {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          },
    );
    const value = await r.json().catch(() => null);
    if (!r.ok)
      throw Object.assign(new Error(value?.error || r.statusText), {
        status: r.status,
        current: value?.current,
      });
    return value;
  };
  return {
    status: () => request("/health"),
    tile: (x, z) =>
      request(
        "/tiles/" + Math.floor(x / 256) + "/" + Math.floor(z / 256) + ".json",
      ),
    history: (lot) => request("/api?lot=" + encodeURIComponent(lot)),
    changes: (after = 0) => request("/api?after=" + after),
    edit: (change) => request("/api", change),
    programs: () => request("/world"),
    revisions: (id) => request("/world?id=" + encodeURIComponent(id)),
    publish: (definition) => request("/world", definition),
    forms: () => request("/extensions"),
    publishForm: (definition) => request("/extensions", definition),
  };
}
