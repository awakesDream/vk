const servicesTable = document.getElementById("services-table");
const refreshButton = document.getElementById("refresh-button");
const message = document.getElementById("message");

const serviceForm = document.getElementById("service-form");
const formMessage = document.getElementById("form-message");

let statusChart = null;
let allServices = [];

async function loadServices() {
    try {
        message.classList.add("hidden");
        servicesTable.innerHTML = `
            <tr>
                <td colspan="6" class="px-5 py-8 text-center text-slate-400">
                    Загрузка данных...
                </td>
            </tr>
        `;

        const response = await fetch("/api/services/");

        if (!response.ok) {
            throw new Error("Не удалось получить список сервисов");
        }

        const services = await response.json();

        const servicesWithStats = await Promise.all(
            services.map(async (service) => {
                const statsResponse = await fetch(
                    `/api/services/${service.id}/status`
                );

                if (!statsResponse.ok) {
                    throw new Error("Не удалось получить статистику сервиса");
                }

                const stats = await statsResponse.json();

                return {
                    ...service,
                    ...stats
                };
            })
        );

        allServices = servicesWithStats;
        updateStatistics(allServices);
        renderFilteredServices();

    } catch (error) {
        message.textContent = error.message;
        message.classList.remove("hidden");

        servicesTable.innerHTML = `
            <tr>
                <td colspan="6" class="px-5 py-8 text-center text-slate-400">
                    Не удалось загрузить данные
                </td>
            </tr>
        `;
    }
}


function updateStatistics(services) {
    const total = services.length;

    const up = services.filter(
        service => service.status === "up"
    ).length;

    const down = services.filter(
        service => service.status === "down"
    ).length;

    const unknown = services.filter(
        service => service.status === "unknown"
    ).length;

    document.getElementById("total-services").textContent = total;
    document.getElementById("up-services").textContent = up;
    document.getElementById("down-services").textContent = down;
    document.getElementById("unknown-services").textContent = unknown;

    renderStatusChart(up, down, unknown);
}

function renderStatusChart(up, down, unknown) {
    const canvas = document.getElementById("status-chart");

    const chartData = [up, down, unknown];

    if (statusChart) {
        statusChart.data.datasets[0].data = chartData;
        statusChart.update();
        return;
    }

    statusChart = new Chart(canvas, {
        type: "doughnut",

        data: {
            labels: [
                "Доступны",
                "Недоступны",
                "Без проверок"
            ],

            datasets: [{
                data: chartData,
                backgroundColor: [
                    "#10b981",
                    "#ef4444",
                    "#64748b"
                ],
                borderColor: "#0f172a",
                borderWidth: 3
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: "bottom",

                    labels: {
                        color: "#e2e8f0",
                        padding: 20
                    }
                }
            }
        }
    });
}

function renderServices(services) {
    if (services.length === 0) {
        servicesTable.innerHTML = `
            <tr>
                <td colspan="6" class="px-5 py-8 text-center text-slate-400">
                    Пока нет зарегистрированных сервисов
                </td>
            </tr>
        `;

        return;
    }

    servicesTable.innerHTML = services.map(service => {
        let statusText = "Нет данных";
        let statusClass = "bg-slate-700 text-slate-300";

        if (service.status === "up") {
            statusText = "Доступен";
            statusClass = "bg-emerald-500/10 text-emerald-400";
        } else if (service.status === "down") {
            statusText = "Недоступен";
            statusClass = "bg-red-500/10 text-red-400";
        }

        const responseTime = service.response_time !== null
            ? `${service.response_time.toFixed(2)} мс`
            : "—";

        const availability = `${service.availability.toFixed(2)}%`;

        return `
            <tr class="border-t border-slate-800 hover:bg-slate-800/40">
                <td class="px-5 py-4 font-medium">
                    <a
                        href="/static/service.html?id=${service.id}"
                        class="text-blue-400 hover:text-blue-300"
                    >
                        ${escapeHtml(service.name)}
                    </a>
                </td>

                <td class="px-5 py-4 text-slate-400">
                    ${escapeHtml(service.url)}
                </td>

                <td class="px-5 py-4">
                    <span class="rounded-full px-3 py-1 text-xs font-medium ${statusClass}">
                        ${statusText}
                    </span>
                </td>

                <td class="px-5 py-4 text-slate-300">
                    ${responseTime}
                </td>

                <td class="px-5 py-4 text-slate-300">
                    ${availability}
                </td>

                <td class="px-5 py-4">
                    <div class="flex flex-wrap gap-2">
                        <button
                            data-action="check"
                            data-id="${service.id}"
                            class="rounded bg-emerald-600 px-3 py-1.5 text-xs text-white hover:bg-emerald-500"
                        >
                            Проверить
                        </button>

                        <button
                            data-action="edit"
                            data-id="${service.id}"
                            class="rounded bg-blue-600 px-3 py-1.5 text-xs text-white hover:bg-blue-500"
                        >
                            Изменить
                        </button>

                        <button
                            data-action="delete"
                            data-id="${service.id}"
                            class="rounded bg-red-600 px-3 py-1.5 text-xs text-white hover:bg-red-500"
                        >
                            Удалить
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join("");
}


function renderFilteredServices() {
    const searchInput = document.getElementById("service-search");
    const statusFilter = document.getElementById("status-filter");

    const searchText = searchInput.value.toLowerCase().trim();
    const selectedStatus = statusFilter.value;

    const filteredServices = allServices.filter(service => {
        const matchesSearch =
            service.name.toLowerCase().includes(searchText) ||
            service.url.toLowerCase().includes(searchText);

        const matchesStatus =
            selectedStatus === "all" ||
            service.status === selectedStatus;

        return matchesSearch && matchesStatus;
    });

    renderServices(filteredServices);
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


refreshButton.addEventListener("click", loadServices);

document.getElementById("service-search").addEventListener(
    "input",
    renderFilteredServices
);

document.getElementById("status-filter").addEventListener(
    "change",
    renderFilteredServices
);

loadServices();


serviceForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    formMessage.classList.add("hidden");

    const serviceData = {
        name: document.getElementById("service-name").value.trim(),
        url: document.getElementById("service-url").value.trim(),
        description: document.getElementById("service-description").value.trim(),
        check_interval: Number(
            document.getElementById("service-interval").value
        )
    };

    try {
        const response = await fetch("/api/services/", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(serviceData)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.detail || "Не удалось добавить сервис"
            );
        }

        formMessage.textContent = "Сервис успешно добавлен!";
        formMessage.className = "mt-4 text-sm text-emerald-400";

        serviceForm.reset();
        document.getElementById("service-interval").value = 60;

        await loadServices();

    } catch (error) {
        formMessage.textContent = error.message;
        formMessage.className = "mt-4 text-sm text-red-400";
    }
});


servicesTable.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");

    if (!button) {
        return;
    }

    const serviceId = button.dataset.id;
    const action = button.dataset.action;

    try {
        if (action === "check") {
            button.disabled = true;
            button.textContent = "Проверка...";

            const response = await fetch(
                `/api/services/${serviceId}/check`,
                { method: "POST" }
            );

            if (!response.ok) {
                throw new Error("Не удалось проверить сервис");
            }

            await loadServices();
        }

        if (action === "delete") {
            const confirmed = confirm(
                "Вы действительно хотите удалить этот сервис?"
            );

            if (!confirmed) {
                return;
            }

            const response = await fetch(
                `/api/services/${serviceId}`,
                { method: "DELETE" }
            );

            if (!response.ok) {
                throw new Error("Не удалось удалить сервис");
            }

            await loadServices();
        }

        if (action === "edit") {
            await editService(serviceId);
        }

    } catch (error) {
        alert(error.message);
        await loadServices();
    }
});


async function editService(serviceId) {
    const response = await fetch("/api/services/");

    if (!response.ok) {
        throw new Error("Не удалось получить список сервисов");
    }

    const services = await response.json();

    const service = services.find(
        item => item.id === Number(serviceId)
    );

    if (!service) {
        throw new Error("Сервис не найден");
    }

    const name = prompt("Название сервиса:", service.name);

    if (name === null) {
        return;
    }

    const url = prompt("Адрес сайта:", service.url);

    if (url === null) {
        return;
    }

    const description = prompt(
        "Описание:",
        service.description || ""
    );

    if (description === null) {
        return;
    }

    const interval = prompt(
        "Интервал проверки в секундах:",
        service.check_interval
    );

    if (interval === null) {
        return;
    }

    const serviceData = {
        name: name.trim(),
        url: url.trim(),
        description: description.trim(),
        check_interval: Number(interval)
    };

    if (
        !serviceData.name ||
        !serviceData.url ||
        !Number.isInteger(serviceData.check_interval) ||
        serviceData.check_interval <= 0
    ) {
        throw new Error("Проверьте введённые данные");
    }

    const updateResponse = await fetch(
        `/api/services/${serviceId}`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(serviceData)
        }
    );

    if (!updateResponse.ok) {
        const result = await updateResponse.json();
        throw new Error(
            result.detail || "Не удалось изменить сервис"
        );
    }

    await loadServices();
}

setInterval(() => {
    loadServices();
}, 30000);