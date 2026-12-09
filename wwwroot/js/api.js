async function getJson(path, parameters, signal) {
    const query = new URLSearchParams(parameters);
    const url = query.size ? `${path}?${query}` : path;
    let response;

    try {
        response = await fetch(url, { signal });
    } catch (error) {
        if (signal?.aborted) throw error;
        throw new Error("No se pudo conectar con el servidor. Intenta de nuevo.");
    }

    if (!response.ok) {
        const problem = await response.json().catch(() => null);
        throw new Error(problem?.detail || "El servicio no pudo responder. Intenta de nuevo.");
    }

    return response.json().catch(() => {
        throw new Error("El servidor devolvió una respuesta inesperada. Intenta de nuevo.");
    });
}

export const getCurrencies = () => getJson("/api/currencies");
export const getConversion = (parameters, signal) => getJson("/api/convert", parameters, signal);
export const getHistory = (parameters, signal) => getJson("/api/history", parameters, signal);
export const getRates = (base) => getJson("/api/rates", { base });
