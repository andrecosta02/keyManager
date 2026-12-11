# Changelog

Todas as mudanças relevantes do KeyManager ficam registradas aqui.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e as versões seguem o
[Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [1.6.0] - 2026-12-11

### Adicionado
- **Tutorial (tour guiado)** com 18 passos. Cada passo destaca uma parte da tela e mostra um balão
  explicativo: cadastro de senhas, grupos, uso das senhas, busca, alertas, lista/grade, importação,
  Configurações (segurança, Windows Hello, senha mestra, alertas, backup, salvar), bloqueio e menu lateral.
  - Controles **Voltar**, **Próximo** e **Encerrar**, com barra de progresso ("Passo X de 18").
    No teclado: setas ← → e `Esc`.
  - Abre **sozinho no primeiro acesso** e pode ser revisto em **Configurações → Ajuda → Ver tutorial**.
  - Passos de itens que ainda não existem (por exemplo, sem senhas cadastradas) são pulados.
  - Enquanto o tutorial está aberto, os atalhos de teclado ficam pausados.
- Os passos ficam em `web/src/tutorial.js`, para serem atualizados a cada nova funcionalidade.

## [1.5.0] - 2026-12-11

### Alterado
- Configurações têm **um único botão "Salvar"**, no topo, ao lado do "X", no lugar de
  "Salvar segurança" e "Salvar alertas". Ele só fica ativo quando há alterações.
- Fechar as Configurações com alterações não salvas pede confirmação.
- **Linha fina dividindo as colunas** das Configurações.
- **"Sobre"** foi para o rodapé das Configurações, centralizado.
- O botão de **recolher/expandir o menu** fica no rodapé, embaixo de "Bloquear". Antes ele ficava
  ao lado do nome do app e, com o menu no tamanho mínimo, ficava por cima do nome.

### Corrigido
- `npm run restart` espera a instância anterior liberar a porta antes de subir a nova.

## [1.4.0] - 2026-12-11

### Adicionado
- Opção **"Pedir senha mestra ou Windows Hello para ver ou copiar senhas"** (Configurações → Segurança).
  Depois de confirmar, fica liberado por 2 minutos. A regra vale no servidor, para copiar, ver (olho)
  e consultar senhas anteriores.
- Visualização da lista em **Lista** ou **Grade**, com 2, 3 ou 4 colunas. As colunas se ajustam
  sozinhas quando falta espaço. A escolha fica salva no navegador.
- **Menu lateral recolhível** (botão no topo do menu ou `Alt+M`). Recolhido, ele vira uma barra
  com os atalhos de Importar, Configurações e Bloquear.
- **Largura do menu ajustável**: arraste a divisória entre o menu e a lista (de 200 a 480 px).
  Duplo clique volta ao padrão; as setas do teclado também ajustam.
- Contador de senhas ao lado do título da lista.
- Versão do sistema em Configurações → Sobre.
- Este CHANGELOG.

### Alterado
- **Windows Hello** e **Trocar senha mestra** agora abrem em janelas próprias, a partir de
  Configurações → Acesso, deixando a tela de configurações mais limpa.
- A troca de senha mestra ganhou o medidor de força.
- Desativar o Windows Hello pede confirmação.
- `Esc` fecha só a janela de cima quando há uma janela aberta sobre outra.
- A seção "Bloqueio" das configurações passou a se chamar "Segurança".

## [1.3.0] - 2026-12-10

### Adicionado
- O cofre **bloqueia junto com o Windows** (Win+L, troca de usuário e suspensão).
- **Tempo de bloqueio por inatividade** configurável, de 1 a 60 minutos (padrão: 5).
- **Senhas anteriores**: ao trocar uma senha, a antiga fica guardada (as 10 últimas por item),
  com opções para ver e copiar.
- **Medidor de força** no cadastro de senhas (zxcvbn com dicionários em português, 100% local).
- **Alerta de senha fraca**, que pode ser desligado nas configurações.
- **Atalhos de teclado**: `Ctrl+K` busca, `Alt+N` nova senha, `Alt+B` bloqueia, `Esc` fecha janelas.
  A lista de atalhos aparece nas configurações.
- Ícone de **olho** para mostrar/ocultar senhas na lista, no cadastro, no login e nas configurações,
  no lugar do botão "Mostrar".

### Alterado
- Configurações organizadas em três colunas.
- Ao voltar para a aba do KeyManager, a tela confere na hora se o cofre foi bloqueado.

## [1.2.0] - 2026-12-10

### Alterado
- Configurações em duas colunas, sem precisar rolar a tela.
- Cadastro e edição de senha em duas colunas.
- Clicar fora de uma janela a fecha, assim como o "X". Arrastar uma seleção de texto
  de dentro para fora não fecha.

## [1.1.0] - 2026-12-10

### Adicionado
- Escolha de tema em Configurações → Aparência: **Automático** (segue o Windows), **Claro** ou **Escuro**.

## [1.0.0] - 2026-12-10

### Adicionado
- Cofre local criptografado com AES-256-GCM. A chave do cofre é protegida pela senha mestra (scrypt).
- Login com **senha mestra** ou **Windows Hello** (WebAuthn com PRF, ou DPAPI quando o navegador não suporta PRF).
- Cadastro de senhas com descrição, usuário, senha, endereço e observações.
- **Grupos e subgrupos** em vários níveis, com renomear, mover e excluir (só grupos vazios).
- Botões **Copiar usuário** e **Copiar senha**. A senha copiada fica fora do histórico do Win+V
  e da nuvem, e é apagada da área de transferência em 30 segundos.
- Senha oculta na lista, revelada por 15 segundos sob demanda.
- **Alertas** de senhas repetidas e antigas, que podem ser desligados nas configurações.
- Gerador de senhas fortes, busca em todo o cofre e importação do bloco de notas (`descrição;usuário;senha`).
- Bloqueio automático por inatividade, limite de tentativas de login e proteção contra CSRF e DNS rebinding.
- Backup automático diário (30 dias) e botão para baixar o cofre criptografado.
- Troca da senha mestra.
- Inicialização com o Windows pela tarefa agendada **`.KeyManager`**, sem janela e com reinício automático.
- Favicon e tema que segue o Windows.

### Corrigido
- O menu lateral fica fixo na tela; com muitas senhas, os botões de Configurações e Bloquear sumiam ao rolar.

[1.6.0]: https://github.com/andrecosta02/keyManager/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/andrecosta02/keyManager/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/andrecosta02/keyManager/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/andrecosta02/keyManager/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/andrecosta02/keyManager/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/andrecosta02/keyManager/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/andrecosta02/keyManager/releases/tag/v1.0.0
