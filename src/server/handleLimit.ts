// Endpoint działa wyłącznie lokalnie. Jedno okno dla procesu, bez zaufania do nagłówków IP.
export function createHandleLimit() {
  const checks: number[] = [];
  return (now = performance.now()) => {
    while (checks.length && now - checks[0] >= 60000) checks.shift();
    if (checks.length >= 30)
      return Math.ceil((60000 - (now - checks[0])) / 1000);
    checks.push(now);
    return 0;
  };
}
export const reserveHandleCheck = createHandleLimit();
