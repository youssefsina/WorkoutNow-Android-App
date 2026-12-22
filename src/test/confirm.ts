import { act } from "@testing-library/react-native";
import { useConfirm } from "@/components/Confirm";

/** The question on screen, or null. */
export const question = () => useConfirm.getState().question;

/** Goes ahead with the question on screen, or cancels it. */
export async function answer(label: string) {
  const q = question();
  if (!q) throw new Error(`Nothing was asked, so "${label}" can't be pressed`);
  if (label !== "Cancel" && label !== q.action) throw new Error(`The button says "${q.action}", not "${label}"`);
  await act(async () => {
    useConfirm.setState({ question: null });
    if (label === q.action) q.onConfirm();
  });
}
