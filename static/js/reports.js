let reportData = [];

const dateFrom = document.getElementById("date-from");
const dateTo = document.getElementById("date-to");

const generateButton = document.getElementById("generate-button");
const exportButton = document.getElementById("export-button");

const reportMessage = document.getElementById("report-message");


function formatDate(date) {
    return date.toISOString().split("T")[0];
}


// Устанавливаем период по умолчанию — последние 7 дней
function setDefaultDates() {
    const today = new Date();
    const weekAgo = new Date();

    weekAgo.setDate(today.getDate() - 7);

    dateFrom.value = formatDate(weekAgo);
    dateTo.value = formatDate(today);
}


// Загружаем данные для отчёта
async function loadReport() {
    reportMessage.textContent = "";

    const from = dateFrom.value;
    const to = dateTo.value;

    if (!from || !to) {
        reportMessage.textContent = "Выберите обе даты.";
        return;
    }

    if (from > to) {
        reportMessage.textContent = "Начало периода не может быть позже конца.";
        return;
    }

    try {
        const servicesResponse = await fetch("/api/services/");

        if (!servicesResponse.ok) {
            throw new Error("Не удалось загрузить список сервисов.");
        }

        const services = await servicesResponse.json();

        const result = [];

        for (const service of services) {
            const checksResponse = await fetch(
                `/api/services/${service.id}/checks`
            );

            if (!checksResponse.ok) {
                throw new Error(`Не удалось загрузить проверки сервиса ${service.name}.`);
            }

            const checks = await checksResponse.json();

            const filteredChecks = checks.filter(check => {
                const checkDate = new Date(check.checked_at);

                const startDate = new Date(`${from}T00:00:00`);
                const endDate = new Date(`${to}T23:59:59.999`);

                return checkDate >= startDate && checkDate <= endDate;
            });

            const successful = filteredChecks.filter(
                check => check.status === "up"
            ).length;

            const failed = filteredChecks.filter(
                check => check.status === "down"
            ).length;

            const total = filteredChecks.length;

            const availability = total > 0
                ? (successful / total) * 100
                : 0;

            const responseTimes = filteredChecks
                .filter(check => check.response_time !== null)
                .map(check => check.response_time);

            const averageResponse = responseTimes.length > 0
                ? responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length
                : null;

            result.push({
                name: service.name,
                total,
                successful,
                failed,
                availability,
                averageResponse
            });
        }

        reportData = result;

        updateStatistics();
        renderReport();

    } catch (error) {
        reportMessage.textContent = error.message;
    }
}


// Обновляем общую статистику
function updateStatistics() {
    const total = reportData.reduce(
        (sum, service) => sum + service.total, 0
    );

    const successful = reportData.reduce(
        (sum, service) => sum + service.successful, 0
    );

    const failed = reportData.reduce(
        (sum, service) => sum + service.failed, 0
    );

    const availability = total > 0
        ? (successful / total) * 100
        : 0;

    document.getElementById("total-checks").textContent = total;
    document.getElementById("successful-checks").textContent = successful;
    document.getElementById("failed-checks").textContent = failed;

    document.getElementById("report-availability").textContent =
        availability.toFixed(2) + "%";
}


// Выводим данные в таблицу
function renderReport() {
    const table = document.getElementById("report-table");

    if (reportData.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="6" class="px-5 py-8 text-center text-slate-400">
                    Нет данных для отчёта.
                </td>
            </tr>
        `;

        return;
    }

    table.innerHTML = reportData.map(service => `
        <tr class="border-t border-slate-800">
            <td class="px-5 py-4 font-medium">${escapeHtml(service.name)}</td>
            <td class="px-5 py-4">${service.total}</td>
            <td class="px-5 py-4 text-emerald-400">${service.successful}</td>
            <td class="px-5 py-4 text-red-400">${service.failed}</td>
            <td class="px-5 py-4">${service.availability.toFixed(2)}%</td>
            <td class="px-5 py-4">
                ${service.averageResponse === null
                    ? "—"
                    : service.averageResponse.toFixed(2) + " мс"}
            </td>
        </tr>
    `).join("");
}


// Защита текста от HTML-вставок
function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}


// Экспортируем отчёт в CSV
function exportCSV() {
    if (reportData.length === 0) {
        reportMessage.textContent = "Нет данных для экспорта.";
        return;
    }

    const rows = [
        [
            "Сервис",
            "Всего проверок",
            "Успешных",
            "Неудачных",
            "Доступность",
            "Среднее время ответа"
        ]
    ];

    reportData.forEach(service => {
        rows.push([
            service.name,
            service.total,
            service.successful,
            service.failed,
            service.availability.toFixed(2) + "%",
            service.averageResponse === null
                ? "Нет данных"
                : service.averageResponse.toFixed(2) + " мс"
        ]);
    });

    const csv = "\uFEFF" + rows.map(row =>
        row.map(value =>
            `"${String(value).replace(/"/g, '""')}"`
        ).join(";")
    ).join("\n");

    const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "monitoring_report.csv";
    link.click();

    URL.revokeObjectURL(url);
}


// Обработчики кнопок
generateButton.addEventListener("click", loadReport);
exportButton.addEventListener("click", exportCSV);


// Запускаем страницу
setDefaultDates();
loadReport();