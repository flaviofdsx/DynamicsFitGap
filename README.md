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
