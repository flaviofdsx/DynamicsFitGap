# Fluxo Comercial (SDM / Cliente / Go-NoGo), Funil e Busca Natural

Após concluir o dimensionamento técnico no Fit-Gap, cada proposta percorre um fluxo comercial auditável até a resposta final do cliente.

---

## 1. As 5 Etapas do Fluxo de Proposta (`07 Fluxo & Funil`)

```mermaid
flowchart LR
    A["1. Em Estimativa"] --> B["2. Em Revisão SDM"]
    B --> C["3. Enviada ao Cliente"]
    C --> D["4. Go (Aprovada)"]
    C --> E["5. No-Go (Declinada)"]
```

### Campos Rastreáveis em Cada Orçamento

- **Data de Início da Estimativa (`EstimationStartedAt`):** quando a equipe técnica iniciou o levantamento Fit-Gap.
- **Service Delivery Manager (`SdmName`) e Data de Envio ao SDM (`SentToSdmAt`):** responsável pela validação executiva e despacho comercial ao cliente.
- **Pessoa que Recebe a Proposta no Cliente:**
  - `Nome do Destinatário` (`ClientRecipientName`)
  - `Cargo / Área no Cliente` (`ClientRecipientRole`)
  - `E-mail Corporativo` (`ClientRecipientEmail`)
- **Data de Envio ao Cliente (`SentToClientAt`):** marco oficial em que o SDM entregou a proposta ao destinatário no cliente.
- **Data de Resposta Go / No-Go (`DecisionAt`) e Observações (`DecisionNotes`):** registro da aprovação (`Go`) ou declínio/cancelamento (`No-Go`).

![Fluxo Comercial e Dashboard em Funil](../images/fluxo-e-funil.png)

---

## 2. Dashboard em Funil da Carteira

Na parte inferior da aba `07 Fluxo & Funil`, o painel calcula automaticamente sobre toda a carteira de orçamentos:

- **Cartões Executivos (KPIs):** Total de Orçamentos, Propostas Enviadas ao Cliente, Projetos **Go**, Projetos **No-Go** e **Taxa de Conversão Go (`%`)**:
  $$\text{Conversão Go (\%)} = \frac{\text{Qtd}_{\text{Go}}}{\text{Qtd}_{\text{Go}} + \text{Qtd}_{\text{No-Go}}} \times 100$$
- **Barras Horizontais Proporcionais por Etapa:** exibem lado a lado a quantidade de propostas, a soma de horas médias e o volume financeiro (`R$`) retido em cada estágio do funil.

---

## 3. Busca em Linguagem Natural (`08 Busca Natural`)

Permite consultar instantaneamente em português qualquer informação dos projetos, propostas, destinatários e custos — sem necessidade de chaves externas ou APIs pagas, funcionando offline no Desktop e online no Dataverse e Canvas App.

![Busca em Linguagem Natural](../images/busca-linguagem-natural.png)

### Exemplos de Perguntas Suportadas

| Intenção | Exemplos de Perguntas em Português |
|---|---|
| **Funil e Conversão** | *"Qual o resumo geral do funil de orçamentos?"*, *"Quantos projetos tiveram Go ou No-Go e qual a conversão?"* |
| **Destinatário no Cliente & SDM** | *"Quem recebeu a proposta no cliente?"*, *"Quais propostas foram enviadas pelo SDM e quando?"* |
| **Datas de Controle** | *"Quando iniciamos a estimativa e quando enviamos para o cliente?"* |
| **Custos de Profissionais** | *"Quais os custos de profissionais ARC, AD e PM?"*, *"Qual a tarifa do Arquiteto ARC06 e do Pleno AD03?"* |
| **Requisitos e Esforço** | *"Quais os requisitos e horas do orçamento ativo?"*, *"Quais orçamentos são do cliente VW?"* |
