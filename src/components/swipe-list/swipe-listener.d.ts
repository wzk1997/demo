declare module "swipe-listener" {
  interface SwipeListenerInstance {
    destroy?: () => void;
    off?: () => void;
  }

  interface SwipeListenerOptions {
    threshold?: number;
    preventDefault?: boolean;
    minHorizontal?: number;
    minVertical?: number;
    deltaHorizontal?: number;
    deltaVertical?: number;
    preventScroll?: boolean | ((event: CustomEvent<unknown>) => boolean);
    lockAxis?: boolean;
    touch?: boolean;
    mouse?: boolean;
  }

  function SwipeListener(
    element: HTMLElement,
    options?: SwipeListenerOptions
  ): SwipeListenerInstance;

  export default SwipeListener;
}
