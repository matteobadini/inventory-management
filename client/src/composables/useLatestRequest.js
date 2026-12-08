// "Latest request wins" guard: call next() at the start of a load and check the
// returned function after every await, so slower, older responses are dropped.
//   const isLatest = latest.next();
//   const data = await api.get();
//   if (!isLatest()) return;
export function useLatestRequest() {
  let counter = 0;
  const next = () => {
    const id = ++counter;
    return () => id === counter;
  };
  return { next };
}
