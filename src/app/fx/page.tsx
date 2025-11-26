"use client";

import Head from "next/head";
import { useEffect, useRef, useState } from "react";

const MAP_CONTAINER_ID = "wind-map";
const MAPTALKS_JS =
  "https://cdn.jsdelivr.net/npm/maptalks/dist/maptalks.min.js";
const MAPTALKS_WIND_JS =
  "https://cdn.jsdelivr.net/npm/@sakitam-gis/maptalks-wind/dist/maptalks-wind.js";
const MAPTALKS_CSS = "https://cdn.jsdelivr.net/npm/maptalks/dist/maptalks.css";

const WIND_SPEED_SCALE = [
  { label: "0-2 m/s", color: "#0d304f" },
  { label: "2-5 m/s", color: "#0f5d7a" },
  { label: "5-8 m/s", color: "#118c9c" },
  { label: "8-12 m/s", color: "#1ab2a8" },
  { label: "12-16 m/s", color: "#27d7b5" },
  { label: "16-20 m/s", color: "#4af7c1" },
  { label: "20+ m/s", color: "#8cffe3" },
];

const HIGHLIGHT_METRICS = [
  { label: "全国平均风速", value: "5.4 m/s", detail: "+0.8 m/s 较昨日" },
  { label: "最大瞬时风速", value: "18.2 m/s", detail: "出现在舟山外海" },
  { label: "沿海风能等级", value: "Ⅳ 级", detail: "具备并网发电条件" },
  { label: "数据更新时间", value: "10:30 CST", detail: "最近 15 分钟刷新" },
  { label: "风电实时出力", value: "82 GW", detail: "环比提升 6%" },
  { label: "有效观测站点", value: "356 座", detail: "覆盖 31 省级行政区" },
];

const INSIGHT_CARDS = [
  {
    title: "北方冷涡活跃",
    description: "华北平原受冷涡影响形成北西向风场，建议关注局地强阵风。",
  },
  {
    title: "珠三角海风",
    description: "南海暖湿气流北上，沿海海风对流加强，利于海上风电输出。",
  },
  {
    title: "西南谷地风",
    description: "横断山区谷地风明显，注意山口交通安全与输电线路巡检。",
  },
];

type MaptalksLayer = {
  remove?: () => void;
  bringToFront?: () => void;
};

type MaptalksMap = {
  getZoom: () => number;
  addLayer: (layer: MaptalksLayer) => void;
  setMaxExtent?: (extent: [number, number, number, number]) => void;
  fitExtent?: (extent: [number, number, number, number]) => void;
  removeLayer?: (layer: string | MaptalksLayer) => void;
  remove?: () => void;
};

type MaptalksGeometry = {
  remove?: () => void;
  setSymbol?: (symbol: Record<string, unknown>) => void;
};

type MaptalksLabel = MaptalksGeometry;

type MaptalksVectorLayer = MaptalksLayer & {
  addGeometry?: (geo: MaptalksGeometry | MaptalksGeometry[]) => void;
};

type MaptalksGeoJSON = {
  toGeometry?: (geojson: unknown) => MaptalksGeometry | MaptalksGeometry[];
};

type MaptalksNamespace = {
  Map: new (container: string | HTMLElement, options: unknown) => MaptalksMap;
  TileLayer: new (id: string, options: unknown) => MaptalksLayer;
  VectorLayer: new (
    id: string,
    geometries?: MaptalksGeometry[],
    options?: unknown
  ) => MaptalksVectorLayer;
  Polygon: new (
    coordinates: number[][][],
    options?: unknown
  ) => MaptalksGeometry;
  Label: new (
    content: string,
    coordinate: [number, number],
    options?: { symbol?: Record<string, unknown> }
  ) => MaptalksLabel;
  GeoJSON?: MaptalksGeoJSON;
};

type MaptalksWindNamespace = {
  WindLayer: new (
    id: string,
    data: unknown,
    options: {
      windOptions: {
        colorScale: string[];
        frameRate: number;
        maxAge: number;
        globalAlpha: number;
        velocityScale: number;
        paths: () => number;
      };
    }
  ) => MaptalksLayer;
};

declare global {
  interface Window {
    maptalks?: MaptalksNamespace;
    MaptalksWind?: MaptalksWindNamespace;
  }
}

const loadedScripts = new Map<string, Promise<void>>();

const CHINA_EXTENT: [number, number, number, number] = [
  73.4469604492, 18.1977005005, 134.976104736, 53.5693016052,
];
const BASELINE_ERASER_COLOR = "#041726";

function createChinaMaskLayer(
  maptalks: MaptalksNamespace
): MaptalksVectorLayer {
  const [minX, minY, maxX, maxY] = CHINA_EXTENT;
  const maskPolygons = [
    [
      [-180, -90],
      [minX, -90],
      [minX, 90],
      [-180, 90],
    ],
    [
      [maxX, -90],
      [180, -90],
      [180, 90],
      [maxX, 90],
    ],
    [
      [minX, maxY],
      [maxX, maxY],
      [maxX, 90],
      [minX, 90],
    ],
    [
      [minX, -90],
      [maxX, -90],
      [maxX, minY],
      [minX, minY],
    ],
  ];

  const overlayPolygons = maskPolygons.map(
    (coords) =>
      new maptalks.Polygon([coords], {
        symbol: {
          polygonFill: "#021320",
          polygonOpacity: 0.92,
        },
        enableSimplify: false,
      })
  );

  return new maptalks.VectorLayer("mask", overlayPolygons);
}

function createProvinceGeometries(
  maptalks: MaptalksNamespace,
  provinceGeo: unknown
): MaptalksGeometry[] {
  const geometries = maptalks.GeoJSON?.toGeometry?.(provinceGeo);
  if (!geometries) {
    return [];
  }
  return Array.isArray(geometries) ? geometries : [geometries];
}

function loadExternalScript(src: string) {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }

  const existing = document.querySelector(
    `script[src="${src}"]`
  ) as HTMLScriptElement | null;
  if (existing && existing.dataset.loaded === "true") {
    return Promise.resolve();
  }

  if (loadedScripts.has(src)) {
    return loadedScripts.get(src)!;
  }

  const scriptPromise = new Promise<void>((resolve, reject) => {
    const script = existing ?? document.createElement("script");
    script.src = src;
    script.async = true;

    const handleLoad = () => {
      script.dataset.loaded = "true";
      cleanup();
      resolve();
    };

    const handleError = () => {
      cleanup();
      reject(new Error(`加载脚本失败: ${src}`));
    };

    const cleanup = () => {
      script.removeEventListener("load", handleLoad);
      script.removeEventListener("error", handleError);
    };

    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleError);

    if (!existing) {
      document.body.appendChild(script);
    }
  });

  loadedScripts.set(src, scriptPromise);
  return scriptPromise;
}

async function fetchJson<T>(url: string, errorMessage: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(errorMessage);
  }

  return response.json();
}

type MapInstance = {
  map: MaptalksMap;
  layers: MaptalksLayer[];
};

export default function FxPage() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<MapInstance | null>(null);
  const [layoutScale, setLayoutScale] = useState(1);

  useEffect(() => {
    let cancelled = false;

    const initMap = async () => {
      try {
        await loadExternalScript(MAPTALKS_JS);
        await loadExternalScript(MAPTALKS_WIND_JS);

        if (cancelled || !mapContainerRef.current) {
          return;
        }

        const [windData, provinceGeo] = await Promise.all([
          fetchJson("/wind-data.json", "风场数据加载失败"),
          fetchJson("/china-geo.json", "省级边界数据加载失败"),
        ]);

        const { maptalks, MaptalksWind } = window;
        if (!maptalks || !MaptalksWind) {
          throw new Error("maptalks 或 maptalks-wind 脚本未正确加载");
        }

        const map = new maptalks.Map(MAP_CONTAINER_ID, {
          center: [113.53450137499999, 34.44104525],
          zoom: 5,
          baseLayer: new maptalks.TileLayer("base", {
            urlTemplate:
              "https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=7&x={x}&y={y}&z={z}",
            subdomains: ["1", "2", "3", "4"],
          }),
        });

        const createdLayers: MaptalksLayer[] = [];

        map.setMaxExtent?.(CHINA_EXTENT);
        map.fitExtent?.(CHINA_EXTENT);

        const maskLayer = createChinaMaskLayer(maptalks);
        map.addLayer(maskLayer);
        createdLayers.push(maskLayer);

        const provinceMaskGeometries = createProvinceGeometries(
          maptalks,
          provinceGeo
        );
        provinceMaskGeometries.forEach((geometry) =>
          geometry.setSymbol?.({
            lineColor: BASELINE_ERASER_COLOR,
            lineWidth: 4,
            lineOpacity: 1,
            lineJoin: "round",
            polygonFill: BASELINE_ERASER_COLOR,
            polygonOpacity: 0,
          })
        );
        const provinceMaskLayer =
          provinceMaskGeometries.length > 0
            ? new maptalks.VectorLayer(
                "province-boundary-mask",
                provinceMaskGeometries
              )
            : null;
        if (provinceMaskLayer) {
          map.addLayer(provinceMaskLayer);
          createdLayers.push(provinceMaskLayer);
        }

        const provinceGeometries = createProvinceGeometries(
          maptalks,
          provinceGeo
        );
        provinceGeometries.forEach((geometry) =>
          geometry.setSymbol?.({
            lineColor: "#3ee5ff",
            lineWidth: 1,
            lineOpacity: 0.55,
            polygonFill: "#0a4b64",
            polygonOpacity: 0.18,
          })
        );

        const provinceLayer =
          provinceGeometries.length > 0
            ? new maptalks.VectorLayer("province", provinceGeometries)
            : null;
        if (provinceLayer) {
          map.addLayer(provinceLayer);
          createdLayers.push(provinceLayer);
        }

        const windLayer = new MaptalksWind.WindLayer("wind", windData, {
          windOptions: {
            colorScale: [
              "#0c1a2a",
              "#0f3250",
              "#155165",
              "#1b6f73",
              "#219184",
              "#1fb7a2",
              "#2ad8b6",
              "#5cf5d0",
              "#8dffe6",
            ],
            frameRate: 16,
            maxAge: 60,
            globalAlpha: 0.9,
            velocityScale: 1 / 30,
            paths: () => Math.max(500, map.getZoom() * 1000),
          },
        });

        map.addLayer(windLayer);
        createdLayers.push(windLayer);

        mapInstanceRef.current = { map, layers: createdLayers };
      } catch (error) {
        console.error(error);
      }
    };

    initMap();

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        const { map, layers } = mapInstanceRef.current;
        layers.forEach((layer) => layer?.remove?.());
        if (map?.remove) {
          map.remove();
        }
        mapInstanceRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const baseWidth = 1920;
    const maxScale = 1.6;
    const minScale = 1;

    const updateScale = () => {
      const width = window?.innerWidth ?? baseWidth;
      const nextScale = Math.min(
        maxScale,
        Math.max(minScale, width / baseWidth)
      );
      setLayoutScale(parseFloat(nextScale.toFixed(2)));
    };

    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  return (
    <>
      <Head>
        <title>Maptalks 风场演示</title>
        <link rel="stylesheet" href={MAPTALKS_CSS} />
      </Head>
      <div className="relative min-h-screen w-full overflow-hidden bg-linear-to-br from-[#010c13] via-[#032230] to-[#04121c] text-[#e5fbff]">
        <div className="pointer-events-none absolute inset-4 -z-10 rounded-full bg-[radial-gradient(circle_at_center,rgba(42,212,224,0.35),transparent_65%)] blur-3xl sm:inset-10 lg:inset-16 xl:inset-24" />
        <div
          className="relative mx-auto flex h-full w-full flex-col gap-8 px-6 py-8 sm:px-10 sm:py-10 lg:px-16 lg:py-12 2xl:gap-12 2xl:px-20 2xl:py-16"
          style={{
            transform: `scale(${layoutScale})`,
            transformOrigin: "top center",
            width: `${100 / layoutScale}%`,
          }}
        >
          <div className="grid flex-1 gap-8 xl:grid-cols-[clamp(420px,30vw,620px)_1fr] 2xl:grid-cols-[clamp(500px,28vw,720px)_1fr]">
            <div className="space-y-6 rounded-[36px] border border-[#32d2dd]/35 bg-[#041726]/90 p-6 shadow-[0_40px_120px_-60px_rgba(0,0,0,0.9)] backdrop-blur-2xl lg:space-y-8 lg:p-8">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-[#7ae5f0]">
                  CHINA WIND ATLAS
                </p>
                <h1 className="mt-3 text-3xl font-semibold leading-tight text-[#f4fffe] drop-shadow-[0_15px_35px_rgba(6,64,89,0.75)] sm:text-4xl 2xl:text-5xl">
                  全国实时风场监测
                </h1>
                <p className="mt-4 text-sm text-[#b2e9f6] 2xl:text-base">
                  基于 ECMWF 与 CMA 的融合风场，每 15
                  分钟自动刷新，为能源调度、海上风电与公众气象服务提供实时支撑。
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm sm:text-base">
                {HIGHLIGHT_METRICS.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-[28px] border border-[#37f2d5]/30 bg-[#052133]/85 p-4 shadow-[0_20px_45px_-35px_rgba(0,0,0,0.8)]"
                  >
                    <p className="text-xs tracking-wide text-[#86f5ff]">
                      {item.label}
                    </p>
                    <p className="mt-1 text-2xl font-semibold text-[#60f7d7]">
                      {item.value}
                    </p>
                    <p className="mt-1 text-xs text-[#a3e4f7]">{item.detail}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {INSIGHT_CARDS.map((card) => (
                  <div
                    key={card.title}
                    className="rounded-3xl border border-[#29d6bb]/30 bg-linear-to-br from-[#05314a]/70 to-[#04202f]/80 p-4 text-sm text-[#d8fbff] backdrop-blur-xl"
                  >
                    <p className="text-xs uppercase tracking-[0.3em] text-[#7feef0]">
                      INSIGHT
                    </p>
                    <h3 className="mt-1 text-lg font-semibold text-[#f0fffc]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-[#b2e4ef]">
                      {card.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative min-h-[640px] rounded-[40px] border border-[#36d1dc]/35 bg-[#031721]/85 shadow-[0_60px_140px_-40px_rgba(0,0,0,0.85)] backdrop-blur-[28px]">
              <div
                id={MAP_CONTAINER_ID}
                ref={mapContainerRef}
                className="h-full w-full rounded-[inherit]"
              />

              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap justify-between gap-4 p-6">
                <div className="pointer-events-auto rounded-3xl border border-[#34c6d8]/40 bg-[#021521]/90 p-5 backdrop-blur-xl">
                  <p className="text-xs uppercase tracking-[0.5em] text-[#7cecff]">
                    WIND LEGEND
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    {WIND_SPEED_SCALE.map((scale) => (
                      <div
                        key={scale.label}
                        className="flex items-center gap-2"
                      >
                        <span
                          className="h-2 w-12 rounded-full"
                          style={{ background: scale.color }}
                        />
                        <p className="text-[11px] text-[#c7f6ff]">
                          {scale.label}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-[12px] text-[#b0e6f5]">
                    色阶越暖代表风速越高，缩放会自适应粒子密度。
                  </p>
                </div>

                <div className="pointer-events-auto rounded-3xl border border-[#2bcdd6]/35 bg-[#041b29]/85 p-5 text-sm backdrop-blur-xl">
                  <p className="text-xs uppercase tracking-[0.35em] text-[#7de8f8]">
                    MAP CONTROLS
                  </p>
                  <p className="mt-2 text-[13px] text-[#c7f4ff]">
                    支持鼠标拖拽、滚轮缩放及双击复位；右键可快速全屏查看全国风场细节。
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
