"use client";
import { useState } from "react";
import SwipeList from "@/components/swipe-list";

interface Item {
  id: number;
  text: string;
}

export default function SwipeListPage() {
  const [items, setItems] = useState<Item[]>([
    { id: 1, text: "任务 A" },
    { id: 2, text: "任务 B" },
    { id: 3, text: "任务 C" },
  ]);

  const handleDelete = (item: Item) => {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
  };

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col items-center py-10 text-white">
      <h1 className="text-2xl font-bold mb-4">滑动展开操作按钮</h1>

      <div className="w-80 space-y-4">
        <SwipeList
          items={items}
          getItemId={(item) => item.id}
          renderContent={(item) => (
            <div className="bg-gray-800 rounded-xl p-4">{item.text}</div>
          )}
          renderActions={(item) => (
            <>
              <button
                onClick={() => handleDelete(item)}
                className="bg-red-600 w-16 whitespace-nowrap flex items-center justify-center"
              >
                删除
              </button>
              <button
                onClick={() => alert("更多功能开发中")}
                className="bg-blue-600 w-16 whitespace-nowrap flex items-center justify-center"
              >
                更多
              </button>
            </>
          )}
          itemClassName="mb-4"
        />
      </div>

      <p className="text-gray-400 text-sm mt-6">
        左滑显示操作，右滑复位，按钮从 0 宽度渐渐展开。
      </p>
    </div>
  );
}
