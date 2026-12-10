import type { DomainCategory } from '../../types/discovery';
import {
  CreditCard,
  Rocket,
  Shield,
  Settings,
  TrendingUp,
  Zap
} from 'lucide-react';

export const getTaskIcon = (type: string) => {
  switch (type) {
    case 'frontend':
      return <span className="badge badge-cyan" style={{ fontSize: '0.65rem' }}>FRONT</span>;
    case 'backend':
      return <span className="badge badge-primary" style={{ fontSize: '0.65rem' }}>BACK</span>;
    case 'database':
      return <span className="badge badge-amber" style={{ fontSize: '0.65rem' }}>DB</span>;
    case 'analytics':
      return <span className="badge badge-emerald" style={{ fontSize: '0.65rem' }}>DATA</span>;
    default:
      return <span className="badge badge-primary" style={{ fontSize: '0.65rem' }}>DEV</span>;
  }
};

export const getDomainBadge = (domain?: DomainCategory) => {
  switch (domain) {
    case 'checkout':
      return (
        <span className="badge" style={{ background: 'rgba(16, 185, 129, 0.2)', border: '1px solid rgba(16, 185, 129, 0.4)', color: '#6ee7b7', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <CreditCard size={11} /> Checkout & Pagamentos
        </span>
      );
    case 'onboarding':
      return (
        <span className="badge" style={{ background: 'rgba(6, 182, 212, 0.2)', border: '1px solid rgba(6, 182, 212, 0.4)', color: '#67e8f9', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Rocket size={11} /> Onboarding & Ativação
        </span>
      );
    case 'security':
      return (
        <span className="badge" style={{ background: 'rgba(139, 92, 246, 0.2)', border: '1px solid rgba(139, 92, 246, 0.4)', color: '#c4b5fd', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Shield size={11} /> Segurança & Compliance
        </span>
      );
    case 'operations':
      return (
        <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.2)', border: '1px solid rgba(245, 158, 11, 0.4)', color: '#fcd34d', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Settings size={11} /> Operações & Backoffice
        </span>
      );
    case 'analytics':
      return (
        <span className="badge" style={{ background: 'rgba(236, 72, 153, 0.2)', border: '1px solid rgba(236, 72, 153, 0.4)', color: '#f472b6', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <TrendingUp size={11} /> Analytics & BI
        </span>
      );
    default:
      return (
        <span className="badge" style={{ background: 'rgba(99, 102, 241, 0.2)', border: '1px solid rgba(99, 102, 241, 0.4)', color: '#a5b4fc', fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <Zap size={11} /> Core da Aplicação
        </span>
      );
  }
};
