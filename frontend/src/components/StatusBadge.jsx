import { getStatusMeta } from '../utils/format';

export default function StatusBadge({ status }) {
  const { label, tone } = getStatusMeta(status);
  return <span className={`badge badge-${tone}`}>{label}</span>;
}
