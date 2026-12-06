# Recebimento privado com Google Apps Script

Este backend recebe os dados por POST e grava duas planilhas separadas na conta Google do pesquisador. A planilha `Identity` contém nome completo, idade e ocupação; a planilha `Trials` contém apenas as 21 colunas experimentais. Uma aba `Sessions`, na segunda planilha, controla o recebimento. Nenhuma delas deve ser publicada, compartilhada por link ou colocada no repositório.

**Estado:** código preparado e verificável localmente. O recebimento real, as permissões e o retorno do iframe ainda precisam ser testados na conta Google antes de recrutar participantes. Um teste local não comprova gravação no Google.

## Configuração pelo proprietário

1. Abra [Google Apps Script](https://script.google.com/), crie um projeto independente e substitua `Code.gs` pelo arquivo desta pasta. Use o runtime V8.
2. Em **Configurações do projeto → Propriedades do script**, crie `ALLOWED_ORIGIN` com a origem exata do site, sem caminho ou barra final. Para GitHub Pages, use `https://SEU-USUARIO.github.io`; o nome do repositório não faz parte da origem. Para um teste local, use a origem exata, por exemplo `http://localhost:8000`.
3. Execute `setupStudy` no editor e autorize o acesso solicitado ao Google Sheets. A função cria duas planilhas e guarda os IDs exclusivamente nas propriedades `IDENTITY_SPREADSHEET_ID` e `TRIALS_SPREADSHEET_ID`. Ela pode ser executada novamente sem criar cópias quando os IDs já existem. Se uma execução for interrompida durante a criação, confira os arquivos no Drive antes de repetir.
4. No Drive, abra os dois arquivos criados e confira que o acesso geral está **Restrito**, com acesso somente da conta responsável. Use uma conta/pasta privada; políticas institucionais podem alterar o compartilhamento padrão. Não mova os arquivos para uma pasta compartilhada.
5. Selecione **Implantar → Nova implantação → App da Web**, executar como **Você/proprietário**, acesso **Qualquer pessoa**. A conta ou o administrador institucional pode impedir a opção anônima; nesse caso esta implantação não está pronta para coleta pelo link.
6. Copie a URL que termina em `/exec` para a configuração pública do experimento. Apenas essa URL deve ir ao site. Nunca copie os IDs das planilhas, tokens OAuth ou propriedades privadas. O endereço `/dev` funciona apenas para editores e não serve ao recrutamento.
7. Ao alterar `Code.gs`, publique uma nova versão em **Gerenciar implantações**. Uma edição no editor não atualiza automaticamente uma implantação versionada.

As permissões de execução seguem a conta proprietária do script. O endpoint recebe dados anonimamente; as planilhas continuam privadas. Consulte a [documentação de implantação de Web Apps](https://developers.google.com/apps-script/guides/web).

## Contrato de envio

O navegador cria um formulário `method="POST"` com um único campo oculto `payload`, contendo o JSON. O destino é um iframe oculto e a URL `/exec`. Os dados pessoais nunca devem aparecer em query strings, fragmentos, nomes de arquivos, recibos ou logs.

```js
{
  action: 'submit',
  reply_origin: location.origin,
  reply_nonce: crypto.randomUUID(), // novo a cada tentativa de envio
  submission_id: 'UUID-DA-SUBMISSAO', // o mesmo UUID em todas as repetições
  participant_id: 'UUID-DO-PARTICIPANTE',
  protocol_version: 'flanker-touch-0.2-pilot',
  language: 'pt-BR', // ou fr, en
  session_kind: 'pilot', // ou main, somente após revisão do piloto
  input_method: 'touch', // mouse-preview: apenas uma prévia piloto no computador
  session_status: 'completed', // ou partial, se interrompeu voluntariamente
  identity: { full_name: 'NOME PRIVADO', age: 20, occupation: 'student' },
  trials: [/* objetos com exatamente as colunas de FlankerCore.CSV_COLUMNS */]
}
```

Nome e idade são obrigatórios. Idade: inteiro entre 1 e 120 anos, sem data de nascimento; esse limite técnico não define elegibilidade. Ocupação: `''`, `student`, `professional`, `other` ou `prefer_not_to_say`. Os exemplos acima são ilustrações e não representam participantes reais.

O protocolo piloto é `flanker-touch-0.2-pilot`; a versão principal reservada é `flanker-touch-1.0`, utilizável somente após revisão e congelamento do protocolo no piloto. Ambas têm, neste código, 12 tentativas de treino, bloco 0, três de cada padrão; depois 96 experimentais em quatro blocos de 24, seis de cada padrão por bloco. Mudanças após o piloto exigem atualizar e testar também a validação do backend. O servidor rejeita versões que não correspondam a `session_kind`.

As fases são `practice` e `experiment`, com `trial_index` iniciando em 1 em cada fase. `f/j` são códigos lógicos dos botões esquerdo/direito. Não representam teclas físicas nesta variante. O método `mouse-preview` é aceito exclusivamente para `session_kind: 'pilot'`; sessões `main` exigem `touch`. A análise deve manter prévias por mouse separadas das sessões por toque.

Uma sessão `completed` exige todas as 108 tentativas, inclusive as marcadas como interrompidas. `partial` aceita um prefixo sequencial do mesmo protocolo, até mesmo sem tentativas se a desistência ocorrer antes do treino. A interrupção não é repetida automaticamente. Se o participante desistir sem autorizar o envio parcial, o site não deve enviar esse payload. Um payload não pode ser alterado depois de começar seu envio; uma repetição deve manter os mesmos IDs e conteúdo.

Campos desconhecidos são rejeitados. Cada tentativa deve conter as 21 colunas de `FlankerCore.CSV_COLUMNS`, com `null` para resposta/RT ausentes. Os indicadores são booleanos reais. O servidor confere padrões, direção central, congruência, código da resposta, correção, índices, equilíbrio, RT entre 0 e 1.500 ms e consistência de omissões/interrupções. Antecipações são preservadas para o filtro da análise. Os idiomas podem diferir entre treino e fase experimental quando a escolha muda antes do experimento; todas as tentativas experimentais devem usar o idioma final declarado no payload. Há um limite defensivo de 180 linhas e 240.000 caracteres por requisição.

O plugin usa `interruption_reason`: vazio ou `visibility_hidden`, `window_blur`, `orientation_landscape`, `viewport_resize`, `participant_pause`, `participant_stop`. O servidor também aceita os aliases `blur`, `hidden`, `visibilitychange`, `orientationchange`, `resize`, `focus_lost`, `tab_hidden`; combinações usam `|`. `interruption_stage`: vazio ou `fixation`, `stimulus`, `response`, `iti`, `interval`, `feedback`. Uma tentativa interrompida exige motivo e etapa. Uma omissão que ocorreu antes de uma interrupção no feedback/intervalo conserva `omission:true`, `correct:false`; uma interrupção antes do fim do prazo fica sem omissão e com `correct:null` quando não houve resposta.

## Confirmação de recebimento

A resposta HTML usa `window.top.postMessage` com a origem exata configurada:

```js
{
  source: 'flanker-receipt',
  nonce: 'O-MESMO-REPLY_NONCE',
  id: 'UUID-DA-SUBMISSAO',
  ok: true,
  code: 'SAVED'
}
```

O frontend só deve mostrar confirmação após receber `ok: true` com o nonce e ID esperados, proveniente de um domínio de execução Google previamente verificado no teste da implantação. O HTML Service pode criar um iframe interno; `event.source` nem sempre é o iframe externo. Use nonce imprevisível e confira a origem exata observada na implantação, sem aceitar domínios por substring. O recibo contém apenas identificadores aleatórios e códigos estáticos. Nenhum nome, idade, resposta experimental ou ID de planilha é devolvido.

Uma checagem prévia envia `{action:'health', reply_origin:location.origin, reply_nonce:crypto.randomUUID()}` pelo mesmo formulário e deve receber `ok:true`, `code:'READY'`, `id:''`. Ela abre as planilhas e verifica os cabeçalhos, mas não lê nem devolve registros de participantes. **READY não comprova que uma sessão foi gravada.**

Não use `fetch(..., {mode:'no-cors'})` como evidência de sucesso: uma resposta opaca não confirma a gravação. Falha de rede ou timeout mantém os dados no navegador enquanto a página estiver aberta, e o usuário pode tentar novamente sem duplicar registros. O site não deve navegar para fora durante uma tentativa de envio.

O [HTML Service usa sandbox em iframe](https://developers.google.com/apps-script/guides/html/restrictions). `ALLOWALL` permite embutir a resposta; ele não torna a planilha pública. Veja [HtmlOutput](https://developers.google.com/apps-script/reference/html/html-output#setxframeoptionsmodemode) e [postMessage](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage).

## Repetições e falhas parciais

Um lock do script serializa os envios. Antes de escrever dados, `Sessions` reserva as linhas de identidade e tentativas e guarda um hash SHA-256 do payload normalizado. O hash exclui nonce e origem do recibo. Reservas pendentes são consideradas ao reservar as linhas seguintes.

As duas planilhas não oferecem uma transação única. Em uma falha parcial, o estado permanece `pending` e uma nova tentativa com o mesmo ID/hash completa somente as mesmas posições. Uma sessão `committed` é conferida e recebe o mesmo recibo sem novas linhas. Conteúdo diferente para um ID já usado, ou um segundo ID de envio para o mesmo participante, produz `ID_CONFLICT`. Células inesperadas ou fórmulas produzem `needs_review` e `STORAGE_CONFLICT`; o servidor não as sobrescreve. Não há rollback que apague dados já recebidos.

Não ordene, exclua ou insira linhas das abas de armazenamento durante a coleta: as reservas usam posições fixas. Para analisar, exporte uma cópia da aba `Trials`. Confira que `Sessions` está `committed` e que todas as sessões esperadas existem antes da análise; uma sessão parcial permanece marcada como tal no ledger. Se houver `pending` ou `needs_review`, investigue no ambiente privado antes de considerar o recebimento concluído.

Nomes que começam com `=`, `+`, `-` ou `@`, inclusive depois de espaços, são forçados a texto para impedir fórmulas. O backend também verifica que as áreas gravadas não contêm fórmulas. Isso não substitui controles de acesso às planilhas.

## Limites e verificação antes da coleta

`ALLOWED_ORIGIN` limita o destino dos recibos e confere a origem declarada pelo cliente. Ela **não autentica participantes**: quem conhecer a URL pode montar um POST, e o evento de Apps Script não fornece ao código os headers HTTP de origem. Este endpoint público pode sofrer spam ou esgotamento de cotas; não coloque tokens privados no site como tentativa de resolver isso. As cotas do Apps Script e as políticas da conta podem causar indisponibilidade. Revogue a implantação ao encerrar a coleta.

Antes de liberar o link:

- Teste `health` na origem publicada e confira o retorno no navegador móvel.
- Envie uma sessão sintética identificada como piloto; confira uma identidade na planilha privada e exatamente 108 linhas de tentativas na outra, sem nome/idade nas tentativas.
- Reenvie o mesmo payload, mudando apenas `reply_nonce`, e confira que não houve duplicação.
- Simule falha de rede; a tela deve mostrar ausência de confirmação até um recibo válido.
- Teste omissão, mudança de aba e pausa voluntária; confira seus indicadores e um envio `partial` autorizado.
- Confira acesso **Restrito**, ausência de publicação das planilhas e ausência de dados pessoais no Git/GitHub Pages.
- Use projeto e planilhas separados para validação sintética, mantendo os arquivos reais fora do repositório. Não apague linhas isoladas das abas de armazenamento: isso desloca as reservas do ledger. Se conservar testes na implantação real, mantenha-os identificados como piloto e exclua-os da análise principal.

O contato do pesquisador, a base de participação, as regras de retenção e o conteúdo do aviso devem corresponder às decisões documentadas do projeto. Este backend não inventa essas informações nem executa exclusão automática. A exclusão acordada dos nomes e dos registros individuais exige execução pelo responsável, incluindo cópias privadas exportadas.

## Verificação local do código

Na pasta raiz do projeto, execute `node --test tests/core.test.cjs backend/receiver.test.cjs`. Os testes usam apenas objetos simulados em memória: conferem separação das planilhas, esquema, validação, anticópia, falhas parciais, reenvio, fórmulas e recibos. Eles não acessam uma conta Google e não substituem o teste real da implantação.
