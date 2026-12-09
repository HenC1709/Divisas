using System.Globalization;
using System.Text.Json;
using Microsoft.Extensions.Caching.Memory;

namespace CambioDeDivisas;

internal sealed class FrankfurterClient(HttpClient httpClient, IMemoryCache cache)
{
    private static readonly TimeSpan CurrentRateLifetime = TimeSpan.FromMinutes(15);
    private static readonly TimeSpan HistoryLifetime = TimeSpan.FromMinutes(30);

    public async Task<ProviderRate> GetRateAsync(
        string from, string to, CancellationToken cancellationToken)
    {
        var rate = await GetAsync<ProviderRate>(
            $"rate/{from}/{to}", CurrentRateLifetime, cancellationToken);

        if (rate.Base != from || rate.Quote != to || !HasValidRate(rate))
        {
            throw new JsonException("La respuesta no contiene una tasa válida para el par.");
        }

        return rate;
    }

    public async Task<HistoryPoint[]> GetHistoryAsync(
        string from, string to, int days, CancellationToken cancellationToken)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var firstDate = today.AddDays(1 - days).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var rates = await GetAsync<ProviderRate[]>(
            $"rates?base={from}&quotes={to}&from={firstDate}", HistoryLifetime, cancellationToken);

        return rates
            .Where(rate => rate.Base == from && rate.Quote == to && HasValidRate(rate))
            .OrderBy(rate => rate.Date)
            .Select(rate => new HistoryPoint(rate.Date, rate.Rate))
            .ToArray();
    }

    public async Task<CurrencyRate[]> GetPopularRatesAsync(
        string baseCode, CancellationToken cancellationToken)
    {
        var codes = CurrencyCatalog.PopularCodes.Where(code => code != baseCode).ToArray();
        var rates = await GetAsync<ProviderRate[]>(
            $"rates?base={baseCode}&quotes={string.Join(',', codes)}", CurrentRateLifetime, cancellationToken);

        return rates
            .Where(rate => rate.Base == baseCode && codes.Contains(rate.Quote) && HasValidRate(rate))
            .OrderBy(rate => Array.IndexOf(codes, rate.Quote))
            .Select(rate => new CurrencyRate(rate.Quote, rate.Rate, rate.Date))
            .ToArray();
    }

    private async Task<T> GetAsync<T>(string path, TimeSpan lifetime, CancellationToken cancellationToken)
        where T : class
    {
        if (cache.TryGetValue<T>(path, out var cached) && cached is not null)
        {
            return cached;
        }

        var data = await httpClient.GetFromJsonAsync<T>(path, cancellationToken)
            ?? throw new JsonException("El proveedor devolvió una respuesta vacía.");

        cache.Set(path, data, lifetime);
        return data;
    }

    private static bool HasValidRate(ProviderRate rate)
    {
        return rate.Date != default && rate.Rate > 0;
    }
}
