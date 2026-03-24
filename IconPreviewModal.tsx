import React, { useState, useEffect } from 'react';
import { trackEvent } from '../utils/analytics';

interface GeneratedIconProps {
  dataUrl: string;
  name: string;
}

interface IconPreviewModalProps {
  initialIcons: GeneratedIconProps[];
  onClose: () => void;
  regenerateIcon: (newName: string) => Promise<string>;
  onVisitUrl: (icons: GeneratedIconProps[]) => void;
  selectedFont?: string;
  selectedColor?: string;
  namePosition?: string;
}

const IconPreviewModal: React.FC<IconPreviewModalProps> = ({ initialIcons, onClose, regenerateIcon, onVisitUrl, selectedFont, selectedColor, namePosition }) => {
  const [icons, setIcons] = useState<GeneratedIconProps[]>(initialIcons);
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    trackEvent('previewReached', { 
      count: icons.length, 
      font: selectedFont, 
      color: selectedColor, 
      position: namePosition 
    });
  }, []);

  if (icons.length === 0) return null;

  const handleAddIcon = async () => {
    if (isAdding) return;
    setIsAdding(true);
    const initialName = "";
    try {
      const newDataUrl = await regenerateIcon(initialName);
      setIcons(prev => [...prev, { name: initialName, dataUrl: newDataUrl }]);
    } finally {
      setIsAdding(false);
    }
  };

  const handleNameChange = async (index: number, newName: string) => {
    // 最大3行までの入力制限
    if (newName.split('\n').length > 3) return;

    // UIを即座に更新
    setIcons(prev => {
      const next = [...prev];
      next[index].name = newName;
      return next;
    });
    
    // 画像の再生成
    const newDataUrl = await regenerateIcon(newName);
    
    // 生成完了時に、まだ名前が一致している場合のみ画像を更新（非同期の競合防止）
    setIcons(prev => {
      const next = [...prev];
      if (next[index].name === newName) {
        next[index].dataUrl = newDataUrl;
      }
      return next;
    });
  };

  const handleDelete = (index: number) => {
    setIcons(icons.filter((_, i) => i !== index));
    if (icons.length === 1) { // If deleting the last one
        onClose();
    }
  };

  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const handleGenerateUrl = () => {
    const emptyIndex = icons.findIndex(icon => icon.name.trim() === '');
    if (emptyIndex !== -1) {
      trackEvent('errorInput');
      setErrorMsg('名前の入力忘れがあります');
      const el = document.getElementById(`icon-preview-item-${emptyIndex}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.querySelector('textarea')?.focus();
      }
      return;
    }
    setErrorMsg('');

    if (!generatedUrl) {
      const randomHash = Math.random().toString(36).substring(2, 8);
      setGeneratedUrl(`https://aicon-maker.com/${randomHash}`);
      trackEvent('urlGenerate');
    }
  };

  const handleCopyUrl = async () => {
    if (generatedUrl) {
      try {
        await navigator.clipboard.writeText(generatedUrl);
        trackEvent('copyClick');
        alert('コピーしました！');
      } catch (err) {
        trackEvent('errorCopy');
        alert('コピーの実行に失敗しました。');
      }
    }
  };


  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <button className="back-button" onClick={onClose}>
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <h2>表示内容を確認してね！</h2>
        </div>
        
        <div className="icon-grid">
          {icons.map((icon, index) => (
            <div key={index} id={`icon-preview-item-${index}`} className={`icon-preview-item ${(icon.name.trim() === '' && errorMsg) ? 'error' : ''}`}>
              <div className="icon-preview-image-container">
                <img src={icon.dataUrl} alt={`Generated icon for ${icon.name}`} className="icon-preview-image" />
                <button className="delete-icon-btn" onClick={() => handleDelete(index)}>
                  <svg fill="currentColor" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
              <textarea 
                value={icon.name} 
                onChange={(e) => handleNameChange(index, e.target.value)} 
                className="icon-preview-name-input" 
                placeholder="例：アイコン一括くん"
                rows={Math.max(1, icon.name.split('\n').length)}
                style={{ resize: 'none', fontFamily: 'inherit', lineHeight: '1.4' }}
              />
            </div>
          ))}

          {/* 追加ボタン */}
          <div className="icon-preview-item">
            <button 
              className="add-icon-btn" 
              onClick={handleAddIcon}
              disabled={isAdding}
              title="アイコンを追加"
            >
              <div className="add-icon-image-container">
                {isAdding ? (
                  <div className="loading-spinner"></div>
                ) : (
                  <div className="add-icon-content">
                    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19"></line>
                      <line x1="5" y1="12" x2="19" y2="12"></line>
                    </svg>
                    <span className="add-icon-text">アイコンを追加</span>
                  </div>
                )}
              </div>
            </button>
            <textarea 
              disabled
              className="icon-preview-name-input" 
              rows={1}
              style={{ resize: 'none', backgroundColor: '#ffffff', cursor: 'default' }}
            />
          </div>
        </div>

        {!generatedUrl ? (
          <div className="modal-footer" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {errorMsg && <div className="error-message" style={{ color: '#ef4444', marginBottom: '8px', fontSize: '0.9rem', fontWeight: 600 }}>{errorMsg}</div>}
            <button 
              className="generate-url-btn" 
              onClick={handleGenerateUrl}
              disabled={icons.length === 0}
            >
              URLを発行
            </button>
          </div>
        ) : (
          <div className="sticky-url-banner">
            <div 
              className="url-display" 
              style={{ cursor: 'pointer' }} 
              onClick={() => onVisitUrl(icons)}
              title="クリックしてページを開く（プレビュー）"
            >
              {generatedUrl}
            </div>
            <button className="copy-url-btn" onClick={handleCopyUrl}>
              コピー
            </button>
            <div className="url-info-text">
              名前を変更 → このURLにすぐ反映されます
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default IconPreviewModal;
