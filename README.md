# Dynamics FitGap Studio

Aplicativo desktop para estimar projetos de CRM Dynamics por requisito, atividade e perfil profissional. Inclui parâmetros financeiros, propostas técnica e comercial e cronograma Gantt.

## Requisitos

- Windows
- .NET 10 SDK
- Microsoft Word instalado para exportar propostas em PDF

## Executar

```powershell
dotnet restore
dotnet run --project DynamicsFitGap.csproj
```

## Testes

```powershell
dotnet run --project DynamicsFitGap.csproj -- --self-test
```

Os projetos são salvos localmente pelo aplicativo. Os modelos Word incluídos no repositório usam dados genéricos.

## Releases

Para publicar uma release, crie e envie uma tag de versão:

```powershell
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin v1.0.0
```

O GitHub Actions executa os testes, publica o aplicativo como pacote auto-contido para Windows x64 e cria uma GitHub Release com o arquivo `DynamicsFitGapStudio-v1.0.0-win-x64.zip`. Extraia o ZIP para uma pasta e execute `DynamicsFitGapStudio.exe`. A exportação de propostas em PDF requer o Microsoft Word instalado.
