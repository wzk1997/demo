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
      script.src = `https://webapi.amap.com/maps?v=2.0&key=${key}&plugin=AMap.CustomLayer,AMap.Text,AMap.Polygon`;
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
    let disposed = false;
    let zoomChangeHandler: (() => void) | null = null;

    const setup = async () => {
      if (!containerRef.current) return;

      try {
        const AMap = await loadAMapScript(AMAP_KEY);
        if (disposed || !containerRef.current) return;

        map = new AMap.Map(containerRef.current, {
          viewMode: "3D",
          zoom: 5,
          center: [105.2, 32.5],
          pitch: 45,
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
      maskPolygons.forEach((polygon) => polygon.setMap(null));
      map?.destroy();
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
