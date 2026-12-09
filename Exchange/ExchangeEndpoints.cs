using System.Globalization;
using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace CambioDeDivisas;

internal static class ExchangeEndpoints
{
    private const decimal MaximumAmount = 1_000_000_000_000m;
    private static readonly int[] HistoryDays = [7, 30, 90, 365];

    public static void MapExchangeEndpoints(this WebApplication app)
    {
        var api = app.MapGroup("/api").AddEndpointFilter(HandleProviderErrorsAsync);

        api.MapGet("/currencies", () => Results.Ok(CurrencyCatalog.Currencies));
        api.MapGet("/convert", ConvertAsync);
        api.MapGet("/history", GetHistoryAsync);
        api.MapGet("/rates", GetRatesAsync);
    }

    private static async Task<IResult> ConvertAsync(
        string? from, string? to, string? amount,
        FrankfurterClient client, CancellationToken cancellationToken)
    {
        var fromCode = CurrencyCatalog.Normalize(from);
        var toCode = CurrencyCatalog.Normalize(to);

        if (!CurrencyCatalog.Contains(fromCode) || !CurrencyCatalog.Contains(toCode))
        {
            return InvalidRequest("Selecciona una moneda de origen y otra de destino de la lista.");
        }

        if (!decimal.TryParse(amount, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var value)
            || value <= 0 || value > MaximumAmount)
        {
            return InvalidRequest("Ingresa un monto mayor que cero y de hasta un billón.");
        }

        if (fromCode == toCode)
        {
            return Results.Ok(new Conversion(value, fromCode, toCode, 1m, value, null));
        }

        var rate = await client.GetRateAsync(fromCode, toCode, cancellationToken);
        return Results.Ok(new Conversion(value, fromCode, toCode, rate.Rate, value * rate.Rate, rate.Date));
    }

    private static async Task<IResult> GetHistoryAsync(
        string? from, string? to, string? days,
        FrankfurterClient client, CancellationToken cancellationToken)
    {
        var fromCode = CurrencyCatalog.Normalize(from);
        var toCode = CurrencyCatalog.Normalize(to);

        if (!CurrencyCatalog.Contains(fromCode) || !CurrencyCatalog.Contains(toCode))
        {
            return InvalidRequest("Selecciona dos monedas de la lista para consultar su historial.");
        }

        if (!int.TryParse(days ?? "30", NumberStyles.None, CultureInfo.InvariantCulture, out var period)
            || !HistoryDays.Contains(period))
        {
            return InvalidRequest("Selecciona un período de 7, 30, 90 o 365 días.");
        }

        var points = fromCode == toCode
            ? Array.Empty<HistoryPoint>()
            : await client.GetHistoryAsync(fromCode, toCode, period, cancellationToken);

        return Results.Ok(new RateHistory(fromCode, toCode, points));
    }

    private static async Task<IResult> GetRatesAsync(
        [FromQuery(Name = "base")] string? baseCode,
        FrankfurterClient client, CancellationToken cancellationToken)
    {
        var currency = CurrencyCatalog.Normalize(baseCode ?? "USD");

        if (!CurrencyCatalog.Contains(currency))
        {
            return InvalidRequest("Selecciona una moneda base de la lista.");
        }

        var rates = await client.GetPopularRatesAsync(currency, cancellationToken);
        if (rates.Length == 0)
        {
            return RateNotAvailable();
        }

        return Results.Ok(new PopularRates(currency, rates));
    }

    private static async ValueTask<object?> HandleProviderErrorsAsync(
        EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        try
        {
            return await next(context);
        }
        catch (HttpRequestException error) when (error.StatusCode == HttpStatusCode.NotFound)
        {
            return RateNotAvailable();
        }
        catch (OperationCanceledException) when (!context.HttpContext.RequestAborted.IsCancellationRequested)
        {
            return Results.Problem(statusCode: 504, detail: "La fuente de tasas tardó demasiado en responder. Inténtalo de nuevo.");
        }
        catch (Exception error) when (error is HttpRequestException or JsonException or OverflowException)
        {
            return Results.Problem(statusCode: 502, detail: "No pudimos consultar las tasas. Inténtalo de nuevo en unos minutos.");
        }
    }

    private static IResult InvalidRequest(string detail)
    {
        return Results.Problem(statusCode: 400, detail: detail);
    }

    private static IResult RateNotAvailable()
    {
        return Results.Problem(statusCode: 404, detail: "La fuente todavía no tiene una tasa para esta consulta.");
    }
}
