// ============================================
// FUNNELTRACKER PRO - Interactive Dashboard
// ============================================

// Datos de ejemplo del funnel
const funnelData = {
  // Inputs del usuario (ejemplo)
  traffic: {
    investment: 3209,
    impressions: 514376,
    clicks: 5628,
    visits: 3410,
    leads: 154
  },
  vsl: {
    plays: 948,
    retention: 0.49,
    cta: 154
  },
  sales: {
    bookings: 81,
    qualified: 71,
    attended: 41,
    sales: 18,
    downsells: 10,
    mainPrice: 3250,
    downPrice: 0,
    cash: 29938
  },
  // Metas (benchmarks)
  targets: {
    ctr: 0.02,
    crLanding: 0.10,
    watchRate: 0.80,
    bookRate: 0.15,
    showRate: 0.60,
    closeRate: 0.70,
    roi: 2.0
  }
};

// Calcular métricas derivadas
const metrics = {
  ctr: funnelData.traffic.clicks / funnelData.traffic.impressions,
  cpc: funnelData.traffic.investment / funnelData.traffic.clicks,
  crLanding: funnelData.traffic.leads / funnelData.traffic.visits,
  watchRate: funnelData.vsl.plays / funnelData.traffic.visits,
  bookRate: funnelData.sales.bookings / funnelData.vsl.cta,
  showRate: funnelData.sales.attended / funnelData.sales.bookings,
  closeRate: funnelData.sales.sales / funnelData.sales.attended,
  revenue: (funnelData.sales.sales * funnelData.sales.mainPrice) + 
           (funnelData.sales.downsells * funnelData.sales.downPrice),
  roi: (funnelData.sales.cash / funnelData.traffic.investment)
};

// Inicializar app
document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initHealthScore();
  initKpiCards();
  initFunnelChart();
  initRevenueProjection();
  animateNumbers();
});

// ============================================
// Navigation Tabs
// ============================================
function initNavigation() {
  const tabs = document.querySelectorAll('.nav-tab');
  const contents = document.querySelectorAll('.tab-content');
  
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetId = tab.dataset.tab;
      
      // Update tabs
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      // Update content
      contents.forEach(c => c.classList.remove('active'));
      document.getElementById(targetId)?.classList.add('active');
    });
  });
}

// ============================================
// Health Score Animation
// ============================================
function initHealthScore() {
  const healthScore = calculateHealthScore();
  const progress = document.getElementById('healthProgress');
  const numberEl = document.getElementById('healthScore');
  
  // Calcular stroke-dashoffset (326 es la circunferencia)
  const offset = 326 - (326 * healthScore / 100);
  
  setTimeout(() => {
    progress.style.strokeDashoffset = offset;
    animateNumber(numberEl, 0, healthScore, 1000);
  }, 500);
}

function calculateHealthScore() {
  // Calcular scores individuales
  const scores = {
    ctr: Math.min((metrics.ctr / funnelData.targets.ctr) * 100, 150),
    crLanding: Math.min((metrics.crLanding / funnelData.targets.crLanding) * 100, 150),
    watchRate: Math.min((metrics.watchRate / funnelData.targets.watchRate) * 100, 150),
    bookRate: Math.min((metrics.bookRate / funnelData.targets.bookRate) * 100, 150),
    showRate: Math.min((metrics.showRate / funnelData.targets.showRate) * 100, 150),
    closeRate: Math.min((metrics.closeRate / funnelData.targets.closeRate) * 100, 150)
  };
  
  // Promedio ponderado
  const average = Object.values(scores).reduce((a, b) => a + b, 0) / 6;
  return Math.round(Math.min(average, 100));
}

// ============================================
// KPI Cards
// ============================================
function initKpiCards() {
  // Actualizar valores en las tarjetas
  document.getElementById('marketingScore').textContent = 
    Math.round((metrics.ctr / funnelData.targets.ctr) * 50) + '%';
  document.getElementById('systemScore').textContent = 
    Math.round(((metrics.crLanding + metrics.watchRate) / 
    (funnelData.targets.crLanding + funnelData.targets.watchRate)) * 50) + '%';
  document.getElementById('salesScore').textContent = 
    Math.round(((metrics.showRate / funnelData.targets.showRate) + 
    (metrics.closeRate / funnelData.targets.closeRate)) * 50) + '%';
}

// ============================================
// Funnel Chart
// ============================================
function initFunnelChart() {
  const ctx = document.getElementById('funnelChart')?.getContext('2d');
  if (!ctx) return;
  
  const data = {
    labels: ['Visitas', 'Leads', 'VSL', 'Agendas', 'Asistencias', 'Ventas'],
    datasets: [{
      label: 'Actual',
      data: [
        funnelData.traffic.visits,
        funnelData.traffic.leads,
        funnelData.vsl.plays,
        funnelData.sales.bookings,
        funnelData.sales.attended,
        funnelData.sales.sales
      ],
      backgroundColor: [
        'rgba(102, 126, 234, 0.8)',
        'rgba(118, 75, 162, 0.8)',
        'rgba(240, 147, 251, 0.8)',
        'rgba(245, 87, 108, 0.8)',
        'rgba(79, 172, 254, 0.8)',
        'rgba(0, 242, 254, 0.8)'
      ],
      borderColor: [
        '#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe'
      ],
      borderWidth: 2
    }]
  };
  
  new Chart(ctx, {
    type: 'bar',
    data: data,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(10, 10, 15, 0.9)',
          titleColor: '#fff',
          bodyColor: '#fff',
          borderColor: 'rgba(255, 255, 255, 0.1)',
          borderWidth: 1,
          padding: 12,
          callbacks: {
            label: (context) => `${context.parsed.y} usuarios`
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: {
            color: 'rgba(255, 255, 255, 0.05)'
          },
          ticks: {
            color: 'rgba(255, 255, 255, 0.6)'
          }
        },
        x: {
          grid: {
            display: false
          },
          ticks: {
            color: 'rgba(255, 255, 255, 0.8)'
          }
        }
      }
    }
  });
}

// ============================================
// Revenue Projection
// ============================================
function initRevenueProjection() {
  const ctx = document.getElementById('revenueChart')?.getContext('2d');
  if (!ctx) return;
  
  // Generar datos de proyección
  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'];
  const currentRevenue = metrics.revenue;
  const optimizedRevenue = currentRevenue * 2.5; // 2.5x con optimizaciones
  
  new Chart(ctx, {
    type: 'line',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Proyección Actual',
          data: months.map((_, i) => currentRevenue * (1 + i * 0.05)),
          borderColor: '#667eea',
          backgroundColor: 'rgba(102, 126, 234, 0.1)',
          tension: 0.4,
          fill: true
        },
        {
          label: 'Proyección Optimizada',
          data: months.map((_, i) => optimizedRevenue * (1 + i * 0.1)),
          borderColor: '#00f5a0',
          backgroundColor: 'rgba(0, 245, 160, 0.1)',
          tension: 0.4,
          fill: true,
          borderDash: [5, 5]
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: 'rgba(255, 255, 255, 0.8)'
          }
        }
      },
      scales: {
        y: {
          grid: {
            color: 'rgba(255, 255, 255, 0.05)'
          },
          ticks: {
            color: 'rgba(255, 255, 255, 0.6)',