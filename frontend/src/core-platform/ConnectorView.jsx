import { useEffect, useState } from "react";
import { api } from "../api/client.js";

export default function ConnectorView({ apps, selectedAppId, onSelectApp, onToast }) {
  const [endpoints, setEndpoints] = useState([]);
  const [endpointId, setEndpointId] = useState("");
  const [pathParams, setPathParams] = useState("{}");
  const [queryParams, setQueryParams] = useState("{}");
  const [reqBody, setReqBody] = useState("");
  const [output, setOutput] = useState("Ready.");

  useEffect(() => {
    if (!selectedAppId) return;
    api.listEndpoints(selectedAppId, "approved")
      .then((eps) => {
        setEndpoints(eps);
        setEndpointId(eps[0]?.id || "");
      })
      .catch(() => setEndpoints([]));
  }, [selectedAppId]);

  if (!apps.length) return <div className="card">Register and approve an application first.</div>;

  async function handleExecute(e) {
    e.preventDefault();
    const ep = endpoints.find((x) => x.id === endpointId);
    if (!ep) return onToast("Select an approved endpoint", "error");

    try {
      const parsedPath = JSON.parse(pathParams || "{}");
      const parsedQuery = JSON.parse(queryParams || "{}");
      const parsedBody = reqBody.trim() ? JSON.parse(reqBody) : null;

      setOutput("Executing...");
      const isSimpleGet = ep.method === "GET" && !Object.keys(parsedPath).length && !Object.keys(parsedQuery).length;
      const res = isSimpleGet
        ? await api.executeGet(ep.id)
        : await api.executePost(ep.id, {
            path_parameters: parsedPath,
            query_parameters: parsedQuery,
            request_body: parsedBody,
          });

      setOutput(JSON.stringify(res, null, 2));
      onToast("Execution succeeded", "success");
    } catch (err) {
      setOutput(`Error: ${err.message}`);
      onToast(err.message, "error");
    }
  }

  return (
    <>
      <div className="card">
        <div className="card-title">Execute Approved API Endpoint</div>
        <div className="form-row">
          <div>
            <label>Application</label>
            <select value={selectedAppId || ""} onChange={(e) => onSelectApp(e.target.value)}>
              {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label>Approved Endpoint</label>
            <select value={endpointId} onChange={(e) => setEndpointId(e.target.value)}>
              {endpoints.map((ep) => <option key={ep.id} value={ep.id}>{ep.method} {ep.path}</option>)}
              {!endpoints.length && <option value="">No approved endpoints</option>}
            </select>
          </div>
        </div>
        <form onSubmit={handleExecute}>
          <div className="form-row">
            <div><label>Path Parameters (JSON)</label><textarea value={pathParams} onChange={(e) => setPathParams(e.target.value)} /></div>
            <div><label>Query Parameters (JSON)</label><textarea value={queryParams} onChange={(e) => setQueryParams(e.target.value)} /></div>
          </div>
          <div className="form-row">
            <div><label>Request Body (JSON or empty)</label><textarea value={reqBody} onChange={(e) => setReqBody(e.target.value)} placeholder="null" /></div>
          </div>
          <button className="btn btn-primary" type="submit">Execute Request</button>
        </form>
      </div>

      <div className="card">
        <div className="card-title">Response</div>
        <pre className="code-box">{output}</pre>
      </div>
    </>
  );
}
