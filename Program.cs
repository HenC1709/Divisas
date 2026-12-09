using CambioDeDivisas;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddMemoryCache();
builder.Services.AddProblemDetails();
builder.Services.AddHttpClient<FrankfurterClient>(client =>
{
    var baseUrl = builder.Configuration["Frankfurter:BaseUrl"]
        ?? "https://api.frankfurter.dev/v2/";

    client.BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/");
    client.Timeout = TimeSpan.FromSeconds(12);
});

var app = builder.Build();

app.UseExceptionHandler();
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapExchangeEndpoints();

app.Run();
