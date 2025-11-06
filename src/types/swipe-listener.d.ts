declare module "swipe-listener" {
  interface SwipeListenerInstance {
    destroy?: () => void;
  }

  function SwipeListener(
    element: HTMLElement,
    options?: {
      threshold?: number;
      preventDefault?: boolean;
    }
  ): SwipeListenerInstance;

  export default SwipeListener;
}
