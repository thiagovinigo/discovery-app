import React from 'react';
import { Sparkles, X, CreditCard, Heart, Package } from 'lucide-react';
import { getProjectBlueprint, type ProjectBlueprintId } from '../../services/projectBlueprints';

interface NewProjectModalProps {
  name: string;
  description: string;
  blueprint: ProjectBlueprintId;
  onNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onBlueprintChange: (blueprint: ProjectBlueprintId) => void;
  onClose: () => void;
  onCreate: (name: string, description: string, blueprint: ProjectBlueprintId) => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  name,
  description,
  blueprint,
  onNameChange,
  onDescriptionChange,
  onBlueprintChange,
  onClose,
  onCreate
}) => {
  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), description.trim(), blueprint);
    onNameChange('');
    onDescriptionChange('');
    onClose();
  };

  const handleApplyTemplate = (title: string, desc: string, blueprintId: ProjectBlueprintId = 'blank') => {
    onBlueprintChange(blueprintId);
    onNameChange(title);
    onDescriptionChange(desc);
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,0.75)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '20px'
    }}>
      <div className="glass-panel animate-slide-down" style={{ width: '100%', maxWidth: '580px', padding: '24px', border: '1px solid rgba(6, 182, 212, 0.4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(6, 182, 212, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Sparkles size={18} color="var(--accent-cyan)" />
            </div>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800 }}>Novo Projeto de Discovery</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                Inicie uma iniciativa nova ou selecione um template acelerador
              </p>
            </div>
          </div>

          <button onClick={onClose} className="btn btn-ghost" style={{ padding: '6px' }}>
            <X size={18} />
          </button>
        </div>

        {/* Template Selector Quick Chips */}
        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-dim)', marginBottom: '8px', textTransform: 'uppercase' }}>
            Ou acelere escolhendo um template pronto:
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button
              type="button"
              onClick={() => handleApplyTemplate(
                'Plataforma de Liquidação & Conciliação Inteligente',
                'Eliminar gargalos manuais no fechamento financeiro de lojistas B2B através de conciliação em tempo real e automação de split.', 'fintech_b2b'
              )}
              style={{
                padding: '8px 10px',
                borderRadius: '8px',
                background: 'rgba(99, 102, 241, 0.1)',
                border: '1px solid rgba(99, 102, 241, 0.3)',
                color: '#a5b4fc',
                fontSize: '0.75rem',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <CreditCard size={14} /> Fintech B2B (Conciliação)
            </button>

            <button
              type="button"
              onClick={() => handleApplyTemplate(
                'Healthtech: Onboarding Clínico & Prontuário Ágil',
                'Reduzir tempo de anamnese e eliminar abandono de médicos especialistas na prescrição digital.', 'healthtech_clinical'
              )}
              style={{
                padding: '8px 10px',
                borderRadius: '8px',
                background: 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                color: '#6ee7b7',
                fontSize: '0.75rem',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Heart size={14} /> Healthtech (Prontuário)
            </button>

            <button
              type="button"
              onClick={() => handleApplyTemplate(
                'E-commerce: Logística Reversa & Trocas Automáticas',
                'Eliminar 12 dias de espera do consumidor em trocas e reduzir custos de SAC em 45%.', 'operations_erp'
              )}
              style={{
                padding: '8px 10px',
                borderRadius: '8px',
                background: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                color: '#fcd34d',
                fontSize: '0.75rem',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Package size={14} /> E-commerce (Logística)
            </button>

            <button
              type="button"
              onClick={() => {
                onNameChange('');
                onDescriptionChange(getProjectBlueprint('ai_automation_discovery').defaultDescription); onNameChange(getProjectBlueprint('ai_automation_discovery').defaultName); onBlueprintChange('ai_automation_discovery');
              }}
              style={{
                padding: '8px 10px',
                borderRadius: '8px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-main)',
                fontSize: '0.75rem',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Sparkles size={14} /> Consultoria Discovery de IA & Automação
            </button>
          </div>
        </div>

        <form onSubmit={handleCreate}>
          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '6px', color: 'var(--text-muted)' }}>
              Nome do Projeto / Produto
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Checkout One-Click para Mobile"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid var(--border-subtle)',
                background: 'rgba(15, 23, 42, 0.9)',
                color: 'var(--text-main)',
                fontSize: '0.88rem',
                outline: 'none'
              }}
            />
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '6px', color: 'var(--text-muted)' }}>
              Problema Central a Descobrir / Resolver
            </label>
            <textarea
              rows={3}
              placeholder="Ex: Entender gargalos na conciliação ou conversão de novos usuários..."
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '8px',
                border: '1px solid var(--border-subtle)',
                background: 'rgba(15, 23, 42, 0.9)',
                color: 'var(--text-main)',
                fontSize: '0.85rem',
                outline: 'none',
                resize: 'none'
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ background: 'linear-gradient(135deg, #6366f1, #06b6d4)' }}
            >
              Criar e Iniciar Jornada
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
