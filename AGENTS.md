---
description: Diretrizes permanentes de commits em linguagem humana, imagens no repositório e atuação dos 5 subagentes oficiais exclusivamente na sessão (nunca na interface da aplicação)
---

# Regras Permanentes do Projeto — Dynamics FitGap Studio | Semantix AI

## 1. Cinco Subagentes Oficiais da Sessão (Fora da Aplicação) e Domínio Tecnológico Fixo

Toda evolução, auditoria visual, cadastro de projeto, estimativa e validação deste projeto conta com **5 subagentes oficiais que atuam exclusivamente na nossa sessão do Antigravity** (definidos via `define_subagent` / `invoke_subagent` e em `.agents/`). **Eles NÃO devem existir como botões, seletores, abas, linhas de perfil ou textos de interface dentro dos aplicativos Windows, Model-Driven ou Canvas Apps:**

1. **Especialista em UI/UX (`especialista-ui-ux`)**:
   - Subagente responsável por **verificar e auditar todas as versões do software** (Windows Desktop `.NET 10`, Studio Web / Model-Driven, Canvas App `atos_canvasapp_ed7e5` e Canvas App 100% Nativo `atos_fitgapnativo_b8f42`), garantindo consistência visual Semantix AI, ergonomia, contraste e ausência de truncamentos, e **solicitando diretamente as modificações necessárias** aos subagentes `especialista-power-platform` e `especialista-csharp`.
2. **Especialista em Power Platform (`especialista-power-platform`)**:
   - Subagente responsável pela arquitetura e implementação em **Dynamics 365 e Power Platform** (Dataverse, Model-Driven App, ambos os Canvas Apps, Power Automate e WebResources), atendendo às solicitações do `especialista-ui-ux` e da sessão.
3. **Especialista em C# (`especialista-csharp`)**:
   - Subagente responsável pela arquitetura e implementação em **C# / .NET 10** do aplicativo **Windows Desktop** (`MainForm.cs`, motor `Estimator.cs`, `ScheduleGenerator.cs`, exportadores OpenXML `.docx`, `NaturalSearchEngine.cs`, `SelfTests.cs`) e dos **Plug-ins C# server-side do Dataverse** (`DynamicsFitGap.Plugins`), atendendo às solicitações do `especialista-ui-ux` e da sessão.
4. **Analista de Testes — Especialista em Estimativas Fit-Gap (`analista-testes-fitgap`)**:
   - Subagente responsável pela engenharia de estimativas Fit-Gap, homologação, auditoria matemática dos cenários (Otimista, Média e Pessimista), cronogramas e qualidade das propostas Word (`.docx`) da Semantix.
5. **Key User (`key-user-fitgap`)**:
   - **Gatilho automático obrigatório na sessão**: Toda vez que o usuário enviar uma **planilha de estimativa (`.xlsx`)** e uma **proposta técnica (`.docx`/`.pdf`)**, o subagente **Key User** extrai `100%` dos dados dos documentos (requisitos, itens Fit-Gap, coeficientes, tarifas, perfis, feriados e textos da proposta), grava no **Dataverse** e sincroniza/publica nos **Canvas Apps** (`PowerPlatform/scripts/key-user-publish-project.js`) para validação posterior do usuário.
6. **Tecnologia da Fit-Gap**:
   - A tecnologia avaliada e estimada no Fit-Gap será **sempre Microsoft Dynamics 365 e Power Platform** (quaisquer tecnologias externas entram automaticamente como *Fora do Escopo*).

## 2. Regras de Versionamento e Commits

1. **Mensagens de commit sempre em linguagem humana (Português)**:
   - Escreva sempre mensagens de commit claras, diretas e naturais em português, explicando o que mudou do ponto de vista de quem usa o produto (evite jargões excessivamente técnicos ou mensagens em inglês).
2. **Inclusão de imagens nos commits**:
   - Sempre que realizar um commit, gere/atualize e adicione imagens/capturas de tela ilustrativas (`docs/images/*.png`) no commit para documentar visualmente o estado da aplicação.
