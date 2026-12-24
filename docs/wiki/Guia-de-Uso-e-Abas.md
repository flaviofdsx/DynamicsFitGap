# Guia de Uso e Navegação pelas 9 Abas

O **Dynamics FitGap Studio** mantém a mesma estrutura de navegação lateral em todas as três edições (**Windows Desktop**, **Power Platform Studio Web / Model-Driven** e **Canvas App**), numerada de `00` a `08`.

---

## `00 Orçamentos` — Lista para Seleção da Carteira

Substitui seletores apertados ou botões soltos na barra superior por uma **lista estruturada de seleção**:

- **Busca textual instantânea:** filtra por código da proposta (`AOD1922.26`, `19998`, etc.), nome do projeto, cliente, Service Delivery Manager (SDM) ou nome do destinatário no cliente.
- **Filtro por etapa comercial:** `Todas as etapas`, `Em Estimativa`, `Em Revisão SDM`, `Enviada ao Cliente`, `Go` ou `No-Go`.
- **Colunas apresentadas:** `Código`, `Projeto / Orçamento`, `Cliente`, `Etapa do Fluxo`, `SDM`, `Destinatário no Cliente`, `Envio Cliente`, `Média (h)`, `Valor Estimado (R$)` e ação **Abrir**.

![Lista de Orçamentos](../images/orcamentos-lista.png)

---

## `01 Visão geral` — Painel Executivo de Cenários

Apresenta a fotografia consolidada do orçamento ativo:

- **Cabeçalho da proposta e seletor das 3 Personas:** alterna o parecer contextual entre *Especialista em Power Platform*, *Analista de Testes Fit-Gap* e *Key User*.
- **3 Cartões Executivos (`Otimista`, `Média` e `Pessimista`):** horas totais arredondadas em múltiplos de `0,5 h` e preço final estimado com impostos, margem, adicional e coeficiente de segurança.
- **Quadro Esforço e Custo por Atividade:** detalha as 9 atividades oficiais (`Análise`, `Funcional`, `Desenvolvimento`, `Testes`, `Homologação`, `Documentação`, `Arquitetura`, `Gerenciamento do projeto` e `Instalação`) mais a linha de `Coeficiente de segurança` e `TOTAL FINAL (arredondado)`.
- **Quadro Esforço Direto por Requisito:** soma direta por `RQ-01`, `RQ-02`, ..., facilitando a conferência com a planilha de estimativa.

---

## `02 Fit-Gap` — Requisitos e Matriz Fit-Gap Ergonômica

Projetada para leitura confortável de descrições técnicas extensas:

1. **Bloco Superior — Novo Requisito:** código padronizado (`RQ-01`, `RQ-02`, ...) e campo largo para o título funcional do requisito.
2. **Bloco Dedicado — Novo Item Fit-Gap:**
   - Seletores largos e sem truncamento para **Requisito**, **Plataforma Dynamics 365 / Power Platform**, **Categoria** e **Complexidade**.
   - **Caixa de descrição multilinha em largura total**, permitindo redigir regras completas de plugins C#, tabelas Dataverse, WebResources JavaScript ou fluxos Power Automate.
3. **Grade Editável com Quebra Automática de Linha:** exibe e edita descrições longas sem cortar texto, recalculando os 3 cenários imediatamente.

![Formulário Amplo Fit-Gap](../images/fitgap-formulario-amplo.png)

---

## `03 Equipe por RQ` — Alocação de Perfis por Requisito

Exibe uma matriz cruzada **Uma linha por Requisito × 9 Atividades**, permitindo:

- Definir qual perfil oficial Semantix (`Junior AD02`, `Pleno AD03`, `Senior AD04`, `Especialista AD05`, `Arquiteto ARC05/ARC06`, `PM04/PM05/PM06`) atua em cada atividade de cada `RQ`.
- Sobrescrever pontualmente o esforço (`HoursOverride`) quando uma atividade exigir ajuste manual específico.

---

## `04 Parâmetros` — Financeiro, Perfis ARC/AD/PM, Complexidade e Feriados

Reúne a governança matemática do orçamento:

- **Parâmetros Financeiros:** `Coeficiente de Segurança (%)`, `Margem (%)`, `Adicional (%)`, `Impostos (%)` e `Horas úteis/dia`.
- **Atividades e Coeficientes:** percentuais derivados sobre o esforço direto (`Funcional + Desenvolvimento`).
- **Perfis Profissionais e Tarifas:** pré-carregados com os **9 níveis oficiais da Semantix (`ARC`, `AD`, `PM`)**, preservando tarifas históricas ao abrir projetos legados.
- **Matriz Categoria × Complexidade:** horas padrão Otimista e Pessimista por faixa.
- **Calendário de Feriados Nacionais:** dias não úteis descontados automaticamente pelo motor de cronograma.

---

## `05 Propostas` — Textos Oficiais e Exportação Word (`.docx`) / PDF

- Edição estruturada dos 8 blocos contratuais: `Objetivo`, `Escopo`, `Fora do Escopo`, `Premissas`, `Responsabilidades`, `Entregáveis`, `Riscos` e `Condições de Pagamento`.
- **Exportação Técnica e Comercial (`.docx` e `.pdf`):** preenche os modelos oficiais Semantix preservando capa, sumário, tabelas `SUB | RQ | Nome`, horas em formato `HH:MM`, matriz de responsabilidades do cliente e os **2 gráficos oficiais de cronograma** na seção `2.7 Entregáveis`.

---

## `06 Cronograma` — Macro Cronograma Executivo e Gantt por Perfil

- **Cronograma Macro Semanal/Mensal:** barras executivas por requisito mais barra dedicada de **Homologação Integrada**.
- **Gantt Detalhado por Perfil e Capacidade Paralela:** respeita fins de semana, feriados nacionais e capacidade simultânea de cada perfil profissional, sincronizado também via Plug-in C# server-side no Dataverse.

---

## `07 Fluxo & Funil` e `08 Busca Natural`

Consulte o guia dedicado em **[Fluxo Comercial, Funil e Busca Natural](Fluxo-Comercial-Funil-e-Busca-Natural.md)** para detalhes completos sobre o acompanhamento SDM/Cliente/Go-NoGo e perguntas em linguagem natural.
