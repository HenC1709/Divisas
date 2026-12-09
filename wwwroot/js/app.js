import { getConversion, getCurrencies, getHistory, getRates } from "./api.js";
import { createHistoryChart } from "./chart.js";
import { formatAmount, formatDate, formatPercent, formatRate, parseAmount, setCurrencyFlag } from "./format.js";

const elements = {
    form: document.querySelector("#converter-form"),
    amount: document.querySelector("#amount"),
    from: document.querySelector("#from-currency"),
    to: document.querySelector("#to-currency"),
    fromFlag: document.querySelector("#from-flag"),
    toFlag: document.querySelector("#to-flag"),
    fromSymbol: document.querySelector("#from-symbol"),
    toSymbol: document.querySelector("#to-symbol"),
    swap: document.querySelector("#swap-currencies"),
    result: document.querySelector("#converted-amount"),
    conversionRate: document.querySelector("#conversion-rate"),
    conversionDate: document.querySelector("#conversion-date"),
    conversionMessage: document.querySelector("#conversion-message"),
    convert: document.querySelector("#convert-button"),
    chartPair: document.querySelector("#chart-pair"),
    chartValue: document.querySelector("#chart-value"),
    chartChange: document.querySelector("#chart-change"),
    chartMessage: document.querySelector("#chart-message"),
    chartRange: document.querySelector("#chart-range"),
    ratesBody: document.querySelector("#rates-body"),
    ratesMessage: document.querySelector("#rates-message")
};

const periods = [...document.querySelectorAll("#chart-periods button[data-days]")];
const historyChart = createHistoryChart(document.querySelector("#history-chart"));
const currencyNames = new Map();
const popularBase = "USD";

let days = 30;
let conversionRequest;
let historyRequest;

function setMessage(element, text = "", state = "info") {
    element.textContent = text;
    element.hidden = !text;
    element.dataset.state = state;
}

function getPair() {
    return { from: elements.from.value, to: elements.to.value };
}

function cancelConversion() {
    conversionRequest?.abort();
    conversionRequest = null;
    elements.form.removeAttribute("aria-busy");
}

async function updateConversion() {
    cancelConversion();
    elements.result.textContent = "—";
    setMessage(elements.conversionMessage);

    const { from, to } = getPair();
    if (!from || !to) return;

    const amount = parseAmount(elements.amount.value);
    if (amount === null) {
        elements.amount.setAttribute("aria-invalid", "true");
        setMessage(elements.conversionMessage, "Ingresa un monto mayor que 0 y de hasta 1.000.000.000.000.", "error");
        return;
    }

    elements.amount.removeAttribute("aria-invalid");
    const request = new AbortController();
    conversionRequest = request;
    elements.form.setAttribute("aria-busy", "true");

    try {
        const data = await getConversion({ amount, from, to }, request.signal);
        if (request.signal.aborted) return;

        elements.result.textContent = formatAmount(data.result, data.to);
        elements.conversionRate.textContent = `1 ${data.from} = ${formatRate(data.rate)} ${data.to}`;
        elements.conversionDate.textContent = data.date ? formatDate(data.date) : "No aplica";
    } catch (error) {
        if (!request.signal.aborted) setMessage(elements.conversionMessage, error.message, "error");
    } finally {
        if (conversionRequest === request) cancelConversion();
    }
}

async function updateHistory() {
    historyRequest?.abort();
    const request = new AbortController();
    historyRequest = request;
    const { from, to } = getPair();
    const pair = `${from} / ${to}`;

    elements.chartPair.textContent = pair;
    elements.chartValue.textContent = "—";
    elements.chartChange.hidden = true;
    if (elements.chartRange) elements.chartRange.textContent = "";
    historyChart.render([], pair);
    setMessage(elements.chartMessage, "Cargando historial…", "loading");

    try {
        const { points } = await getHistory({ from, to, days }, request.signal);
        if (request.signal.aborted) return;

        if (points.length) elements.chartValue.textContent = formatRate(points.at(-1).rate);

        if (points.length < 2) {
            const message = from === to
                ? "La tasa se mantiene en 1 para la misma moneda."
                : "No hay suficientes datos para graficar este período.";
            setMessage(elements.chartMessage, message);
            return;
        }

        const first = points[0];
        const last = points.at(-1);
        const change = last.rate / first.rate - 1;

        elements.chartChange.textContent = formatPercent(change);
        elements.chartChange.dataset.direction = change > 0 ? "up" : change < 0 ? "down" : "flat";
        elements.chartChange.hidden = false;
        if (elements.chartRange) elements.chartRange.textContent = `${formatDate(first.date)} – ${formatDate(last.date)}`;

        setMessage(elements.chartMessage);
        historyChart.render(points, pair);
    } catch (error) {
        if (!request.signal.aborted) setMessage(elements.chartMessage, error.message, "error");
    }
}

function refreshPair() {
    setCurrencyFlag(elements.fromFlag, elements.from.value);
    setCurrencyFlag(elements.toFlag, elements.to.value);
    elements.fromSymbol.textContent = elements.from.value;
    elements.toSymbol.textContent = elements.to.value;
    elements.conversionRate.textContent = "—";
    elements.conversionDate.textContent = "—";
    void updateConversion();
    void updateHistory();
}

function createCurrencyCell(code) {
    const cell = document.createElement("td");
    const container = document.createElement("div");
    const flag = document.createElement("span");
    const label = document.createElement("div");
    const symbol = document.createElement("strong");
    const name = document.createElement("span");

    container.className = "currency-cell";
    flag.className = "currency-flag";
    label.className = "currency-label";
    symbol.className = "currency-code";
    name.className = "currency-name";
    symbol.textContent = code;
    name.textContent = currencyNames.get(code);
    setCurrencyFlag(flag, code);

    label.append(symbol, name);
    container.append(flag, label);
    cell.append(container);
    return cell;
}

function createRateRow(rate, base) {
    const row = document.createElement("tr");
    const value = document.createElement("td");
    const date = document.createElement("td");
    const action = document.createElement("td");
    const button = document.createElement("button");

    value.textContent = formatRate(rate.rate);
    date.textContent = formatDate(rate.date);
    button.className = "rate-action";
    button.type = "button";
    button.textContent = "↗";
    button.setAttribute("aria-label", `Convertir ${base} a ${rate.code}`);
    button.addEventListener("click", () => {
        elements.from.value = base;
        elements.to.value = rate.code;
        refreshPair();
        elements.form.scrollIntoView({ block: "center" });
        elements.to.focus({ preventScroll: true });
    });

    action.append(button);
    row.append(createCurrencyCell(rate.code), value, date, action);
    return row;
}

async function updatePopularRates() {
    setMessage(elements.ratesMessage, "Cargando tasas…", "loading");

    try {
        const { base, rates } = await getRates(popularBase);
        const rows = rates.filter(rate => currencyNames.has(rate.code) && rate.code !== base)
            .map(rate => createRateRow(rate, base));

        elements.ratesBody.replaceChildren(...rows);
        setMessage(elements.ratesMessage, rows.length ? "" : "No hay tasas disponibles.");
    } catch (error) {
        setMessage(elements.ratesMessage, error.message, "error");
    }
}

function setControlsEnabled(enabled) {
    elements.from.disabled = !enabled;
    elements.to.disabled = !enabled;
    elements.swap.disabled = !enabled;
    elements.convert.disabled = !enabled;
    periods.forEach(button => { button.disabled = !enabled; });
}

async function initialize() {
    setControlsEnabled(false);
    setMessage(elements.conversionMessage, "Cargando monedas…", "loading");

    try {
        const currencies = await getCurrencies();
        elements.from.replaceChildren();
        elements.to.replaceChildren();

        for (const { code, name } of currencies) {
            currencyNames.set(code, name);
            const option = new Option(`${code} · ${name}`, code);
            elements.from.add(option);
            elements.to.add(option.cloneNode(true));
        }

        if (!currencies.length) throw new Error("No hay monedas disponibles.");

        elements.from.value = currencyNames.has("USD") ? "USD" : currencies[0].code;
        elements.to.value = currencyNames.has("EUR") ? "EUR" : currencies.at(1)?.code || currencies[0].code;
        setControlsEnabled(true);
        refreshPair();
        void updatePopularRates();
    } catch (error) {
        setMessage(elements.conversionMessage, error.message, "error");
        setMessage(elements.chartMessage, "El historial se mostrará cuando las monedas estén disponibles.");
        setMessage(elements.ratesMessage, "Las tasas se mostrarán cuando las monedas estén disponibles.");
    }
}

elements.form.addEventListener("submit", event => {
    event.preventDefault();
    void updateConversion();
});

elements.amount.addEventListener("input", () => {
    cancelConversion();
    elements.amount.removeAttribute("aria-invalid");
    elements.result.textContent = "—";
    setMessage(elements.conversionMessage);
});

elements.from.addEventListener("change", refreshPair);
elements.to.addEventListener("change", refreshPair);

elements.swap.addEventListener("click", () => {
    const { from, to } = getPair();
    elements.from.value = to;
    elements.to.value = from;
    refreshPair();
});

for (const button of periods) {
    button.addEventListener("click", () => {
        days = Number(button.dataset.days);
        periods.forEach(period => period.setAttribute("aria-pressed", String(period === button)));
        void updateHistory();
    });
}

void initialize();
