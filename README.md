<div align="center">

<img src="web/public/favicon.svg" width="96" alt="KeyManager" />

# KeyManager

**Seu gerenciador de senhas pessoal, rodando só no seu computador.**

Sem nuvem, sem assinatura, sem bloco de notas. Criptografia forte, login com Windows Hello
e tudo organizado em grupos.

![Node.js](https://img.shields.io/badge/Node.js-20+-5FA04E?logo=nodedotjs&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows&logoColor=white)
![AES-256](https://img.shields.io/badge/criptografia-AES--256--GCM-2f5fd0)

<img src="docs/screenshots/cofre.png" alt="Tela principal do KeyManager" width="900" />

</div>

---

## ✨ Recursos

| | |
|---|---|
| 🔐 **Cofre criptografado** | AES-256-GCM. Nada é gravado em texto puro no disco. |
| 👆 **Windows Hello** | Entre com a digital ou o rosto, sem digitar a senha mestra. |
| 📁 **Grupos e subgrupos** | Organize como quiser: `Trabalho / Servidores`, `Pessoal / Bancos`... |
| 📋 **Cópia segura** | A senha copiada não vai para o histórico do Win+V nem para a nuvem, e some da área de transferência em 30 segundos. |
| ⚠️ **Alertas** | Avisa sobre senhas repetidas, fracas e antigas (cada alerta pode ser desligado nas configurações). |
| 💪 **Medidor de força** | Mostra a força da senha enquanto você digita, com dicionários em português ([zxcvbn](https://github.com/zxcvbn-ts/zxcvbn)). |
| 🕘 **Senhas anteriores** | Ao trocar uma senha, a antiga fica guardada (últimas 10 por item), para quando o site não aceitar a troca. |
| 🎲 **Gerador de senhas** | Senhas fortes de 20 caracteres com um clique. |
| 🔎 **Busca** | Encontra por descrição, usuário, endereço ou observação, sem diferenciar acentos. |
| 📥 **Importação** | Cole as senhas do bloco de notas (`descrição;usuário;senha`) e importe tudo de uma vez. |
| 💾 **Backup** | Cópia automática diária, mais um botão para baixar o cofre criptografado. |
| 🔒 **Bloqueio automático** | Fecha o cofre junto com o Windows (Win+L, suspensão) e depois de alguns minutos sem uso (5 por padrão, configurável). |
| 🛡️ **Confirmar antes de copiar** | Opcional: pede a senha mestra ou o Windows Hello para ver ou copiar senhas, e libera por 2 minutos. |
| ▦ **Lista ou grade** | Veja as senhas em lista ou em grade de 2, 3 ou 4 colunas. |
| ↔️ **Menu ajustável** | Recolha o menu lateral (`Alt+M`) ou arraste a divisória para escolher a largura. |
| 🚀 **Inicia com o Windows** | Sobe sozinho, sem janela, sempre que você entra no Windows. |
| ⌨️ **Atalhos** | `Ctrl+K` busca, `Alt+N` nova senha, `Alt+B` bloqueia, `Alt+M` recolhe o menu, `Esc` fecha janelas. |
| 🌗 **Tema claro e escuro** | Escolha em **⚙ Configurações → Aparência**, ou deixe no automático para seguir o Windows. |
| 🎓 **Tutorial** | Tour guiado pelas funções, com Voltar, Próximo e Encerrar. Abre sozinho no primeiro acesso e em **⚙ Configurações → Ajuda → Ver tutorial**. |
| 📴 **100% local** | Nenhuma comunicação com a internet: nem login, nem análise de senhas, nem telemetria. |

## 📸 Telas

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/login.png" alt="Login" /><p align="center"><b>Login</b> com senha mestra ou Windows Hello</p></td>
    <td width="50%"><img src="docs/screenshots/grupos.png" alt="Grupos" /><p align="center"><b>Grupos e subgrupos</b>, com a senha revelada por 15s</p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/alertas.png" alt="Alertas" /><p align="center"><b>Alertas</b> de senhas repetidas, fracas e antigas</p></td>
    <td><img src="docs/screenshots/nova-senha.png" alt="Nova senha" /><p align="center"><b>Nova senha</b> com gerador e medidor de força</p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/historico.png" alt="Senhas anteriores" /><p align="center"><b>Senhas anteriores</b> de cada item</p></td>
    <td><img src="docs/screenshots/tema-claro.png" alt="Tema claro" /><p align="center"><b>Tema claro</b></p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/tutorial-grupos.png" alt="Tutorial" /><p align="center"><b>Tutorial</b> destacando cada parte da tela</p></td>
    <td><img src="docs/screenshots/tutorial-configuracoes.png" alt="Tutorial nas configurações" /><p align="center"><b>Tutorial</b> passando pelas Configurações</p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/grade.png" alt="Grade" /><p align="center"><b>Grade</b> com 2, 3 ou 4 colunas</p></td>
    <td><img src="docs/screenshots/menu-recolhido.png" alt="Menu recolhido" /><p align="center"><b>Menu recolhido</b> para ganhar espaço</p></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/confirmar.png" alt="Confirmar identidade" /><p align="center"><b>Confirmação</b> antes de ver ou copiar (opcional)</p></td>
    <td><img src="docs/screenshots/trocar-senha.png" alt="Trocar senha mestra" /><p align="center"><b>Troca da senha mestra</b> em janela própria</p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/configuracoes.png" alt="Configurações" /><p align="center"><b>Configurações</b>: aparência, segurança, acesso, alertas, backup e atalhos</p></td>
  </tr>
</table>

> Todos os dados dos prints são fictícios.

## 📦 Instalação

### Pré-requisitos

- **Windows 10 ou 11**
- **[Node.js 20+](https://nodejs.org)** (a versão LTS serve)
- **[Git](https://git-scm.com)**
- Para o Windows Hello: leitor biométrico, câmera compatível ou PIN configurado no Windows

### Passo a passo

Abra o PowerShell e rode:

```powershell
# 1. Baixe o projeto
git clone https://github.com/andrecosta02/keyManager.git
cd keyManager

# 2. Instale as dependências e gere o site
npm install
npm run build

# 3. (opcional) Rode os testes
npm test

# 4. Configure para iniciar com o Windows
npm run autostart:install
```

Pronto! Abra **http://localhost:4747** no navegador.

> 💡 **Dica:** no Chrome, clique com o botão direito na aba e escolha **Fixar** para deixar o KeyManager sempre à mão.

O passo 4 cria a tarefa **`.KeyManager`** no Agendador de Tarefas do Windows. O ponto no início deixa a tarefa no topo da lista. Ela sobe o servidor sem janela a cada logon e o reinicia se ele cair. **Não precisa de administrador.**

## 🚀 Primeiro uso

1. **Crie a senha mestra.** Mínimo de 12 caracteres; uma frase longa, como `cafe com pao de queijo na varanda`, é forte e fácil de lembrar.
   > ⚠️ **Não existe recuperação.** Se você esquecer a senha mestra, o cofre não pode ser aberto, por ninguém.
2. **Siga o tutorial**, que abre sozinho logo depois de criar o cofre. Dá para rever a qualquer momento em **⚙ Configurações → Ajuda → Ver tutorial**.
3. **Ative o Windows Hello** em **⚙ Configurações → Acesso → Windows Hello → Ativar**.
4. **Traga suas senhas** em **Importar**, colando uma por linha:
   ```text
   Gmail;meu.email@gmail.com;minhaSenha123
   Banco;agência 0001 conta 12345-6;outraSenha!
   ```
   Depois de conferir, **apague o arquivo antigo** do bloco de notas.
5. Se o navegador oferecer **salvar a senha mestra**, recuse.

## 🛠️ Comandos

| Comando | O que faz |
|---|---|
| `npm run autostart:install` | Instala e inicia a tarefa `.KeyManager` |
| `npm run autostart:uninstall` | Remove a tarefa (o cofre é mantido) |
| `npm run restart` | Reinicia o servidor |
| `npm run build` | Gera o site (rode depois de alterar o frontend) |
| `npm start` | Roda o servidor no terminal, sem a tarefa |
| `npm test` | Roda os testes da API |

### Atualizando

```powershell
git pull
npm install
npm run build
npm run restart
```

## 🛡️ Segurança

```mermaid
flowchart LR
    S[Senha mestra] -->|scrypt| K1[Chave derivada]
    H[Windows Hello] -->|WebAuthn PRF| K2[Chave derivada]
    K1 -->|abre| VK[(Chave do cofre<br/>aleatória, 256 bits)]
    K2 -->|abre| VK
    VK -->|AES-256-GCM| D[Senhas, grupos<br/>e observações]
```

- **Chave do cofre aleatória.** Os dados são cifrados com uma chave de 256 bits gerada no primeiro uso. A senha mestra e o Windows Hello apenas protegem essa chave, por isso trocar a senha mestra é instantâneo.
- **Senha mestra:** derivada com **scrypt** (N=2¹⁷), o que torna tentativas de força bruta caras.
- **Windows Hello:** usa a extensão **PRF do WebAuthn**, em que a própria biometria gera a chave. Se o navegador não suportar PRF, a chave é protegida pela **DPAPI** do Windows e só é liberada depois que o servidor valida a assinatura do Hello.
- **Só no seu computador:** o servidor escuta apenas em `127.0.0.1`/`::1` e recusa requisições de outros sites (verificação de `Host`, `Origin` e cabeçalho próprio, contra CSRF e DNS rebinding).
- **Contra força bruta:** após 5 senhas erradas, o login fica bloqueado por um tempo que dobra a cada novo erro.
- **Nada sobra na tela nem na memória:** a listagem nunca recebe as senhas (nem as anteriores), só a que você pediu para ver ou copiar. A chave fica na memória apenas enquanto o cofre está aberto.
- **Bloqueia com o Windows:** ao bloquear a tela (Win+L) ou suspender o notebook, a chave é apagada da memória na hora.
- **Sem internet:** o KeyManager não faz nenhuma requisição externa. Até a análise de força das senhas roda localmente.

## 💾 Onde ficam os dados

Tudo fica em `%LOCALAPPDATA%\KeyManager`, **fora da pasta do projeto** (e do OneDrive/Git):

| Arquivo | Conteúdo |
|---|---|
| `vault.json` | O cofre criptografado |
| `backups\` | Uma cópia por dia (guarda as últimas 30) |
| `server.log` | Registro de erros do servidor |

### Backup e restauração

Em **⚙ Configurações → Baixar backup** você recebe um arquivo `.kmbackup`, já criptografado, que abre com a sua senha mestra. Guarde-o **fora do notebook**, num pendrive ou na nuvem.

Para restaurar (num notebook novo, por exemplo):

```powershell
Stop-ScheduledTask .KeyManager
Copy-Item .\keymanager-AAAA-MM-DD.kmbackup "$env:LOCALAPPDATA\KeyManager\vault.json"
Start-ScheduledTask .KeyManager
```

Depois, entre com a senha mestra e ative o Windows Hello de novo, porque ele vale só para o computador onde foi cadastrado.

## ❓ Perguntas frequentes

<details>
<summary><b>Esqueci a senha mestra. E agora?</b></summary>

Se o Windows Hello estiver ativado, entre por ele e troque a senha mestra em **Configurações**. Se não estiver, infelizmente não há como recuperar: é isso que garante que mais ninguém consegue abrir o cofre.
</details>

<details>
<summary><b>Posso acessar do celular ou de outro computador?</b></summary>

Não, e isso é intencional: o servidor só aceita conexões do próprio computador. Para levar as senhas para outra máquina, use o backup.
</details>

<details>
<summary><b>O código ser público é um risco?</b></summary>

Não. A segurança vem da criptografia e da sua senha mestra, não de esconder o código, como em gerenciadores de senha conhecidos (Bitwarden, KeePass). O cofre nunca entra no repositório.
</details>

<details>
<summary><b>Por que uma tarefa agendada e não um serviço do Windows?</b></summary>

Serviços rodam isolados da sua área de trabalho e não conseguem usar a área de transferência. A tarefa roda na sua sessão, o que permite a cópia segura (fora do histórico do Win+V e limpa em 30s), e não precisa de administrador.
</details>

<details>
<summary><b>O site não abre.</b></summary>

1. Veja se a tarefa está rodando: `Get-ScheduledTask .KeyManager`
2. Confira o log: `%LOCALAPPDATA%\KeyManager\server.log`
3. Reinicie: `npm run restart`
4. Verifique se outro programa está usando a porta 4747 (dá para trocar com a variável `KM_PORT`).
</details>

## 📝 Novidades

O histórico de versões está no [CHANGELOG.md](CHANGELOG.md). A versão instalada aparece em
**⚙ Configurações → Sobre**.

## 🗂️ Estrutura do projeto

```text
keyManager/
├── server/              # Backend (Node.js + Express)
│   ├── app.js           # Rotas da API
│   ├── crypto.js        # AES-256-GCM, scrypt, HKDF
│   ├── vault.js         # Leitura/gravação do cofre e backups
│   ├── session.js       # Sessão e bloqueio automático
│   ├── hello.js         # Windows Hello (WebAuthn)
│   └── windows.js       # Área de transferência, DPAPI e bloqueio do Windows
├── shared/strength.js   # Força da senha (usado no servidor e no navegador)
├── web/                 # Frontend (React + Vite)
│   └── src/
├── scripts/             # Inicialização com o Windows
├── test/                # Testes da API
└── docs/screenshots/    # Imagens deste README
```
