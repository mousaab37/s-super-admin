/** [lat, lng] — same order Leaflet and the server use. */
export type LatLng = [number, number];
export type Polygon = LatLng[];

export type Zone = {
  id: string;
  name: string;
  parts: Polygon[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
};

export const MAX_PARTS = 20;
export const MAX_POINTS_PER_PART = 500;
export const MIN_POINTS = 3;
