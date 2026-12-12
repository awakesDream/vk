
const params = new URLSearchParams(window.location.search);
const serviceId = params.get("id");

const checksTable = document.getElementById("checks-table");
const errorMessage = document.getElementById("error-message");

let responseChart = null;
let availabilityChart = null;


async function loadServiceDetails() {
    try {
        if (!serviceId || !/^\d+$/.test(serviceId)) {
            throw new Error("Некорректный ID сервиса");
        }

        const servicesResponse = await fetch("/api/services/");

        if (!servicesResponse.ok) {
            throw new Error("Не удалось получить список сервисов");
        }

        const services = await servicesResponse.json();

        const service = services.find(
            item => item.id === Number(serviceId)
        );

        if (!service) {
            throw new Error("Сервис не найден");
        }

        const [statsResponse, checksResponse] = await Promise.all([
            fetch(`/api/services/${serviceId}/status`),
            fetch(`/api/services/${serviceId}/checks`)
        ]);

        if (!statsResponse.ok || !checksResponse.ok) {
            throw new Error("Не удалось загрузить информацию о сервисе");
        }

        const stats = await statsResponse.json();
        const checks = await checksResponse.json();

        errorMessage.classList.add("hidden");

        renderService(service, stats);
        renderResponseChart(checks);
        renderAvailabilityChart(checks);
        renderChecks(checks);

    } catch (error) {
        errorMessage.textContent = error.message;
        errorMessage.classList.remove("hidden");

        checksTable.innerHTML = `
            <tr>
                <td colspan="5" class="px-5 py-8 text-center text-slate-400">
                    Не удалось загрузить данные
                </td>
            </tr>
        `;
    }
}


function renderService(service, stats) {
    document.getElementById("service-name").textContent = service.name;
    document.getElementById("service-url").textContent = service.url;
    document.getElementById("service-description").textContent =
        service.description || "Описание отсутствует";

    const statusElement = document.getElementById("service-status");

    if (stats.status === "up") {
        statusElement.textContent = "Доступен";
        statusElement.className = "mt-3 text-2xl font-semibold text-emerald-400";
    } else if (stats.status === "down") {
        statusElement.textContent = "Недоступен";
        statusElement.className = "mt-3 text-2xl font-semibold text-red-400";
    } else {
        statusElement.textContent = "Нет данных";
        statusElement.className = "mt-3 text-2xl font-semibold text-slate-400";
    }

    document.getElementById("service-availability").textContent =
        `${stats.availability.toFixed(2)}%`;

    document.getElementById("service-response").textContent =
        stats.response_time !== null
            ? `${stats.response_time.toFixed(2)} мс`
            : "—";

    document.getElementById("service-checks-count").textContent =
        stats.total_checks;
}

function renderResponseChart(checks) {
    const canvas = document.getElementById("response-chart");
    const sortedChecks = [...checks].reverse();

    const labels = sortedChecks.map(check => {
        return new Date(check.checked_at).toLocaleString("ru-RU");
    });

    const responseTimes = sortedChecks.map(check => check.response_time);

    if (responseChart) {
        responseChart.data.labels = labels;
        responseChart.data.datasets[0].data = responseTimes;
        responseChart.update();
        return;
    }

    responseChart = new Chart(canvas, {
        type: "line",

        data: {
            labels: labels,
            datasets: [{
                label: "Время ответа (мс)",
                data: responseTimes,
                borderColor: "#3b82f6",
                backgroundColor: "rgba(59, 130, 246, 0.1)",
                borderWidth: 2,
                pointRadius: 4,
                pointBackgroundColor: "#3b82f6",
                tension: 0.3,
                spanGaps: false
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            scales: {
                x: {
                    ticks: {
                        color: "#94a3b8",
                        maxTicksLimit: 8
                    },
                    grid: {
                        color: "rgba(148, 163, 184, 0.1)"
                    }
                },

                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: "Миллисекунды",
                        color: "#94a3b8"
                    },
                    ticks: {
                        color: "#94a3b8"
                    },
                    grid: {
                        color: "rgba(148, 163, 184, 0.1)"
                    }
                }
            },

            plugins: {
                legend: {
                    labels: {
                        color: "#e2e8f0"
                    }
                }
            }
        }
    });
}


function renderAvailabilityChart(checks) {
    const canvas = document.getElementById("availability-chart");
    const sortedChecks = [...checks].reverse();

    const labels = sortedChecks.map(check => {
        return new Date(check.checked_at).toLocaleString("ru-RU");
    });

    const availability = sortedChecks.map(check => {
        return check.status === "up" ? 100 : 0;
    });

    const pointColors = availability.map(value => {
        return value === 100 ? "#10b981" : "#ef4444";
    });

    if (availabilityChart) {
        availabilityChart.data.labels = labels;
        availabilityChart.data.datasets[0].data = availability;
        availabilityChart.data.datasets[0].pointBackgroundColor = pointColors;
        availabilityChart.update();
        return;
    }

    availabilityChart = new Chart(canvas, {
        type: "line",

        data: {
            labels: labels,
            datasets: [{
                label: "Состояние сервиса",
                data: availability,
                borderColor: "#10b981",
                backgroundColor: "rgba(16, 185, 129, 0.1)",
                borderWidth: 2,
                pointRadius: 4,
                pointBackgroundColor: pointColors,
                tension: 0,
                fill: true
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            scales: {
                x: {
                    ticks: {
                        color: "#94a3b8",
                        maxTicksLimit: 8
                    },
                    grid: {
                        color: "rgba(148, 163, 184, 0.1)"
                    }
                },

                y: {
                    min: 0,
                    max: 100,
                    ticks: {
                        stepSize: 100,
                        color: "#94a3b8",
                        callback: function(value) {
                            return value + "%";
                        }
                    },
                    grid: {
                        color: "rgba(148, 163, 184, 0.1)"
                    }
                }
            },

            plugins: {
                legend: {
                    labels: {
                        color: "#e2e8f0"
                    }
                }
            }
        }
    });
}

function renderChecks(checks) {
    if (checks.length === 0) {
        checksTable.innerHTML = `
            <tr>
                <td colspan="5" class="px-5 py-8 text-center text-slate-400">
                    История проверок пока пуста
                </td>
            </tr>
        `;

        return;
    }

    checksTable.innerHTML = checks.map(check => {
        const isUp = check.status === "up";

        const statusText = isUp ? "Доступен" : "Недоступен";
        const statusClass = isUp
            ? "text-emerald-400"
            : "text-red-400";

        const checkedAt = new Date(check.checked_at).toLocaleString("ru-RU");

        const responseTime = check.response_time !== null
            ? `${check.response_time.toFixed(2)} мс`
            : "—";

        return `
            <tr class="border-t border-slate-800">
                <td class="px-5 py-4 text-slate-300">${checkedAt}</td>
                <td class="px-5 py-4 font-medium ${statusClass}">${statusText}</td>
                <td class="px-5 py-4 text-slate-300">${check.status_code ?? "—"}</td>
                <td class="px-5 py-4 text-slate-300">${responseTime}</td>
                <td class="px-5 py-4 text-red-400">${escapeHtml(check.error || "—")}</td>
            </tr>
        `;
    }).join("");
}


function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => {
        const symbols = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return symbols[character];
    });
}


loadServiceDetails();

// Автоматическое обновление информации каждые 30 секунд.
setInterval(() => {
    loadServiceDetails();
}, 30000);