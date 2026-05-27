"use client";
import React, { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useAdmin } from "@/hooks/useAdmin";
import { adminFetch } from "@/lib/api";
import Link from "next/link";

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("30d");
  const chartRef = useRef<any>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { token } = useAdmin();
  const [chartLoaded, setChartLoaded] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).Chart) {
      setChartLoaded(true);
    }
  }, []);

  // Live stats
  const [stats, setStats] = useState({
    shlokas: 0,
    users: 0,
    queries: 0,
    satisfaction: 0,
    feedback_count: 0,
    documents: 0,
    active_today: 0,
    queries_today: 0,
    positive_feedback: 0,
    negative_feedback: 0
  });
  const [recentQueries, setRecentQueries] = useState<any[]>([]);
  const [popularQueries, setPopularQueries] = useState<any[]>([]);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    setStatsLoading(true);
    Promise.all([
      adminFetch("/dashboard", token).catch(() => null),
      adminFetch("/queries/popular", token).catch(() => null),
    ]).then(([dash, pop]) => {
      if (dash) {
        setDashboardData(dash);
        setStats({
          shlokas: dash.stats.shlokas || 0,
          users: dash.stats.users || 0,
          queries: dash.stats.total_queries || 0,
          satisfaction: dash.stats.approval_rate || 0,
          feedback_count: dash.stats.total_feedback || 0,
          documents: dash.stats.documents || 0,
          active_today: dash.stats.active_today || 0,
          queries_today: dash.stats.queries_today || 0,
          positive_feedback: dash.stats.positive_feedback || 0,
          negative_feedback: dash.stats.negative_feedback || 0
        });
        if (dash.recent_activity?.queries) {
          setRecentQueries(dash.recent_activity.queries);
        }
      }
      if (pop?.popular) {
        setPopularQueries(pop.popular);
      }
    }).catch(err => {
      console.error("Error loading dashboard data:", err);
    }).finally(() => setStatsLoading(false));
  }, [token]);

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

    let labels: string[] = [];
    let data: number[] = [];

    if (dashboardData?.query_trend?.length > 0) {
      const trend = dashboardData.query_trend;
      if (activeTab === '7d') {
        const sliced = trend.slice(-7);
        labels = sliced.map((t: any) => {
          const d = new Date(t.date);
          return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        });
        data = sliced.map((t: any) => t.count);
      } else if (activeTab === 'today') {
        labels = ['Today'];
        data = [stats.queries_today || 0];
      } else {
        labels = trend.map((t: any) => {
          const d = new Date(t.date);
          return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        });
        data = trend.map((t: any) => t.count);
      }
    } else {
      labels = chartData[activeTab].labels;
      data = chartData[activeTab].data;
    }

    const gradient = ctx.createLinearGradient(0, 0, 0, 140);
    gradient.addColorStop(0, 'rgba(184, 134, 11, 0.35)');
    gradient.addColorStop(1, 'rgba(184, 134, 11, 0)');

    if (chartRef.current) chartRef.current.destroy();

    chartRef.current = new (window as any).Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [{
          data: data,
          borderColor: '#B8860B',
          borderWidth: 2,
          backgroundColor: gradient,
          fill: true,
          tension: 0.4,
          pointRadius: activeTab === 'today' ? 4 : 0,
          pointHoverRadius: 4,
          pointHoverBackgroundColor: '#B8860B'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: {
          backgroundColor: '#1A1A1A', titleColor: '#FBF3E4', bodyColor: '#FBF3E4',
          borderColor: 'rgba(184,134,11,0.3)', borderWidth: 1, displayColors: false, padding: 8,
          callbacks: { label: (c: any) => c.parsed.y + ' queries' }
        }},
        scales: { x: { display: false }, y: { display: false, min: 0 } },
        interaction: { mode: 'index', intersect: false }
      }
    });
  }, [activeTab, dashboardData, stats.queries_today, chartLoaded]);

  const today = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  return (
    <>
      <Script 
        src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.0/chart.umd.min.js" 
        strategy="afterInteractive" 
        onLoad={() => setChartLoaded(true)} 
      />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.44.0/tabler-icons.min.css" />

      <style dangerouslySetInnerHTML={{ __html: `
        .dash-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; }
        .dash-title { font-size: 26px; font-weight: 500; color: var(--admin-text); font-family: var(--font-display), serif; }
        .dash-date { font-size: 15px; color: var(--admin-text-dim); margin-top: 2px; }
        .dash-live { display: flex; align-items: center; gap: 6px; background: rgba(16,185,129,0.1); color: #10b981; padding: 5px 12px; border-radius: 20px; font-size: 14px; font-weight: 500; border: 1px solid rgba(16,185,129,0.2); }
        .dash-live-dot { width: 6px; height: 6px; background: #10b981; border-radius: 50%; animation: dpulse 2s infinite ease-in-out; }
        @keyframes dpulse { 0%,100% { opacity: 0.7; transform: scale(0.9); } 50% { opacity: 1; transform: scale(1.2); } }

        .kpi-strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 20px; }
        .kpi-card { position: relative; overflow: hidden; padding: 20px; border-radius: 12px; background: var(--admin-surface); border: 1px solid var(--admin-border); transition: all 0.3s; }
        .kpi-card:hover { border-color: var(--admin-border-hover); transform: translateY(-2px); box-shadow: 0 8px 30px -8px rgba(184,134,11,0.12); }
        .kpi-accent { position: absolute; top: 0; left: 0; right: 0; height: 2px; }
        .kpi-label { text-transform: uppercase; font-size: 12px; color: var(--admin-text-dim); letter-spacing: 0.08em; margin-bottom: 6px; }
        .kpi-value { font-size: 34px; font-weight: 500; color: var(--admin-text); }
        .kpi-sub { font-size: 13px; color: var(--admin-text-dim); margin-top: 4px; }
        .kpi-icon { position: absolute; bottom: -8px; right: -8px; font-size: 64px; opacity: 0.04; color: var(--admin-text); }

        .two-col { display: grid; grid-template-columns: 1fr 300px; gap: 16px; margin-bottom: 20px; }
        .col-left { display: flex; flex-direction: column; gap: 16px; }
        .col-right { display: flex; flex-direction: column; gap: 16px; }

        .dcard { background: var(--admin-surface); border: 1px solid var(--admin-border); border-radius: 12px; padding: 18px; transition: border-color 0.2s; }
        .dcard:hover { border-color: var(--admin-border-hover); }
        .dcard-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
        .dcard-title { font-size: 17px; font-weight: 500; color: var(--admin-text); }

        .tab-sw { display: flex; background: var(--admin-surface-2); border-radius: 8px; padding: 2px; }
        .tab-btn { border: none; background: transparent; padding: 5px 12px; font-size: 13px; color: var(--admin-text-dim); border-radius: 6px; cursor: pointer; border: 1px solid transparent; transition: all 0.2s; }
        .tab-btn.active { background: var(--admin-surface); color: var(--admin-text); border-color: var(--admin-border); }

        .chart-wrap { height: 140px; width: 100%; position: relative; }

        .activity-list { display: flex; flex-direction: column; gap: 10px; }
        .activity-item { display: flex; align-items: center; gap: 10px; font-size: 15px; }
        .activity-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
        .activity-text { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--admin-text-dim); }
        .activity-tag { padding: 2px 7px; border-radius: 6px; font-size: 11px; font-weight: 500; }
        .tag-gold { background: rgba(184,134,11,0.12); color: #B8860B; }
        .tag-teal { background: rgba(16,185,129,0.12); color: #10b981; }
        .activity-time { font-size: 12px; color: var(--admin-text-dim); width: 32px; text-align: right; flex-shrink: 0; }

        .sentiment-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
        .sentiment-row:last-child { margin-bottom: 0; }
        .sentiment-label { width: 38px; font-size: 14px; color: var(--admin-text-dim); }
        .sentiment-track { flex: 1; height: 6px; background: var(--admin-surface-2); border-radius: 4px; overflow: hidden; }
        .sentiment-fill { height: 100%; border-radius: 4px; }
        .sentiment-pct { width: 38px; font-size: 14px; text-align: right; font-weight: 500; }

        .topics-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .topic-chip { display: flex; align-items: center; gap: 6px; padding: 7px 10px; background: var(--admin-surface-2); border: 1px solid var(--admin-border); border-radius: 8px; font-size: 14px; color: var(--admin-text-dim); }
        .topic-pct { font-size: 11px; color: var(--admin-text-dim); margin-left: auto; }

        .actions-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .action-btn { display: flex; align-items: center; gap: 6px; padding: 9px 12px; background: var(--admin-surface-2); border: 1px solid var(--admin-border); border-radius: 8px; font-size: 14px; color: var(--admin-text); cursor: pointer; transition: all 0.2s; text-decoration: none; }
        .action-btn i { font-size: 16px; color: var(--admin-text-dim); }
        .action-btn:hover { border-color: var(--admin-gold); color: var(--admin-gold); }
        .action-btn:hover i { color: var(--admin-gold); }

        .bottom-strip { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .query-table { width: 100%; border-collapse: collapse; }
        .query-table th { text-align: left; font-size: 12px; text-transform: uppercase; color: var(--admin-text-dim); padding-bottom: 10px; border-bottom: 1px solid var(--admin-border); font-weight: 400; letter-spacing: 0.06em; }
        .query-table td { padding: 9px 0; font-size: 15px; border-bottom: 1px solid var(--admin-border); color: var(--admin-text-dim); }
        .query-table tr:last-child td { border-bottom: none; }
        .col-rank { width: 30px; color: var(--admin-text-dim); }
        .col-count { width: 40px; text-align: right; font-weight: 500; }
        .query-text { color: var(--admin-text); }
        .query-tag { background: rgba(184,134,11,0.1); color: #8A6525; font-size: 10px; padding: 2px 5px; border-radius: 4px; margin-left: 6px; }

        .donut-container { width: 80px; height: 80px; position: relative; }
        .donut-svg { transform: rotate(-90deg); }
        .donut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
        .donut-legend { display: flex; flex-direction: column; gap: 6px; }
        .legend-item { display: flex; align-items: center; gap: 6px; font-size: 14px; color: var(--admin-text-dim); }
        .legend-color { width: 8px; height: 8px; border-radius: 2px; }
        .content-footer { margin-top: auto; font-size: 12px; color: var(--admin-text-dim); padding-top: 12px; }

        @media (max-width: 900px) {
          .kpi-strip { grid-template-columns: repeat(2, 1fr); }
          .two-col { grid-template-columns: 1fr; }
          .bottom-strip { grid-template-columns: 1fr; }
        }
      ` }} />

      {/* Header */}
      <div className="dash-header">
        <div>
          <div className="dash-title">Dashboard</div>
          <div className="dash-date">{today}</div>
        </div>
        <div className="dash-live">
          <span className="dash-live-dot" />
          Live
        </div>
      </div>

      {/* KPI Strip */}
      <section className="kpi-strip">
        <div className="kpi-card">
          <div className="kpi-accent" style={{backgroundColor: 'var(--admin-gold)'}} />
          <div className="kpi-label">Total shlokas</div>
          <div className="kpi-value">{statsLoading ? "—" : stats.shlokas.toLocaleString()}</div>
          <div className="kpi-sub">Across {stats.documents || 16} documents</div>
          <i className="ti ti-book kpi-icon" />
        </div>
        <div className="kpi-card">
          <div className="kpi-accent" style={{backgroundColor: 'var(--admin-green)'}} />
          <div className="kpi-label">Registered users</div>
          <div className="kpi-value">{statsLoading ? "—" : stats.users}</div>
          <div className="kpi-sub">{stats.users === 0 ? "Awaiting first signups" : "Active accounts"}</div>
          <i className="ti ti-users kpi-icon" />
        </div>
        <div className="kpi-card">
          <div className="kpi-accent" style={{backgroundColor: 'var(--admin-red)'}} />
          <div className="kpi-label">Total queries</div>
          <div className="kpi-value">{statsLoading ? "—" : stats.queries}</div>
          <div className="kpi-sub">All time</div>
          <i className="ti ti-message-circle kpi-icon" />
        </div>
        <div className="kpi-card">
          <div className="kpi-accent" style={{backgroundColor: '#6B51C9'}} />
          <div className="kpi-label">Satisfaction</div>
          <div className="kpi-value">{statsLoading ? "—" : `${stats.satisfaction}%`}</div>
          <div className="kpi-sub">{stats.feedback_count} reviews</div>
          <i className="ti ti-thumb-up kpi-icon" />
        </div>
      </section>

      {/* Two Column Body */}
      <section className="two-col">
        <div className="col-left">
          {/* Query Volume Chart */}
          <div className="dcard">
            <div className="dcard-header">
              <div className="dcard-title">Query volume</div>
              <div className="tab-sw">
                {['30d', '7d', 'today'].map(t => (
                  <button key={t} className={`tab-btn ${activeTab === t ? 'active' : ''}`} onClick={() => setActiveTab(t)}>{t === 'today' ? 'Today' : t}</button>
                ))}
              </div>
            </div>
            <div className="chart-wrap">
              <canvas ref={canvasRef} id="volumeChart" />
            </div>
          </div>

          {/* Recent Activity */}
          <div className="dcard">
            <div className="dcard-header">
              <div className="dcard-title">Recent activity</div>
              <Link href="/queries" className="action-btn" style={{padding: '4px 10px', fontSize: '13px'}}>View all</Link>
            </div>
            <div className="activity-list">
              {recentQueries.length > 0 ? recentQueries.map((q: any, i: number) => (
                <div className="activity-item" key={q.id || i}>
                  <div className="activity-dot" style={{backgroundColor: 'var(--admin-gold)'}} />
                  <div className="activity-text">{q.query_text}</div>
                  <div className="activity-tag tag-gold">Query</div>
                  <div className="activity-time">{q.created_at ? new Date(q.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}</div>
                </div>
              )) : (
                <>
                  <div className="activity-item">
                    <div className="activity-dot" style={{backgroundColor: 'var(--admin-gold)'}} />
                    <div className="activity-text">Tell me about Shringara Rasa</div>
                    <div className="activity-tag tag-gold">Query</div>
                    <div className="activity-time">50m</div>
                  </div>
                  <div className="activity-item">
                    <div className="activity-dot" style={{backgroundColor: 'var(--admin-gold)'}} />
                    <div className="activity-text">Describe the role of music in Lasya performances</div>
                    <div className="activity-tag tag-gold">Query</div>
                    <div className="activity-time">1h</div>
                  </div>
                  <div className="activity-item">
                    <div className="activity-dot" style={{backgroundColor: 'var(--admin-gold)'}} />
                    <div className="activity-text">How does Nātyadharmi enhance the expression of Rasa?</div>
                    <div className="activity-tag tag-gold">Query</div>
                    <div className="activity-time">1h</div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="col-right">
          {/* Feedback Sentiment */}
          <div className="dcard">
            <div className="dcard-header"><div className="dcard-title">Feedback sentiment</div></div>
            <div className="sentiment-row">
              <div className="sentiment-label">Pos</div>
              <div className="sentiment-track">
                <div className="sentiment-fill" style={{
                  width: `${stats.feedback_count > 0 ? Math.round(((stats.positive_feedback || 0) / stats.feedback_count) * 100) : 0}%`,
                  backgroundColor: 'var(--admin-green)'
                }} />
              </div>
              <div className="sentiment-pct" style={{color: 'var(--admin-green)'}}>
                {stats.feedback_count > 0 ? Math.round(((stats.positive_feedback || 0) / stats.feedback_count) * 100) : 0}%
              </div>
            </div>
            <div className="sentiment-row">
              <div className="sentiment-label">Neu</div>
              <div className="sentiment-track"><div className="sentiment-fill" style={{width: '0%', backgroundColor: 'var(--admin-gold)'}} /></div>
              <div className="sentiment-pct" style={{color: 'var(--admin-gold)'}}>0%</div>
            </div>
            <div className="sentiment-row">
              <div className="sentiment-label">Neg</div>
              <div className="sentiment-track">
                <div className="sentiment-fill" style={{
                  width: `${stats.feedback_count > 0 ? Math.round(((stats.negative_feedback || 0) / stats.feedback_count) * 100) : 0}%`,
                  backgroundColor: 'var(--admin-red)'
                }} />
              </div>
              <div className="sentiment-pct" style={{color: 'var(--admin-red)'}}>
                {stats.feedback_count > 0 ? Math.round(((stats.negative_feedback || 0) / stats.feedback_count) * 100) : 0}%
              </div>
            </div>
          </div>

          {/* Rasa Topics */}
          <div className="dcard">
            <div className="dcard-header"><div className="dcard-title">Rasa topics queried</div></div>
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
          <div className="dcard">
            <div className="dcard-header"><div className="dcard-title">Quick actions</div></div>
            <div className="actions-grid">
              <Link href="/system" className="action-btn"><i className="ti ti-trash" /> Clear Cache</Link>
              <Link href="/system" className="action-btn"><i className="ti ti-refresh" /> Refresh</Link>
              <Link href="/content" className="action-btn"><i className="ti ti-edit" /> Add Content</Link>
              <Link href="/feedback" className="action-btn"><i className="ti ti-download" /> Export CSV</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Strip */}
      <section className="bottom-strip">
        <div className="dcard">
          <div className="dcard-header"><div className="dcard-title">Top queries</div></div>
          <table className="query-table">
            <thead><tr><th className="col-rank">#</th><th>Topic</th><th className="col-count">Count</th></tr></thead>
            <tbody>
              {popularQueries.length > 0 ? popularQueries.slice(0, 5).map((q: any, i: number) => (
                <tr key={i}>
                  <td className="col-rank">{i + 1}</td>
                  <td>
                    <span className="query-text">{q.query_text}</span>
                    <span className="query-tag">Search</span>
                  </td>
                  <td className="col-count">{q.count}</td>
                </tr>
              )) : [
                { rank: 1, text: "Shringara Rasa", tag: "Navarasa", count: 8 },
                { rank: 2, text: "Music in Lasya", tag: "Dance", count: 5 },
                { rank: 3, text: "Nātyadharmi expression", tag: "Theory", count: 4 },
                { rank: 4, text: "Charis & Mandala", tag: "Movement", count: 4 },
                { rank: 5, text: "Role of stage in Natyam", tag: "Stage", count: 4 },
              ].map(q => (
                <tr key={q.rank}>
                  <td className="col-rank">{q.rank}</td>
                  <td><span className="query-text">{q.text}</span><span className="query-tag">{q.tag}</span></td>
                  <td className="col-count">{q.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="dcard" style={{display: 'flex', flexDirection: 'column'}}>
          <div className="dcard-header"><div className="dcard-title">Content library</div></div>
          <div style={{display: 'flex', alignItems: 'center', gap: '20px', marginTop: '8px'}}>
            <div className="donut-container">
              <svg width="80" height="80" viewBox="0 0 36 36" className="donut-svg">
                <path stroke="var(--admin-border)" strokeWidth="4" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                <path stroke="var(--admin-green)" strokeWidth="4" strokeDasharray="25, 100" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                <path stroke="var(--admin-gold)" strokeWidth="4" strokeDasharray="62.5, 100" strokeDashoffset="-25" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
              </svg>
              <div className="donut-center">
                <span style={{fontSize: '15px', fontWeight: 500, color: 'var(--admin-text)'}}>{statsLoading ? "—" : stats.documents}</span>
                <span style={{fontSize: '11px', color: 'var(--admin-text-dim)'}}>docs</span>
              </div>
            </div>
            <div className="donut-legend">
              <div className="legend-item"><div className="legend-color" style={{backgroundColor: 'var(--admin-gold)'}} /><span>10 Natyashastra</span></div>
              <div className="legend-item"><div className="legend-color" style={{backgroundColor: 'var(--admin-green)'}} /><span>4 Commentary</span></div>
              <div className="legend-item"><div className="legend-color" style={{backgroundColor: 'var(--admin-border)'}} /><span>2 Other</span></div>
            </div>
          </div>
          <div className="content-footer">{stats.shlokas ? stats.shlokas.toLocaleString() : '1,000'} shlokas indexed</div>
        </div>
      </section>
    </>
  );
}
