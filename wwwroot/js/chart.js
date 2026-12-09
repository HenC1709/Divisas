import { formatDate, formatRate } from "./format.js";

const chartFont = '500 11px "Segoe UI", system-ui, sans-serif';
const tooltipFont = '650 13px "Segoe UI", system-ui, sans-serif';

export function createHistoryChart(canvas) {
    const context = canvas.getContext("2d");
    const pointStatus = document.createElement("span");
    pointStatus.className = "visually-hidden";
    pointStatus.setAttribute("aria-live", "polite");
    canvas.after(pointStatus);

    let points = [];
    let pair = "";
    let activeIndex = -1;
    let positions = [];
    let pendingFrame = null;

    function redraw() {
        if (!context) return;

        positions = [];
        const { width, height } = canvas.getBoundingClientRect();
        if (!width || !height) return;

        const scale = window.devicePixelRatio || 1;
        const pixelWidth = Math.round(width * scale);
        const pixelHeight = Math.round(height * scale);
        if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
        if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

        context.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
        context.clearRect(0, 0, width, height);
        context.font = chartFont;

        if (points.length < 2) return;

        const colors = getChartColors(canvas);
        const chart = getChartBounds(context, points, width, height);
        const start = points[0].time;
        const duration = points.at(-1).time - start;
        if (chart.right <= chart.left || chart.bottom <= chart.top || duration <= 0) return;

        positions = points.map(point => ({
            x: chart.left + (point.time - start) / duration * (chart.right - chart.left),
            y: chart.bottom - (point.rate - chart.low) / (chart.high - chart.low)
                * (chart.bottom - chart.top)
        }));

        drawAxes(context, chart, points, colors);
        drawSeries(context, chart, positions, colors);

        if (activeIndex >= 0) {
            drawTooltip(context, chart, positions[activeIndex], points[activeIndex], colors);
        }
    }

    function selectPoint(index) {
        if (activeIndex === index) return;

        activeIndex = index;
        if (pendingFrame !== null) return;

        pendingFrame = window.requestAnimationFrame(() => {
            pendingFrame = null;
            redraw();
        });
    }

    function updateLabel() {
        if (!points.length) {
            canvas.setAttribute("aria-label", "Gráfico de tasas históricas sin datos");
            return;
        }

        const first = points[0];
        const last = points.at(-1);
        const label = `Historial ${pair} del ${formatDate(first.date)} al ${formatDate(last.date)}. `
            + `La tasa pasó de ${formatRate(first.rate)} a ${formatRate(last.rate)}. Usa las flechas para recorrer las fechas.`;

        canvas.setAttribute("aria-label", label);
    }

    function selectNearestPoint(event) {
        if (!positions.length) return;

        let nearest = 0;
        for (let index = 1; index < positions.length; index += 1) {
            if (Math.abs(event.offsetX - positions[index].x) < Math.abs(event.offsetX - positions[nearest].x)) {
                nearest = index;
            }
        }

        selectPoint(nearest);
    }

    canvas.addEventListener("pointermove", selectNearestPoint);
    canvas.addEventListener("pointerdown", selectNearestPoint);
    canvas.addEventListener("pointerleave", event => {
        if (event.pointerType !== "touch") selectPoint(-1);
    });

    canvas.addEventListener("focus", () => {
        if (activeIndex < 0) selectPoint(points.length - 1);
    });
    canvas.addEventListener("blur", () => {
        pointStatus.textContent = "";
        selectPoint(-1);
    });
    canvas.addEventListener("keydown", event => {
        if (points.length < 2 || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;

        event.preventDefault();
        const step = event.key === "ArrowRight" ? 1 : -1;
        selectPoint(Math.min(points.length - 1, Math.max(0, activeIndex + step)));
        const point = points[activeIndex];
        pointStatus.textContent = `${formatDate(point.date)}, tasa de ${formatRate(point.rate)}.`;
    });

    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);

    return {
        render(history, currencyPair) {
            points = history.map(point => ({ ...point, time: Date.parse(`${point.date}T00:00:00Z`) }));
            pair = currencyPair;
            activeIndex = -1;
            pointStatus.textContent = "";
            canvas.tabIndex = points.length >= 2 ? 0 : -1;
            updateLabel();
            redraw();
        }
    };
}

function getChartColors(canvas) {
    const styles = getComputedStyle(canvas);
    return {
        line: styles.getPropertyValue("--chart-line").trim() || "#348454",
        fill: styles.getPropertyValue("--chart-fill").trim() || "#75bb824d",
        grid: styles.getPropertyValue("--chart-grid").trim() || "#e3e9dd",
        label: styles.getPropertyValue("--chart-label").trim() || "#526056",
        background: styles.getPropertyValue("--chart-point-border").trim() || "#ffffff",
        ink: styles.getPropertyValue("--text").trim() || "#17271d"
    };
}

function getChartBounds(context, points, width, height) {
    const values = points.map(point => point.rate);
    const minimum = Math.min(...values);
    const maximum = Math.max(...values);
    const difference = maximum - minimum;
    const padding = difference * 0.14 || maximum * 0.005 || 0.005;
    const low = Math.max(0, minimum - padding);
    const high = maximum + padding;
    const tickStep = (high - low) / 3;
    const decimals = Math.min(12, Math.max(0, Math.ceil(-Math.log10(tickStep)) + 1));
    const largestLabel = context.measureText(formatRate(high, decimals)).width;

    return {
        left: Math.max(48, largestLabel + 12),
        right: width - 12,
        top: 14,
        bottom: height - 30,
        low,
        high,
        decimals
    };
}

function drawAxes(context, chart, points, colors) {
    context.fillStyle = colors.label;
    context.strokeStyle = colors.grid;
    context.textAlign = "right";
    context.textBaseline = "middle";
    context.lineWidth = 1;

    for (let row = 0; row <= 3; row += 1) {
        const fraction = row / 3;
        const y = chart.top + (chart.bottom - chart.top) * fraction;
        const value = chart.high - (chart.high - chart.low) * fraction;

        context.beginPath();
        context.moveTo(chart.left, y);
        context.lineTo(chart.right, y);
        context.setLineDash(row === 3 ? [] : [3, 4]);
        context.stroke();
        context.fillText(formatRate(value, chart.decimals), chart.left - 9, y);
    }

    const firstTime = points[0].time;
    const timespan = points.at(-1).time - firstTime;
    const availableDays = Math.floor(timespan / 86_400_000) + 1;
    const dateMarks = Math.min(availableDays, chart.right - chart.left < 280 ? 3 : 5);
    context.textBaseline = "top";

    for (let index = 0; index < dateMarks; index += 1) {
        const fraction = index / (dateMarks - 1);
        const x = chart.left + (chart.right - chart.left) * fraction;
        const date = new Date(firstTime + timespan * fraction).toISOString().slice(0, 10);
        context.textAlign = index === 0 ? "left" : index === dateMarks - 1 ? "right" : "center";
        context.fillText(formatDate(date, true), x, chart.bottom + 10);
    }
}

function drawSeries(context, chart, positions, colors) {
    const gradient = context.createLinearGradient(0, chart.top, 0, chart.bottom);
    gradient.addColorStop(0, colors.fill);
    gradient.addColorStop(1, "transparent");

    const line = new Path2D();
    line.moveTo(positions[0].x, positions[0].y);
    for (const point of positions.slice(1)) line.lineTo(point.x, point.y);

    const area = new Path2D(line);
    area.lineTo(positions.at(-1).x, chart.bottom);
    area.lineTo(positions[0].x, chart.bottom);
    area.closePath();

    context.fillStyle = gradient;
    context.fill(area);
    context.strokeStyle = colors.line;
    context.lineWidth = 2.25;
    context.lineJoin = "round";
    context.lineCap = "round";
    context.stroke(line);

    drawPoint(context, positions.at(-1), colors);
}

function drawPoint(context, position, colors, active = false) {
    if (active) {
        context.save();
        context.globalAlpha = 0.18;
        context.fillStyle = colors.line;
        context.beginPath();
        context.arc(position.x, position.y, 9, 0, Math.PI * 2);
        context.fill();
        context.restore();
    }

    context.beginPath();
    context.arc(position.x, position.y, active ? 5 : 4, 0, Math.PI * 2);
    context.fillStyle = colors.line;
    context.strokeStyle = colors.background;
    context.lineWidth = 2;
    context.fill();
    context.stroke();
}

function drawTooltip(context, chart, position, point, colors) {
    context.save();
    context.beginPath();
    context.moveTo(position.x, chart.top);
    context.lineTo(position.x, chart.bottom);
    context.strokeStyle = colors.label;
    context.globalAlpha = 0.48;
    context.lineWidth = 1;
    context.setLineDash([4, 4]);
    context.stroke();
    context.restore();
    drawPoint(context, position, colors, true);

    const date = formatDate(point.date);
    const rate = formatRate(point.rate);
    const dateWidth = context.measureText(date).width;
    context.font = tooltipFont;
    const width = Math.max(dateWidth, context.measureText(rate).width) + 24;
    const height = 46;
    const x = Math.min(chart.right - width, Math.max(chart.left, position.x - width / 2));
    const y = position.y < chart.top + height + 12 ? position.y + 12 : position.y - height - 12;

    context.fillStyle = colors.ink;
    context.beginPath();
    context.roundRect(x, y, width, height, 8);
    context.fill();
    context.fillStyle = colors.background;
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.font = chartFont;
    context.fillText(date, x + 12, y + 15);
    context.font = tooltipFont;
    context.fillText(rate, x + 12, y + 32);
}
