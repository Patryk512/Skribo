import { useEffect, useState } from "react";
import { handleIssue } from "./validation";

export function useHandle() {
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  function update(value: string) {
    if (value === name) return;
    setName(value);
    setStatus("");
  }
  useEffect(() => {
    if (handleIssue(name)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("checking");
      try {
        const res = await fetch("/api/register/handle", {
          method: "POST",
          body: name,
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const { available } = await res.json();
        if (!controller.signal.aborted) setStatus(available ? "free" : "taken");
      } catch {
        if (!controller.signal.aborted) setStatus("");
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [name]);
  return { update, status };
}
