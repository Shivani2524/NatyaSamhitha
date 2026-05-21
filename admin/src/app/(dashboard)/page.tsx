"use client";
import React, { useEffect, useRef, useState } from "react";
import Script from "next/script";

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("30d");
  const chartRef = useRef<any>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const chartData: any = {
    '30d': {
      labels: Array.from({length: 30}, (_, i) => `Day ${i+1}`),
      data: [20,17,15,18,16,14,12,10,14,16,18,14,12,15,13,11,10,12,14,16,12,10,8,12,14,10,8,10,7,5]
    },
    '7d': {
      labels: ['May 13', 'May 14', 'May 15', 'May 16', 'May 17', 'May 18', 'May 19'],
      data: [14,10,8,12,10,7,5]
    },
    'today': {
      labels: ['9am', '11am', '1pm', '3pm', '5pm', '7pm', '9pm'],
      data: [1,0,2,1,0,1,2]
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !(window as any).Chart) return;
    if (!canvasRef.current) return;
    
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    
    const gradient = ctx.createLinearGradient(0, 0, 0, 110);
    gradient.addColorStop(0, 'rgba(201, 151, 58, 0.4)');
    gradient.addColorStop(1, 'rgba(201, 151, 58, 0)');

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new (window as any).Chart(ctx, {
      type: 'line',
      data: {
        labels: chartData[activeTab].labels,
        datasets: [{
          data: chartData[activeTab].data,
          borderColor: '#C9973A',
          borderWidth: 2,
          backgroundColor: gradient,
          fill: true,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointHoverBackgroundColor: '#C9973A'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isDark ? '#2C2C2C' : '#FFFFFF',
            titleColor: isDark ? '#E0E0E0' : '#1A1A1A',
            bodyColor: isDark ? '#E0E0E0' : '#1A1A1A',
            borderColor: isDark ? '#3A3A3A' : '#E0E0E0',
            borderWidth: 1,
            displayColors: false,
            padding: 8,
            callbacks: {
              label: function(context: any) {
                return context.parsed.y + ' queries';
              }
            }
          }
        },
        scales: {
          x: { display: false },
          y: { display: false, min: 0 }
        },
        interaction: {
          mode: 'index',
          intersect: false,
        }
      }
    });

    const handleThemeChange = () => {
      setActiveTab(prev => prev);
    };

    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', handleThemeChange);
    return () => {
      window.matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', handleThemeChange);
    };
  }, [activeTab]);

  return (
    <>
      <Script 
        src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.0/chart.umd.min.js" 
        strategy="beforeInteractive" 
      />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.44.0/tabler-icons.min.css" />
      <style dangerouslySetInnerHTML={{ __html: `
    :root {
      /* Palette */
      --gold: #C9973A;
      --gold-light: #F0C06A;
      --gold-dim: #8A6525;
      --crimson: #9B2335;
      --teal: #1D9E75;

      /* Light Theme (default) */
      --color-background-shell: #EAEAEA;
      --color-background-primary: #FFFFFF;
      --color-background-secondary: #F8F8F8;
      --color-background-tertiary: #EDEDED;
      --color-text-primary: #1A1A1A;
      --color-text-secondary: #5A5A5A;
      --color-text-tertiary: #8A8A8A;
      --color-border-secondary: #E0E0E0;
      --color-border-tertiary: #CCCCCC;
    }

    @media (prefers-color-scheme: dark) {
      :root {
        /* Dark Theme */
        --color-background-shell: #050505;
        --color-background-primary: #121212;
        --color-background-secondary: #1A1A1A;
        --color-background-tertiary: #242424;
        --color-text-primary: #EAEAEA;
        --color-text-secondary: #A0A0A0;
        --color-text-tertiary: #6E6E6E;
        --color-border-secondary: #2C2C2C;
        --color-border-tertiary: #3A3A3A;
      }
    }

    /* Global Reset */
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: system-ui, -apple-system, sans-serif;
      background-color: var(--color-background-shell);
      color: var(--color-text-primary);
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      /* Sentence case everywhere, no bold > 500 */
      font-weight: 400;
    }

    /* Typography */
    .fw-500 { font-weight: 500; }
    .text-sm { font-size: 13px; }
    .text-xs { font-size: 11px; }
    .text-xxs { font-size: 10px; }
    .text-secondary { color: var(--color-text-secondary); }
    .text-tertiary { color: var(--color-text-tertiary); }
    .text-gold { color: var(--gold); }
    .text-gold-dim { color: var(--gold-dim); }
    .text-teal { color: var(--teal); }
    .text-crimson { color: var(--crimson); }
    
    /* Utility */
    .flex { display: flex; }
    .flex-col { display: flex; flex-direction: column; }
    .items-center { align-items: center; }
    .justify-between { justify-content: space-between; }
    .justify-center { justify-content: center; }
    .gap-1 { gap: 4px; }
    .gap-2 { gap: 8px; }
    .gap-3 { gap: 12px; }
    .gap-4 { gap: 16px; }

    /* Custom Scrollbar */
    ::-webkit-scrollbar {
      width: 4px;
      height: 4px;
    }
    ::-webkit-scrollbar-track {
      background: transparent;
    }
    ::-webkit-scrollbar-thumb {
      background: var(--color-border-tertiary);
      border-radius: 4px;
    }

    /* Layout Shell */
    .shell {
      width: 1024px;
      height: 640px;
      display: flex;
      overflow: hidden;
      border-radius: 12px;
      background-color: var(--color-background-primary);
      border: 0.5px solid var(--color-border-secondary);
    }

    /* Sidebar */
    .sidebar {
      width: 200px;
      flex-shrink: 0;
      background-color: var(--color-background-secondary);
      border-right: 0.5px solid var(--color-border-secondary);
      display: flex;
      flex-direction: column;
      padding: 16px 0;
    }

    .brand-block {
      padding: 0 16px 20px 16px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .brand-title {
      font-size: 20px;
      color: var(--gold);
      font-weight: 500;
    }

    .brand-subtitle-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .brand-subtitle {
      font-variant: small-caps;
      font-size: 13px;
      color: var(--color-text-secondary);
    }

    .live-dot {
      width: 6px;
      height: 6px;
      background-color: var(--teal);
      border-radius: 50%;
      animation: pulse 2s infinite ease-in-out;
    }

    @keyframes pulse {
      0% { transform: scale(0.9); opacity: 0.7; }
      50% { transform: scale(1.2); opacity: 1; }
      100% { transform: scale(0.9); opacity: 0.7; }
    }

    .nav-section {
      padding: 0 16px;
      margin-bottom: 16px;
    }

    .nav-section-title {
      font-size: 11px;
      color: var(--color-text-tertiary);
      margin-bottom: 8px;
      font-variant: small-caps;
    }

    .nav-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 10px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 13px;
      color: var(--color-text-secondary);
      border: 0.5px solid transparent;
      transition: all 0.2s ease;
      margin-bottom: 2px;
    }

    .nav-item-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .nav-item i {
      font-size: 16px;
    }

    .nav-item:hover {
      background-color: var(--color-background-tertiary);
    }

    .nav-item.active {
      color: var(--gold);
      background-color: rgba(201, 151, 58, 0.1);
      border-color: var(--gold);
    }

    .badge-pill {
      background-color: var(--crimson);
      color: white;
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 10px;
      font-weight: 500;
    }

    .sidebar-footer {
      margin-top: auto;
      padding: 16px;
      border-top: 0.5px solid var(--color-border-secondary);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .user-avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background-color: var(--color-background-tertiary);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 500;
      color: var(--color-text-secondary);
    }

    .logout-btn {
      cursor: pointer;
      color: var(--color-text-tertiary);
      transition: color 0.2s;
    }

    .logout-btn:hover {
      color: var(--crimson);
    }

    /* Main Content */
    .main-wrapper {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    /* Topbar */
    .topbar {
      height: 60px;
      flex-shrink: 0;
      border-bottom: 0.5px solid var(--color-border-secondary);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 20px;
      background-color: var(--color-background-primary);
    }

    .topbar-left {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .topbar-title {
      font-size: 16px;
      font-weight: 500;
    }

    .topbar-date {
      font-size: 12px;
      color: var(--color-text-secondary);
    }

    .topbar-right {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .live-badge {
      display: flex;
      align-items: center;
      gap: 6px;
      background-color: rgba(29, 158, 117, 0.1);
      color: var(--teal);
      padding: 4px 10px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 500;
      border: 0.5px solid rgba(29, 158, 117, 0.2);
    }

    .icon-btn {
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 8px;
      cursor: pointer;
      color: var(--color-text-secondary);
      transition: background-color 0.2s;
    }

    .icon-btn:hover {
      background-color: var(--color-background-secondary);
    }

    /* Scrollable Content */
    .content-area {
      flex: 1;
      overflow-y: auto;
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    /* Cards */
    .card {
      background-color: var(--color-background-primary);
      border: 0.5px solid var(--color-border-tertiary);
      border-radius: 12px;
      position: relative;
      overflow: hidden;
      transition: border-color 0.2s;
    }

    .card:hover {
      border-color: var(--color-text-tertiary);
    }

    /* Section 1 - KPI Strip */
    .kpi-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 14px;
    }

    .kpi-card {
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .kpi-accent {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 2px;
    }

    .kpi-label {
      text-transform: uppercase;
      font-size: 10px;
      color: var(--color-text-secondary);
      letter-spacing: 0.5px;
    }

    .kpi-value {
      font-size: 26px;
      font-weight: 500;
    }

    .kpi-sub {
      font-size: 11px;
      color: var(--color-text-tertiary);
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .delta-badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 6px;
      border-radius: 8px;
      font-size: 10px;
    }
    
    .delta-up { background-color: rgba(29, 158, 117, 0.1); color: var(--teal); }
    .delta-down { background-color: rgba(155, 35, 53, 0.1); color: var(--crimson); }

    .kpi-icon {
      position: absolute;
      bottom: -6px;
      right: -6px;
      font-size: 64px;
      opacity: 0.05;
      color: var(--color-text-primary);
    }

    /* Section 2 - Two Col Body */
    .two-col-grid {
      display: grid;
      grid-template-columns: 1fr 280px;
      gap: 14px;
    }

    .col-left {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .col-right {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    /* Chart Card */
    .chart-card {
      padding: 16px;
    }

    .card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }

    .card-title {
      font-size: 14px;
      font-weight: 500;
    }

    .tab-switcher {
      display: flex;
      background-color: var(--color-background-tertiary);
      border-radius: 8px;
      padding: 2px;
    }

    .tab-btn {
      border: none;
      background: transparent;
      padding: 4px 10px;
      font-size: 11px;
      color: var(--color-text-secondary);
      border-radius: 6px;
      cursor: pointer;
      border: 0.5px solid transparent;
    }

    .tab-btn.active {
      background-color: var(--color-background-primary);
      color: var(--color-text-primary);
      border-color: var(--color-border-tertiary);
    }

    .chart-container {
      height: 110px;
      width: 100%;
      position: relative;
    }

    /* Recent Activity */
    .activity-card {
      padding: 16px;
      flex: 1;
    }

    .activity-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .activity-item {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 13px;
    }

    .activity-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .activity-text {
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--color-text-secondary);
    }

    .activity-tag {
      padding: 2px 6px;
      border-radius: 6px;
      font-size: 10px;
    }

    .tag-gold { background-color: rgba(201, 151, 58, 0.1); color: var(--gold-dim); }
    .tag-teal { background-color: rgba(29, 158, 117, 0.1); color: var(--teal); }

    .activity-time {
      font-size: 11px;
      color: var(--color-text-tertiary);
      width: 25px;
      text-align: right;
    }

    /* Feedback Sentiment */
    .feedback-card {
      padding: 16px;
    }

    .sentiment-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
    }

    .sentiment-row:last-child {
      margin-bottom: 0;
    }

    .sentiment-label {
      width: 36px;
      font-size: 12px;
      color: var(--color-text-secondary);
    }

    .sentiment-track {
      flex: 1;
      height: 6px;
      background-color: var(--color-background-tertiary);
      border-radius: 4px;
      overflow: hidden;
    }

    .sentiment-fill {
      height: 100%;
      border-radius: 4px;
    }

    .sentiment-pct {
      width: 28px;
      font-size: 12px;
      text-align: right;
      font-weight: 500;
    }

    /* Rasa Topics */
    .topics-card {
      padding: 16px;
    }

    .topics-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }

    .topic-chip {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
      background-color: var(--color-background-secondary);
      border: 0.5px solid var(--color-border-tertiary);
      border-radius: 8px;
      font-size: 12px;
    }

    .topic-pct {
      font-size: 10px;
      color: var(--color-text-secondary);
      margin-left: auto;
    }

    /* Quick Actions */
    .actions-card {
      padding: 16px;
    }

    .actions-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }

    .action-btn {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 10px;
      background-color: var(--color-background-secondary);
      border: 0.5px solid var(--color-border-tertiary);
      border-radius: 8px;
      font-size: 12px;
      color: var(--color-text-primary);
      cursor: pointer;
      transition: all 0.2s;
    }

    .action-btn i {
      font-size: 14px;
      color: var(--color-text-secondary);
    }

    .action-btn:hover {
      border-color: var(--gold);
      color: var(--gold);
    }
    .action-btn:hover i {
      color: var(--gold);
    }

    /* Section 3 - Bottom Strip */
    .bottom-strip {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }

    /* Top Queries Table */
    .table-card {
      padding: 16px;
    }

    .query-table {
      width: 100%;
      border-collapse: collapse;
    }

    .query-table th {
      text-align: left;
      font-size: 10px;
      text-transform: uppercase;
      color: var(--color-text-tertiary);
      padding-bottom: 8px;
      border-bottom: 0.5px solid var(--color-border-secondary);
      font-weight: 400;
    }

    .query-table td {
      padding: 8px 0;
      font-size: 13px;
      border-bottom: 0.5px solid var(--color-border-secondary);
      color: var(--color-text-secondary);
    }

    .query-table tr:last-child td {
      border-bottom: none;
      padding-bottom: 0;
    }

    .col-rank { width: 30px; color: var(--color-text-tertiary); }
    .col-count { width: 40px; text-align: right; font-weight: 500; }

    .query-item {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .query-text {
      color: var(--color-text-primary);
    }

    .query-tag {
      background-color: rgba(201, 151, 58, 0.1);
      color: var(--gold-dim);
      font-size: 9px;
      padding: 2px 4px;
      border-radius: 4px;
    }

    /* Content Library */
    .content-card {
      padding: 16px;
      display: flex;
      flex-direction: column;
    }

    .content-body {
      display: flex;
      align-items: center;
      gap: 20px;
      margin-top: 8px;
    }

    .donut-container {
      width: 80px;
      height: 80px;
      position: relative;
    }

    .donut-svg {
      transform: rotate(-90deg);
    }

    .donut-center {
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }

    .donut-legend {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .legend-item {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--color-text-secondary);
    }

    .legend-color {
      width: 8px;
      height: 8px;
      border-radius: 2px;
    }

    .content-footer {
      margin-top: auto;
      font-size: 10px;
      color: var(--color-text-tertiary);
    }

  ` }} />
      <div className="flex items-center justify-center min-h-screen bg-[var(--color-background-shell)]">
        

  <div className="shell">
    
    {/* Sidebar */}
    <aside className="sidebar">
      <div className="brand-block">
        <div className="brand-title">नाट्य संहिता</div>
        <div className="brand-subtitle-row">
          <div className="live-dot"></div>
          <div className="brand-subtitle">Admin Portal</div>
        </div>
      </div>

      <div className="nav-section">
        <div className="nav-section-title">Platform</div>
        <div className="nav-item active" >
          <div className="nav-item-left">
            <i className="ti ti-layout-dashboard"></i>
            <span>Overview</span>
          </div>
        </div>
        <div className="nav-item" >
          <div className="nav-item-left">
            <i className="ti ti-users"></i>
            <span>Users</span>
          </div>
          <span className="badge-pill">0</span>
        </div>
        <div className="nav-item" >
          <div className="nav-item-left">
            <i className="ti ti-books"></i>
            <span>Content</span>
          </div>
        </div>
        <div className="nav-item" >
          <div className="nav-item-left">
            <i className="ti ti-message-circle"></i>
            <span>Queries</span>
          </div>
          <span className="badge-pill">25</span>
        </div>
      </div>

      <div className="nav-section">
        <div className="nav-section-title">System</div>
        <div className="nav-item" >
          <div className="nav-item-left">
            <i className="ti ti-thumb-up"></i>
            <span>Feedback</span>
          </div>
          <span className="badge-pill">26</span>
        </div>
        <div className="nav-item" >
          <div className="nav-item-left">
            <i className="ti ti-settings"></i>
            <span>System</span>
          </div>
        </div>
        <div className="nav-item" >
          <div className="nav-item-left">
            <i className="ti ti-clipboard-list"></i>
            <span>Audit Log</span>
          </div>
        </div>
      </div>

      <div className="nav-section">
        <div className="nav-section-title">Export</div>
        <div className="nav-item" >
          <div className="nav-item-left">
            <i className="ti ti-file-export"></i>
            <span>Export CSV</span>
          </div>
        </div>
        <div className="nav-item" >
          <div className="nav-item-left">
            <i className="ti ti-database"></i>
            <span>Clear Cache</span>
          </div>
        </div>
      </div>

      <div className="sidebar-footer">
        <div className="flex items-center gap-2">
          <div className="user-avatar">BM</div>
          <div className="flex-col">
            <div className="text-sm fw-500">Bharata M.</div>
            <div className="text-xs text-tertiary">admin@natya.in</div>
          </div>
        </div>
        <i className="ti ti-logout logout-btn"></i>
      </div>
    </aside>

    {/* Main Content */}
    <main className="main-wrapper">
      
      {/* Topbar */}
      <header className="topbar">
        <div className="topbar-left">
          <div className="topbar-title">Dashboard</div>
          <div className="topbar-date" id="current-date">May 19, 2026</div>
        </div>
        <div className="topbar-right">
          <div className="live-badge">
            <div className="live-dot"></div>
            Live
          </div>
          <div className="flex gap-1">
            <div className="icon-btn"><i className="ti ti-search"></i></div>
            <div className="icon-btn"><i className="ti ti-bell"></i></div>
            <div className="icon-btn"><i className="ti ti-refresh"></i></div>
          </div>
        </div>
      </header>

      {/* Scrollable Area */}
      <div className="content-area">
        
        {/* Section 1: KPI Strip */}
        <section className="kpi-strip">
          <div className="card kpi-card">
            <div className="kpi-accent" style={{'backgroundColor': 'var(--gold)'}}></div>
            <div className="kpi-label">Total shlokas</div>
            <div className="kpi-value">1,000</div>
            <div className="kpi-sub">Across 16 documents</div>
            <i className="ti ti-book kpi-icon"></i>
          </div>
          <div className="card kpi-card">
            <div className="kpi-accent" style={{'backgroundColor': 'var(--teal)'}}></div>
            <div className="kpi-label">Registered users</div>
            <div className="kpi-value">0</div>
            <div className="kpi-sub">Awaiting first signups</div>
            <i className="ti ti-users kpi-icon"></i>
          </div>
          <div className="card kpi-card">
            <div className="kpi-accent" style={{'backgroundColor': 'var(--crimson)'}}></div>
            <div className="kpi-label">Total queries</div>
            <div className="kpi-value">25</div>
            <div className="kpi-sub">
              <span className="delta-badge delta-up"><i className="ti ti-arrow-up" style={{'fontSize': '10px', 'marginRight': '2px'}}></i>7 today</span>
            </div>
            <i className="ti ti-message-circle kpi-icon"></i>
          </div>
          <div className="card kpi-card">
            <div className="kpi-accent" style={{'backgroundColor': '#6B51C9'}}></div>
            <div className="kpi-label">Satisfaction</div>
            <div className="kpi-value">77%</div>
            <div className="kpi-sub">
              <span className="delta-badge delta-up"><i className="ti ti-arrow-up" style={{'fontSize': '10px', 'marginRight': '2px'}}></i>26 reviews</span>
            </div>
            <i className="ti ti-thumb-up kpi-icon"></i>
          </div>
        </section>

        {/* Section 2: Two Col Body */}
        <section className="two-col-grid">
          
          <div className="col-left">
            {/* Query Volume Chart */}
            <div className="card chart-card">
              <div className="card-header">
                <div className="card-title">Query Volume</div>
                <div className="tab-switcher">
                  <button className="tab-btn active" onClick={() => setActiveTab('30d')}>30d</button>
                  <button className="tab-btn" onClick={() => setActiveTab('7d')}>7d</button>
                  <button className="tab-btn" onClick={() => setActiveTab('today')}>Today</button>
                </div>
              </div>
              <div className="chart-container">
                <canvas ref={canvasRef} id="volumeChart"></canvas>
              </div>
            </div>

            {/* Recent Activity */}
            <div className="card activity-card">
              <div className="card-header" style={{'marginBottom': '16px'}}>
                <div className="card-title">Recent Activity</div>
              </div>
              <div className="activity-list">
                <div className="activity-item">
                  <div className="activity-dot" style={{'backgroundColor': 'var(--gold)'}}></div>
                  <div className="activity-text">Tell me about Shringara Rasa</div>
                  <div className="activity-tag tag-gold">Query</div>
                  <div className="activity-time">50m</div>
                </div>
                <div className="activity-item">
                  <div className="activity-dot" style={{'backgroundColor': 'var(--gold)'}}></div>
                  <div className="activity-text">Describe the role of music in Lasya performances</div>
                  <div className="activity-tag tag-gold">Query</div>
                  <div className="activity-time">1h</div>
                </div>
                <div className="activity-item">
                  <div className="activity-dot" style={{'backgroundColor': 'var(--gold)'}}></div>
                  <div className="activity-text">How does Nātyadharmi enhance the expression of Rasa?</div>
                  <div className="activity-tag tag-gold">Query</div>
                  <div className="activity-time">1h</div>
                </div>
                <div className="activity-item">
                  <div className="activity-dot" style={{'backgroundColor': 'var(--teal)'}}></div>
                  <div className="activity-text">Positive feedback received</div>
                  <div className="activity-tag tag-teal">Feedback</div>
                  <div className="activity-time">3d</div>
                </div>
                <div className="activity-item">
                  <div className="activity-dot" style={{'backgroundColor': 'var(--teal)'}}></div>
                  <div className="activity-text">Positive feedback received</div>
                  <div className="activity-tag tag-teal">Feedback</div>
                  <div className="activity-time">5d</div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-right">
            {/* Feedback Sentiment */}
            <div className="card feedback-card">
              <div className="card-header">
                <div className="card-title">Feedback Sentiment</div>
              </div>
              <div className="sentiment-row">
                <div className="sentiment-label">Pos</div>
                <div className="sentiment-track"><div className="sentiment-fill" style={{'width': '77%', 'backgroundColor': 'var(--teal)'}}></div></div>
                <div className="sentiment-pct text-teal">77%</div>
              </div>
              <div className="sentiment-row">
                <div className="sentiment-label">Neu</div>
                <div className="sentiment-track"><div className="sentiment-fill" style={{'width': '15%', 'backgroundColor': 'var(--gold)'}}></div></div>
                <div className="sentiment-pct text-gold">15%</div>
              </div>
              <div className="sentiment-row">
                <div className="sentiment-label">Neg</div>
                <div className="sentiment-track"><div className="sentiment-fill" style={{'width': '8%', 'backgroundColor': 'var(--crimson)'}}></div></div>
                <div className="sentiment-pct text-crimson">8%</div>
              </div>
            </div>

            {/* Rasa Topics */}
            <div className="card topics-card">
              <div className="card-header">
                <div className="card-title">Rasa Topics Queried</div>
              </div>
              <div className="topics-grid">
                <div className="topic-chip">💛 <span>Shringara</span><span className="topic-pct">34%</span></div>
                <div className="topic-chip">⚡ <span>Vira</span><span className="topic-pct">18%</span></div>
                <div className="topic-chip">😂 <span>Hasya</span><span className="topic-pct">12%</span></div>
                <div className="topic-chip">😢 <span>Karuna</span><span className="topic-pct">11%</span></div>
                <div className="topic-chip">😱 <span>Bhayanaka</span><span className="topic-pct">9%</span></div>
                <div className="topic-chip">🌿 <span>Others</span><span className="topic-pct">16%</span></div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="card actions-card">
              <div className="card-header">
                <div className="card-title">Quick Actions</div>
              </div>
              <div className="actions-grid">
                <button className="action-btn"><i className="ti ti-trash"></i> Clear Cache</button>
                <button className="action-btn"><i className="ti ti-refresh"></i> Refresh</button>
                <button className="action-btn"><i className="ti ti-edit"></i> Add Content</button>
                <button className="action-btn"><i className="ti ti-download"></i> Export CSV</button>
              </div>
            </div>
          </div>
          
        </section>

        {/* Section 3: Bottom Strip */}
        <section className="bottom-strip">
          {/* Top Queries */}
          <div className="card table-card">
            <div className="card-header">
              <div className="card-title">Top Queries</div>
            </div>
            <table className="query-table">
              <thead>
                <tr>
                  <th className="col-rank">#</th>
                  <th>Topic</th>
                  <th className="col-count">Count</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="col-rank">1</td>
                  <td>
                    <div className="query-item">
                      <span className="query-text">Shringara Rasa</span>
                      <span className="query-tag">Navarasa</span>
                    </div>
                  </td>
                  <td className="col-count">8</td>
                </tr>
                <tr>
                  <td className="col-rank">2</td>
                  <td>
                    <div className="query-item">
                      <span className="query-text">Music in Lasya</span>
                      <span className="query-tag">Dance</span>
                    </div>
                  </td>
                  <td className="col-count">5</td>
                </tr>
                <tr>
                  <td className="col-rank">3</td>
                  <td>
                    <div className="query-item">
                      <span className="query-text">Nātyadharmi expression</span>
                      <span className="query-tag">Theory</span>
                    </div>
                  </td>
                  <td className="col-count">4</td>
                </tr>
                <tr>
                  <td className="col-rank">4</td>
                  <td>
                    <div className="query-item">
                      <span className="query-text">Charis & Mandala</span>
                      <span className="query-tag">Movement</span>
                    </div>
                  </td>
                  <td className="col-count">4</td>
                </tr>
                <tr>
                  <td className="col-rank">5</td>
                  <td>
                    <div className="query-item">
                      <span className="query-text">Role of stage in Natyam</span>
                      <span className="query-tag">Stage</span>
                    </div>
                  </td>
                  <td className="col-count">4</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Content Library */}
          <div className="card content-card">
            <div className="card-header">
              <div className="card-title">Content Library</div>
            </div>
            <div className="content-body">
              <div className="donut-container">
                {/* SVG Donut Chart */}
                <svg width="80" height="80" viewBox="0 0 36 36" className="donut-svg">
                  {/* Gray arc (remainder, 2 docs) */}
                  <path stroke="var(--color-border-tertiary)" strokeWidth="4" fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  
                  {/* Teal arc (4 docs, ~25%) */}
                  <path stroke="var(--teal)" strokeWidth="4" strokeDasharray="25, 100" fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  
                  {/* Gold arc (10 docs, ~62.5%) - offset by 25 */}
                  <path stroke="var(--gold)" strokeWidth="4" strokeDasharray="62.5, 100" strokeDashoffset="-25" fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <div className="donut-center">
                  <span className="fw-500" style={{'fontSize': '13px'}}>16</span>
                  <span className="text-tertiary" style={{'fontSize': '9px'}}>docs</span>
                </div>
              </div>
              <div className="donut-legend">
                <div className="legend-item">
                  <div className="legend-color" style={{'backgroundColor': 'var(--gold)'}}></div>
                  <span>10 Natyashastra</span>
                </div>
                <div className="legend-item">
                  <div className="legend-color" style={{'backgroundColor': 'var(--teal)'}}></div>
                  <span>4 Commentary</span>
                </div>
                <div className="legend-item">
                  <div className="legend-color" style={{'backgroundColor': 'var(--color-border-tertiary)'}}></div>
                  <span>2 Other</span>
                </div>
              </div>
            </div>
            <div className="content-footer">
              1,000 shlokas indexed
            </div>
          </div>
        </section>

      </div>
    </main>
  </div>

  
      </div>
    </>
  );
}
