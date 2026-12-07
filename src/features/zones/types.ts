/** [lat, lng] — same order Leaflet and the server use. */
export type LatLng = [number, number];
export type Polygon = LatLng[];

export type PartMeta = { name: string; color: string };

export type Zone = {
  id: string;
  name: string;
  parts: Polygon[];
  partMeta: PartMeta[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
};

export const MAX_PARTS = 20;
export const MAX_POINTS_PER_PART = 500;
export const MIN_POINTS = 3;
export const MAX_PART_NAME = 60;
