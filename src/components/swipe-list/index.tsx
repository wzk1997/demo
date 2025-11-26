"use client";
import { useState } from "react";
import SwipeListItem from "./swipe-listi-tem";

export interface SwipeListProps<T> {
  items: T[];
  getItemId: (item: T) => string | number;
  renderContent: (item: T) => React.ReactNode;
  renderActions?: (item: T) => React.ReactNode;
  className?: string;
  itemClassName?: string;
  contentClassName?: string;
  onItemOpen?: (item: T) => void;
  onItemClose?: (item: T) => void;
}

export default function SwipeList<T>({
  items,
  getItemId,
  renderContent,
  renderActions,
  className = "",
  itemClassName = "",
  contentClassName = "",
  onItemOpen,
  onItemClose,
}: SwipeListProps<T>) {
  const [openId, setOpenId] = useState<string | number | null>(null);

  const handleOpen = (item: T) => {
    const id = getItemId(item);
    setOpenId(id);
    onItemOpen?.(item);
  };

  const handleClose = (item: T) => {
    setOpenId(null);
    onItemClose?.(item);
  };

  return (
    <div className={className}>
      {items.map((item) => {
        const itemId = getItemId(item);
        return (
          <SwipeListItem
            key={itemId}
            item={item}
            isOpen={openId === itemId}
            onOpen={() => handleOpen(item)}
            onClose={() => handleClose(item)}
            renderContent={renderContent}
            renderActions={renderActions}
            className={itemClassName}
            contentClassName={contentClassName}
          />
        );
      })}
    </div>
  );
}
