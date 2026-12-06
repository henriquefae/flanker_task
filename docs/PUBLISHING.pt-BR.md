# Publicação no GitHub Pages e implantação no Google

Destino confirmado: repositório público `henriquefae/flanker_task`, já criado e vazio. Link esperado após publicação: `https://henriquefae.github.io/flanker_task/`. Este endereço só estará ativo depois de confirmar a implantação; sua presença neste guia não comprova publicação.

## Publicar a prévia do piloto

1. Use o repositório público `flanker_task` da conta `henriquefae`, já criado e vazio, sem adicionar README ou licença pelo site antes do primeiro envio.
2. Na pasta local do projeto, depois de conferir que não contém dados pessoais de participantes:

   ```powershell
   git init -b main
   git add README.md DECISIONS.md .gitignore .github site backend analysis docs tests tools requirements.txt
   git commit -m "Prepare mobile Flanker pilot and reproducible analysis"
   git remote add origin https://github.com/henriquefae/flanker_task.git
   git push -u origin main
   ```

   Autentique-se pelo fluxo normal do GitHub caso necessário. Não coloque tokens no código, na URL do remote ou em arquivos do projeto.

3. No GitHub, abra **Settings → Pages → Build and deployment → Source → GitHub Actions**. Execute a ação de publicação se ela ainda não tiver rodado.
4. Confira o sucesso da ação e abra a URL indicada pelo GitHub. `project.html` contém a apresentação científica; `index.html` inicia a experiência. Compartilhe a página da experiência com participantes, evitando expô-los previamente à hipótese da apresentação.

O workflow empacota apenas `site/`. O relatório e o código de análise estarão no repositório público, sem dados reais. Nunca faça upload de exports, de resultados individuais ou da identificação, nem mesmo num repositório privado usado para publicar Pages.

## Implantar o receptor privado

O procedimento detalhado está em [backend/README.md](../backend/README.md). Resumo:

1. Abra [Apps Script](https://script.google.com/), crie um projeto e cole o código de [Code.gs](../backend/Code.gs).
2. Em **Configurações do projeto → Propriedades do script**, adicione `ALLOWED_ORIGIN = https://henriquefae.github.io` (sem o caminho do repositório).
3. Execute `setupStudy` pela sua conta e revise/autorize o acesso solicitado pelo Google. A função cria duas planilhas distintas; confira no Drive que ambas têm acesso **Restrito**.
4. Implante como **App da Web**, executando como você e com acesso **Qualquer pessoa**. O acesso ao receptor não publica as planilhas. Se a conta institucional não permitir essa opção, informe a restrição antes de liberar o estudo.
5. Copie a URL `/exec` para `endpoint` em `site/config.js`. Publique a alteração mantendo `collectionOpen: false` e `protocolFinalized: false`.
6. Abra o link publicado com `?pilot` e complete uma sessão de teste. Confira uma identidade privada e 108 linhas na aba `Trials`, além de `Sessions` com estado `committed`. A interface deve mostrar a confirmação do servidor. Um evento de carregamento do iframe ou a ausência de erro não bastam.
7. Teste o reenvio do mesmo payload e a ausência de duplicatas. Confira também omissões e interrupções. Use dados fictícios explicitamente marcados como piloto para essa verificação técnica.

Se uma implantação já existir, atualizar o código no editor exige publicar uma nova versão em **Gerenciar implantações**. Não compartilhe os IDs das planilhas, tokens OAuth ou senhas no chat ou no repositório.

## Liberar a coleta principal

Após o piloto no smartphone e a revisão do protocolo, registre a versão final em `DECISIONS.md` e no relatório. Mantendo o protocolo atual, use `flanker-touch-1.0` no site e no receptor. Só então marque `protocolFinalized: true` e `collectionOpen: true` e publique. A URL sem `?pilot` passará a iniciar a coleta principal; a URL com `?pilot` continua separada.

Recrute pelo menos dez participantes reais elegíveis segundo as regras aprovadas, sem prometer significância. Dados de pilotos e testes sintéticos ficam fora da análise principal. A exclusão dos nomes e dos dados individuais conforme a política escolhida deve ser feita pelo responsável, incluindo cópias privadas exportadas. Após encerrar a coleta, feche-a no site e desative o receptor.
