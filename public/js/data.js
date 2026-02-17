// ============================================
// CONFIGURATION
// ============================================

const reportCode = window.location.pathname.split("/")[2];

// Validation du format
if (!reportCode || !/^[A-Za-z0-9]{16}$/.test(reportCode)) {
    alert("Invalid report code format.");
    window.location.href = "/import";
}

const CLASS_COLORS = {
    "Warrior": "#C79C6E",
    "Monk": "#00FF98",
    "Hunter": "#AAD372",
    "DeathKnight": "#C41E3A",
    "Shaman": "#0070DD",
    "Warlock": "#8788EE",
    "Priest": "#FFFFFF",
    "Mage": "#3FC7EB",
    "Druid": "#FF7C0A",
    "Paladin": "#F48CBA",
    "Rogue": "#FFF468",
};

const CHART_CONFIG = {
    heightPerPlayer: 24,
    fontFamily: 'Inter',
    fontSize: 12,
};


// ============================================
// API & DATA FETCHING
// ============================================

async function getData() {
    try {
        const response = await fetch(`/api/data/${reportCode}`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
        
    } catch (error) {
        console.error("Error fetching data:", error);
        alert("Unable to load report data. Please try again.");
        window.location.href = "/import";
    }
}


// ============================================
// DATA PROCESSING
// ============================================

function prepareChartData(players, damageKey) {
    const sortedPlayers = [...players].sort((a, b) => b[damageKey] - a[damageKey]);

    return {
        labels: sortedPlayers.map(p => p.name),
        datasets: [{
            data: sortedPlayers.map(p => p[damageKey]),
            backgroundColor: sortedPlayers.map(p => CLASS_COLORS[p.class] || '#adb5bd'),
            borderWidth: 0,
        }]
    };
}


// ============================================
// CHART RENDERING
// ============================================

function createChartOptions() {
    return {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            datalabels: {
                align: 'end',
                anchor: 'end',
                color: '#e9ecef',
                font: {
                    family: CHART_CONFIG.fontFamily,
                    size: CHART_CONFIG.fontSize
                },
                formatter: (value) => (value / 1000000).toFixed(2) + 'M'
            }
        },
        scales: {
            x: {
                grid: { color: '#495057' },
                ticks: {
                    color: '#adb5bd',
                    callback: (value) => (value / 1000000) + 'M',
                    font: {
                        family: CHART_CONFIG.fontFamily,
                        size: CHART_CONFIG.fontSize
                    }
                }
            },
            y: {
                grid: { display: false },
                ticks: {
                    color: function(context) {
                        return context.chart.data.datasets[0].backgroundColor[context.index];
                    },
                    font: {
                        family: CHART_CONFIG.fontFamily,
                        size: CHART_CONFIG.fontSize
                    }
                }
            }
        }
    };
}

function drawCharts(rawData) {
    if (!rawData?.players?.length) {
        console.error("Invalid or empty data received.");
        alert("No player data found in this report.");
        return;
    }

    Chart.register(ChartDataLabels);

    const { players } = rawData;
    const chartHeight = players.length * CHART_CONFIG.heightPerPlayer;

    const totalCanvas = document.getElementById("totalDamageChart");
    totalCanvas.height = chartHeight;
    
    new Chart(totalCanvas, {
        type: 'bar',
        data: prepareChartData(players, "totalDamage"),
        options: createChartOptions()
    });
}


// ============================================
// INITIALIZATION
// ============================================

document.addEventListener("DOMContentLoaded", async () => {
    const data = await getData();
    if (data) {
        drawCharts(data);
    }
});