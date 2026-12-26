# Metodologia Fit-Gap, Fórmulas e Custos Oficiais Semantix (`v3.0.0`)

O motor matemático do **Dynamics FitGap Studio (`v3.0.0`)** é rigorosamente idêntico no **Windows Desktop (`Estimator.cs` em C#)**, no **Studio Web (`atos_FitGapEngine.js`)** e no **Canvas App 100% Nativo (`Power Fx` em `engineFormulas.js`)**, garantindo paridade absoluta ao décimo de hora e ao centavo de real.

---

## 1. Tabela Oficial de Custos de Profissionais Semantix (`ARC / AD / PM`)

Todos os novos orçamentos criados na plataforma vêm pré-configurados com os **9 perfis e custos/hora oficiais da Semantix AI**:

| Código | Perfil Profissional | Custo / Hora (`R$`) | Alocação Padrão em Novos Orçamentos |
|---|---|---:|---|
| `AD02` | **Junior AD02** | `R$ 44,15` | Apoio operacional / alocação sob demanda por RQ |
| `AD03` | **Pleno AD03** | `R$ 65,32` | `Desenvolvimento`, `Testes`, `Documentação` e `Instalação` |
| `AD04` | **Senior AD04** | `R$ 115,68` | `Análise`, `Funcional` e `Homologação` |
| `AD05` | **Especialista AD05** | `R$ 190,11` | Requisitos críticos / especialização técnica sob demanda |
| `ARC05` | **Arquiteto ARC05** | `R$ 175,57` | Arquitetura setorial sob demanda |
| `ARC06` | **Arquiteto ARC06** | `R$ 320,49` | `Arquitetura` |
| `PM04` | **Gerente de Projetos Senior PM04** | `R$ 127,79` | `Gerenciamento do projeto` |
| `PM05` | **Gerente de Projetos Especialista PM05** | `R$ 190,11` | Gestão de programas complexos sob demanda |
| `PM06` | **Gerente de Projetos Padrao PM06** | `R$ 271,08` | Governança executiva sob demanda |

![Tabela Oficial de Perfis Semantix ARC/AD/PM](../images/parametros-perfis-semantix.png)

> [!NOTE]
> **Preservação de Orçamentos Históricos:** Quando o subagente **Key User** da sessão importa uma planilha oficial de estimativa (`.xlsx`) que contenha tarifas específicas na aba `RESUMO` (como `VW Carros - FASE 1` ou `AOD1922.26`), o orçamento preserva fielmente as tarifas e alocações daquele documento para manter `100%` de paridade com os valores acordados, enquanto a tabela corporativa acima permanece sempre disponível para novos orçamentos e consultas no Assistente IA.

---

## 2. Matriz Padrão Categoria × Complexidade

Cada item Fit-Gap recebe horas diretas **Otimista (`O`)**, **Pessimista (`P`)** e **Média (`M = (O + P) / 2`)** (ou horas medidas explícitas quando informadas na planilha):

| Categoria | Faixas Disponíveis (`Otimista → Pessimista`) | Atividade Direta Alimentada |
|---|---|---|
| **Recursos padrão** | Simples (`1–2h`), Média (`3–6h`), Complexa (`8–12h`) | `Funcional` |
| **Configuração** | Muito Simples (`1–2h`), Simples (`2–4h`), Média (`4–8h`), Complexa (`8–12h`), Muito Complexa (`16–24h`) | `Funcional` |
| **Fluxo de trabalho** | Muito Simples (`1–2h`), Simples (`2–4h`), Média (`4–8h`), Complexa (`8–12h`), Muito Complexa (`16–24h`) | `Funcional` |
| **Personalização** | Muito Simples (`1–2h`), Simples (`4–8h`), Média (`8–12h`), Complexa (`16–24h`), Muito Complexa (`24–36h`) | `Funcional` |
| **Relatório** | Simples (`4–8h`), Média (`8–16h`), Complexa (`16–24h`), Muito Complexa (`24–40h`), Extremamente Complexa (`40–80h`) | `Funcional` |
| **Desenvolvimento** | Muito Simples (`2–4h`), Simples (`4–8h`), Média Baixa (`6–12h`), Média (`8–16h`), Complexa (`16–24h`), Muito Complexa (`24–40h`), Extremamente Complexa (`40–80h`) | `Desenvolvimento` |
| **Instalação / Manutenção** | Simples (`4–8h`), Média (`8–16h`), Complexa (`16–32h`) | `Instalação` |

---

## 3. Fórmulas de Esforço, Segurança e Preço (`v3.0.0`)

Para cada cenário $c \in \{\text{Otimista}, \text{Média}, \text{Pessimista}\}$:

1. **Esforço Direto de Construção ($H_{\text{dir}}$):**
   $$H_{\text{dir}} = H_{\text{Funcional}} + H_{\text{Desenvolvimento}}$$
2. **Atividades Derivadas:** cada atividade derivada $k$ (`Análise`, `Testes`, `Homologação`, `Documentação`, `Arquitetura`, `Gerenciamento do projeto`) recebe $H_k = H_{\text{dir}} \times \text{Coef}_k$ (respeitando eventuais `HoursOverride` por requisito/atividade).
3. **Subtotal e Coeficiente de Segurança:**
   $$H_{\text{sub}} = H_{\text{dir}} + \sum_k H_k + H_{\text{Instalação}}, \qquad H_{\text{seg}} = H_{\text{sub}} \times s$$
   onde $s$ é o coeficiente de segurança do orçamento (ex.: `20%` ou `40%`).
4. **Total Arredondado em Meia Hora (`0,5 h`):**
   $$H_{\text{total}} = \frac{\operatorname{round}\!\big(2 \cdot (H_{\text{sub}} + H_{\text{seg}})\big)}{2}$$
5. **Custo Ajustado e Preço Estimado (`Gross-up` de Impostos):**
   $$\text{CustoAjustado} = \text{CustoBase} \times (1 + s) \times (1 + a)$$
   $$\text{PreçoEstimado} = \frac{\text{CustoAjustado} \times (1 + m)}{1 - t}$$
   onde $a$ = adicional (ex.: `5%` ou `0%`), $m$ = margem (ex.: `35%`) e $t$ = impostos (ex.: `11,05%` ou `14,25%`).

---

## 4. Casos Reais Homologados na Suíte `v3.0.0`

| Código | Orçamento | Cliente | Requisitos / Itens | Otimista | Média (Referência) | Pessimista |
|---|---|---|---:|---:|---:|---:|
| `VW-FASE1` | **VW Carros - FASE 1** | Volkswagen do Brasil | `8 RQs` / `111 itens` | `2.822,5 h` (`R$ 488.760,36`) | **`3.691,0 h` (`R$ 639.148,59`)** | `4.560,0 h` (`R$ 789.536,81`) |
| `AODXXXX.26` | **Processo de Automações – Vendas Exportação (1Phoenix)** | Volkswagen do Brasil | `8 RQs` / `111 itens` | `2.822,5 h` (`R$ 488.760,36`) | **`3.691,0 h` (`R$ 639.148,59`)** | `4.560,0 h` (`R$ 789.536,81`) |
| `AOD1922.26` | **ONE Dynamics - Vendas Domésticas - Cancelamento de IC** | VWCO | `2 RQs` / `12 itens` | `97,0 h` (`R$ 24.546,55`) | **`129,0 h` (`R$ 32.728,73`)** | `161,5 h` (`R$ 40.910,91`) |
| `19998` | **Marketing — Customer Insights & Dashboards** | Volkswagen | `3 RQs` / `14 itens` | `260,5 h` (`R$ 65.185,12`) | **`377,5 h` (`R$ 94.346,88`)** | `494,0 h` (`R$ 123.508,64`) |
