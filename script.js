const lastYearData = [
    { mark: 552.09, rank: 223 },
    { mark: 495, rank: 1663 },
    { mark: 473.5, rank: 2550 },
    { mark: 456.5, rank: 3580 },
    { mark: 443.02, rank: 4852 },
    { mark: 415.26, rank: 7606 },
    { mark: 387.13, rank: 12183 },
    { mark: 368.5, rank: 16800 },
    { mark: 346.001, rank: 21585 }
];

const expectedData = [
    { mark: 588, rank: 3 },
    { mark: 585, rank: 8 },
    { mark: 580, rank: 18 },
    { mark: 575, rank: 38 },
    { mark: 565, rank: 75 },
    { mark: 555, rank: 150 },
    { mark: 525, rank: 350 },
    { mark: 500, rank: 750 },
    { mark: 470, rank: 1500 },
    { mark: 450, rank: 2500 },
    { mark: 440, rank: 3500 },
    { mark: 425, rank: 4500 },
    { mark: 415, rank: 5500 },
    { mark: 400, rank: 6500 },
    { mark: 390, rank: 7500 },
    { mark: 380, rank: 8500 },
    { mark: 375, rank: 9500 }
];

const customData = [
    { mark: 498, rank: 1499 }, // User's precise data point
    { mark: 0, rank: 100000 }  // Cap lowest possible score at 1 Lakh rank
];

// Combine all data and remove duplicates (prioritizing custom > expected > lastYear)
const uniqueDataMap = new Map();
lastYearData.forEach(d => uniqueDataMap.set(d.mark, d.rank));
expectedData.forEach(d => uniqueDataMap.set(d.mark, d.rank));
customData.forEach(d => uniqueDataMap.set(d.mark, d.rank));

const finalData = Array.from(uniqueDataMap, ([mark, rank]) => ({ mark, rank }));
finalData.sort((a, b) => a.mark - b.mark); // Ascending order

// Dynamic Piecewise Exponential Interpolator
// Creates a unique mathematical function for every specific score range
class DynamicExponentialInterpolator {
    constructor(points) {
        this.points = points;
    }

    predict(x) {
        if (this.points.length < 2) return [x, 1];

        let p1, p2;
        if (x <= this.points[0].mark) {
            p1 = this.points[0];
            p2 = this.points[1];
        } else if (x >= this.points[this.points.length - 1].mark) {
            p1 = this.points[this.points.length - 2];
            p2 = this.points[this.points.length - 1];
        } else {
            for (let i = 0; i < this.points.length - 1; i++) {
                if (x >= this.points[i].mark && x <= this.points[i+1].mark) {
                    p1 = this.points[i];
                    p2 = this.points[i+1];
                    break;
                }
            }
        }

        if (p1.rank === p2.rank) return [x, p1.rank];

        // y = a * e^(bx)
        const b = Math.log(p1.rank / p2.rank) / (p1.mark - p2.mark);
        const a = p1.rank / Math.exp(b * p1.mark);

        return [x, a * Math.exp(b * x)];
    }
}

let chartInstance = null;
let models = {};

function getRegressionData(data) {
    return data.map(d => [d.mark, d.rank]);
}

function calculateModels(data) {
    const regData = getRegressionData(data);
    return {
        dynamic: new DynamicExponentialInterpolator(data),
        polynomial4: regression.polynomial(regData, { order: 4, precision: 10 }),
        exponential: regression.exponential(regData, { precision: 10 })
    };
}

function init() {
    models = calculateModels(finalData);
    document.getElementById('scoreInput').addEventListener('input', updateDashboard);
    document.getElementById('modelSelector').addEventListener('change', updateDashboard);
    updateDashboard();
}

function updateDashboard() {
    predict();
    drawChart();
}

function predict() {
    const input = document.getElementById('scoreInput');
    const val = parseFloat(input.value);
    const display = document.getElementById('predictedRank');
    
    if (isNaN(val) || val < 0) {
        display.innerText = "--";
        return;
    }
    
    const modelKey = document.getElementById('modelSelector').value;
    
    let pred = models[modelKey].predict(val)[1];
    
    // Bounds enforcement
    if (pred > 100000) pred = 100000;
    if (pred < 1) pred = 1;
    
    display.innerText = Math.round(pred).toLocaleString();
}

function drawChart() {
    const ctx = document.getElementById('predictionChart').getContext('2d');
    
    if (chartInstance) {
        chartInstance.destroy();
    }
    
    const minMark = 0;
    const maxMark = 800;
    
    const generateLineData = (model) => {
        const lineData = [];
        for (let x = minMark; x <= maxMark; x += 2) {
            let y = model.predict(x)[1];
            if (y > 100000) y = 100000;
            if (y > 0 && y <= 100000) {
                lineData.push({ x: x, y: y });
            }
        }
        return lineData;
    };
    
    const activeModelKey = document.getElementById('modelSelector').value;

    const datasets = [
        {
            label: 'Data',
            type: 'scatter',
            data: finalData.map(d => ({ x: d.mark, y: d.rank })),
            backgroundColor: '#333333',
            borderColor: '#333333',
            pointRadius: 4,
            pointHoverRadius: 6,
            order: 1,
            z: 10
        },
        {
            type: 'line',
            label: 'Active Fit',
            data: generateLineData(models[activeModelKey]),
            borderColor: '#d4af37', 
            borderWidth: 3,
            fill: false,
            pointRadius: 0,
            tension: 0, // 0 tension prevents bezier curve overshoot on dynamic piecewise
            order: 2
        },
        {
            type: 'line',
            label: 'Dynamic Range Fit',
            data: generateLineData(models.dynamic),
            borderColor: 'rgba(212, 175, 55, 0.2)',
            borderWidth: 1,
            fill: false,
            pointRadius: 0,
            tension: 0,
            order: 5,
            hidden: activeModelKey === 'dynamic'
        },
        {
            type: 'line',
            label: 'Global Poly 4',
            data: generateLineData(models.polynomial4),
            borderColor: 'rgba(212, 175, 55, 0.2)',
            borderWidth: 1,
            fill: false,
            pointRadius: 0,
            tension: 0.4,
            order: 5,
            hidden: activeModelKey === 'polynomial4'
        },
        {
            type: 'line',
            label: 'Global Exponential',
            data: generateLineData(models.exponential),
            borderColor: 'rgba(212, 175, 55, 0.2)',
            borderWidth: 1,
            fill: false,
            pointRadius: 0,
            tension: 0.4,
            order: 5,
            hidden: activeModelKey === 'exponential'
        }
    ];

    chartInstance = new Chart(ctx, {
        type: 'scatter',
        data: { datasets: datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            color: '#737373',
            scales: {
                x: {
                    type: 'linear',
                    position: 'bottom',
                    grid: { color: '#1a1a1a' }
                },
                y: {
                    grid: { color: '#1a1a1a' },
                    reverse: true,
                    min: 1,
                    max: 100000 // Ensure Y axis doesn't exceed 1 lakh
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: '#0a0a0a',
                    titleColor: '#d4af37',
                    bodyColor: '#fff',
                    borderColor: '#333',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: Score ${context.parsed.x.toFixed(1)} -> Rank ${Math.round(context.parsed.y)}`;
                        }
                    }
                }
            }
        }
    });
}

init();
