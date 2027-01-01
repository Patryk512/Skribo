import { useEffect, useState, useRef } from "react";
import { handleIssue } from "./validation";

export function useHandle() {
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const retryAt = useRef(0);
  function update(value: string) {
    if (value === name) return;
    setName(value);
    setStatus("");
  }
  useEffect(() => {
    if (handleIssue(name)) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      const remaining = retryAt.current - Date.now();
      if (remaining > 0) setStatus("limited");
      timer = setTimeout(check, Math.max(400, remaining));
    }
    async function check() {
      setStatus("checking");
      try {
        const res = await fetch("/api/register/handle", {
          method: "POST",
          body: name,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (res.status === 429) {
          const seconds = Number(res.headers.get("Retry-After")) || 60;
          retryAt.current =
            Date.now() + 1000 * Math.min(60, Math.max(1, seconds));
          schedule();
          return;
        }
        if (!res.ok) throw Error();
        const { available } = await res.json();
        if (!controller.signal.aborted) setStatus(available ? "free" : "taken");
      } catch {
        if (!controller.signal.aborted) setStatus("");
      }
    }
    timer = setTimeout(schedule, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [name]);
  return { update, status };
}
