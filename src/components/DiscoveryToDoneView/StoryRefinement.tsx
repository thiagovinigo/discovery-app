import React, { useState } from 'react';
import type { DiscoveryProject, StoryRefinement, UserStory } from '../../types/discovery';
import { isRefinementEmpty, refineStory } from '../../services/storyRefinementService';
import type { RefineStoryResult } from '../../services/storyRefinementService';

interface StoryRefinementProps {
  story: UserStory;
  epicId: string;
  featureId: string;
  project?: DiscoveryProject;
  onApplyRefinement?: (epicId: string, featId: string, storyId: string, refinement: StoryRefinement) => void;
}

const show = (value: string): string => (value.trim() ? value : 'Não informado');

const SOURCE_LABEL: Record<'ai' | 'local', string> = {
  ai: 'Gerado pela IA',
  local: 'Gerado por regras locais'
};

function ThreeWsBlock({ threeWs }: { threeWs: StoryRefinement['threeWs'] }) {
  return (
    <div style={{ fontSize: '0.82rem', lineHeight: 1.5 }}>
      <p style={{ margin: '0 0 2px 0' }}><strong>Quem:</strong> {show(threeWs.who)}</p>
      <p style={{ margin: '0 0 2px 0' }}><strong>O quê:</strong> {show(threeWs.what)}</p>
      <p style={{ margin: 0 }}><strong>Por quê:</strong> {show(threeWs.why)}</p>
    </div>
  );
}

function CriteriaBlock({ criteria }: { criteria: StoryRefinement['acceptanceCriteria'] }) {
  if (criteria.length === 0) {
    return <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>Critérios de aceite: Não informado.</p>;
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {criteria.map(ac => (
        <div key={ac.id} style={{ padding: '8px 12px', borderRadius: '6px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.05)', fontSize: '0.75rem', fontFamily: 'JetBrains Mono' }}>
          <div style={{ color: '#67e8f9', fontWeight: 600 }}>Cenário: {ac.scenario || 'Não informado'}</div>
          <div style={{ color: '#a5b4fc' }}>Dado que {ac.given || 'Não informado'}</div>
          <div style={{ color: '#fcd34d' }}>Quando {ac.when || 'Não informado'}</div>
          <div style={{ color: '#6ee7b7' }}>Então {ac.then || 'Não informado'}</div>
        </div>
      ))}
    </div>
  );
}

function TestScenariosBlock({ scenarios }: { scenarios: string[] }) {
  if (scenarios.length === 0) {
    return <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>Cenários de teste: Não informado.</p>;
  }
  return (
    <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.8rem', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: '4px' }}>
      {scenarios.map((scenario, index) => (
        <li key={`${index}-${scenario.slice(0, 24)}`}>{scenario}</li>
      ))}
    </ul>
  );
}

/**
 * Refinamento da história (3Ws + Gherkin + cenários de teste). O refinamento é uma proposta:
 * "Refinar história" gera a proposta (com IA quando há chave, com regras locais sem chave ou
 * quando a IA falha) e o PO aplica ou descarta — nada é escrito no backlog em silêncio. Sem
 * dados reais, os campos mostram "Não informado" em vez de conteúdo inventado.
 */
export const StoryRefinementPanel: React.FC<StoryRefinementProps> = ({
  story,
  epicId,
  featureId,
  project,
  onApplyRefinement
}) => {
  const [proposal, setProposal] = useState<RefineStoryResult | null>(null);
  const [isRefining, setIsRefining] = useState(false);
  const applied = story.refinement;

  const handleRefine = async () => {
    setIsRefining(true);
    try {
      const result = await refineStory(story, project);
      setProposal(result);
    } finally {
      setIsRefining(false);
    }
  };

  const handleApply = () => {
    if (!proposal || !onApplyRefinement) return;
    onApplyRefinement(epicId, featureId, story.id, proposal.refinement);
    setProposal(null);
  };

  return (
    <div>
      <h5 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
        Refinamento (3Ws + Gherkin + testes)
      </h5>

      {applied && (
        <div style={{ padding: '10px 14px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge-emerald" style={{ fontSize: '0.63rem' }}>Refinamento aplicado</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {SOURCE_LABEL[applied.source]}
              {applied.refinedAt ? ` · ${new Date(applied.refinedAt).toLocaleDateString('pt-BR')}` : ''}
            </span>
          </div>
          <ThreeWsBlock threeWs={applied.threeWs} />
          <CriteriaBlock criteria={applied.acceptanceCriteria} />
          <TestScenariosBlock scenarios={applied.testScenarios} />
          {applied.evidenceQuote && (
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic', margin: 0 }}>
              Evidência: “{applied.evidenceQuote}”
            </p>
          )}
        </div>
      )}

      {!applied && !proposal && (
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0 0 8px 0' }}>
          Sem refinamento aplicado. Refine para propor 3Ws, critérios de aceite e cenários de teste a partir dos dados da história.
        </p>
      )}

      {proposal && (
        <div style={{ padding: '10px 14px', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.08)', border: '1px solid rgba(99, 102, 241, 0.3)', display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge-primary" style={{ fontSize: '0.63rem' }}>Proposta de refinamento</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {proposal.aiFailed
                ? 'A IA falhou; proposta gerada por regras locais.'
                : SOURCE_LABEL[proposal.refinement.source]}
            </span>
          </div>

          {isRefinementEmpty(proposal.refinement) ? (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
              Sem dados para refinar: preencha Como / Eu quero / Para que ou registre a evidência da entrevista.
            </p>
          ) : (
            <>
              <ThreeWsBlock threeWs={proposal.refinement.threeWs} />
              <CriteriaBlock criteria={proposal.refinement.acceptanceCriteria} />
              <TestScenariosBlock scenarios={proposal.refinement.testScenarios} />
            </>
          )}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {onApplyRefinement && !isRefinementEmpty(proposal.refinement) && (
              <button type="button" onClick={handleApply} className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.78rem' }}>
                Aplicar refinamento
              </button>
            )}
            <button type="button" onClick={() => setProposal(null)} className="btn btn-ghost" style={{ padding: '6px 12px', fontSize: '0.78rem' }}>
              Descartar
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handleRefine}
        disabled={isRefining}
        className="btn btn-ghost"
        style={{ padding: '6px 12px', fontSize: '0.78rem' }}
      >
        {isRefining ? 'Refinando…' : applied ? 'Refinar novamente' : 'Refinar história'}
      </button>
    </div>
  );
};
