// Sets of cards this browser has made on /make. localStorage only; there is
// no account. Losing this list loses nothing but the shortcut: every card's
// code works forever on its own.
export type MadeItem = {
  batchId: string;
  place: string;
  count: number;
  /** First and last card number, for showing "#000051–#000054". */
  firstNumber: number;
  lastNumber: number;
  at: string;
};

const KEY = "ripple:made";

export function readMade(): MadeItem[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as MadeItem[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function rememberMade(item: Omit<MadeItem, "at">) {
  try {
    const all = readMade();
    const before = all.find((m) => m.batchId === item.batchId);
    const list = all.filter((m) => m.batchId !== item.batchId);
    list.unshift({ ...item, at: before?.at ?? new Date().toISOString() });
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // Private browsing or storage full: nothing remembered, nothing breaks.
  }
}
