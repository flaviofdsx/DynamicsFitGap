# Fluxo Comercial (SDM / Cliente / Go-NoGo), Funil Executivo e Busca Natural (`v3.0.0`)

Após concluir o dimensionamento técnico no Fit-Gap, cada proposta percorre um fluxo comercial auditável desde a conclusão da estimativa até a decisão executiva **Go / No-Go** do cliente.

---

## 1. As 5 Etapas do Ciclo Comercial

```mermaid
flowchart LR
    A["1. Em Estimativa"] --> B["2. Em Revisão SDM"]
    B --> C["3. Enviada ao Cliente"]
    C --> D["4. Go (Aprovada)"]
    C --> E["5. No-Go (Declinada)"]
```

Na versão **`3.0.0`** do **Canvas App 100% Nativo**, a transição de etapa pode ser realizada tanto diretamente na **Etapa `4. Aprovação & Resumo Executivo`** do orçamento aberto quanto na visão consolidada **`Funil Executivo`** do Hub da Carteira — preenchendo automaticamente a data do marco comercial caso ainda esteja em branco.

### Informações Rastreadas por Orçamento

- **Data de Início da Estimativa (`EstimationStartedAt`):** marco inicial do levantamento Fit-Gap pela engenharia de pré-vendas.
- **Service Delivery Manager (`SdmName`) e Data de Envio ao SDM (`SentToSdmAt`):** executivo responsável pela revisão de entrega e encaminhamento comercial ao cliente.
- **Pessoa que Recebe a Proposta no Cliente:**
  - `Nome do Destinatário` (`ClientRecipientName`)
  - `Cargo / Área no Cliente` (`ClientRecipientRole`)
  - `E-mail Corporativo` (`ClientRecipientEmail`)
- **Data de Envio ao Cliente (`SentToClientAt`):** data oficial de entrega da proposta ao destinatário no cliente.
- **Data da Decisão (`DecisionAt`) e Observações Go / No-Go (`DecisionNotes`):** registro formal da aprovação (`Go`) ou declínio/adiamento (`No-Go`).

![Aprovação e Governança Comercial v3.0.0](../images/canvas-nativo-v300-aprovacao-resumo.png)

---

## 2. Dashboard em Funil Executivo da Carteira

Acessível em 1 clique pela aba **`Funil Executivo`** no Hub da Carteira (e na seção `07 Fluxo & Funil` do Desktop / Studio Web), o painel consolida em tempo real todos os orçamentos:

- **Indicadores Executivos (KPIs):** Total de Orçamentos, Propostas Enviadas ao Cliente, Projetos **Go**, Projetos **No-Go** e **Taxa de Conversão Go (`%`)**:
  $$\text{Conversão Go (\%)} = \frac{\text{Qtd}_{\text{Go}}}{\text{Qtd}_{\text{Go}} + \text{Qtd}_{\text{No-Go}}} \times 100$$
- **Layout Master-Detail (`v3.0.0`):**
  - **Painel Esquerdo:** barras proporcionais interativas por estágio exibindo quantidade de propostas, horas médias acumuladas e valor financeiro (`R$`); clicar em uma etapa filtra a lista lateral.
  - **Painel Direito:** cartões detalhados das propostas da etapa selecionada com SDM, destinatário no cliente, datas e botões rápidos de avanço de fase ou abertura direta do orçamento.

![Fluxo Comercial e Dashboard em Funil](../images/fluxo-e-funil.png)

---

## 3. Assistente de Busca em Linguagem Natural (`Assistente IA / Busca`)

Permite consultar instantaneamente em português qualquer informação da carteira, propostas, destinatários, cronogramas e tarifas de profissionais — sem depender de chaves externas ou serviços pagos de terceiros, operando offline no Windows Desktop e nativamente online na Power Platform.

![Busca em Linguagem Natural](../images/busca-linguagem-natural.png)

### Exemplos de Perguntas em Português e Atalhos Rápidos

| Intenção | Exemplos de Perguntas Suportadas |
|---|---|
| **Funil e Conversão** | *"Qual o resumo geral do funil de orçamentos?"*, *"Quantos projetos tiveram Go ou No-Go e qual a conversão?"* |
| **Destinatário no Cliente & SDM** | *"Quem recebeu a proposta no cliente?"*, *"Quais propostas estão aguardando resposta do cliente?"* |
| **Datas e Marcos Comerciais** | *"Quando iniciamos a estimativa e quando enviamos para o cliente?"* |
| **Custos de Profissionais (`ARC / AD / PM`)** | *"Quais os custos de profissionais ARC, AD e PM?"*, *"Qual a tarifa do Arquiteto ARC06 e do Pleno AD03?"* |
| **Requisitos, Horas e Carteira por Cliente** | *"Quais os requisitos e horas do orçamento VW Carros - FASE 1?"*, *"Quais orçamentos são do cliente Volkswagen?"* |
