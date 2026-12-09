# Divisas Mágicas

Aplicación web para convertir monedas y consultar sus tasas históricas. ASP.NET Core en C# sirve la interfaz y la API desde el mismo proyecto. La interfaz usa HTML, CSS y JavaScript nativo.

## Ejecutar en local

Instala el SDK de .NET 10. Desde la carpeta del proyecto, ejecuta:

```powershell
dotnet run --project CambioDeDivisas.csproj -- --urls http://localhost:5080
```

Abre [el conversor](http://localhost:5080). El backend necesita conexión a Internet para consultar [Frankfurter v2](https://frankfurter.dev/), una fuente de tasas de referencia sin clave de API. Cada cotización muestra la fecha publicada por el proveedor.

## Seguir una conversión en el código

1. `wwwroot/index.html` contiene el formulario, el gráfico y la tabla de tasas.
2. `wwwroot/js/app.js` lee el importe y las monedas al convertir. `wwwroot/js/api.js` envía los datos a `/api/convert`.
3. `Exchange/ExchangeEndpoints.cs` valida los datos y solicita la tasa al cliente `Exchange/FrankfurterClient.cs`. Este cliente consulta Frankfurter y guarda temporalmente las respuestas en memoria.
4. El backend multiplica el importe por la tasa con `decimal`. El navegador muestra el resultado y la fecha, con el formato de `wwwroot/js/format.js`.

Las monedas disponibles se definen en `Exchange/CurrencyCatalog.cs`. El historial se dibuja con Canvas en `wwwroot/js/chart.js`. En `wwwroot/css/`, `base.css` contiene la paleta y la estructura de la página, `converter.css` los controles de conversión, `dashboard.css` el gráfico y la tabla, y `flags.css` las banderas.

## API local

| Ruta | Devuelve |
| --- | --- |
| `/api/currencies` | Monedas disponibles y sus nombres. |
| `/api/convert?from=COP&to=USD&amount=200000` | Importe convertido, tasa y fecha. En la URL, usa un punto para los decimales. |
| `/api/history?from=USD&to=EUR&days=30` | Fechas y tasas del par. Los períodos son 7, 30, 90 y 365 días. |
| `/api/rates?base=USD` | Tasas populares para una unidad de la moneda base. |

`/api/convert` envía `result` como texto decimal para conservar su precisión al formatearlo en el navegador.

## Referencias de diseño

- El historial por períodos toma como referencia el [conversor de Wise](https://wise.com/us/currency-converter/usd-to-eur-rate).
- Taste Skill y UI UX Pro Max guiaron la jerarquía de la página, el contraste y la presentación del histórico como serie temporal.
- La tabla adapta su densidad al ancho de su panel mediante una consulta de contenedor. Los selectores siguen siendo elementos HTML nativos. La hoja `converter.css` usa `@supports` para personalizar el desplegable cuando el navegador lo admite y mantiene el control del sistema para pantallas táctiles. [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance)
- La imagen `wwwroot/assets/monedas.jpg` se creó con el generador de imágenes integrado. Se pidió una fotografía editorial en primer plano de monedas plateadas y de latón sobre piedra verde oscura, con iluminación lateral cálida y un encuadre apto para una franja horizontal.
