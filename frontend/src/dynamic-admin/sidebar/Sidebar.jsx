import { useState } from "react";
import { NavLink } from "react-router-dom";

function Item({ node, base, collapsed }) {
  const [open, setOpen] = useState(true);
  const icon = <span className="da-icon">{node.icon || node.label.charAt(0)}</span>;
  if (node.children?.length) {
    return (
      <li>
        <button className="da-nav" aria-expanded={open} onClick={() => setOpen(!open)}>
          {icon}{!collapsed && <>{node.label}<span className="da-caret">{open ? "▾" : "▸"}</span></>}
        </button>
        {open && <ul>{node.children.map((c) => <Item key={c.id} node={c} base={base} collapsed={collapsed} />)}</ul>}
      </li>
    );
  }
  return (
    <li>
      <NavLink className="da-nav" to={node.href || `${base}/${node.id}`} title={node.label}>
        {icon}{!collapsed && node.label}
      </NavLink>
    </li>
  );
}

export default function Sidebar({ items, base, collapsed }) {
  return (
    <nav className="da-sidebar">
      <ul>{items.map((n) => <Item key={n.id} node={n} base={base} collapsed={collapsed} />)}</ul>
    </nav>
  );
}
