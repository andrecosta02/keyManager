// Passos do tutorial (tour guiado).
//
// ⚠ A cada nova funcionalidade, atualize estes passos (e a seção "Tutorial" do CHANGELOG).
//
// Campos de cada passo:
// - target:   valor do atributo data-tour do elemento a destacar (sem target = balão centralizado)
// - title/text: o que aparece no balão
// - modal:    janela que precisa estar aberta neste passo (ex.: 'settings')
// - optional: pula o passo se o elemento não existir quando o tour começa (ex.: cofre sem senhas)
// - placement: 'right' força o balão à direita do elemento
export const TOUR_STEPS = [
  {
    title: 'Bem-vindo ao KeyManager 🔐',
    text: 'Este tour rápido mostra as principais funções. Use Próximo e Voltar (ou as setas ← →) e Encerrar (ou Esc) quando quiser.',
  },
  {
    target: 'new-entry',
    title: 'Cadastrar uma senha',
    text: 'Clique aqui (ou Alt+N) para cadastrar descrição, usuário, senha, grupo, endereço e observações. O cadastro tem gerador de senha forte e medidor de força.',
  },
  {
    target: 'groups',
    placement: 'right',
    title: 'Grupos e subgrupos',
    text: 'Organize as senhas em grupos. Clique em um grupo para ver as senhas dele e dos subgrupos; "Todas as senhas" mostra o cofre inteiro.',
  },
  {
    target: 'new-group',
    title: 'Criar grupos',
    text: 'Cria um grupo. Com um grupo selecionado, o botão vira "Novo subgrupo", e aparecem as opções de renomear, mover e excluir.',
  },
  {
    target: 'entry',
    optional: true,
    title: 'Usar uma senha',
    text: '"Copiar senha" coloca a senha na área de transferência por 30 segundos, sem ir para o histórico do Win+V. O olho mostra a senha por 15 s. Ao editar e trocar a senha, a anterior fica guardada em "Senhas anteriores".',
  },
  {
    target: 'search',
    title: 'Busca',
    text: 'Procura em todo o cofre: descrição, usuário, endereço e observações, sem diferenciar acentos. Atalho: Ctrl+K.',
  },
  {
    target: 'alerts',
    optional: true,
    title: 'Alertas',
    text: 'Avisa sobre senhas repetidas, fracas ou antigas. "Ver quais" mostra só essas senhas.',
  },
  {
    target: 'view',
    title: 'Lista ou grade',
    text: 'Veja as senhas em lista ou em grade de 2, 3 ou 4 colunas. A escolha fica salva.',
  },
  {
    target: 'import',
    title: 'Importar do bloco de notas',
    text: 'Traga várias senhas de uma vez: uma por linha, no formato descrição;usuário;senha.',
  },
  {
    target: 'settings',
    title: 'Configurações',
    text: 'Aparência, segurança, Windows Hello, senha mestra, alertas e backup. Vamos dar uma olhada.',
  },
  {
    modal: 'settings',
    target: 'settings-security',
    title: 'Segurança',
    text: 'Bloqueio junto com o Windows (Win+L), tempo de bloqueio por inatividade e a opção de pedir senha mestra ou Windows Hello antes de ver ou copiar senhas.',
  },
  {
    modal: 'settings',
    target: 'settings-access',
    title: 'Windows Hello e senha mestra',
    text: 'Ative o Windows Hello para entrar com a digital, o rosto ou o PIN, e troque a senha mestra quando quiser.',
  },
  {
    modal: 'settings',
    target: 'settings-alerts',
    title: 'Alertas e backup',
    text: 'Ligue ou desligue cada alerta. Em Backup, baixe o cofre criptografado e guarde fora deste notebook.',
  },
  {
    modal: 'settings',
    target: 'save-settings',
    title: 'Salvar',
    text: 'As alterações só valem depois de clicar em Salvar. O tema é a exceção: muda na hora.',
  },
  {
    modal: 'settings',
    target: 'settings-help',
    title: 'Rever o tutorial',
    text: 'Este tour pode ser aberto de novo por aqui sempre que você quiser.',
  },
  {
    target: 'lock',
    title: 'Bloquear',
    text: 'Fecha o cofre na hora (Alt+B). Ele também bloqueia sozinho junto com o Windows e depois de alguns minutos sem uso.',
  },
  {
    target: 'collapse',
    title: 'Menu lateral',
    text: 'Recolha o menu para ganhar espaço (Alt+M). Para mudar a largura, arraste a borda direita do menu; duplo clique volta ao padrão.',
  },
  {
    title: 'Tudo pronto! ✅',
    text: 'Comece cadastrando suas senhas ou importando do bloco de notas e, depois, apague o arquivo antigo. Bom uso!',
  },
];
