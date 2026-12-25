import React from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { SyncStatus } from '../lib/syncEngine';

interface ConnectionBadgeProps {
  status: SyncStatus;
  pending: number;
  onClick?: () => void;
}

/** Small status pill: متصل / غير متصل / جاري المزامنة (+ number of operations waiting). */
export const ConnectionBadge: React.FC<ConnectionBadgeProps> = ({ status, pending, onClick }) => {
  const cfg =
    status === 'syncing'
      ? { text: 'جاري المزامنة', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/30', icon: <RefreshCw className="w-3 h-3 animate-spin" /> }
      : status === 'offline'
      ? { text: 'غير متصل', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/30', icon: <WifiOff className="w-3 h-3" /> }
      : status === 'auth_required'
      ? { text: 'سجّل الدخول لإكمال المزامنة', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/30', icon: <WifiOff className="w-3 h-3" /> }
      : { text: 'متصل', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30', icon: <Wifi className="w-3 h-3" /> };

  return (
    <button
      id="connection-badge"
      type="button"
      onClick={onClick}
      title={pending > 0 ? `${pending} عملية بانتظار المزامنة` : 'اضغط للمزامنة الآن'}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${cfg.cls}`}
    >
      {cfg.icon}
      <span>{cfg.text}</span>
      {pending > 0 && <span className="px-1.5 rounded-full bg-white/15 font-black">{pending}</span>}
    </button>
  );
};
