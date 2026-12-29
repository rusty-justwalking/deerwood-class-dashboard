type Page<T> = { data: T[] | null; error: unknown; count: number | null };
export async function fetchAllRows<T extends { id: string }>(fetchPage: (from: number, to: number) => PromiseLike<Page<T>>, pageSize = 500): Promise<T[]> {
  const rows: T[] = [];
  const seen = new Set<string>();
  let expected: number | null = null;
  for (;;) {
    const page = await fetchPage(rows.length, rows.length + pageSize - 1);
    if (page.error) throw new Error("Schedule page could not be loaded.");
    if (page.count === null || (expected !== null && page.count !== expected)) throw new Error("Schedule changed while loading.");
    expected = page.count;
    for (const row of page.data ?? []) {
      if (seen.has(row.id)) throw new Error("Repeated record while loading schedule.");
      seen.add(row.id); rows.push(row);
    }
    if (rows.length === expected) return rows;
    if (!page.data?.length || rows.length > expected) throw new Error("Schedule response was incomplete.");
  }
}
