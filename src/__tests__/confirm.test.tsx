// The question asked before something is lost.
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { confirm, ConfirmHost, useConfirm } from "@/components/Confirm";
import { setActiveLocale } from "@/i18n";
import { useAppStore } from "@/stores/app";
import { ThemeProvider } from "@/theme/ThemeProvider";
import { colors } from "@/theme/tokens";

const onConfirm = jest.fn();
const ask = (danger = true) => act(async () => confirm({ title: "Delete this session?", body: "It can't be undone.", action: "Delete", danger, onConfirm }));
const show = (scheme: "dark" | "light" = "dark") =>
  render(
    <ThemeProvider scheme={scheme}>
      <ConfirmHost />
    </ThemeProvider>,
  );

beforeEach(() => {
  onConfirm.mockClear();
  useConfirm.setState({ question: null });
  useAppStore.setState({ locale: "en" });
  setActiveLocale("en");
});

describe("Confirm", () => {
  it("shows nothing until something is asked", async () => {
    await show();
    expect(screen.queryByTestId("confirm")).toBeNull();
    await ask();
    expect(screen.getByTestId("confirm-title")).toHaveTextContent("Delete this session?");
    expect(screen.getByTestId("confirm-body")).toHaveTextContent("It can't be undone.");
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("goes ahead once, and closes", async () => {
    await show();
    await ask();
    await fireEvent.press(screen.getByTestId("confirm-accept"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("confirm")).toBeNull();
  });

  it.each(["confirm-cancel", "confirm-backdrop"])("changes nothing after %s", async (id) => {
    await show();
    await ask();
    await fireEvent.press(screen.getByTestId(id, { includeHiddenElements: true })); // the backdrop is not offered to a screen reader
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByTestId("confirm")).toBeNull();
  });

  it("changes nothing after the back button", async () => {
    await show();
    await ask();
    await fireEvent(screen.getByTestId("confirm-modal"), "requestClose");
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByTestId("confirm")).toBeNull();
  });

  it("keeps a question that is asked while answering another", async () => {
    await show();
    await act(async () => confirm({ title: "First", body: "", action: "Go", onConfirm: () => confirm({ title: "Second", body: "", action: "Go", onConfirm }) }));
    await fireEvent.press(screen.getByTestId("confirm-accept"));
    expect(screen.getByTestId("confirm-title")).toHaveTextContent("Second");
  });

  it.each(["dark", "light"] as const)("uses the colours of the %s theme", async (scheme) => {
    await show(scheme);
    await ask();
    expect(screen.getByText("Delete")).toHaveStyle({ color: colors[scheme].emberStrong });
  });

  it("lays out right to left in Arabic, with a translated Cancel", async () => {
    useAppStore.setState({ locale: "ar" });
    setActiveLocale("ar");
    await show();
    await ask();
    expect(screen.getByTestId("confirm-layout")).toHaveStyle({ direction: "rtl" });
    expect(screen.getByText("إلغاء")).toBeTruthy();
  });
});
