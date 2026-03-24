import { useState, useEffect } from 'react';
import { getAnalytics } from '../utils/analytics';

export default function AdminDashboard({ onBack }: { onBack: () => void }) {
  const [data, setData] = useState(getAnalytics());
  const [period, setPeriod] = useState<number>(0); // 0 means all time
  const [selectedBanner, setSelectedBanner] = useState<string | null>(null); // Detail view flag

  useEffect(() => {
    const refreshData = () => setData(getAnalytics());
    // 別タブから操作された時や、2秒ごとに最新化する
    window.addEventListener('storage', refreshData);
    window.addEventListener('focus', refreshData);
    const interval = setInterval(refreshData, 2000);
    return () => {
      window.removeEventListener('storage', refreshData);
      window.removeEventListener('focus', refreshData);
      clearInterval(interval);
    };
  }, []);

  const now = Date.now();
  const threshold = period === 0 ? 0 : now - period * 24 * 60 * 60 * 1000;

  const filteredEvents = data.events.filter(e => e.timestamp >= threshold);

  let pageView = 0;
  let imageUpload = 0;
  let nameInput = 0;
  let fontOpened = 0;
  let generateClick = 0;
  let previewReached = 0;
  let urlGenerate = 0;
  let copyClick = 0;
  const fontUsage: Record<string, number> = {};
  const colorUsage: Record<string, number> = {};
  const positionUsage: Record<string, number> = {};

  const sourceUsage: Record<string, number> = {};
  const dailyStats: Record<string, { displayStr: string, timestamp: number, pageView: number, start: number, complete: number }> = {};

  let totalNamesCount = 0;
  let validNameEventCount = 0;

  let newUsers = 0;
  let returningUsers = 0;
  let returningUploads = 0;
  let returningCompletions = 0;

  let countUnder10 = 0;
  let count10to29 = 0;
  let count30to49 = 0;
  let count50to69 = 0;
  let count70to89 = 0;
  let count90to109 = 0;
  let count110to149 = 0;
  let count150Plus = 0;

  let errorUpload = 0;
  let errorGenerate = 0;
  let errorInput = 0;
  let errorCopy = 0;

  // Banner specific stats
  const bannerIds = ['A', 'B', 'C', 'D', 'E'];
  const bannerStats: Record<string, { 
    impressions: number, 
    starts: number, 
    completions: number, 
    copies: number 
  }> = {};
  bannerIds.forEach(id => bannerStats[id] = { impressions: 0, starts: 0, completions: 0, copies: 0 });

  filteredEvents.forEach(e => {
    const fullDateStr = new Date(e.timestamp).toLocaleDateString('ja-JP');
    if (!dailyStats[fullDateStr]) {
      dailyStats[fullDateStr] = {
        displayStr: new Date(e.timestamp).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' }),
        timestamp: new Date(e.timestamp).setHours(0, 0, 0, 0),
        pageView: 0, start: 0, complete: 0
      };
    }

    if (e.type === 'pageView') {
      pageView++;
      dailyStats[fullDateStr].pageView++;
      if (e.source) sourceUsage[e.source] = (sourceUsage[e.source] || 0) + 1;

      if (e.isNewUser) newUsers++;
      else returningUsers++;
    }
    if (e.type === 'imageUpload') {
      imageUpload++;
      dailyStats[fullDateStr].start++;
      if (e.isNewUser === false) returningUploads++;
    }
    if (e.type === 'nameInput') nameInput++;
    if (e.type === 'fontOpened') fontOpened++;
    if (e.type === 'generateClick') {
      generateClick++;
    }
    if (e.type === 'previewReached') {
      previewReached++;
      if (e.count !== undefined) {
        totalNamesCount += e.count;
        validNameEventCount++;
        if (e.count < 10) countUnder10++;
        else if (e.count < 30) count10to29++;
        else if (e.count < 50) count30to49++;
        else if (e.count < 70) count50to69++;
        else if (e.count < 90) count70to89++;
        else if (e.count < 110) count90to109++;
        else if (e.count < 150) count110to149++;
        else count150Plus++;
      }
      if (e.font) fontUsage[e.font] = (fontUsage[e.font] || 0) + 1;
      if (e.color) colorUsage[e.color] = (colorUsage[e.color] || 0) + 1;
      if (e.position) positionUsage[e.position] = (positionUsage[e.position] || 0) + 1;
    }
    if (e.type === 'urlGenerate') urlGenerate++;
    if (e.type === 'copyClick') {
      copyClick++;
      if (e.isNewUser === false) returningCompletions++;

      const copyDateStr = new Date(e.timestamp).toLocaleDateString('ja-JP');
      if (!dailyStats[copyDateStr]) {
        dailyStats[copyDateStr] = {
          displayStr: new Date(e.timestamp).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' }),
          timestamp: new Date(e.timestamp).setHours(0, 0, 0, 0),
          pageView: 0, start: 0, complete: 0
        };
      }
      dailyStats[copyDateStr].complete++;
    }

    if (e.type === 'errorUpload') errorUpload++;
    if (e.type === 'errorGenerate') errorGenerate++;
    if (e.type === 'errorInput') errorInput++;
    if (e.type === 'errorCopy') errorCopy++;

    // バナー別の集計
    if (e.bannerId && bannerStats[e.bannerId]) {
      if (e.type === 'pageView') bannerStats[e.bannerId].impressions++;
      if (e.type === 'imageUpload') bannerStats[e.bannerId].starts++;
      if (e.type === 'urlGenerate') bannerStats[e.bannerId].completions++;
      if (e.type === 'copyClick') bannerStats[e.bannerId].copies++;
    }
  });

  // Calculate Time Averages
  const sessionGroups: Record<string, typeof filteredEvents> = {};
  filteredEvents.forEach(e => {
    if (!e.sessionId) return;
    if (!sessionGroups[e.sessionId]) sessionGroups[e.sessionId] = [];
    sessionGroups[e.sessionId].push(e);
  });

  let totalTimeToGenerate = 0;
  let generateTimeCount = 0;
  let totalTimeToCopy = 0;
  let copyTimeCount = 0;

  Object.values(sessionGroups).forEach(events => {
    // "作成開始" を画像アップロードとする（もし画像アップ記録がない場合はページ表示時刻を基準にする）
    const startEvent = events.find(e => e.type === 'imageUpload') || events.find(e => e.type === 'pageView');
    const generateEvent = events.find(e => e.type === 'previewReached');
    const copyEvent = events.find(e => e.type === 'copyClick');

    if (startEvent) {
      if (generateEvent && generateEvent.timestamp >= startEvent.timestamp) {
        totalTimeToGenerate += (generateEvent.timestamp - startEvent.timestamp);
        generateTimeCount++;
      }
      if (copyEvent && copyEvent.timestamp >= startEvent.timestamp) {
        totalTimeToCopy += (copyEvent.timestamp - startEvent.timestamp);
        copyTimeCount++;
      }
    }
  });

  const avgGenerateTimeMs = generateTimeCount > 0 ? totalTimeToGenerate / generateTimeCount : -1;
  const avgCopyTimeMs = copyTimeCount > 0 ? totalTimeToCopy / copyTimeCount : -1;

  const avgNamesCount = validNameEventCount > 0 ? (totalNamesCount / validNameEventCount).toFixed(1) : '0';

  const formatTime = (ms: number) => {
    if (ms < 0) return '--分--秒';
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}分${seconds}秒`;
  };

  return (
    <div className="container" style={{ maxWidth: '800px', margin: '2rem auto' }}>
      <div className="card" style={{ padding: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <h1 style={{ fontSize: '1.5rem', color: '#1f2937', margin: 0 }}>📊 分析ダッシュボード</h1>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => {
                if (window.confirm('すべての記録をリセットします。よろしいですか？')) {
                  localStorage.clear();
                  sessionStorage.clear();
                  window.location.reload();
                }
              }}
              style={{
                background: '#ef4444', color: 'white', border: 'none', padding: '0.5rem 1rem',
                borderRadius: '8px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 'bold'
              }}>
              🗑️ 全リセット
            </button>
            <select
              value={period}
              onChange={(e) => setPeriod(Number(e.target.value))}
              style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '1rem', cursor: 'pointer', outline: 'none' }}
            >
              <option value={0}>全期間</option>
              <option value={3}>直近 3日間</option>
              <option value={7}>直近 1週間</option>
              <option value={30}>直近 1ヶ月</option>
            </select>
          </div>
        </div>

        {/* ナビゲーションタブ */}
        <div style={{ display: 'flex', borderBottom: '1px solid #e5e7eb', marginBottom: '2rem' }}>
          <button 
            onClick={() => setSelectedBanner(null)}
            style={{ 
              padding: '0.75rem 1.5rem', border: 'none', background: 'none', 
              borderBottom: selectedBanner === null ? '3px solid #5a9df8' : 'none',
              color: selectedBanner === null ? '#1f2937' : '#6b7280',
              fontWeight: 'bold', cursor: 'pointer'
            }}
          >
            📊 全体・ボトルネック
          </button>
          <div style={{ padding: '0.75rem 1rem', color: '#cbd5e1' }}>|</div>
          <span style={{ padding: '0.75rem 0', fontWeight: 'bold', color: '#1f2937' }}>
            🚩 バナー別分析 {selectedBanner && `(バナー${selectedBanner})`}
          </span>
        </div>

        {selectedBanner ? (
          /* バナー詳細画面 */
          <div>
            <button 
              onClick={() => setSelectedBanner(null)}
              style={{ background: '#f3f4f6', border: '1px solid #d1d5db', padding: '0.4rem 0.8rem', borderRadius: '6px', cursor: 'pointer', marginBottom: '1.5rem', fontSize: '0.85rem' }}
            >
              ← 一覧に戻る
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', marginBottom: '2.5rem', flexWrap: 'wrap' }}>
              <div style={{ width: '100px', height: '100px', background: '#f3f4f6', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', fontWeight: 'bold', color: '#9ca3af', overflow: 'hidden' }}>
                {selectedBanner === 'A' ? (
                  <img src="/banners/bannerA.png" alt="Banner A" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  selectedBanner
                )}
              </div>
              <div>
                <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '1.4rem' }}>バナー{selectedBanner} の詳細分析</h2>
                <p style={{ margin: 0, color: '#6b7280', fontSize: '0.9rem' }}>流入ユーザーのコンバージョンファネルです。</p>
              </div>
            </div>

            <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '16px', padding: '1.5rem', marginBottom: '2rem' }}>
              {[
                { label: '1. 流入(アクセス)', count: (bannerStats[selectedBanner] || {impressions:0}).impressions, color: '#94a3b8' },
                { label: '2. 作成開始', count: (bannerStats[selectedBanner] || {starts:0}).starts, color: '#38bdf8' },
                { label: '3. 画像生成完了', count: (bannerStats[selectedBanner] || {completions:0}).completions, color: '#10b981' },
                { label: '4. URLコピー完了', count: (bannerStats[selectedBanner] || {copies:0}).copies, color: '#f87171' }
              ].map((step, i, arr) => {
                const totalRate = arr[0].count > 0 ? ((step.count / arr[0].count) * 100).toFixed(1) : '0.0';
                return (
                  <div key={i} style={{ marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', fontSize: '0.9rem' }}>
                      <span style={{ fontWeight: 'bold' }}>{step.label}</span>
                      <span style={{ fontWeight: 'bold' }}>{step.count}人 <span style={{fontSize: '0.8rem', color: '#6b7280'}}>(率 {totalRate}%)</span></span>
                    </div>
                    <div style={{ height: '24px', background: '#f3f4f6', borderRadius: '12px', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${totalRate}%`, background: step.color, transition: 'width 0.5s' }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* メインダッシュボード */
          <>
            <h2 style={{ fontSize: '1.3rem', color: '#1f2937', marginBottom: '1rem', borderBottom: '2px solid #e5e7eb', paddingBottom: '0.5rem' }}>🚩 バナー別集計</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '1rem', marginBottom: '2.5rem' }}>
              {bannerIds.map(id => {
                const s = bannerStats[id];
                const cvr = s.impressions > 0 ? ((s.copies / s.impressions) * 100).toFixed(1) : '0.0';
                return (
                  <div key={id} onClick={() => setSelectedBanner(id)} 
                    style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1rem', textAlign: 'center', cursor: 'pointer', transition: 'transform 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-3px)'}
                    onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                  >
                    {id === 'A' ? (
                      <div style={{ width: '100%', height: '60px', overflow: 'hidden', borderRadius: '8px', marginBottom: '0.5rem', background: '#f3f4f6' }}>
                        <img src="/banners/bannerA.png" alt="Banner A" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                    ) : (
                      <div style={{ width: '32px', height: '32px', background: '#f3f4f6', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.5rem auto', fontWeight: 'bold', fontSize: '0.9rem' }}>{id}</div>
                    )}
                    <div style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#10b981' }}>{cvr}%</div>
                    <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>コピー / 表示</div>
                  </div>
                );
              })}
            </div>

            {/* バナー詳細（一覧テーブル） */}
            <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1rem', marginBottom: '2.5rem', overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center', fontSize: '0.8rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                    <th style={{ padding: '0.5rem', color: '#64748b' }}>バナー</th>
                    <th style={{ padding: '0.5rem', color: '#64748b' }}>表示(流入)</th>
                    <th style={{ padding: '0.5rem', color: '#64748b' }}>開始</th>
                    <th style={{ padding: '0.5rem', color: '#64748b' }}>完了</th>
                    <th style={{ padding: '0.5rem', color: '#64748b' }}>コピー</th>
                    <th style={{ padding: '0.5rem', color: '#64748b' }}>最終CVR</th>
                  </tr>
                </thead>
                <tbody>
                  {bannerIds.map(id => {
                    const s = bannerStats[id];
                    return (
                      <tr key={id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '0.5rem', fontWeight: 'bold' }}>バナー{id}</td>
                        <td style={{ padding: '0.5rem' }}>{s.impressions}</td>
                        <td style={{ padding: '0.5rem' }}>{s.starts}</td>
                        <td style={{ padding: '0.5rem' }}>{s.completions}</td>
                        <td style={{ padding: '0.5rem' }}>{s.copies}</td>
                        <td style={{ padding: '0.5rem', color: '#10b981', fontWeight: 'bold' }}>{s.impressions > 0 ? ((s.copies/s.impressions)*100).toFixed(1) : 0}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <h2 style={{ fontSize: '1.3rem', color: '#1f2937', marginBottom: '1rem', borderBottom: '2px solid #e5e7eb', paddingBottom: '0.5rem' }}>🎯 全体ボトルネック</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '2.5rem' }}>
              <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', padding: '1.2rem', borderRadius: '12px' }}>
                <h3 style={{ fontSize: '0.9rem', color: '#0369a1', margin: '0 0 0.5rem 0' }}>画像UP率 (離脱ポイント1)</h3>
                <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{pageView > 0 ? ((imageUpload/pageView)*100).toFixed(1) : 0}%</div>
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>訪問 {pageView}回 → UP {imageUpload}回</div>
              </div>
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '1.2rem', borderRadius: '12px' }}>
                <h3 style={{ fontSize: '0.9rem', color: '#166534', margin: '0 0 0.5rem 0' }}>生成完了率 (離脱ポイント2)</h3>
                <div style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{imageUpload > 0 ? ((previewReached/imageUpload)*100).toFixed(1) : 0}%</div>
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>UP {imageUpload}回 → 生成 {previewReached}回</div>
              </div>
            </div>

            <h2 style={{ fontSize: '1.3rem', color: '#1f2937', marginBottom: '1rem', borderBottom: '2px solid #e5e7eb', paddingBottom: '0.5rem' }}>⏱ 平均作成時間</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '2.5rem' }}>
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', padding: '1.2rem', borderRadius: '12px' }}>
                <h3 style={{ fontSize: '0.9rem', color: '#64748b', margin: '0 0 0.5rem 0' }}>生成完了まで（平均）</h3>
                <div style={{ fontSize: '1.6rem', fontWeight: 'bold' }}>{formatTime(avgGenerateTimeMs)}</div>
              </div>
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', padding: '1.2rem', borderRadius: '12px' }}>
                <h3 style={{ fontSize: '0.9rem', color: '#64748b', margin: '0 0 0.5rem 0' }}>URLコピーまで（平均）</h3>
                <div style={{ fontSize: '1.6rem', fontWeight: 'bold' }}>{formatTime(avgCopyTimeMs)}</div>
              </div>
            </div>

            <h2 style={{ fontSize: '1.3rem', color: '#1f2937', marginBottom: '1rem', borderBottom: '2px solid #e5e7eb', paddingBottom: '0.5rem' }}>🎨 人気デザイン</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '2.5rem' }}>
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', padding: '1.2rem', borderRadius: '12px' }}>
                <h3 style={{ fontSize: '0.9rem', color: '#64748b', margin: '0 0 0.8rem 0' }}>人気フォント TOP3</h3>
                {Object.entries(fontUsage).sort((a,b) => b[1]-a[1]).slice(0, 3).map(([k,v]) => (
                  <div key={k} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                    <span>{k}</span><b>{v}回</b>
                  </div>
                ))}
              </div>
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', padding: '1.2rem', borderRadius: '12px' }}>
                <h3 style={{ fontSize: '0.9rem', color: '#64748b', margin: '0 0 0.8rem 0' }}>人気文字色</h3>
                {Object.entries(colorUsage).sort((a,b) => b[1]-a[1]).slice(0, 2).map(([k,v]) => (
                  <div key={k} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                    <span>{k}</span><b>{v}回</b>
                  </div>
                ))}
              </div>
            </div>

            <h2 style={{ fontSize: '1.3rem', color: '#1f2937', marginBottom: '1rem', borderBottom: '2px solid #e5e7eb', paddingBottom: '0.5rem' }}>👩‍💻 ユーザー定着度</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '2.5rem' }}>
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', padding: '1.2rem', borderRadius: '12px' }}>
                <h3 style={{ fontSize: '0.9rem', color: '#64748b', margin: '0 0 0.5rem 0' }}>新規 / リピーター</h3>
                <div style={{ fontSize: '1.4rem', fontWeight: 'bold' }}>新規: {newUsers}人 / リピ: {returningUsers}人</div>
              </div>
              <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', padding: '1.2rem', borderRadius: '12px' }}>
                <h3 style={{ fontSize: '0.9rem', color: '#64748b', margin: '0 0 0.5rem 0' }}>平均入力人数</h3>
                <div style={{ fontSize: '1.4rem', fontWeight: 'bold' }}>{avgNamesCount}人 /回</div>
              </div>
            </div>

            <h2 style={{ fontSize: '1.3rem', color: '#1f2937', marginBottom: '1rem', borderBottom: '2px solid #e5e7eb', paddingBottom: '0.5rem' }}>🔗 流入元と日別</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem', marginBottom: '3rem' }}>
              <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1.2rem' }}>
                <h3 style={{ fontSize: '1rem', margin: '0 0 1rem 0' }}>流入元</h3>
                {Object.entries(sourceUsage).sort((a,b) => b[1]-a[1]).map(([src, count]) => (
                  <div key={src} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                    <span>{src}</span>
                    <span style={{ fontWeight: 'bold' }}>{count}人</span>
                  </div>
                ))}
              </div>
              <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '1.2rem' }}>
                <h3 style={{ fontSize: '1rem', margin: '0 0 1rem 0' }}>日別レポート (直近5日)</h3>
                <table style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #eee' }}>
                      <th align="left">日付</th>
                      <th align="right">表示</th>
                      <th align="right">完了</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.values(dailyStats).sort((a,b) => b.timestamp - a.timestamp).slice(0, 5).map(s => (
                      <tr key={s.timestamp} style={{ borderBottom: '1px solid #fafafa' }}>
                        <td>{s.displayStr}</td>
                        <td align="right">{s.pageView}</td>
                        <td align="right">{s.complete}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        <button
          onClick={onBack}
          style={{ marginTop: '2rem', padding: '0.8rem', background: '#374151', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', width: '100%', fontWeight: 'bold' }}
        >
          アプリ作成画面に戻る
        </button>
      </div>
    </div>
  );
}
