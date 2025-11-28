export type CoordinateTuple = [number, number];

export type AMapLngLat = { lng: number; lat: number };
export type AMapPixel = { x: number; y: number };
export type AMapSize = { width: number; height: number };

export type AMapBounds = {
  contains: (coordinate: CoordinateTuple | AMapLngLat) => boolean;
};

export type AMapMap = {
  lngLatToContainer(lngLat: AMapLngLat): AMapPixel | null;
  containerToLngLat(pixel: AMapPixel): AMapLngLat | null;
  getBounds(): AMapBounds | null;
  getSize(): AMapSize;
  on(event: string, handler: () => void): void;
  off?: (event: string, handler: () => void) => void;
  destroy(): void;
};

export type AMapCustomLayer = {
  setMap: (map: AMapMap | null) => void;
  render: () => void;
};

export type AMapAPI = {
  Map: new (
    container: HTMLElement,
    options: Record<string, unknown>
  ) => AMapMap;
  LngLat: new (lng: number, lat: number) => AMapLngLat;
  Pixel: new (x: number, y: number) => AMapPixel;
  CustomLayer: new (
    canvas: HTMLCanvasElement,
    options: Record<string, unknown>
  ) => AMapCustomLayer;
};

export type WindowWithAMap = Window & {
  AMap?: AMapAPI;
  __amap_loader__?: Promise<AMapAPI>;
};
