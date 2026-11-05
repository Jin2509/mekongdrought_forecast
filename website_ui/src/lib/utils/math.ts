export const mean = (arr: (number | null | undefined)[]): number | null => {
  const xs = arr.filter((x): x is number => x !== null && x !== undefined && !Number.isNaN(x));
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
};
