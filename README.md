# Dynamics FitGap Studio

O Dynamics FitGap Studio estima projetos de CRM Dynamics por requisito, atividade e perfil profissional. O software possui duas edições independentes: um aplicativo desktop para Windows e uma solução para Power Platform.

## Edições

| | Desktop | Power Platform |
|---|---|---|
| Execução | Aplicativo Windows com .NET 10 | Aplicativo Power Apps com solução Dataverse |
| Dados | Salvos localmente pelo aplicativo | Armazenados no Dataverse do ambiente |
| Estimativas | Requisitos, atividades e perfis profissionais | Requisitos, atividades e perfis profissionais |
| Cronograma | Gantt | Geração automática considerando esforço e capacidade paralela |
| Propostas | Word e PDF; a exportação em PDF requer Microsoft Word instalado | Word (.docx) e PDF pela impressão do navegador (Salvar como PDF) |

As edições mantêm seus dados separadamente; não há sincronização automática entre os projetos locais do Desktop e os dados do Dataverse.

### Desktop

O aplicativo desktop inclui parâmetros financeiros, propostas técnica e comercial e cronograma Gantt. Os modelos Word incluídos no repositório usam dados genéricos.

### Power Platform

A solution `DynamicsFitGapStudio` está na versão **1.4**. O código-fonte e os metadados exportados do Dataverse ficam em `PowerPlatform/DynamicsFitGapStudio`; os testes de exportação estão em `PowerPlatform/tests`.

A solução permite estimar por requisito, atividade e perfil profissional, gerar cronograma com capacidade paralela e exportar propostas técnica e comercial. As propostas comerciais usam tarifas por perfil, coeficiente de segurança, margem e impostos. Campos comerciais sem configuração aparecem como “A definir”.

O pacote unmanaged gerado fica em `PowerPlatform/artifacts/DynamicsFitGapStudio_unmanaged.zip`. Essa pasta é ignorada pelo Git; para importar em outro ambiente, gere o pacote a partir do código-fonte e importe/publice a solution pelo Power Platform.

## Requisitos

- Windows e .NET 10 SDK para a edição Desktop
- Microsoft Word instalado para exportar propostas em PDF no Desktop
- Power Platform CLI (`pac`) para empacotar e Node.js para testar a edição Power Platform

## Executar o Desktop

```powershell
dotnet restore
dotnet run --project DynamicsFitGap.csproj
```

## Testes

Teste do Desktop:
```powershell
dotnet run --project DynamicsFitGap.csproj -- --self-test
```

Testes da exportação de propostas da Power Platform:
```powershell
node --test PowerPlatform/tests/proposalExport.test.js
```

## Empacotar a solution Power Platform

Na raiz do repositório, gere o pacote unmanaged a partir dos arquivos da solution:
```powershell
pac solution pack --folder PowerPlatform\DynamicsFitGapStudio\src --zipfile PowerPlatform\artifacts\DynamicsFitGapStudio_unmanaged.zip --packagetype Unmanaged
```

Depois, importe e publique o ZIP no ambiente Dataverse de destino pelo Power Platform ou com `pac solution import`.

## Releases do Desktop

Para publicar uma release, crie e envie uma tag de versão:

```powershell
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin v1.0.0
```

O GitHub Actions executa os testes, publica o aplicativo como pacote auto-contido para Windows x64 e cria uma GitHub Release com o arquivo `DynamicsFitGapStudio-v1.0.0-win-x64.zip`. Extraia o ZIP para uma pasta e execute `DynamicsFitGapStudio.exe`. A exportação de propostas em PDF requer o Microsoft Word instalado.
