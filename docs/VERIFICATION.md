# Verificação e liberação da coleta principal

Data: 6 de dezembro de 2026. Verificações técnicas com dados fictícios e piloto humano separado; nenhuma participação real da coleta principal.

## Verificações locais concluídas

- Agenda equilibrada: 12 tentativas de treino e quatro blocos de 24; seis de cada padrão por bloco.
- Direção central, código da resposta e correção coerentes para os quatro padrões.
- Traduções centralizadas e mesmas chaves em português, francês e inglês.
- Primeira resposta, contatos mantidos, omissões, interrupções em diferentes etapas e limpeza dos temporizadores.
- CSV com 21 campos permitidos, sem identidade; dados de treino/piloto separados.
- Pipeline Python com dez participantes sintéticos explicitamente identificados, estatística sobre diferenças individuais e resultados reais pendentes quando não há dados.
- Receptor simulado: separação das duas planilhas, validação, recibo após leitura de conferência, reenvio sem duplicação e recuperação de falha parcial.
- Integração do plugin real com payload, transporte por formulário, receptor e recibo executados em ambiente simulado.
- Sessão completa na prévia do navegador: 12 treinos + 96 tentativas, quatro blocos, pausas, uma pausa voluntária marcada como interrupção, troca fr→en antes dos blocos e idioma bloqueado na fase experimental. Foram usadas identificação fictícia e respostas automatizadas; não são dados de um participante real.
- Inspeção visual em 390 × 844 e largura de computador. O ambiente da prévia continua sendo um navegador de computador, sem validação do hardware de um smartphone real.
- Código enviado a `henriquefae/flanker_task`; GitHub Pages ativado por Actions. A publicação terminou com sucesso e a página foi aberta e conferida em `https://henriquefae.github.io/flanker_task/`. A falha inicial por Pages desativado foi resolvida ao habilitá-lo e reexecutar o workflow.
- Projeto do receptor criado no Apps Script do responsável. Código inserido e conferido por SHA-256 contra o arquivo do repositório, manifesto V8 com escopos explícitos e origem `https://henriquefae.github.io` configurados. A função `setupStudy` terminou com sucesso.
- Duas planilhas Google nativas distintas verificadas: somente permissão de proprietário, `shared: false`; abas `Identity`, `Trials` e `Sessions` com cabeçalhos corretos, inicialmente vazias. IDs privados não foram gravados no repositório.
- Receptor publicado após autorização explícita para acesso « Qualquer pessoa ». A checagem `READY` foi recebida no site publicado.
- O primeiro envio completo real de teste foi recusado antes de gravar: o jsPsych substituía `trial_index` pelo índice global da timeline. A exportação agora restaura o índice planejado da fase. A regressão executa os callbacks reais do aplicativo e o processamento real do jsPsych 8.3.0, incluindo as telas entre blocos. Nenhum dado real foi perdido ou corrigido silenciosamente.
- Após a correção, uma nova sessão completa no site publicado recebeu `SAVED` e exibiu a confirmação do servidor. A leitura privada das planilhas confirmou exatamente uma identificação separada, 108 tentativas (12 de treino e 96 experimentais), equilíbrio dos quatro blocos e um registro `Sessions: committed/completed`. Resposta incorreta, omissão e interrupção foram preservadas. Identificação fictícia, respostas automatizadas e tipo `pilot/mouse-preview`: esse teste não é um participante real.
- Reenvio real por POST HTTP anônimo em Python, sem cookies, do mesmo conteúdo e `submission_id`, com um novo nonce: novo recibo `SAVED`, mantendo exatamente uma entrada no registro de sessões e 108 tentativas para esse teste. Nenhuma duplicação.
- CSV experimental lido a partir das células efetivamente recebidas e processado pelo script Python com `--kind pilot`; arquivos de verificação e saídas mantidos em pasta temporária fora do repositório. Nenhum dado de identificação foi incluído nesse CSV.
- Permissões das duas planilhas relidas após o envio: somente proprietário, sem compartilhamento público. Os registros técnicos ficam identificados como piloto e não devem ser incluídos na coleta principal.
- O responsável concluiu o piloto no próprio celular e informou que funcionou. A recepção foi conferida: 108 tentativas, 12 de treino e 96 experimentais, método `touch`, tipo `pilot`, sessão `completed/committed`. A duração total não foi informada nem medida. Não houve ajuste solicitado ao protocolo aprovado.
- Protocolo principal `flanker-touch-1.0` registrado após esse retorno; coleta principal aberta em `site/config.js`. A URL sem `?pilot` é a de recrutamento. O piloto técnico e o piloto humano continuam separados e excluídos da análise principal.

## Resultados dos comandos

`node --test tests/*.test.cjs backend/receiver.test.cjs`: 55 testes aprovados.

Análise Python: 15 testes aprovados. Fronteira pública: nove testes aprovados. O ramo de rejeição de link simbólico foi verificado com simulação de tipo, pois a criação de symlinks não estava disponível ao processo no Windows.

A verificação estrutural em `tools/verify_public.py`: 14 arquivos, 141 verificações aprovadas e zero falhas. Ela controla a lista de arquivos públicos e referências locais. Ela não é um detector de nomes de pessoas dentro de código permitido; a revisão de conteúdo e a separação física dos dados continuam necessárias.

## Verificações ainda pendentes

- O botão de backup opcional foi acionado no navegador e a interface confirmou a solicitação. A ferramenta de captura de download travou, e não foi possível confirmar o arquivo no disco por essa ferramenta. O conteúdo CSV e sua leitura em Python foram verificados nos testes; o download efetivo permanece sem confirmação. O recebimento automático principal foi confirmado e não depende desse backup.
- Coleta de pelo menos dez participantes reais da fase principal e análise dos resultados. Nenhuma sessão principal havia sido recebida no momento da abertura.

`site/config.js` identifica a coleta principal como `main` / `flanker-touch-1.0`; a URL com `?pilot` preserva sessões de teste separadas. Nenhum resultado sintético ou de piloto foi inserido como resultado principal no relatório científico ou na apresentação pública.
