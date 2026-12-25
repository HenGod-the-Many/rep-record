/**
 * An exercise made on the way to choosing one (W-31). It is handed back to the
 * picker once, in memory rather than in the address, so going back later can't
 * choose it a second time.
 */
let made: string | null = null;
export const handBack = (id: string) => {
  made = id;
};
export const takeMade = (): string | null => {
  const id = made;
  made = null;
  return id;
};
