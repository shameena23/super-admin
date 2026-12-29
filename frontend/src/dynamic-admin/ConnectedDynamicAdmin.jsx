import { useEffect, useMemo, useState } from "react";
import DynamicAdmin from "./routes.jsx";
import { loadPanels, saveConfig } from "./services/adminConfigApi.js";

/** DynamicAdmin backed by the admin_config API. Takes the same props, plus companyId. */
export default function ConnectedDynamicAdmin({ companyId, ...props }) {
  const [state, setState] = useState({});
  const onSaveConfig = useMemo(() => saveConfig(companyId), [companyId]);

  useEffect(() => {
    let current = true;
    loadPanels(companyId)
      .then((panels) => current && setState({ companyId, panels }))
      .catch((e) => current && setState({ companyId, error: e.message }));
    return () => { current = false; };
  }, [companyId]);

  if (state.companyId !== companyId) return <p>Loading…</p>;
  if (state.error) return <p>Could not load the panel: {state.error}. Is the backend running on port 8003?</p>;
  return <DynamicAdmin key={companyId} {...props} savedPanels={state.panels} onSaveConfig={onSaveConfig} />;
}
