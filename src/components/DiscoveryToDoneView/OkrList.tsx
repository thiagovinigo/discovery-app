import React from 'react';
import { TrendingUp } from 'lucide-react';
import type { OKR } from '../../types/discovery';

interface OkrListProps {
  okrs: OKR[];
}

export const OkrList: React.FC<OkrListProps> = ({
  okrs
}) => {
  return (
    <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px', paddingRight: '6px' }}>
        {okrs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-dim)' }}>
            Nenhum OKR definido. Clique em "Gerar Backlog com IA" para derivar resultados mensuráveis das conversas.
          </div>
        ) : (
          okrs.map(okr => (
            <div key={okr.id} className="glass-card" style={{ padding: '16px', borderLeft: '4px solid var(--accent-cyan)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <span className="badge badge-cyan">OBJETIVO ESTRATÉGICO</span>
                <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>{okr.objective}</h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingLeft: '12px' }}>
                {okr.keyResults.map(kr => (
                  <div
                    key={kr.id}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '8px',
                      background: 'rgba(15, 23, 42, 0.6)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '8px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <TrendingUp size={15} color="var(--accent-emerald)" />
                      <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{kr.description}</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '0.78rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Baseline: <strong>{kr.baseline}</strong></span>
                      <span style={{ color: 'var(--accent-amber)' }}>Atual: <strong>{kr.current}</strong></span>
                      <span style={{ color: 'var(--accent-emerald)', fontWeight: 700 }}>Meta: <strong>{kr.target}</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
    </div>
  );
};
