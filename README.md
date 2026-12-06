# Flanker mobile — HSS_51H05_EP

Experiência comportamental em português, francês e inglês, com apresentação e relatório científico em francês. Desenvolvida para smartphone na vertical, com respostas por toque.

**Estado atual:** versão para piloto. Nenhum resultado real está disponível. O código do receptor Google Apps Script está preparado; a implantação e a confirmação de recebimento no Google precisam ser verificadas antes de recrutar. A coleta principal permanece fechada em `site/config.js`.

Código publicado em [henriquefae/flanker_task](https://github.com/henriquefae/flanker_task). O [piloto](https://henriquefae.github.io/flanker_task/) e a [apresentação científica](https://henriquefae.github.io/flanker_task/project.html) estão disponíveis no GitHub Pages; a publicação terminou com sucesso e a página foi conferida. O recebimento Google continua pendente de implantação e teste.

## Abrir a prévia

Na pasta do projeto, com Python instalado:

```powershell
python -m http.server 8001 --bind 127.0.0.1 --directory site
```

Abra [a experiência local](http://127.0.0.1:8001/) ou [a apresentação científica](http://127.0.0.1:8001/project.html). Esse endereço funciona no próprio computador. Para compartilhar com amigos, publique no GitHub Pages conforme [o guia](docs/PUBLISHING.pt-BR.md).

A prévia aceita mouse no computador, identificado como `mouse-preview`; a coleta principal exige smartphone e toque. Use identificação fictícia durante a verificação técnica. Pilotos nunca entram na análise principal.

O servidor deve servir **somente `site/`**, como no comando acima. Os dados reais e os resultados individuais devem ficar fora desta pasta e fora do repositório, em locais privados. `.gitignore` é apenas uma proteção adicional.

## Protocolo escolhido

- 12 tentativas de treino, com três apresentações de cada padrão e feedback de 400 ms.
- 96 tentativas experimentais em quatro blocos de 24, sem feedback por tentativa.
- Em cada bloco: seis apresentações de `>>>>>`, `<<<<<`, `<<><<` e `>><>>`, em ordem aleatória.
- Fixação de aproximadamente 500 ms; primeira resposta válida até 1.500 ms; intervalo de 300 ms.
- Celular na vertical, dois botões fixos, polegar esquerdo e direito. `f/j` são códigos dos botões nos dados, não teclas físicas.
- Interrupções são registradas e a tarefa pausa antes da próxima tentativa. A tentativa afetada não é repetida silenciosamente.
- Hipótese explicada somente no encerramento. Participação voluntária, sem finalidade diagnóstica.

Versão de piloto: `flanker-touch-0.2-pilot`. A versão `flanker-touch-1.0` está reservada para o protocolo final, após sua revisão do piloto. Qualquer ajuste relevante exige atualizar os arquivos de protocolo, receptor, análise, traduções e documentação juntos.

## Receber os dados automaticamente

Siga [backend/README.md](backend/README.md). O receptor cria duas planilhas Google privadas e distintas: identificação e tentativas. O site recebe apenas a URL pública `/exec`; os IDs privados das planilhas nunca entram no código público.

A tela só confirma o envio após o recibo do servidor. Downloads são backups opcionais e não significam envio. Sem conexão ou recibo, é possível tentar novamente enquanto a página estiver aberta, sem duplicar os registros. Não há recuperação automática após fechar ou recarregar a aba.

Antes de liberar a coleta: testar uma sessão completa no smartphone, verificar as duas planilhas, testar reenvio sem duplicação, conferir o idioma e o CSV, revisar o protocolo e só então alterar `protocolFinalized` e `collectionOpen` para `true` em `site/config.js`.

## Análise reproduzível

Regras aprovadas antes da coleta: RT médio correto entre 200 e 1.500 ms por participante/condição; treino e interrupções excluídos; 96 tentativas planejadas e pelo menos 12 RT elegíveis em cada condição; teste t pareado bilateral e IC95%. Erros, omissões e antecipações são descritos separadamente. A unidade de análise é o participante.

```powershell
python -m pip install -r requirements.txt
python -m analysis.analyze --input 'CAMINHO_PRIVADO_DOS_CSVS' --output 'CAMINHO_PRIVADO_DA_ANALISE' --kind main
```

Os caminhos são exemplos a substituir por locais privados fora do repositório. Exporte somente a aba `Trials` do Google Sheets como CSV. Não inclua a planilha de identificação nessa entrada. O programa recusa arquivos de identidade, colunas desconhecidas, duplicações e dados de tipo diferente de `--kind`.

Consulte [o guia da análise](analysis/README.md), [o dicionário dos dados](docs/DATA_DICTIONARY.fr.md), [o relatório](docs/REPORT.fr.md) e [o registro das decisões](DECISIONS.md). Os resultados individuais e gráficos gerados continuam privados; publique apenas agregados revisados.

## Verificação

```powershell
node --test tests/*.test.cjs backend/receiver.test.cjs
python -m unittest discover -s tests -p 'test_*.py'
python tools/verify_public.py
```

Os testes incluem equilíbrio, direção central, primeira resposta, toque mantido, omissões, interrupções, traduções, CSV, análise sobre participantes e integração do receptor com armazenamento simulado. Esses testes não substituem a verificação na sua conta Google e em um smartphone real. Veja [o registro de verificação](docs/VERIFICATION.md).

## Organização

| Pasta | Conteúdo |
| --- | --- |
| `site/` | Única pasta enviada ao GitHub Pages. HTML, CSS, JS e jsPsych 8.3.0 local. |
| `backend/` | Receptor Apps Script e instruções de implantação; sem credenciais nem dados. |
| `analysis/` | Análise Python e gerador separado de dados sintéticos. |
| `docs/` | Relatório, dicionário, publicação e verificações. |
| `tests/` | Testes de protocolo, interface, receptor e análise. |
| `tools/` | Verificação estrutural da pasta pública. |

## Référence

Eriksen, B. A., & Eriksen, C. W. (1974). *Effects of noise letters upon the identification of a target letter in a nonsearch task*. Perception & Psychophysics, 16, 143–149. [DOI](https://doi.org/10.3758/BF03203267). O estudo original usou letras; este projeto é uma adaptação com setas e resposta por toque.

Documentação técnica: [plugins jsPsych v8](https://www.jspsych.org/v8/overview/plugins/), [Apps Script Web Apps](https://developers.google.com/apps-script/guides/web), [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site). A licença MIT do jsPsych está em `site/vendor/jspsych-LICENSE.txt`.
