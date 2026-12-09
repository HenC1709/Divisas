namespace CambioDeDivisas;

internal static class CurrencyCatalog
{
    public static IReadOnlyList<Currency> Currencies { get; } =
    [
        new("USD", "Dólar estadounidense"),
        new("EUR", "Euro"),
        new("GBP", "Libra esterlina"),
        new("JPY", "Yen japonés"),
        new("COP", "Peso colombiano"),
        new("MXN", "Peso mexicano"),
        new("VES", "Bolívar venezolano"),
        new("ARS", "Peso argentino"),
        new("AUD", "Dólar australiano"),
        new("BRL", "Real brasileño"),
        new("CAD", "Dólar canadiense"),
        new("CHF", "Franco suizo"),
        new("CLP", "Peso chileno"),
        new("CNY", "Yuan chino"),
        new("PEN", "Sol peruano"),
        new("UYU", "Peso uruguayo")
    ];

    public static IReadOnlyList<string> PopularCodes { get; } =
        ["EUR", "GBP", "JPY", "COP", "MXN", "VES", "USD"];

    public static string Normalize(string? code)
    {
        return code?.Trim().ToUpperInvariant() ?? string.Empty;
    }

    public static bool Contains(string code)
    {
        return Currencies.Any(currency => currency.Code == code);
    }
}
