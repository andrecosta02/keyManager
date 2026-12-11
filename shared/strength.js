// Força da senha com zxcvbn (dicionários em português, tudo local). Usado no servidor
// (alerta de senha fraca) e no navegador (medidor no cadastro).
import { zxcvbn, zxcvbnOptions } from '@zxcvbn-ts/core';
import * as common from '@zxcvbn-ts/language-common';
import * as ptBr from '@zxcvbn-ts/language-pt-br';

zxcvbnOptions.setOptions({
  graphs: common.adjacencyGraphs,
  dictionary: { ...common.dictionary, ...ptBr.dictionary },
  translations: ptBr.translations,
});

export const LABELS = ['Muito fraca', 'Fraca', 'Razoável', 'Forte', 'Muito forte'];
export const WEAK_SCORE = 1; // até "Fraca" gera alerta

// score de 0 a 4. Senhas enormes são cortadas: o zxcvbn fica lento e elas já são fortes.
export function passwordStrength(password) {
  const result = zxcvbn(String(password).slice(0, 100));
  return { score: result.score, warning: result.feedback.warning || '' };
}
