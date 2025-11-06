"use client";
import { useEffect, useRef, useState } from "react";
import SwipeListener from "swipe-listener";

interface SwipeEventDetail {
  directions: {
    left: boolean;
    right: boolean;
    up: boolean;
    down: boolean;
  };
}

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
  const [actionsWidth, setActionsWidth] = useState(0);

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

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const listener = SwipeListener(el);

    const handleSwipe = (e: Event) => {
      const customEvent = e as CustomEvent<SwipeEventDetail>;
      const { directions } = customEvent.detail;
      if (directions.left) {
        onOpen();
      } else if (directions.right) {
        onClose();
      }
    };

    el.addEventListener("swipe", handleSwipe as EventListener);

    return () => {
      el.removeEventListener("swipe", handleSwipe as EventListener);
      listener.destroy?.();
    };
  }, [onOpen, onClose]);

  const translateX = isOpen ? actionsWidth : 0;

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
        className={`transition-transform duration-300 ease-out ${contentClassName}`}
        style={{
          transform: `translateX(-${translateX}px)`,
        }}
      >
        {renderContent(item)}
      </div>

      {/* 操作区：自动测量宽度 */}
      <div
        ref={actionsRef}
        className="absolute right-0 top-0 bottom-0 flex transition-[width] duration-300 ease-out overflow-hidden"
        style={{ width: `${translateX}px` }}
      >
        {renderActions ? renderActions(item) : null}
      </div>
    </div>
  );
}
