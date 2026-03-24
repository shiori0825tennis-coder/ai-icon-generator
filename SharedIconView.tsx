import React, { useState } from 'react';

interface GeneratedIconProps {
  dataUrl: string;
  name: string;
}

interface SharedIconViewProps {
  icons: GeneratedIconProps[];
  onBack: () => void;
}

const SharedIconView: React.FC<SharedIconViewProps> = ({ icons, onBack }) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const handleBannerClick = () => {
    onBack();
  };

  const handleDownload = (icon: GeneratedIconProps) => {
    const safeName = icon.name.replace(/[^a-zA-Z0-9ぁ-んァ-ン一-龥]/g, '_') || 'icon';
    const link = document.createElement('a');
    link.href = icon.dataUrl;
    link.download = `${safeName}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (selectedIndex !== null) {
    const icon = icons[selectedIndex];
    return (
      <div className="shared-view-container">
        <div className="shared-header">
          <button className="back-button" onClick={() => setSelectedIndex(null)}>
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
        </div>
        
        <h2 className="shared-title">アイコンを保存しよう！</h2>

        <div className="shared-content single-view">
          <div className="single-icon-display" title="長押しで保存できます">
            <img src={icon.dataUrl} alt={icon.name} className="large-preview-image" />
          </div>
          
          <button className="save-single-btn" onClick={() => handleDownload(icon)}>
            保存する
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="shared-view-container">
      <div className="shared-header">
        <button className="back-button" onClick={onBack}>
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>
      </div>
      
      <h2 className="shared-title">タップすると保存ページに移動します</h2>
      
      <div className="shared-content grid-view">
        <div className="shared-icon-grid">
          {icons.map((icon, index) => (
            <div key={index} className="shared-icon-item" onClick={() => setSelectedIndex(index)} title="長押しで保存できます">
              <img src={icon.dataUrl} alt={icon.name} />
            </div>
          ))}
        </div>
      </div>

      <div className="ad-banner">
        <div className="ad-text-container">
          <div className="ad-text-line1">コア特典の名前入りアイコン</div>
          <div className="ad-text-line2">画像＋名前リストだけで一括作成</div>
        </div>
        <button className="ad-btn" onClick={handleBannerClick}>
          無料で試してみる
          <svg className="chevron-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
             <polyline points="9 18 15 12 9 6"></polyline>
          </svg>
        </button>
      </div>
    </div>
  );
};

export default SharedIconView;
