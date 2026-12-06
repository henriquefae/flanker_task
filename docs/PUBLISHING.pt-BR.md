# Publicação no GitHub Pages e implantação no Google

Repositório publicado: [henriquefae/flanker_task](https://github.com/henriquefae/flanker_task). A [coleta principal](https://henriquefae.github.io/flanker_task/), o [piloto separado](https://henriquefae.github.io/flanker_task/?pilot) e a [apresentação](https://henriquefae.github.io/flanker_task/project.html) estão publicados. O receptor Google Apps Script foi implantado; `READY` e o primeiro `SAVED` foram verificados no navegador. O reenvio foi confirmado por HTTP direto anônimo em Python, sem cookies, e pela ausência de duplicação nas planilhas privadas. O piloto humano no celular foi concluído com retorno positivo e gravação confirmada. A versão principal 1.0 foi congelada em 6 de dezembro de 2026 ; nenhuma participação real `main` foi recebida até este registro.

## Publicar a prévia do piloto — procedimento de reprodução

1. A publicação inicial foi realizada no repositório público `flanker_task` da conta `henriquefae`. Para atualizá-lo, use seu clone existente e confira que somente os arquivos públicos de código e documentação serão enviados.
2. Os comandos abaixo descrevem o primeiro envio, já concluído. Num clone existente, não repita `git init` ou `git remote add`; faça o commit das alterações revisadas e o push:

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

O procedimento detalhado está em [backend/README.md](../backend/README.md). A implantação já foi realizada com autorização explícita para acesso « Qualquer pessoa », executando como proprietário. As duas planilhas foram conferidas como privadas, somente com acesso do proprietário e sem compartilhamento. O resumo abaixo permite reproduzir a configuração ou criar uma nova implantação:

1. Abra [Apps Script](https://script.google.com/), crie um projeto e cole o código de [Code.gs](../backend/Code.gs).
2. Em **Configurações do projeto → Propriedades do script**, adicione `ALLOWED_ORIGIN = https://henriquefae.github.io` (sem o caminho do repositório).
3. Execute `setupStudy` pela sua conta e revise/autorize o acesso solicitado pelo Google. A função cria duas planilhas distintas; confira no Drive que ambas têm acesso **Restrito**.
4. Implante como **App da Web**, executando como você e com acesso **Qualquer pessoa**. O acesso ao receptor não publica as planilhas. Se a conta institucional não permitir essa opção, informe a restrição antes de liberar o estudo.
5. Copie a URL `/exec` para `endpoint` em `site/config.js`. Numa nova implantação ainda não verificada, mantenha `collectionOpen: false` e `protocolFinalized: false` até concluir os testes e o piloto. Na implantação atual, essas etapas foram concluídas e ambos os indicadores estão `true` para o protocolo final 1.0.
6. Abra o link publicado com `?pilot` e complete uma sessão de teste. Confira uma identidade privada e 108 linhas na aba `Trials`, além de `Sessions` com estado `committed`. A interface deve mostrar a confirmação do servidor. Um evento de carregamento do iframe ou a ausência de erro não bastam.
7. Teste o reenvio do mesmo payload e a ausência de duplicatas. Confira também omissões e interrupções. Use dados fictícios explicitamente marcados como piloto para essa verificação técnica.

Atualizar o código no editor exige publicar uma nova versão em **Gerenciar implantações**. Não compartilhe os IDs das planilhas, tokens OAuth ou senhas no chat ou no repositório.

Na verificação técnica, uma sessão fictícia `pilot` / `mouse-preview` produziu uma identidade, 108 tentativas e uma sessão `committed`. O reenvio HTTP direto, sem cookies, com o mesmo conteúdo e novo nonce manteve os mesmos totais e retornou `SAVED`. O CSV recebido foi analisado com `--kind pilot` fora do Git. O piloto humano posterior também foi confirmado: 108 tentativas, `touch`, `pilot`, `completed` e `committed`. Ambos ficam excluídos da análise principal. Não apague linhas isoladas das abas, pois isso desloca as reservas do registro de sessões. Nenhum piloto conta como participação real da coleta principal.

## Coleta principal 1.0 liberada

O responsável concluiu o piloto no smartphone e confirmou que funcionou, sem solicitar ajustes. O [protocolo final 1.0](PROTOCOL-1.0.fr.md) registra os parâmetros e as regras de análise já aprovados. A configuração principal usa `protocolFinalized: true`, `collectionOpen: true` e `finalProtocolVersion: 'flanker-touch-1.0'`. Compartilhe com amigos a URL base **sem `?pilot`**. A URL com `?pilot` preserva `flanker-touch-0.2-pilot` e fica excluída da análise principal. Ambos os fluxos enviam os dados automaticamente. A duração total não foi medida ; nenhum tempo em minutos é apresentado como validado.

Recrute pelo menos dez participantes reais elegíveis segundo as regras aprovadas, sem prometer significância. Dados de pilotos e testes sintéticos ficam fora da análise principal. A exclusão dos nomes e dos dados individuais conforme a política escolhida deve ser feita pelo responsável, incluindo cópias privadas exportadas. Após encerrar a coleta, feche-a no site e desative o receptor.
