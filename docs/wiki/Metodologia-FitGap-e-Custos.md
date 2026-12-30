# Metodologia Fit-Gap, Fórmulas e Estrutura de Perfis — Semantix | Estimatix (`v5.0`)

O motor matemático do **Semantix | Estimatix (`v5.0`)** é rigorosamente idêntico no **Windows Desktop (`Estimator.cs` em C#)**, no **Studio Web (`atos_FitGapEngine.js`)** e no **Canvas App 100% Nativo (`Power Fx` em `engineFormulas.js`)**, garantindo paridade absoluta entre todas as edições da plataforma (consulte também [`03-Metodologia-FitGap-e-Calculos.md`](03-Metodologia-FitGap-e-Calculos.md)).

---

## 1. Estrutura de Perfis Profissionais e Governança de Custos

> [!IMPORTANT]
> **Segredo de Negócio & Acesso Exclusivo ao `Admin`:** Os valores reais de custo/hora, tarifas de venda, margens comerciais e alíquotas tributárias são estritamente confidenciais e **não constam nesta documentação**. No **Semantix | Estimatix (`v5.0`)**, **`Perfis & Tarifas`** e **`Matriz de Complexidade`** são editáveis exclusivamente em **`Admin` (`ScrAdminUsers`)**, e a consulta de tarifas no **`Assistente IA`** (`ScrNaturalSearch`) é restrita ao perfil **`ADMIN`**.

A plataforma organiza a alocação de equipe em três trilhas profissionais configuráveis:

| Trilha | Níveis Suportados | Atividades Atendidas por Padrão | Valor / Hora |
|---|---|---|---|
| **Consultoria & Engenharia** | Júnior, Pleno, Sênior e Especialista | `Análise`, `Funcional`, `Desenvolvimento`, `Testes`, `Homologação`, `Documentação` e `Instalação` | *Parametrizado no `Admin` (confidencial)* |
| **Arquitetura de Soluções** | Arquiteto Setorial / Arquiteto Sênior | `Arquitetura` e desenho técnico de integrações Dynamics 365 & Power Platform | *Parametrizado no `Admin` (confidencial)* |
| **Gestão de Projetos** | Gerente de Projetos Sênior / Especialista / Padrão | `Gerenciamento do projeto` e governança executiva | *Parametrizado no `Admin` (confidencial)* |

> [!NOTE]
> **Isolamento Financeiro Pós-`Go`:** Tanto a planilha mensal **`Exportar Capacity (.xlsx)`** (3 abas: `1. Timesheet & WBS`, `2. Resumo Mensal Capacity`, `3. Férias & Ausências`) quanto a sincronização com o **Azure DevOps Boards** (`Epic → Feature → User Story`) trafegam exclusivamente horas técnicas, alocações e **`Código WBS`** — **zero tarifas ou valores financeiros (`R$`)**.

---

## 2. Matriz Padrão Categoria × Complexidade (Esforço em Horas)

Cada item Fit-Gap recebe horas técnicas diretas **Otimista (`O`)**, **Pessimista (`P`)** e **Média (`M = (O + P) / 2`)** (ou horas medidas explícitas quando informadas no levantamento):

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

## 3. Fórmulas Algébricas de Esforço e Formação de Preço (`v5.0`)

Para cada cenário $c \in \{\text{Otimista}, \text{Média}, \text{Pessimista}\}$:

1. **Esforço Direto de Construção ($H_{\text{dir}}$):**
   $$H_{\text{dir}} = H_{\text{Funcional}} + H_{\text{Desenvolvimento}}$$
2. **Atividades Derivadas:** cada atividade derivada $k$ (`Análise`, `Testes`, `Homologação`, `Documentação`, `Arquitetura`, `Gerenciamento do projeto`) recebe $H_k = H_{\text{dir}} \times \text{Coef}_k$ (respeitando eventuais ajustes manuais `HoursOverride` por requisito/atividade).
3. **Subtotal e Coeficiente de Segurança:**
   $$H_{\text{sub}} = H_{\text{dir}} + \sum_k H_k + H_{\text{Instalação}}, \qquad H_{\text{seg}} = H_{\text{sub}} \times s$$
   onde $s$ representa o coeficiente percentual de segurança parametrizado no orçamento.
4. **Total Arredondado em Meia Hora (`0,5 h`):**
   $$H_{\text{total}} = \frac{\operatorname{round}\!\big(2 \cdot (H_{\text{sub}} + H_{\text{seg}})\big)}{2}$$
5. **Formação Parametrizada de Preço (`Gross-up` Tributário):**
   $$\text{CustoAjustado} = \text{CustoBase} \times (1 + s) \times (1 + a)$$
   $$\text{PreçoEstimado} = \frac{\text{CustoAjustado} \times (1 + m)}{1 - t}$$
   onde $a$ (adicional operacional), $m$ (margem comercial) e $t$ (alíquota tributária efetiva) são parâmetros privados configurados por orçamento no ambiente seguro.
