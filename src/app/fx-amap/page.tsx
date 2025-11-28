"use client";

import { useEffect, useRef, useState } from "react";
import type { IGFSItem } from "wind-core";

const AMAP_KEY = "6738c7e45311f755b9274a334a51d8cf";

type CoordinateTuple = [number, number];
type AMapBounds = {
  contains: (coordinate: CoordinateTuple | AMapLngLat) => boolean;
};
type AMapPixel = { x: number; y: number };
type AMapLngLat = { lng: number; lat: number };
type AMapSize = { width: number; height: number };
type AMapMap = {
  lngLatToContainer(lngLat: AMapLngLat): AMapPixel | null;
  containerToLngLat(pixel: AMapPixel): AMapLngLat | null;
  getBounds(): AMapBounds | null;
  getSize(): AMapSize;
  getZoom(): number;
  on(event: string, handler: () => void): void;
  off(event: string, handler: () => void): void;
  setFeatures(features: string[]): void;
  setLabelzIndex?(zIndex: number): void;
  destroy(): void;
};
type AMapText = {
  setMap: (map: AMapMap | null) => void;
};
type AMapPolygon = {
  setMap: (map: AMapMap | null) => void;
  setPath: (path: CoordinateTuple[][]) => void;
};
type AMapGeoJSON = {
  setMap: (map: AMapMap | null) => void;
  remove?: () => void;
};
type AMapMarker = {
  setMap: (map: AMapMap | null) => void;
  setPosition: (position: CoordinateTuple | AMapLngLat) => void;
  setIcon: (icon: AMapIcon) => void;
  setContent: (content: string | HTMLElement) => void;
};
type AMapIcon = {
  size?: AMapSize;
  image?: string;
  imageSize?: AMapSize;
  imageOffset?: AMapPixel;
};
type AMapHeatMap = {
  setMap: (map: AMapMap | null) => void;
  setDataSet: (data: {
    data: Array<{ lng: number; lat: number; count: number }>;
    max: number;
  }) => void;
  setOptions: (options: {
    radius?: number;
    opacity?: number[];
    gradient?: Record<number, string>;
  }) => void;
  show: () => void;
  hide: () => void;
  getMap: () => AMapMap | null;
};
type AMapPolyline = {
  setMap: (map: AMapMap | null) => void;
  setOptions: (options: {
    strokeColor?: string;
    strokeWeight?: number;
    strokeOpacity?: number;
    zIndex?: number;
  }) => void;
  show: () => void;
  hide: () => void;
};
type AMapOverlayGroup = {
  setMap: (map: AMapMap | null) => void;
  setOptions: (options: {
    strokeColor?: string;
    strokeWeight?: number;
    strokeOpacity?: number;
    fillColor?: string;
    fillOpacity?: number;
    zIndex?: number;
  }) => void;
  addOverlays: (overlays: (AMapMarker | AMapPolyline)[]) => void;
  removeOverlays: (overlays: (AMapMarker | AMapPolyline)[]) => void;
  clearOverlays: () => void;
  show: () => void;
  hide: () => void;
  getOverlays: () => (AMapMarker | AMapPolyline)[];
  getBounds: () => AMapBounds | null;
};
type AMapAPI = {
  Map: new (
    container: HTMLElement,
    options: Record<string, unknown>
  ) => AMapMap;
  LngLat: new (lng: number, lat: number) => AMapLngLat;
  Pixel: new (x: number, y: number) => AMapPixel;
  Text: new (options: {
    text: string;
    position: CoordinateTuple;
    zIndex?: number;
    style?: Record<string, string | number>;
    anchor?: "center" | "bottom-center";
    offset?: CoordinateTuple;
  }) => AMapText;
  Polygon: new (options: {
    path: CoordinateTuple[][];
    zIndex?: number;
    fillColor?: string;
    fillOpacity?: number;
    strokeColor?: string;
    strokeWeight?: number;
    strokeOpacity?: number;
  }) => AMapPolygon;
  Marker: new (options: {
    position: CoordinateTuple | AMapLngLat;
    icon?: AMapIcon;
    content?: string | HTMLElement;
    zIndex?: number;
    title?: string;
    offset?: AMapPixel;
  }) => AMapMarker;
  Icon: new (options: AMapIcon) => AMapIcon;
  HeatMap: new (options: {
    radius?: number;
    opacity?: number[];
    gradient?: Record<number, string>;
    zIndex?: number;
  }) => AMapHeatMap;
  Polyline: new (options: {
    path: AMapLngLat[];
    strokeColor?: string;
    strokeWeight?: number;
    strokeOpacity?: number;
    zIndex?: number;
  }) => AMapPolyline;
  OverlayGroup: new (
    overlays?: (AMapMarker | AMapPolyline)[]
  ) => AMapOverlayGroup;
  GeoJSON: new (options: {
    geoJSON: unknown;
    getPolygon?: (
      geojson: unknown,
      lnglats: CoordinateTuple[][]
    ) => AMapPolygon;
    getMarker?: (geojson: unknown, lnglat: CoordinateTuple) => AMapMarker;
    getPolyline?: (geojson: unknown, lnglats: CoordinateTuple[]) => AMapPolygon;
  }) => AMapGeoJSON;
};

declare global {
  interface Window {
    AMap?: AMapAPI;
    __amap_loader__?: Promise<AMapAPI>;
  }
}

type WindLayerInstance = {
  appendTo: (map: AMapMap) => void;
  remove: () => void;
};

const WIND_COLOR_SCALE = [
  "#05091d",
  "#082e7d",
  "#0d5dff",
  "#12c3ff",
  "#44ffe3",
  "#7cff7a",
  "#bfff60",
  "#ffe552",
  "#ff9a36",
  "#ff4f4f",
];
const WIND_COLOR_GRADIENT = `linear-gradient(90deg, ${WIND_COLOR_SCALE.join(
  ", "
)})`;

const WIND_STATS = [
  { label: "全国平均风速", value: "6.2 m/s", delta: "+0.6 vs 昨日" },
  { label: "最大瞬时风速", value: "21.4 m/s", delta: "舟山外海" },
  { label: "风电出力", value: "85 GW", delta: "+4.2% 本周" },
  { label: "有效站点", value: "362", delta: "覆盖 31 省" },
];

const WIND_DIRECTION = {
  label: "主导风向",
  direction: "西北风 · 320°",
  gust: "阵风 12.6 m/s",
  angle: 320,
};

const getDirectionColor = (angle: number) => {
  if (Number.isNaN(angle)) return WIND_COLOR_SCALE[0];
  const normalized = ((angle % 360) + 360) % 360;
  const index = Math.min(
    WIND_COLOR_SCALE.length - 1,
    Math.round((normalized / 360) * (WIND_COLOR_SCALE.length - 1))
  );
  return WIND_COLOR_SCALE[index];
};

const INSIGHT_CARDS = [
  {
    title: "北方冷涡引导",
    desc: "华北—东北形成 NW 气流通道，冷暖空气对冲增大瞬时风速。",
  },
  {
    title: "沿海海风回流",
    desc: "华东沿海在 20:00-23:00 具备海陆风叠加，适合海上风电调峰。",
  },
];

// 主要城市列表
const MAJOR_CITIES: { name: string; coord: CoordinateTuple }[] = [
  { name: "北京", coord: [116.4074, 39.9042] },
  { name: "上海", coord: [121.4737, 31.2304] },
  { name: "广州", coord: [113.2644, 23.1291] },
  { name: "深圳", coord: [114.0579, 22.5431] },
  { name: "成都", coord: [104.0668, 30.5728] },
  { name: "重庆", coord: [106.5516, 29.5628] },
  { name: "武汉", coord: [114.3054, 30.5931] },
  { name: "西安", coord: [108.9398, 34.3416] },
  { name: "南京", coord: [118.7969, 32.0603] },
  { name: "杭州", coord: [120.1551, 30.2741] },
  { name: "天津", coord: [117.2008, 39.0842] },
  { name: "沈阳", coord: [123.4315, 41.8057] },
  { name: "哈尔滨", coord: [126.6424, 45.7567] },
  { name: "济南", coord: [117.0009, 36.6758] },
  { name: "福州", coord: [119.2965, 26.0745] },
  { name: "厦门", coord: [118.0894, 24.4798] },
  { name: "南宁", coord: [108.3669, 22.8167] },
  { name: "昆明", coord: [102.8332, 24.8797] },
  { name: "拉萨", coord: [91.1409, 29.6456] },
  { name: "乌鲁木齐", coord: [87.6168, 43.8256] },
  { name: "兰州", coord: [103.8236, 36.0581] },
  { name: "银川", coord: [106.2309, 38.4872] },
  { name: "西宁", coord: [101.7782, 36.6171] },
  { name: "呼和浩特", coord: [111.6708, 40.8183] },
  { name: "石家庄", coord: [114.5149, 38.0428] },
  { name: "太原", coord: [112.5489, 37.8706] },
  { name: "郑州", coord: [113.6654, 34.7579] },
  { name: "合肥", coord: [117.2835, 31.8612] },
  { name: "南昌", coord: [115.8921, 28.6765] },
  { name: "长沙", coord: [112.9823, 28.1941] },
];

// 随机生成 marker 颜色
const getRandomMarkerColor = (index: number): string => {
  const colors = [
    "#0d5dff",
    "#12c3ff",
    "#44ffe3",
    "#7cff7a",
    "#bfff60",
    "#ffe552",
    "#ff9a36",
    "#ff4f4f",
    "#ff6b9d",
    "#c445ff",
  ];
  return colors[index % colors.length];
};

// 创建 marker 的 HTML 内容
const createMarkerContent = (
  name: string,
  color: string,
  index: number
): string => {
  const size = 20 + (index % 3) * 4; // 随机大小变化
  return `
    <div style="
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      background: ${color};
      border: 2px solid rgba(255,255,255,0.8);
      box-shadow: 0 0 12px ${color}88, 0 2px 8px rgba(0,0,0,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: ${Math.max(10, size - 8)}px;
      color: #fff;
      font-weight: 600;
      cursor: pointer;
      transition: transform 0.2s;
    " onmouseover="this.style.transform='scale(1.2)'" onmouseout="this.style.transform='scale(1)'">
      ${name.charAt(0)}
    </div>
  `;
};

// 中国边界范围
const CHINA_EXTENT: [number, number, number, number] = [
  73.4469604492, 18.1977005005, 134.976104736, 53.5693016052,
];

// 创建遮罩层，淡化中国以外的区域
const createChinaMask = (AMap: AMapAPI): AMapPolygon[] => {
  const [minX, minY, maxX, maxY] = CHINA_EXTENT;
  const maskPolygons: CoordinateTuple[][] = [
    // 左侧遮罩
    [
      [-180, -90],
      [minX, -90],
      [minX, 90],
      [-180, 90],
    ],
    // 右侧遮罩
    [
      [maxX, -90],
      [180, -90],
      [180, 90],
      [maxX, 90],
    ],
    // 上方遮罩
    [
      [minX, maxY],
      [maxX, maxY],
      [maxX, 90],
      [minX, 90],
    ],
    // 下方遮罩
    [
      [minX, -90],
      [maxX, -90],
      [maxX, minY],
      [minX, minY],
    ],
  ];

  return maskPolygons.map(
    (path) =>
      new AMap.Polygon({
        path: [path],
        zIndex: 100,
        fillColor: "#020a1c",
        fillOpacity: 0.88,
        strokeColor: "transparent",
        strokeWeight: 0,
      })
  );
};

const fetchWindData = async (): Promise<IGFSItem[]> => {
  const response = await fetch("/wind-data.json");
  if (!response.ok) {
    throw new Error("风场数据加载失败");
  }
  return response.json();
};

const loadAMapScript = (key: string): Promise<AMapAPI> => {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("window 未就绪"));
  }
  if (window.AMap) {
    return Promise.resolve(window.AMap);
  }
  if (!key) {
    return Promise.reject(new Error("缺少 NEXT_PUBLIC_AMAP_KEY 配置"));
  }
  if (!window.__amap_loader__) {
    window.__amap_loader__ = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.type = "text/javascript";
      script.async = true;
      script.src = `https://webapi.amap.com/maps?v=2.0&key=${key}&plugin=AMap.CustomLayer,AMap.Text,AMap.Polygon,AMap.Marker,AMap.HeatMap,AMap.OverlayGroup,AMap.GeoJSON,AMap.Polyline`;
      script.onload = () => {
        if (window.AMap) {
          resolve(window.AMap);
        } else {
          reject(new Error("高德脚本加载异常"));
        }
      };
      script.onerror = () => reject(new Error("高德脚本加载失败"));
      document.head.appendChild(script);
    });
  }
  return window.__amap_loader__;
};

const WindMapPage = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [error, setError] = useState("");
  const directionColor = getDirectionColor(WIND_DIRECTION.angle);

  useEffect(() => {
    let map: AMapMap | null = null;
    let windLayer: WindLayerInstance | null = null;
    let maskPolygons: AMapPolygon[] = [];
    let cityMarkers: AMapMarker[] = [];
    let overlayGroup: AMapOverlayGroup | null = null;
    let disposed = false;
    let zoomChangeHandler: (() => void) | null = null;
    // 全局拦截 Canvas getContext，为 2D context 设置 willReadFrequently
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      contextId: string,
      options?: unknown
    ) {
      if (contextId === "2d") {
        const opts =
          typeof options === "object" && options !== null
            ? { ...(options as Record<string, unknown>) }
            : {};
        opts.willReadFrequently = true;
        return originalGetContext.call(
          this,
          contextId,
          opts
        ) as CanvasRenderingContext2D | null;
      }
      return originalGetContext.call(
        this,
        contextId,
        options
      ) as RenderingContext | null;
    } as typeof HTMLCanvasElement.prototype.getContext;

    const setup = async () => {
      if (!containerRef.current) return;

      try {
        const AMap = await loadAMapScript(AMAP_KEY);
        if (disposed || !containerRef.current) return;

        map = new AMap.Map(containerRef.current, {
          viewMode: "2D",
          zoom: 5,
          center: [105.2, 32.5],
          mapStyle: "amap://styles/darkblue",
          showLabel: true, // 启用标签显示
          dragEnable: true,
          jogEnable: true,
          animateEnable: true,
          features: ["bg", "point", "road", "label"], // 包含 label
        });

        // 根据缩放级别动态控制标签显示
        // 缩放级别 >= 7 时显示省份名称（放得较大时）
        zoomChangeHandler = () => {
          if (!map || disposed) return;
          const zoom = map.getZoom();
          // 缩放级别 >= 7 时显示标签（放得较大，看到细节时）
          if (zoom >= 7) {
            // 确保标签显示
            map.setFeatures(["bg", "point", "road", "label"]);
            // 尝试设置标签层级，确保可见
            if (map.setLabelzIndex) {
              map.setLabelzIndex(200);
            }
          } else {
            // 缩放较小时也显示标签，但可能只显示主要城市
            map.setFeatures(["bg", "point", "road", "label"]);
          }
        };

        // 初始化时检查一次
        zoomChangeHandler();

        // 监听缩放变化
        map.on("zoomchange", zoomChangeHandler);

        const [windData, { WindLayer }] = await Promise.all([
          fetchWindData(),
          import("amap-wind"),
        ]);

        if (disposed || !map) return;

        // 创建遮罩层，淡化中国以外的区域
        maskPolygons = createChinaMask(AMap);
        maskPolygons.forEach((polygon) => {
          polygon.setMap(map!);
        });

        // 为每个城市创建 marker（先不添加到地图）
        cityMarkers = MAJOR_CITIES.map((city, index) => {
          const color = getRandomMarkerColor(index);
          const marker = new AMap.Marker({
            position: new AMap.LngLat(city.coord[0], city.coord[1]),
            content: createMarkerContent(city.name, color, index),
            zIndex: 300,
            title: city.name,
            offset: new AMap.Pixel(0, 0),
          });
          // 注意：不要在这里调用 setMap，让 OverlayGroup 来管理
          return marker;
        });

        // 创建一些 Polyline 覆盖物（先不添加到地图）
        const polyline1 = new AMap.Polyline({
          path: [
            new AMap.LngLat(116.368904, 39.913423),
            new AMap.LngLat(116.382122, 39.901176),
          ],
        });

        const polyline2 = new AMap.Polyline({
          path: [
            new AMap.LngLat(116.387271, 39.912501),
            new AMap.LngLat(116.398258, 39.9046),
          ],
        });

        // 随机选择一些城市添加到覆盖物群组（选择约 40% 的城市）
        const randomCityCount = Math.floor(cityMarkers.length * 0.4);
        const shuffledMarkers = [...cityMarkers].sort(
          () => Math.random() - 0.5
        );
        const selectedMarkers = shuffledMarkers.slice(0, randomCityCount);

        // 创建覆盖物群组，使用数组形式传入覆盖物
        overlayGroup = new AMap.OverlayGroup([
          ...selectedMarkers,
          polyline1,
          polyline2,
        ]);

        // 对此覆盖物群组设置同一属性（只对支持这些属性的覆盖物有效，如 Polyline）
        overlayGroup.setOptions({
          strokeColor: "#3ee5ff",
          strokeWeight: 3,
          strokeOpacity: 0.8,
        });

        // 统一添加到地图实例上（使用 setMap 方法）
        overlayGroup.setMap(map!);

        // 剩余的 markers（不在群组中的）单独添加到地图
        const remainingMarkers = cityMarkers.filter(
          (marker) => !selectedMarkers.includes(marker)
        );
        remainingMarkers.forEach((marker) => {
          marker.setMap(map!);
        });

        // 创建 GeoJSON 实例

        windLayer = new WindLayer(windData, {
          opacity: 0.95,
          zIndex: 180,
          zooms: [3, 18],
          windOptions: {
            globalAlpha: 0.92,
            maxAge: 60,
            frameRate: 16,
            velocityScale: 1 / 32,
            paths: 7500,
            lineWidth: (speed: number) => (Math.abs(speed) > 12 ? 2.1 : 1.4),
            colorScale: WIND_COLOR_SCALE,
          },
        });

        windLayer.appendTo(map);
        setStatus("ready");
      } catch (err) {
        if (disposed) return;
        setStatus("error");
        setError(err instanceof Error ? err.message : "风场初始化失败");
      }
    };

    setup();

    return () => {
      disposed = true;
      if (map && zoomChangeHandler) {
        map.off("zoomchange", zoomChangeHandler);
      }
      windLayer?.remove();
      overlayGroup?.setMap(null);
      cityMarkers.forEach((marker) => marker.setMap(null));
      maskPolygons.forEach((polygon) => polygon.setMap(null));
      map?.destroy();

      // 恢复原始的 getContext 方法
      HTMLCanvasElement.prototype.getContext = originalGetContext;
    };
  }, []);

  return (
    <div
      style={{
        width: "100%",
        minHeight: "100vh",
        backgroundColor: "#020a1c",
        backgroundImage:
          "radial-gradient(circle at 15% -5%, rgba(32,108,255,0.42), transparent 48%), radial-gradient(circle at 80% 10%, rgba(21,216,255,0.28), transparent 40%)",
        color: "#fff",
        padding: "32px 40px 48px",
      }}
    >
      <div style={{ maxWidth: 1400, margin: "0 auto" }}>
        <header style={{ marginBottom: 28 }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 12,
              alignItems: "baseline",
            }}
          >
            <h1 style={{ fontSize: 32, fontWeight: 600 }}>
              风向监测 · AMap Wind Atlas
            </h1>
            <span style={{ opacity: 0.6, fontSize: 16 }}>
              数据每 15 分钟更新 · 来源 GFS 0.25°
            </span>
          </div>
          <p
            style={{
              opacity: 0.78,
              maxWidth: 760,
              marginTop: 10,
              lineHeight: 1.6,
            }}
          >
            使用官方 amap-wind
            适配层与高德自定义图层渲染风场粒子，配合动效化的风向指示和
            glassmorphism
            叠层，帮助你在同一视图内观察大尺度风向转折与重点区域瞬时风速。
          </p>
        </header>

        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 16,
            marginBottom: 28,
          }}
        >
          {WIND_STATS.map((item) => (
            <div
              key={item.label}
              style={{
                padding: "18px 20px",
                borderRadius: 16,
                background: "rgba(7,20,46,0.78)",
                border: "1px solid rgba(255,255,255,0.05)",
                backdropFilter: "blur(8px)",
                boxShadow: "0 15px 35px rgba(2,12,32,0.6)",
              }}
            >
              <div style={{ opacity: 0.65, fontSize: 13, marginBottom: 6 }}>
                {item.label}
              </div>
              <div style={{ fontSize: 24, fontWeight: 600 }}>{item.value}</div>
              <div style={{ color: "#58d6ff", fontSize: 13 }}>{item.delta}</div>
            </div>
          ))}
        </section>

        <div
          style={{
            position: "relative",
            width: "100%",
            height: "calc(100vh - 220px)",
            borderRadius: 24,
            overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.04)",
            boxShadow: "0 30px 80px rgba(5,10,30,0.65)",
            background:
              "linear-gradient(135deg, rgba(4,9,20,0.95), rgba(6,18,32,0.95))",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(circle at 50% 20%, rgba(64,160,255,0.2), transparent 45%)",
              pointerEvents: "none",
              zIndex: 1,
            }}
          />
          <div
            ref={containerRef}
            style={{
              width: "100%",
              height: "100%",
              position: "relative",
              zIndex: 0,
            }}
          />

          {status !== "ready" && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(2,5,12,0.75)",
                backdropFilter: "blur(6px)",
                fontSize: 16,
                zIndex: 2,
              }}
            >
              {status === "loading"
                ? "正在加载高德地图与风场..."
                : `渲染失败：${error}`}
            </div>
          )}

          {/* 风向罗盘 */}
          <div
            style={{
              position: "absolute",
              top: 24,
              left: 24,
              padding: 20,
              borderRadius: 18,
              background: "rgba(6,11,24,0.78)",
              border: "1px solid rgba(255,255,255,0.05)",
              backdropFilter: "blur(10px)",
              display: "flex",
              alignItems: "center",
              gap: 18,
              zIndex: 3,
            }}
          >
            <div
              style={{
                position: "relative",
                width: 96,
                height: 96,
                borderRadius: "50%",
                border: "1px solid rgba(255,255,255,0.12)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {["N", "E", "S", "W"].map((dir, idx) => (
                <span
                  key={dir}
                  style={{
                    position: "absolute",
                    fontSize: 11,
                    opacity: 0.6,
                    ...(idx === 0
                      ? { top: 6 }
                      : idx === 1
                      ? { right: 6 }
                      : idx === 2
                      ? { bottom: 6 }
                      : { left: 6 }),
                  }}
                >
                  {dir}
                </span>
              ))}
              <div
                style={{
                  position: "absolute",
                  width: 1,
                  height: "70%",
                  background: "rgba(255,255,255,0.08)",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  width: "70%",
                  height: 1,
                  background: "rgba(255,255,255,0.08)",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  width: 0,
                  height: 0,
                  borderLeft: "8px solid transparent",
                  borderRight: "8px solid transparent",
                  borderBottom: `26px solid ${directionColor}`,
                  transform: `rotate(${WIND_DIRECTION.angle}deg) translateY(-8px)`,
                  transformOrigin: "50% 80%",
                  filter: `drop-shadow(0 0 12px ${directionColor}80)`,
                }}
              />
            </div>
            <div>
              <div style={{ opacity: 0.65, fontSize: 12 }}>
                {WIND_DIRECTION.label}
              </div>
              <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
                {WIND_DIRECTION.direction}
              </div>
              <div
                style={{
                  color: directionColor,
                  fontSize: 13,
                  marginTop: 6,
                  textShadow: `0 0 10px ${directionColor}66`,
                }}
              >
                {WIND_DIRECTION.gust}
              </div>
              <div style={{ fontSize: 12, opacity: 0.55, marginTop: 4 }}>
                结合高空风廓线，预计 2 小时后偏北成分将增强。
              </div>
            </div>
          </div>

          {/* 洞察卡片 */}
          <div
            style={{
              position: "absolute",
              top: 24,
              right: 24,
              display: "flex",
              flexDirection: "column",
              gap: 14,
              zIndex: 3,
              maxWidth: 300,
            }}
          >
            {INSIGHT_CARDS.map((card) => (
              <div
                key={card.title}
                style={{
                  padding: "14px 16px",
                  borderRadius: 14,
                  background:
                    "linear-gradient(135deg, rgba(27,41,66,0.9), rgba(13,26,42,0.75))",
                  border: "1px solid rgba(255,255,255,0.05)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                  {card.title}
                </div>
                <div style={{ fontSize: 13, opacity: 0.78, lineHeight: 1.5 }}>
                  {card.desc}
                </div>
              </div>
            ))}
          </div>

          {/* 风速渐变图例 */}
          <div
            style={{
              position: "absolute",
              bottom: 26,
              left: "50%",
              transform: "translateX(-50%)",
              padding: "18px 28px",
              borderRadius: 18,
              background: "rgba(6,11,24,0.85)",
              border: "1px solid rgba(255,255,255,0.05)",
              minWidth: 360,
              zIndex: 3,
            }}
          >
            <div style={{ fontSize: 13, opacity: 0.7, marginBottom: 10 }}>
              风速等级 (m/s)
            </div>
            <div
              style={{
                width: "100%",
                height: 10,
                borderRadius: 999,
                backgroundImage: WIND_COLOR_GRADIENT,
                boxShadow: "0 0 20px rgba(89,255,230,0.25)",
              }}
            />
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 12,
                opacity: 0.65,
                marginTop: 6,
              }}
            >
              {["0", "3", "6", "9", "12", "15+"].map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WindMapPage;
