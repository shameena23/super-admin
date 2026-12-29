import Widget from "../widgets/Widgets.jsx";

export default function Dashboard({ widgets, execute }) {
  if (!widgets.length) return <p className="da-muted">No widgets to show.</p>;
  return <div className="da-grid">{widgets.map((w) => <Widget key={w.id + w.data_source?.endpoint_id} w={w} execute={execute} />)}</div>;
}
