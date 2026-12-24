# Metodologia Fit-Gap, Fórmulas e Custos Oficiais Semantix

O motor de cálculo do **Dynamics FitGap Studio** é idêntico no **Windows Desktop (`EstimationCalculator` em C#)**, no **Studio Web / Dataverse (`atos_FitGapEngine.js`)** e no **Canvas App (`Power Fx`)**, garantindo paridade ao centavo.

---

## 1. Tabela Oficial de Custos de Profissionais Semantix (`ARC / AD / PM`)

Todos os novos orçamentos utilizam como padrão os **9 perfis e custos/hora oficiais da Semantix**:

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

> **Preservação de Orçamentos Históricos:** Quando o subagente **Key User** da sessão importa uma planilha histórica que possua tarifas específicas na aba `RESUMO`, o orçamento preserva fielmente as tarifas daquele documento para manter `100%` de paridade com a proposta emitida ao cliente, enquanto a tabela oficial acima permanece disponível em `04 Parâmetros` e `08 Busca Natural`.

---

## 2. Matriz Padrão Categoria × Complexidade

Cada item Fit-Gap recebe horas diretas **Otimista (`O`)**, **Pessimista (`P`)** e **Média (`M = (O + P) / 2`)**:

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

## 3. Fórmulas de Esforço, Segurança e Preço

Para cada cenário $c \in \{\text{Otimista}, \text{Média}, \text{Pessimista}\}$:

1. **Esforço Direto de Construção ($H_{\text{dir}}$):**
   $$H_{\text{dir}} = H_{\text{Funcional}} + H_{\text{Desenvolvimento}}$$
2. **Atividades Derivadas:** cada atividade derivada $k$ (`Análise`, `Testes`, `Homologação`, `Documentação`, `Arquitetura`, `Gerenciamento do projeto`) recebe $H_k = H_{\text{dir}} \times \text{Coef}_k$.
3. **Subtotal e Segurança:**
   $$H_{\text{sub}} = H_{\text{dir}} + \sum_k H_k + H_{\text{Instalação}}, \qquad H_{\text{seg}} = H_{\text{sub}} \times s$$
   onde $s$ é o coeficiente de segurança (ex.: `20%` ou `40%`).
4. **Total Arredondado em Meia Hora (`0,5 h`):**
   $$H_{\text{total}} = \frac{\operatorname{round}\!\big(2 \cdot (H_{\text{sub}} + H_{\text{seg}})\big)}{2}$$
5. **Custo Ajustado e Preço Estimado (`Gross-up` de Impostos):**
   $$\text{CustoAjustado} = \text{CustoBase} \times (1 + s) \times (1 + a)$$
   $$\text{PreçoEstimado} = \frac{\text{CustoAjustado} \times (1 + m)}{1 - t}$$
   onde $a$ = adicional (`5%`), $m$ = margem (`35%`) e $t$ = impostos (`11,05%`).
