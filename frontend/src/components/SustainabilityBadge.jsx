import React from 'react';

const STYLES = {
  GREEN: 'badge-green',
  YELLOW: 'badge-amber',
  RED: 'badge-red'
};

export default function SustainabilityBadge({ badge, label }) {
  if (!badge) return null;
  return (
    <span className={`badge ${STYLES[badge] || 'badge-green'}`}>
      <span className="badge-dot" /> {badge} · {label}
    </span>
  );
}
