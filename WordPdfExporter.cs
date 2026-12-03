using System.Runtime.InteropServices;
using System.Runtime.Versioning;

namespace DynamicsFitGap;

[SupportedOSPlatform("windows")]
public static class WordPdfExporter
{
    private const int PdfExportFormat = 17;

    public static void ConvertToPdf(string sourcePath, string destinationPath)
    {
        var source = Path.GetFullPath(sourcePath);
        var destination = Path.GetFullPath(destinationPath);
        if (!File.Exists(source))
            throw new FileNotFoundException("O arquivo de proposta para conversão não foi encontrado.", source);
        if (source.Equals(destination, StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("O arquivo de origem e o PDF de destino devem ser diferentes.", nameof(destinationPath));

        var wordType = Type.GetTypeFromProgID("Word.Application", throwOnError: false)
            ?? throw new InvalidOperationException(
                "O Microsoft Word não está instalado ou registrado. Instale o Word para exportar propostas em PDF.");

        object? applicationObject = null;
        object? documentsObject = null;
        object? documentObject = null;
        try
        {
            try
            {
                applicationObject = Activator.CreateInstance(wordType)
                    ?? throw new InvalidOperationException("Não foi possível iniciar o Microsoft Word.");
                dynamic application = applicationObject;
                application.Visible = false;
                application.DisplayAlerts = 0;
                application.ScreenUpdating = false;

                documentsObject = application.Documents;
                dynamic documents = documentsObject;
                documentObject = documents.Open(
                    FileName: source,
                    ConfirmConversions: false,
                    ReadOnly: true,
                    AddToRecentFiles: false,
                    Visible: false);
                dynamic document = documentObject;
                document.ExportAsFixedFormat(
                    OutputFileName: destination,
                    ExportFormat: PdfExportFormat,
                    OpenAfterExport: false);

                if (!File.Exists(destination) || new FileInfo(destination).Length == 0)
                    throw new InvalidOperationException("O Word não gerou o arquivo PDF solicitado.");
            }
            finally
            {
                try
                {
                    if (documentObject is not null)
                        ((dynamic)documentObject).Close(SaveChanges: 0);
                }
                finally
                {
                    try
                    {
                        if (applicationObject is not null)
                            ((dynamic)applicationObject).Quit(SaveChanges: 0);
                    }
                    finally
                    {
                        ReleaseComObject(documentObject);
                        ReleaseComObject(documentsObject);
                        ReleaseComObject(applicationObject);
                    }
                }
            }
        }
        catch (COMException ex)
        {
            throw new InvalidOperationException(
                "O Microsoft Word não conseguiu converter a proposta em PDF. Verifique a instalação do Word e tente novamente.",
                ex);
        }
    }

    private static void ReleaseComObject(object? value)
    {
        if (value is not null && Marshal.IsComObject(value))
            Marshal.FinalReleaseComObject(value);
    }
}
