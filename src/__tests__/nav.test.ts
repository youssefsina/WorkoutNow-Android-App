import { closeScreen, navigating, once, openScreen } from "@/lib/nav";
import { motion } from "@/theme/tokens";

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock("expo-router", () => ({
  get router() {
    return mockRouter;
  },
}));

const settle = () => jest.advanceTimersByTime(500);

beforeAll(() => {
  // jest.setup.ts turns the wait off for the other tests.
  (motion as { screen: number }).screen = 500;
  jest.useFakeTimers();
});
beforeEach(async () => {
  await Promise.resolve();
  settle();
  jest.clearAllMocks();
  mockRouter.canGoBack.mockReturnValue(true);
});
afterAll(() => jest.useRealTimers());

describe("opening and closing screens", () => {
  it("opens a screen once for a double tap, and again later", async () => {
    openScreen("/history");
    openScreen("/history");
    expect(mockRouter.push.mock.calls).toEqual([["/history"]]);
    await Promise.resolve();
    jest.advanceTimersByTime(499);
    openScreen("/saved");
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    openScreen("/saved");
    expect(mockRouter.push).toHaveBeenLastCalledWith("/saved");
  });

  it("closes one screen for a double tap", () => {
    closeScreen("/");
    closeScreen("/");
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("goes to the fallback when there is nothing to go back to", () => {
    mockRouter.canGoBack.mockReturnValue(false);
    closeScreen("/log");
    expect(mockRouter.replace).toHaveBeenCalledWith("/log");
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("waits for slow work before the screen opens", async () => {
    let finish = () => {};
    const work = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const first = once(work);
    jest.advanceTimersByTime(5000);
    expect(navigating()).toBe(true);
    await once(work);
    expect(work).toHaveBeenCalledTimes(1);
    finish();
    await first;
    settle();
    expect(navigating()).toBe(false);
  });

  it("can be tried again after a failure", async () => {
    await expect(once(() => Promise.reject(new Error("disk full")))).rejects.toThrow("disk full");
    settle();
    const again = jest.fn();
    await once(again);
    expect(again).toHaveBeenCalled();
  });
});
