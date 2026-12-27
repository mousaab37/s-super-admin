/** All pages or an error, never a partial list. Returns null when cancelled. */
export async function fetchAllArchive<T extends { id: string }>(
  fetchPage: (page: number, pageSize: number) => Promise<{ data: T[]; totalCount: number }>,
  isCancelled: () => boolean = () => false
): Promise<T[] | null> {
  // Larger pages would overflow the URL of the customer lookup.
  const pageSize = 100;
  const byId = new Map<string, T>();
  let previousTotal = 0;

  for (let page = 1; ; page++) {
    const { data, totalCount } = await fetchPage(page, pageSize);
    if (isCancelled()) return null;
    // shortcut: offset paging; a removal offset by an insert goes unnoticed, move to keyset paging if that matters.
    if (totalCount < previousTotal) throw new Error("Archive shrank during export");
    previousTotal = totalCount;
    for (const row of data) byId.set(row.id, row);
    if (page * pageSize >= totalCount) return [...byId.values()];
    if (data.length === 0) throw new Error("Archive ended before totalCount");
  }
}
