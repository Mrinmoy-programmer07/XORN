import "server-only";
// Process-local protection: bounded request rate and in-flight reads, without storing IPs/addresses.
export function createAccountAccess(
  now: () => number = Date.now,
  limits = { concurrent: 4, perMinute: 60 },
) {
  let start = now(),
    count = 0,
    active = 0;
  return {
    enter() {
      if (now() - start >= 60000) {
        start = now();
        count = 0;
      }
      if (active >= limits.concurrent || count >= limits.perMinute) return null;
      count++;
      active++;
      let released = false;
      return () => {
        if (!released) {
          released = true;
          active--;
        }
      };
    },
  };
}
export const accountAccess = createAccountAccess();
