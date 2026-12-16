export type TileKey = "budget" | "payments" | "countdown" | "checklist" | "rsvp";
export type BentoTile = { key: TileKey; wide: boolean };

export type BentoAccess = {
  budget: boolean;
  planning: boolean;
  guests: boolean;
  date: boolean;
};

/**
 * Petak beranda untuk grid 2 kolom. Petak lebar (budget, pembayaran) ditaruh
 * lebih dulu. Bila jumlah petak sempit ganjil, yang terakhir dilebarkan supaya
 * baris terakhir tidak berlubang.
 */
export function bentoTiles(has: BentoAccess): BentoTile[] {
  const tiles: BentoTile[] = [];
  if (has.budget) tiles.push({ key: "budget", wide: true }, { key: "payments", wide: true });
  if (has.date) tiles.push({ key: "countdown", wide: false });
  if (has.planning) tiles.push({ key: "checklist", wide: false });
  if (has.guests) tiles.push({ key: "rsvp", wide: false });
  const narrow = tiles.filter((tile) => !tile.wide);
  if (narrow.length % 2 === 1) narrow[narrow.length - 1].wide = true;
  return tiles;
}
