export type BasemapId = "satellite" | "street";

export const BASEMAP_OPTIONS: Array<{ id: BasemapId; label: string }> = [
  { id: "satellite", label: "Satellite" },
  { id: "street", label: "Street" },
];
