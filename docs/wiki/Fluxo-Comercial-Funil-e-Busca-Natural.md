# Fluxo Comercial, Funil Executivo e Busca Natural — Semantix | Estimatix (`v5.0`)

Após concluir o dimensionamento técnico no Fit-Gap, cada proposta no **Semantix | Estimatix (`v5.0`)** percorre o fluxo comercial auditável de 6 etapas (`Em Estimativa` → `Em Validação Técnica` → `Em Revisão SDM` → `Enviada ao Cliente` → `Go` / `No-Go`) com Central Push Bipartida, SLA útil de `8h/dia` e transição direta no `Go` para **Capacity & KPIs** e **Execução Pós-Go**.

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
  - **Painel Esquerdo:** barras proporcionais interativas por estágio exibindo quantidade de propostas e esforço médio acumulado por fase; clicar em uma etapa filtra a lista lateral.
  - **Painel Direito:** cartões detalhados das propostas da etapa selecionada com SDM, destinatário no cliente, datas e botões rápidos de avanço de fase ou abertura direta do orçamento.

![Funil Executivo e Assistente de Busca v3.0.0](../images/canvas-nativo-v300-funil-busca.png)

---

## 3. Assistente de Busca em Linguagem Natural (`Assistente IA / Busca`)

Permite consultar instantaneamente em português qualquer informação autorizada da carteira, propostas, destinatários, cronogramas e perfis cadastrados no ambiente — sem depender de chaves externas ou serviços pagos de terceiros, operando offline no Windows Desktop e nativamente online na Power Platform.

### Exemplos de Perguntas em Português e Atalhos Rápidos

| Intenção | Exemplos de Perguntas Suportadas |
|---|---|
| **Funil e Conversão** | *"Qual o resumo geral do funil de orçamentos?"*, *"Quantos projetos tiveram Go ou No-Go e qual a conversão?"* |
| **Destinatário no Cliente & SDM** | *"Quem recebeu a proposta no cliente?"*, *"Quais propostas estão aguardando resposta do cliente?"* |
| **Datas e Marcos Comerciais** | *"Quando iniciamos a estimativa e quando enviamos para o cliente?"* |
| **Perfis Cadastrados no Ambiente** | *"Quais perfis profissionais estão disponíveis no catálogo?"* |
| **Requisitos, Horas e Carteira por Cliente** | *"Quais os requisitos e horas do orçamento PRJ-DEMO-01?"*, *"Quais orçamentos pertencem à Empresa Demonstração?"* |
