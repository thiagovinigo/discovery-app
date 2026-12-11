import React from 'react';
import { ProcessoQuestionsQ1Q11 } from './ProcessoQuestionsQ1Q11';
import { ProcessoQuestionsQ12Q22 } from './ProcessoQuestionsQ12Q22';
import type {
  AutomationDiscoveryData,
  ProcessSheet,
} from '../../types/discovery';
interface ProcessoQuestionsGridProps {
  data: AutomationDiscoveryData;
  proc: ProcessSheet;
  commit: (next: AutomationDiscoveryData) => void;
}

export const ProcessoQuestionsGrid: React.FC<ProcessoQuestionsGridProps> = ({ data, proc, commit }) => {
  return (
    <>
    {/* As 22 perguntas da Ficha de Processo */}
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <ProcessoQuestionsQ1Q11 data={data} proc={proc} commit={commit} />
      <ProcessoQuestionsQ12Q22 data={data} proc={proc} commit={commit} />
      </div>
    </>
  );
};
