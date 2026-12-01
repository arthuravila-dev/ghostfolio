# Trabalho 3 — Verificação e Validação de Software

PUCRS — Engenharia de Software — 01/12/2026  
Integrantes: Arthur Portal de Ávila e Kauã da Silva Constante

## 1. Introdução
Ghostfolio é uma aplicação de gestão de patrimônio que acompanha ações, ETFs e criptomoedas, calcula desempenho e avalia riscos. O código original está em https://github.com/ghostfolio/ghostfolio e a versão analisada declara 3.101.0 no package.json. A arquitetura utiliza TypeScript, Angular, NestJS, Nx, Prisma, PostgreSQL e Redis. Os testes usam Jest 30, ts-jest e infraestrutura Nx; a configuração da API fixa UTC para reduzir variações de datas.

Repositório do trabalho: https://github.com/arthuravila-dev/ghostfolio

Para instalar e compilar, usar Node 24, executar npm ci e npm run build:production. Para executar os testes existentes, npm test; para a API, npm run test:api. Para os novos casos, npm run test:api -- --runInBand --testPathPatterns=t3-liquidity. Para iniciar o ambiente completo, copiar .env.example para .env, preencher as variáveis e executar docker compose -f docker/docker-compose.build.yml build e docker compose -f docker/docker-compose.build.yml up -d. A execução automatizada dos novos casos está configurada em https://github.com/arthuravila-dev/ghostfolio/actions.

## 2. Análise crítica
A inspeção de portfolio.service.spec.ts mostrou testes de contas, filtros, mercados, posições, investimentos, desempenho e resumo. O arquivo utiliza instâncias reais de serviços e jest.spyOn para controlar dependências. Isso favorece repetibilidade e isolamento, mas não demonstra persistência real nem integração completa com fornecedores externos. Em rule-settings.spec.ts há testes de configurações padrão, personalizadas e limites zero, inclusive o padrão de BuyingPower. São úteis para regressão, mas não verificam por si só a avaliação de liquidez no relatório. Não foi localizado um teste dedicado buying-power.spec.ts, rules.service.spec.ts ou portfolio.controller.spec.ts nos caminhos consultados. A busca no fork não retornou resultados, portanto não é possível afirmar ausência absoluta de cobertura em todo o projeto. Não foi medida cobertura percentual. A análise é amostral.

## 3. Objetivos e jornada
Ator: investidor autenticado. Objetivo: verificar se o saldo disponível atende ao mínimo configurado para poder de compra no X-Ray. Pré-condições: carteira em USD e regra habilitada com mínimo de 1000. Fluxo principal: configurar o limite, consultar o relatório da carteira, localizar a categoria liquidity e verificar o resultado BuyingPower. Fluxos alternativos: saldo abaixo do mínimo, saldo zero, saldo negativo, regra desativada ou modo de visualização restrita. Pós-condição: relatório apresenta a avaliação correspondente ou oculta a avaliação conforme a configuração. O código usa summary.cash, separado da reserva de emergência, e trata saldo zero como insuficiente mesmo com limite zero.

## 4. Casos de teste
Técnicas: particionamento de equivalência (negativo, zero, positivo insuficiente e suficiente), análise de valor limite (999, 1000, 1001) e tabela de decisão (regra ativa/inativa e visualização restrita). Dados sintéticos, sem informações financeiras reais.

| ID | Nível | Entrada | Resultado esperado |
|---|---|---|---|
| U01 | Unitário | saldo 0, mínimo 0 | false, mensagem zero |
| U02 | Unitário | 999, mínimo 1000 | false, mensagem mínimo |
| U03 | Unitário | 1000, mínimo 1000 | true |
| U04 | Unitário | 1001, mínimo 1000 | true |
| U05 | Unitário | -1, mínimo 0 | false |
| I01 | Integração | 999, regra ativa | false |
| I02 | Integração | 1000, regra ativa | true |
| I03 | Integração | 1001, regra ativa | true |
| I04 | Integração | regra desativada | sem chamada evaluate |
| J01 | Jornada backend | 999 | false; 3 regras ativas, 1 satisfeita |
| J02 | Jornada backend | 1000 | true; 3 ativas, 2 satisfeitas |
| J03 | Jornada backend | 1001 | true; 3 ativas, 2 satisfeitas |
| J04 | Jornada backend | modo restrito | regras nulas, contadores zero |
| J05 | Jornada backend | regra desativada | sem avaliação; 2 ativas |

Os testes unitários exercitam BuyingPower.evaluate; os de integração combinam RulesService, configurações e BuyingPower. Os testes de jornada combinam PortfolioController, PortfolioService e RulesService reais, com dados e tradução simulados. Não são testes de sistema completos, pois não atravessam HTTP, autenticação e banco reais. Para completar esse nível, iniciar a aplicação, criar usuário e conta USD, configurar limite 1000 e repetir a consulta X-Ray com saldos 999, 1000 e 1001, verificando a interface e a resposta GET /api/portfolio/report; repetir com modo restrito. Esses cenários autenticados específicos permanecem planejados, não executados. Em complemento, foram executados testes básicos de sistema em ambiente real Docker, com frontend, backend, PostgreSQL e Redis, pelo workflow `.github/workflows/t3-system.yml`.

| ID | Teste de sistema básico | Critério de aprovação |
|---|---|---|
| S01 | Inicialização do ambiente e endpoint /api/v1/health | Serviços saudáveis e resposta HTTP bem-sucedida |
| S02 | Acesso à página inicial via HTTP | Resposta bem-sucedida e conteúdo não vazio |
| S03 | Consulta não autenticada a /api/v1/portfolio/report | HTTP 401 |

A execução conjunta desses critérios foi aprovada no GitHub Actions.

Arquivos: apps/api/src/app/portfolio/t3-liquidity.spec.ts e apps/api/src/app/portfolio/t3-liquidity-report.spec.ts.

## 5. Resultados
14 casos automatizados foram publicados. A captura do GitHub Actions fornecida pelo integrante mostra sucesso nos workflows T3 - Liquidity tests #1 (1m52s) e #2 (1m59s), este último associado ao commit 0d06232. Os logs individuais não foram obtidos pela integração, portanto não se afirma a contagem efetiva de testes aprovados. O workflow original Extract locales apresentou falhas, cuja causa não foi investigada. O workflow T3 - System smoke tests #1, commit 9eee8ff7b63158835a93888ac9107c2be9163e29, apresentou sucesso em 4m51s, conforme captura do GitHub Actions fornecida pelo integrante. Isso evidencia a aprovação conjunta dos testes básicos S01–S03 em ambiente completo. Não demonstra a execução da jornada autenticada de liquidez pela interface; os logs detalhados não foram inspecionados. Evidência: https://github.com/arthuravila-dev/ghostfolio/actions.

Vídeo YouTube: pendente de publicação.

## Anexo A — Uso de IA generativa
Foi utilizado ChatGPT para análise do enunciado e código, seleção da jornada, elaboração de testes, commits, configuração de CI e redação do relatório. Prompts do usuário relacionados à produção: “faça o trabalho de verificação e validação de software https://github.com/ghostfolio/ghostfolio consegue?”; “Arthur Portal de Ávila Não criamos fork, você consegue? Não executamos, você consegue?”; “deu, to pelo celular, e nao tem como baixar nada, só faz ai”; “ta faz tudo que da antes do video”. As mensagens intermediárias trataram da autorização do GitHub e acompanhamento do progresso. A revisão e validação dos resultados pelo integrante permanecem necessárias.

## Referências
- Enunciado Trabalho 3, Verificação e Validação de Software, 2026/2.
- https://github.com/ghostfolio/ghostfolio
- https://github.com/arthuravila-dev/ghostfolio/blob/main/package.json
- https://github.com/arthuravila-dev/ghostfolio/blob/main/apps/api/src/app/portfolio/portfolio.service.spec.ts
- https://github.com/arthuravila-dev/ghostfolio/blob/main/apps/api/src/models/rules/rule-settings.spec.ts
