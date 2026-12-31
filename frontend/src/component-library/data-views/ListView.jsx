import StatusBadge from '../ui/StatusBadge.jsx';
import ViewShell, { ItemTitle, pickFields } from './ViewShell.jsx';
import { Picture, formatDate, isEmpty } from './formatters.jsx';

export default function ListView({ config = {}, data, loading, error, onAction, onView, theme }) {
  return (
    <ViewShell name="list" {...{ config, data, loading, error, onAction, theme }}>
      {(rows) => (
        <ul className="cl-list__items">
          {rows.map((row, i) => {
            const item = pickFields(row, config.fields);
            return (
              <li key={row.id ?? i} className="cl-item cl-list__item">
                {item.hasImage && <Picture src={item.image} label={item.title} round />}
                <div className="cl-item__text">
                  <ItemTitle row={row} text={item.title} config={config} onView={onView} onAction={onAction} />
                  {!isEmpty(item.subtitle) && <span className="cl-item__sub">{String(item.subtitle)}</span>}
                </div>
                {!isEmpty(item.date) && <span className="cl-item__sub">{formatDate(item.date)}</span>}
                {!isEmpty(item.badge) && <StatusBadge theme={theme} data={{ status: item.badge }} />}
              </li>
            );
          })}
        </ul>
      )}
    </ViewShell>
  );
}
