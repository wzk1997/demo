"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import SwipeListener from "swipe-listener";

interface SwipeEventDetail {
  x: [number, number];
  y: [number, number];
  directions?: {
    top?: boolean;
    right?: boolean;
    bottom?: boolean;
    left?: boolean;
  };
}

type SwipeEvent = CustomEvent<SwipeEventDetail>;

export interface SwipeListItemProps<T> {
  item: T;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  renderContent: (item: T) => React.ReactNode;
  renderActions?: (item: T) => React.ReactNode;
  className?: string;
  contentClassName?: string;
}

export default function SwipeListItem<T>({
  item,
  isOpen,
  onOpen,
  onClose,
  renderContent,
  renderActions,
  className = "",
  contentClassName = "",
}: SwipeListItemProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [actionsWidth, setActionsWidth] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragTranslateX, setDragTranslateX] = useState<number | null>(null);
  const [pendingState, setPendingState] = useState<
    "opening" | "closing" | null
  >(null);
  const startTranslateXRef = useRef(0);
  const isHorizontalSwipeRef = useRef(false);
  const isDraggingRef = useRef(false);
  const onOpenRef = useRef(onOpen);
  const onCloseRef = useRef(onClose);
  const dragTranslateXRef = useRef<number | null>(null);

  // 更新回调引用
  useEffect(() => {
    onOpenRef.current = onOpen;
    onCloseRef.current = onClose;
  }, [onOpen, onClose]);

  // 自动测量操作区域的宽度
  useEffect(() => {
    if (!measureRef.current) return;

    const measureWidth = () => {
      if (measureRef.current) {
        const width = measureRef.current.offsetWidth;
        setActionsWidth(width);
      }
    };

    // 延迟测量，确保 DOM 已渲染
    const timer = setTimeout(measureWidth, 0);

    // 监听窗口大小变化
    window.addEventListener("resize", measureWidth);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", measureWidth);
    };
  }, [renderActions, item]);

  // 计算当前的 translateX：拖动时使用拖动值，否则使用 isOpen 状态
  // 如果 actionsWidth 还未测量完成（为0），则始终为0，避免闪烁
  const currentTranslateX =
    actionsWidth === 0
      ? 0
      : dragTranslateX !== null
      ? dragTranslateX
      : isOpen
      ? actionsWidth
      : 0;

  useEffect(() => {
    dragTranslateXRef.current = dragTranslateX;
  }, [dragTranslateX]);

  const clampTranslate = useCallback(
    (value: number) =>
      Math.max(-actionsWidth * 0.3, Math.min(value, actionsWidth * 1.3)),
    [actionsWidth]
  );

  const clampVisibleTranslate = useCallback(
    (value: number) => Math.max(0, Math.min(value, actionsWidth)),
    [actionsWidth]
  );

  const resetDragState = useCallback(
    (options?: { preserveTranslate?: boolean }) => {
      setIsDragging(false);
      isDraggingRef.current = false;
      isHorizontalSwipeRef.current = false;
      if (!options?.preserveTranslate) {
        setDragTranslateX(null);
      }
    },
    []
  );

  const applyRealtimeStyles = useCallback(
    (value: number) => {
      const width = clampVisibleTranslate(value);
      if (actionsRef.current) {
        actionsRef.current.style.width = `${width}px`;
      }
      if (contentRef.current) {
        contentRef.current.style.transform = `translateX(-${width}px)`;
        contentRef.current.style.width = "100%";
        contentRef.current.style.minWidth = "100%";
      }
    },
    [clampVisibleTranslate]
  );

  // 使用 swipe-listener 监听手势
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const listener = SwipeListener(el, {
      minHorizontal: 6,
      preventScroll: (event?: CustomEvent<unknown>) => {
        const swipeEvent = event as SwipeEvent | undefined;
        if (!swipeEvent?.detail) return false;
        const deltaX = Math.abs(
          swipeEvent.detail.x[1] - swipeEvent.detail.x[0]
        );
        const deltaY = Math.abs(
          swipeEvent.detail.y[1] - swipeEvent.detail.y[0]
        );
        return deltaX > deltaY;
      },
    });

    const handleSwiping = (evt: Event) => {
      const event = evt as SwipeEvent;
      if (!event.detail) return;

      const [startX, currentX] = event.detail.x;
      const [startY, currentY] = event.detail.y;
      const deltaX = currentX - startX;
      const deltaY = Math.abs(currentY - startY);

      if (!isDraggingRef.current) {
        isDraggingRef.current = true;
        setIsDragging(true);
        isHorizontalSwipeRef.current = false;
        startTranslateXRef.current =
          dragTranslateXRef.current !== null
            ? dragTranslateXRef.current
            : isOpen
            ? actionsWidth
            : 0;
      }

      if (!isHorizontalSwipeRef.current) {
        if (Math.abs(deltaX) > 8) {
          isHorizontalSwipeRef.current = true;
        } else if (deltaY > 10) {
          resetDragState();
          return;
        } else {
          return;
        }
      }

      let newTranslateX = startTranslateXRef.current - deltaX;
      if (newTranslateX < 0) {
        newTranslateX = newTranslateX * 0.3;
      } else if (newTranslateX > actionsWidth) {
        newTranslateX = actionsWidth + (newTranslateX - actionsWidth) * 0.3;
      }
      newTranslateX = clampTranslate(newTranslateX);
      setDragTranslateX(newTranslateX);
      applyRealtimeStyles(newTranslateX);
    };

    const handleSwipeEnd = (evt: Event) => {
      if (!isDraggingRef.current) return;
      const event = evt as SwipeEvent;
      const [startX, endX] = event.detail?.x ?? [0, 0];
      const deltaX = endX - startX;

      let finalTranslate = startTranslateXRef.current - deltaX;
      finalTranslate = clampVisibleTranslate(finalTranslate);

      // 根据起始状态设置不同阈值，避免轻微回滑就触发关闭
      const startedOpen = startTranslateXRef.current >= actionsWidth * 0.5;
      const openThreshold = startedOpen
        ? actionsWidth * 0.35
        : actionsWidth * 0.2;
      const closeThreshold = startedOpen
        ? actionsWidth * 0.25
        : actionsWidth * 0.1;

      let shouldOpen: boolean;
      if (finalTranslate >= actionsWidth - closeThreshold) {
        shouldOpen = true;
      } else if (finalTranslate <= closeThreshold) {
        shouldOpen = false;
      } else {
        shouldOpen = finalTranslate >= openThreshold;
      }

      if (shouldOpen) {
        onOpenRef.current();
      } else {
        onCloseRef.current();
      }

      const targetTranslate = shouldOpen ? actionsWidth : 0;
      setDragTranslateX(targetTranslate);
      setPendingState(shouldOpen ? "opening" : "closing");

      resetDragState({ preserveTranslate: true });
    };

    const handleSwipeCancel = () => {
      if (!isDraggingRef.current) return;
      resetDragState();
    };

    el.addEventListener("swiping", handleSwiping);
    el.addEventListener("swipe", handleSwipeEnd);
    el.addEventListener("swipecancel", handleSwipeCancel);
    el.addEventListener("swiperelease", handleSwipeEnd);

    return () => {
      el.removeEventListener("swiping", handleSwiping);
      el.removeEventListener("swipe", handleSwipeEnd);
      el.removeEventListener("swipecancel", handleSwipeCancel);
      el.removeEventListener("swiperelease", handleSwipeEnd);
      listener?.off?.();
    };
  }, [
    actionsWidth,
    clampTranslate,
    clampVisibleTranslate,
    applyRealtimeStyles,
    isOpen,
    resetDragState,
  ]);

  useEffect(() => {
    if (!pendingState) return;
    const targetOpen = pendingState === "opening";
    if (targetOpen === isOpen) {
      let cancelled = false;
      const raf = requestAnimationFrame(() => {
        if (cancelled) return;
        setDragTranslateX(null);
        setPendingState(null);
      });
      return () => {
        cancelled = true;
        cancelAnimationFrame(raf);
      };
    }
  }, [isOpen, pendingState]);

  // 更新内容区域的 transform（非拖动状态下才更新，拖动时由 handleMove 直接更新）
  useEffect(() => {
    if (contentRef.current && !isDragging) {
      const clampedTranslate = Math.max(
        0,
        Math.min(currentTranslateX, actionsWidth)
      );
      contentRef.current.style.transform = `translateX(-${clampedTranslate}px)`;
      // 确保内容区域保持 100% 宽度，防止字体被压缩
      contentRef.current.style.width = "100%";
      contentRef.current.style.minWidth = "100%";
      // 使用更流畅的缓动函数和更快的动画时间，提升响应速度
      contentRef.current.style.transition =
        "transform 0.25s cubic-bezier(0.33, 1, 0.68, 1)";
      contentRef.current.style.willChange = "auto";
    } else if (contentRef.current && isDragging) {
      // 拖动时只设置性能优化属性，同时保持宽度
      contentRef.current.style.transition = "none";
      contentRef.current.style.willChange = "transform";
      contentRef.current.style.width = "100%";
      contentRef.current.style.minWidth = "100%";
    }
  }, [currentTranslateX, isDragging, actionsWidth]);

  // 更新操作区域的宽度和过渡（非拖动状态下才更新，拖动时由 handleMove 直接更新）
  useEffect(() => {
    if (actionsRef.current && !isDragging) {
      const clampedWidth = Math.max(
        0,
        Math.min(currentTranslateX, actionsWidth)
      );
      actionsRef.current.style.width = `${clampedWidth}px`;
      // 使用更流畅的缓动函数和更快的动画时间，提升响应速度
      actionsRef.current.style.transition =
        "width 0.25s cubic-bezier(0.33, 1, 0.68, 1), opacity 0.2s cubic-bezier(0.33, 1, 0.68, 1)";
      actionsRef.current.style.willChange = "auto";
    } else if (actionsRef.current && isDragging) {
      // 拖动时只设置性能优化属性
      actionsRef.current.style.transition = "none";
      actionsRef.current.style.willChange = "width, opacity";
    }
  }, [currentTranslateX, isDragging, actionsWidth]);

  return (
    <div ref={containerRef} className={`overflow-hidden relative ${className}`}>
      {/* 隐藏的测量容器：用于测量操作区域宽度 */}
      {renderActions && (
        <div
          ref={measureRef}
          className="absolute invisible flex"
          style={{ left: "-9999px" }}
        >
          {renderActions(item)}
        </div>
      )}

      {/* 内容区：完全由用户控制，只应用 transform */}
      <div
        ref={contentRef}
        className={contentClassName}
        style={{
          width: "100%",
          minWidth: "100%",
          flexShrink: 0,
        }}
      >
        {renderContent(item)}
      </div>

      {/* 操作区：自动测量宽度 */}
      <div
        ref={actionsRef}
        className="absolute right-0 top-0 bottom-0 flex overflow-hidden"
        style={{
          opacity: currentTranslateX > 0 ? 1 : 0,
          pointerEvents: currentTranslateX > 0 ? "auto" : "none",
        }}
      >
        {renderActions ? renderActions(item) : null}
      </div>
    </div>
  );
}
