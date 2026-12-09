using System.Text.Json.Serialization;

namespace CambioDeDivisas;

internal sealed record Currency(string Code, string Name);

internal sealed record Conversion(
    decimal Amount,
    string From,
    string To,
    decimal Rate,
    // El navegador recibe el decimal exacto aunque el resultado tenga muchos dígitos.
    [property: JsonNumberHandling(JsonNumberHandling.WriteAsString)] decimal Result,
    DateOnly? Date);

internal sealed record HistoryPoint(DateOnly Date, decimal Rate);

internal sealed record RateHistory(string From, string To, IReadOnlyList<HistoryPoint> Points);

internal sealed record CurrencyRate(string Code, decimal Rate, DateOnly Date);

internal sealed record PopularRates(string Base, IReadOnlyList<CurrencyRate> Rates);

internal sealed record ProviderRate(DateOnly Date, string Base, string Quote, decimal Rate);
