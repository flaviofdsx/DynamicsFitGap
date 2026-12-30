# 03 — Metodologia Fit-Gap, Hierarquia `RQ-1` / `RQ-1.1`, Cronograma e Cálculos (`Semantix | Estimatix v5.0`)

O motor de engenharia de estimativas do **Semantix | Estimatix (`v5.0`)** mantém paridade algébrica exata entre **Power Fx (`engineFormulas.js`)**, **WebResources (`atos_FitGapEngine.js`)** e **C# `.NET 10` (`Estimator.cs`)**, sempre restrito ao ecossistema **Microsoft Dynamics 365 e Power Platform**.

---

## 1. Numeração Hierárquica `RQ-1` / `RQ-1.1` e Reordenação em Cascata

![Escopo Fit-Gap e Hierarquia RQ em Cascata](../images/v50/04-escopo-fitgap-rq-cascata.png)

1. **Requisitos Sequenciais (`RQ-1`, `RQ-2`, ..., `RQ-N`)**:
   - Ordenados pela coluna `atos_ordem` em `'Requisitos'`. Mover um requisito com os botões `▲` / `▼` em `ScrFitGap` renumera automaticamente o código do requisito e **atualiza em cascata** todos os seus itens filhos, alocações de equipe e tarefas de cronograma.
2. **Itens Fit-Gap Hierárquicos (`RQ-1.1`, `RQ-1.2`, ...)**:
   - Ordenados por `atos_ordem` e identificados por `atos_codigoitem` em `'FitGap Items'`, mantendo rastreabilidade direta entre levantamento funcional, memória de cálculo, proposta e **User Stories** sincronizadas no **Azure DevOps Boards**.
3. **Propagação Integral para Cronograma Gantt, `.docx` e `.xlsx`**:
   - O **Cronograma (`ScrSchedule` e `ScheduleRecalculationPlugin`)** ordena estritamente por `(ReqOrder, ActivityOrder)` e incorpora a descrição consolidada do escopo de cada `RQ`.
   - Os exportadores oficiais (**Proposta Técnica `.docx`**, **Proposta Comercial `.docx`** — garantindo sempre o **`Código da Proposta`** — e **Memória de Cálculo Fit-Gap `.xlsx`**) listam os requisitos e subitens na mesma ordem hierárquica com suas descrições técnicas completas.

![Cronograma Gantt e Propostas Word v5.0](../images/v50/06-cronograma-gantt-propostas-docx.png)

---

## 2. Matriz Padrão Categoria × Complexidade (Gerida no `Admin`)

Os valores da matriz Categoria × Complexidade são mantidos exclusivamente em **`Admin → Matriz de Complexidade`** (`ScrAdminUsers`). Cada item Fit-Gap contribui horas diretas **Otimista (`O`)**, **Pessimista (`P`)** e **Média (`M = (O + P) / 2`)** (ou horas medidas explícitas):

| Categoria | Faixas (`Otimista → Pessimista`) | Atividade Direta |
|---|---|---|
| **Recursos padrão** | Simples (`1–2h`), Média (`3–6h`), Complexa (`8–12h`) | `Funcional` |
| **Configuração** | Muito Simples (`1–2h`), Simples (`2–4h`), Média (`4–8h`), Complexa (`8–12h`), Muito Complexa (`16–24h`) | `Funcional` |
| **Fluxo de trabalho** | Muito Simples (`1–2h`), Simples (`2–4h`), Média (`4–8h`), Complexa (`8–12h`), Muito Complexa (`16–24h`) | `Funcional` |
| **Personalização** | Muito Simples (`1–2h`), Simples (`4–8h`), Média (`8–12h`), Complexa (`16–24h`), Muito Complexa (`24–36h`) | `Funcional` |
| **Relatório** | Simples (`4–8h`), Média (`8–16h`), Complexa (`16–24h`), Muito Complexa (`24–40h`), Extremamente Complexa (`40–80h`) | `Funcional` |
| **Desenvolvimento** | Muito Simples (`2–4h`), Simples (`4–8h`), Média Baixa (`6–12h`), Média (`8–16h`), Complexa (`16–24h`), Muito Complexa (`24–40h`), Extremamente Complexa (`40–80h`) | `Desenvolvimento` |
| **Instalação / Manutenção** | Simples (`4–8h`), Média (`8–16h`), Complexa (`16–32h`) | `Instalação` |

---

## 3. Fórmulas de Esforço, Preço, SLA Útil (`8h/dia`), Capacity e Avanço Pós-Go

1. **Esforço por Cenário ($c \in \{\text{Otimista}, \text{Média}, \text{Pessimista}\}$)**:
   $$H_{\text{dir}} = H_{\text{Funcional}} + H_{\text{Desenvolvimento}}, \qquad H_k = H_{\text{dir}} \times \text{Coef}_k$$
   $$H_{\text{sub}} = H_{\text{dir}} + \sum_k H_k + H_{\text{Instalação}}, \qquad H_{\text{total}} = \frac{\operatorname{round}\!\big(2 \cdot H_{\text{sub}}(1 + s)\big)}{2}$$
2. **Formação Parametrizada de Preço (`Gross-up` Tributário)**:
   $$\text{CustoAjustado} = \text{CustoBase} \times (1 + s) \times (1 + a), \qquad \text{PreçoEstimado} = \frac{\text{CustoAjustado} \times (1 + m)}{1 - t}$$
   *(Tarifas horárias, $s$, $a$, $m$ e $t$ são parâmetros confidenciais geridos apenas pelo **`Admin`** no ambiente seguro.)*
3. **SLA Útil de Estimativa (`8h/dia útil`)**:
   - Contabiliza exclusivamente janelas comerciais de segunda a sexta-feira (`8h/dia`), excluindo fins de semana, intervalo de almoço e datas cadastradas em `'Feriados'`, acumulando ciclos em caso de devolução técnica sem jamais zerar o histórico.
4. **Capacidade Mensal Líquida e Avanço Ponderado Pós-Go**:
   $$\text{CapacidadeLíquida (h)} = (\text{DiasÚteisMês} - \text{Feriados} - \text{DiasFérias}) \times 8 \times \frac{\text{CapacidadeBasePct}}{100}$$
   $$\%\text{ExecuçãoProjeto} = \frac{\sum_{i=1}^{N} H_{\text{vendida},i} \cdot \%\text{Concluído}_i}{\sum_{i=1}^{N} H_{\text{vendida},i}}$$
   *(Com fallback para média aritmética simples caso $\sum H_{\text{vendida},i} = 0$.)*
5. **Horas Técnicas Proporcionais no Azure DevOps Boards**:
   - Na sincronização **`Epic → Feature → User Story`**, cada `User Story` recebe horas técnicas proporcionais ao esforço médio do item `RQ-k.m` correspondente — **sem incluir nenhum dado financeiro (`R$`)**.
