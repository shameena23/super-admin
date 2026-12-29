import { useCallback, useEffect, useState } from "react";

export default function useData(execute, endpointId) {
  const [state, setState] = useState({ loading: true });
  const load = useCallback(async () => {
    if (!endpointId) return setState({ data: {} });
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const reply = await execute(endpointId, { path_parameters: {}, query_parameters: {}, request_body: null });
      if (reply?.status === "error") throw new Error(reply.message || "Request failed");
      setState({ data: reply?.data ?? reply });
    } catch (e) {
      setState({ error: e.message || "Request failed" });
    }
  }, [execute, endpointId]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}
