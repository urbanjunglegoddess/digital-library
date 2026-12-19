export function impact(source: string, selection: string) {
  const graph = new Map<string, Set<string>>(),
    owners = new Map<string, string>();
  for (const line of source.split("\n")) {
    const [path, owner] = line.split("|").map((x) => x.trim());
    const [service, dependency] = path.split("->").map((x) => x.trim());
    if (!service) continue;
    if (owner) owners.set(service, owner);
    if (!graph.has(service)) graph.set(service, new Set());
    if (!dependency) continue;
    if (!graph.has(dependency)) graph.set(dependency, new Set());
    graph.get(dependency)!.add(service);
  }
  const nodes = Array.from(graph.keys()),
    selected = graph.has(selection) ? selection : nodes[0];
  const direct = [...(graph.get(selected) ?? [])];
  const seen = new Set(direct);
  for (const id of seen) for (const dep of graph.get(id) ?? []) seen.add(dep);
  const cycle = seen.delete(selected);
  return {
    nodes,
    selected,
    owner: owners.get(selected),
    direct,
    cycle,
    indirect: [...seen].filter((n) => !direct.includes(n)),
  };
}

export async function readEvidence(slug: string, request = fetch) {
  if (
    !/^[a-zA-Z0-9-]+\/[a-zA-Z0-9._-]+$/.test(slug) ||
    /\/(\.|\.\.)$/.test(slug)
  )
    throw Error("Enter an owner/repository name.");
  const entries = new Map<string, string>();
  for (const kind of ["releases", "actions/runs"]) {
    for (let page = 1; page <= 3; page++) {
      const response = await request(
        "https://api.github.com/repos/" +
          slug +
          "/" +
          kind +
          "?per_page=30&page=" +
          page,
        {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
          signal: AbortSignal.timeout(12000),
        },
      );
      if (!response.ok)
        throw Error(
          [403, 429].includes(response.status)
            ? "Access limited. Check GitHub permissions or retry later."
            : "Check that the repository and its workflows are public.",
        );
      const json = await response.json(),
        records = kind === "releases" ? json : json.workflow_runs;
      if (!Array.isArray(records))
        throw Error("Unexpected response from GitHub.");
      for (const r of records) {
        if (!Number.isSafeInteger(r.id)) continue;
        const run = kind === "actions/runs";
        const url =
          "https://github.com/" +
          slug +
          (run
            ? "/actions/runs/" + r.id
            : "/releases/tag/" + encodeURIComponent(r.tag_name));
        entries.set(
          kind + r.id,
          JSON.stringify([
            url,
            run ? "Workflow" : "Release",
            String(run ? r.name : r.tag_name).slice(0, 150),
            String(
              run
                ? (r.conclusion ?? r.status)
                : (r.published_at ?? "unpublished"),
            ),
          ]),
        );
      }
      if (records.length < 30) break;
    }
  }
  return Array.from(entries.values());
}
