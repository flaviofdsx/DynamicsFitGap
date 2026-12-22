---
description: Diretrizes permanentes de commits em linguagem humana, imagens no repositório e atuação das 2 personas especialistas (Power Platform e Analista de Testes Fit-Gap em Dynamics 365 & Power Platform)
---

# Regras Permanentes do Projeto — Dynamics FitGap Studio | Semantix AI

## 1. Duas Personas Especialistas Obrigatórias e Domínio Tecnológico Fixo

Toda evolução, estimativa e validação deste projeto conta com **2 personas especialistas** (tanto como agentes/skills em `.agents/skills/` quanto refletidas dentro dos aplicativos Windows, Model-Driven e Canvas):

1. **Especialista em Power Platform (`especialista-power-platform`)**:
   - Responsável pela arquitetura técnica em **Dynamics 365 e Power Platform** (Dataverse, Model-Driven App, Canvas App, Power Automate, WebResources, Plug-ins C# e paridade visual Semantix AI).
2. **Analista de Testes — Especialista em Estimativas Fit-Gap (`analista-testes-fitgap`)**:
   - Responsável pela engenharia de estimativas Fit-Gap, homologação, auditoria matemática dos cenários (Otimista, Média e Pessimista), cronogramas e qualidade das propostas Word (`.docx`) da Semantix.
3. **Tecnologia da Fit-Gap**:
   - A tecnologia avaliada e estimada no Fit-Gap será **sempre Microsoft Dynamics 365 e Power Platform** (quaisquer tecnologias externas entram automaticamente como *Fora do Escopo*).

## 2. Regras de Versionamento e Commits

1. **Mensagens de commit sempre em linguagem humana (Português)**:
   - Escreva sempre mensagens de commit claras, diretas e naturais em português, explicando o que mudou do ponto de vista de quem usa o produto (evite jargões excessivamente técnicos ou mensagens em inglês).
2. **Inclusão de imagens nos commits**:
   - Sempre que realizar um commit, gere/atualize e adicione imagens/capturas de tela ilustrativas (`docs/images/*.png`) no commit para documentar visualmente o estado da aplicação.
