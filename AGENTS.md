---
description: Diretrizes permanentes de commits em linguagem humana, imagens no repositório e atuação das 3 personas oficiais (Especialista em Power Platform, Analista de Testes Fit-Gap e Key User em Dynamics 365 & Power Platform)
---

# Regras Permanentes do Projeto — Dynamics FitGap Studio | Semantix AI

## 1. Três Personas Oficiais Obrigatórias e Domínio Tecnológico Fixo

Toda evolução, cadastro de projeto, estimativa e validação deste projeto conta com **3 personas oficiais** (tanto como agentes/skills em `.agents/skills/` quanto refletidas dentro dos aplicativos Windows, Model-Driven e Canvas):

1. **Especialista em Power Platform (`especialista-power-platform`)**:
   - Responsável pela arquitetura técnica em **Dynamics 365 e Power Platform** (Dataverse, Model-Driven App, Canvas App, Power Automate, WebResources, Plug-ins C# e paridade visual Semantix AI).
2. **Analista de Testes — Especialista em Estimativas Fit-Gap (`analista-testes-fitgap`)**:
   - Responsável pela engenharia de estimativas Fit-Gap, homologação, auditoria matemática dos cenários (Otimista, Média e Pessimista), cronogramas e qualidade das propostas Word (`.docx`) da Semantix.
3. **Key User (`key-user-fitgap`)**:
   - **Gatilho automático obrigatório**: Toda vez que o usuário enviar uma **planilha de estimativa (`.xlsx`)** e uma **proposta técnica (`.docx`/`.pdf`)**, o **Key User** cria o projeto completo no **Dynamics FitGap Studio** com 100% dos dados dos documentos (requisitos, itens Fit-Gap, coeficientes, tarifas, perfis, feriados e textos da proposta), grava no **Dataverse** e sincroniza/publica no **Canvas App** (`PowerPlatform/scripts/key-user-publish-project.js`) para validação posterior do usuário diretamente no **Canvas App**.
4. **Tecnologia da Fit-Gap**:
   - A tecnologia avaliada e estimada no Fit-Gap será **sempre Microsoft Dynamics 365 e Power Platform** (quaisquer tecnologias externas entram automaticamente como *Fora do Escopo*).

## 2. Regras de Versionamento e Commits

1. **Mensagens de commit sempre em linguagem humana (Português)**:
   - Escreva sempre mensagens de commit claras, diretas e naturais em português, explicando o que mudou do ponto de vista de quem usa o produto (evite jargões excessivamente técnicos ou mensagens em inglês).
2. **Inclusão de imagens nos commits**:
   - Sempre que realizar um commit, gere/atualize e adicione imagens/capturas de tela ilustrativas (`docs/images/*.png`) no commit para documentar visualmente o estado da aplicação.
