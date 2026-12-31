import StatusBadge from '../ui/StatusBadge.jsx';
import ViewShell, { ItemTitle, pickFields } from './ViewShell.jsx';
import { Picture, compareValues, formatDate, isEmpty } from './formatters.jsx';

// Newest first. Set config.order to "asc" for oldest first.
export default function ActivityTimeline({ config = {}, data, loading, error, onAction, onView, theme }) {
  const direction = config.order === 'asc' ? 'asc' : 'desc';
  const dateKey = config.fields?.date ?? 'date';

  return (
    <ViewShell name="timeline" {...{ config, data, loading, error, onAction, theme }}>
      {(rows) => (
        <ol className="cl-timeline__list">
          {[...rows]
            .sort((a, b) => compareValues(a[dateKey], b[dateKey], 'date', direction))
            .map((row, i) => {
              const item = pickFields(row, config.fields);
              return (
                <li key={row.id ?? i} className="cl-timeline__item">
                  <span className="cl-item__sub">{formatDate(item.date)}</span>
                  <div className="cl-item">
                    {item.hasImage && <Picture src={item.image} label={item.title} round />}
                    <div className="cl-item__text">
                      <ItemTitle row={row} text={item.title} config={config} onView={onView} onAction={onAction} />
                      {!isEmpty(item.subtitle) && <span className="cl-item__sub">{String(item.subtitle)}</span>}
                    </div>
                    {!isEmpty(item.badge) && <StatusBadge theme={theme} data={{ status: item.badge }} />}
                  </div>
                </li>
              );
            })}
        </ol>
      )}
    </ViewShell>
  );
}
