# Fluxo Comercial, Funil Executivo e Busca Natural — Semantix | Estimatix (`v5.0`)

Após concluir o dimensionamento técnico no Fit-Gap, cada proposta no **Semantix | Estimatix (`v5.0`)** percorre o fluxo comercial auditável de **6 etapas** (`Em Estimativa` → `Em Validação Técnica` → `Em Revisão SDM` → `Enviada ao Cliente` → `Go` / `No-Go`) com **Central Push Bipartida**, **SLA útil de `8h/dia`**, **`Código WBS`** pós-`Go` e transição direta para **Capacity & KPIs** e **Execução Pós-Go / Azure DevOps Boards**.

---

## 1. As 6 Etapas do Ciclo Comercial

```mermaid
flowchart LR
    A["1. Em Estimativa"] -->|"Submeter (SLA 8h/dia)"| B["2. Em Validação Técnica"]
    B -->|"Devolver"| A
    B -->|"Aprovar (Arquitetura)"| C["3. Em Revisão SDM"]
    C -->|"Enviar ao Cliente (SDM)"| D["4. Enviada ao Cliente"]
    D -->|"Go + Código WBS + PO (Go)"| E["5. Go (Aprovada)"]
    D -->|"No-Go + E-mail (No-Go)"| F["6. No-Go (Declinada)"]
```

Na versão **`5.0`**, a transição de etapa pode ser realizada diretamente na **Etapa `4. Aprovação & Resumo Executivo` (`ScrOverview`)**, pela **Central Push Bipartida (`✓ Aprovar` / `✕ Rejeitar`)** ou pela visão consolidada **`Funil`** (`ScrLifecycle`).

### Informações Rastreadas por Orçamento

- **Data de Início da Estimativa e SLA Útil (`8h/dia útil`)**: contabiliza estritamente dias úteis (`seg–sex`), descontando almoço e feriados, acumulando ciclos em devoluções.
- **Responsável Técnico, `SDM` e Destinatário no Cliente**: nome, cargo/área e e-mail corporativo (sempre sanitizados em documentos externos).
- **Anexos Categorizados (`atos_anexoorcamento`)**: **`Apoio PM`**, **`PO (Go)`** e **`E-mail (No-Go)`**.
- **`Código WBS` Pós-`Go`**: habilitado em `ScrOverview` e `ScrDeliveryExec`, propagado para a planilha **`Exportar Capacity (.xlsx)`** e para o **`Epic`** (`[Código • WBS] Nome`) no **Azure DevOps Boards**.

![Aprovação Governança Go e Código WBS v5.0](../images/v50/07-aprovacao-governanca-go-wbs.png)

---

## 2. Dashboard em Funil Executivo da Carteira

Acessível em 1 clique pela aba **`Funil`** no Hub Executivo (e na seção `07 Fluxo & Funil` do Desktop / Studio Web), consolida em tempo real:
- Total de Orçamentos, Propostas Enviadas ao Cliente, Projetos **`Go`**, Projetos **`No-Go`** e **Taxa de Conversão Go (`%`)**:
  $$\text{Conversão Go (\%)} = \frac{\text{Qtd}_{\text{Go}}}{\text{Qtd}_{\text{Go}} + \text{Qtd}_{\text{No-Go}}} \times 100$$
- Layout *master-detail* com barras proporcionais por estágio à esquerda e cartões filtrados à direita com avanço rápido de fase ou abertura direta do orçamento.

---

## 3. Assistente de Busca em Linguagem Natural (`Assistente IA`)

Permite consultar instantaneamente em português qualquer informação autorizada da carteira, propostas, cronogramas, capacity, férias, KPIs de analistas e execução pós-Go — **sem depender de chaves externas pagas**.

> [!IMPORTANT]
> **Controle de Acesso (`RBAC`):** Perguntas envolvendo **tarifas, custos horários ou tabela de preços** no `Assistente IA` são respondidas **exclusivamente ao perfil `ADMIN`**.

![Funil Executivo e Assistente IA v5.0](../images/v50/08-funil-executivo-assistente-ia.png)

| Intenção | Exemplos de Perguntas Suportadas |
|---|---|
| **Funil e Conversão** | *"Qual o resumo geral do funil de orçamentos?"*, *"Quantos projetos tiveram Go ou No-Go e qual a conversão?"* |
| **SLA, SDM e Aprovações** | *"Quais propostas estão aguardando validação técnica ou cliente?"* |
| **Capacity, Bench e Férias** | *"Quem está disponível em bench neste mês?"*, *"Há sobrecarga acima de 100%?"* |
| **Produtividade de Analistas** | *"Qual o resumo de produtividade e SLA dos analistas nos orçamentos?"* |
| **Requisitos, Horas e Clientes** | *"Quais os requisitos e horas do orçamento PRJ-DEMO-01?"* |
| **Tarifas (`ADMIN` exclusivo)** | *"Qual a faixa/tarifa cadastrada para o perfil?"* *(bloqueado para demais perfis)* |
