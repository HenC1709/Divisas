const locale = "es-VE";

const dateFormat = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
});

const shortDateFormat = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC"
});

const percentFormat = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 2,
    signDisplay: "exceptZero"
});

const scientificFormat = new Intl.NumberFormat(locale, {
    notation: "scientific",
    maximumSignificantDigits: 3
});

const rateFormats = new Map();

export function parseAmount(value) {
    const normalized = value.trim().replace(",", ".");
    const amount = Number(normalized);

    if (!/^(?:\d+\.?\d*|\.\d+)$/.test(normalized) || amount <= 0 || amount > 1e12) {
        return null;
    }

    return normalized.replace(/^\./, "0.").replace(/\.$/, "");
}

export function formatAmount(value, currency) {
    const options = new Intl.NumberFormat(locale, {
        style: "currency",
        currency
    }).resolvedOptions();

    const minimumUnit = 10 ** -options.maximumFractionDigits;
    if (value > 0 && value < minimumUnit / 2) return formatRate(value, options.maximumFractionDigits);

    return new Intl.NumberFormat(locale, {
        minimumFractionDigits: options.minimumFractionDigits,
        maximumFractionDigits: options.maximumFractionDigits
    }).format(value);
}

export function formatRate(value, decimals = 6) {
    const magnitude = Math.abs(value);
    if (magnitude > 0 && magnitude < 1e-20) return scientificFormat.format(value);

    let precision = decimals;
    if (magnitude > 0 && magnitude < 10 ** -decimals) {
        precision = Math.min(20, Math.ceil(-Math.log10(magnitude)) + 2);
    }

    if (!rateFormats.has(precision)) {
        rateFormats.set(precision, new Intl.NumberFormat(locale, { maximumFractionDigits: precision }));
    }

    return rateFormats.get(precision).format(value);
}

export function formatPercent(value) {
    return percentFormat.format(value);
}

export function formatDate(value, short = false) {
    if (!value) return "—";

    const date = new Date(`${value}T00:00:00Z`);
    return (short ? shortDateFormat : dateFormat).format(date);
}

export function setCurrencyFlag(element, code) {
    const region = code === "EUR" ? "EU" : code.slice(0, 2);
    const regionalIndicators = [...region].map(letter => letter.charCodeAt(0) + 127397);

    element.dataset.currency = code;
    element.textContent = code ? String.fromCodePoint(...regionalIndicators) : "";
    element.setAttribute("aria-hidden", "true");
}
