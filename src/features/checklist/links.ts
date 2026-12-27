/** Jangkar baris tugas di halaman checklist, dipakai tautan dari Beranda. */
export function taskAnchorId(itemId: string): string {
  return `task-${itemId}`;
}

export function taskHref(weddingId: string, itemId: string): string {
  return `/app/w/${weddingId}/checklist#${taskAnchorId(itemId)}`;
}
